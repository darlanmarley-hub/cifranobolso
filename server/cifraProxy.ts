import type { Plugin } from 'vite';

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/&/g, 'e')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '') // remove parentheticals like (Ao Vivo)
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+-\s+(ao vivo|acustico|live|remaster.*)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function cleanTrackTitle(title: string): string {
  return title
    .replace(/\s*\((?:Ao Vivo|Acústico|Live|Versão Acústica|Remaster[^)]*)\)/gi, '')
    .replace(/\s*-\s*(?:Ao Vivo|Acústico|Live)$/gi, '')
    .trim();
}

interface SearchCandidate {
  title: string;
  artist: string;
  url: string;
  artwork?: string;
  available: boolean;
  isBest?: boolean;
  score: number;
}

function scoreCandidate(
  title: string,
  artist: string,
  itunesIndex: number,
  query: string
): number {
  let score = 100 - itunesIndex * 6; // Preserve iTunes popularity order
  const lowerTitle = title.toLowerCase();
  const lowerArtist = artist.toLowerCase();
  const q = query.toLowerCase().trim();

  // Boost exact/close matches
  if (lowerTitle === q || lowerArtist === q) score += 25;
  if (lowerTitle.includes(q)) score += 10;

  // Penalize covers, karaoke, remixes, tributes so original/most-downloaded wins
  if (/(remix|karaok[eê]|cover|tributo|instrumental|playback|lofi|sped up|slowed)/i.test(lowerTitle + ' ' + lowerArtist)) {
    score -= 40;
  }
  // Slight penalty for multi-artist feat/live versions vs original studio version
  if (/(feat\.|ft\.|ao vivo|acústico|live)/i.test(lowerTitle)) {
    score -= 8;
  }
  return score;
}

function buildCandidateUrls(artistName: string, trackTitle: string): string[] {
  const cleanTitle = cleanTrackTitle(trackTitle);
  const shortTitle = cleanTitle.split(/\s+[-–:]\s+/)[0].trim();

  const artistVariants = new Set<string>();
  const primaryArtist = artistName
    .split(/\s*(?:,|feat\.?|ft\.?|participação)\s*/i)[0]
    .trim();

  for (const a of [artistName, primaryArtist]) {
    if (!a) continue;
    artistVariants.add(slugify(a));
    // Also try without "&" -> "e" (e.g., "Chitãozinho & Xororó" -> "chitaozinho-xororo")
    artistVariants.add(slugify(a.replace(/&/g, ' ')));
    // Also try first artist before "&"
    const beforeAmp = a.split('&')[0].trim();
    if (beforeAmp && beforeAmp !== a) {
      artistVariants.add(slugify(beforeAmp));
    }
  }

  const trackVariants = new Set<string>();
  for (const t of [cleanTitle, shortTitle]) {
    const s = slugify(t);
    if (s) trackVariants.add(s);
  }

  const urls: string[] = [];
  for (const aSlug of artistVariants) {
    for (const tSlug of trackVariants) {
      if (aSlug && tSlug) {
        urls.push(`https://www.cifraclub.com.br/${aSlug}/${tSlug}/`);
      }
    }
  }
  return Array.from(new Set(urls)).slice(0, 4);
}

async function checkUrlAvailable(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const check = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    clearTimeout(timer);
    check.body?.cancel().catch(() => {});
    return check.ok;
  } catch {
    return false;
  }
}

async function handleSearch(query: string): Promise<SearchCandidate[]> {
  if (!query.trim()) return [];

  const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
    query
  )}&entity=song&limit=12&country=BR`;

  const res = await fetch(itunesUrl);
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{
      artistName?: string;
      trackName?: string;
      artworkUrl60?: string;
    }>;
  };

  const seen = new Set<string>();
  const candidates: Array<{
    title: string;
    artist: string;
    candidateUrls: string[];
    artwork?: string;
    score: number;
  }> = [];

  const rawList = data.results ?? [];
  for (let idx = 0; idx < rawList.length; idx++) {
    const item = rawList[idx];
    if (!item.artistName || !item.trackName) continue;
    const cleanTitle = cleanTrackTitle(item.trackName);
    const key = `${slugify(item.artistName)}/${slugify(cleanTitle)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const candidateUrls = buildCandidateUrls(item.artistName, cleanTitle);
    if (candidateUrls.length === 0) continue;

    candidates.push({
      title: cleanTitle,
      artist: item.artistName,
      candidateUrls,
      artwork: item.artworkUrl60,
      score: scoreCandidate(item.trackName, item.artistName, idx, query),
    });

    if (candidates.length >= 8) break;
  }

  // Verify availability on Cifra Club in parallel (trying smart slug variants)
  const verified = await Promise.all(
    candidates.map(async (c): Promise<SearchCandidate> => {
      for (const url of c.candidateUrls) {
        const ok = await checkUrlAvailable(url);
        if (ok) {
          return {
            title: c.title,
            artist: c.artist,
            url,
            artwork: c.artwork,
            available: true,
            score: c.score,
          };
        }
      }
      return {
        title: c.title,
        artist: c.artist,
        url: c.candidateUrls[0],
        artwork: c.artwork,
        available: false,
        score: c.score,
      };
    })
  );

  // Return ONLY the #1 best / most popular cifra
  const availableList = verified
    .filter((c) => c.available)
    .sort((a, b) => b.score - a.score);

  if (availableList.length > 0) {
    availableList[0].isBest = true;
    return [availableList[0]];
  }

  return [];
}

async function handleImport(targetUrl: string) {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error('URL inválida.');
  }

  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Protocolo não suportado.');
  }

  const res = await fetch(parsedUrl.toString(), {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
  });

  if (!res.ok) {
    throw new Error(`Não foi possível acessar a página (status ${res.status}).`);
  }

  const html = await res.text();

  // Extract <pre> content (chord sheet)
  const preMatch = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  if (!preMatch) {
    throw new Error('Nenhuma cifra formatada encontrada nesta página.');
  }

  const rawPre = preMatch[1]
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\u200B/g, '');

  const content = decodeHtmlEntities(rawPre).trim();

  // Extract title & artist from <title> or <h1>
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitleTag = titleTagMatch ? decodeHtmlEntities(titleTagMatch[1]).trim() : '';

  let title = '';
  let artist = '';

  // Typical Cifra Club <title>: "Tempo Perdido - Legião Urbana - Cifra Club"
  const ccTitleMatch = rawTitleTag.match(/^(.+?)\s+-\s+(.+?)\s+-\s+Cifra Club/i);
  if (ccTitleMatch) {
    title = ccTitleMatch[1].trim();
    artist = ccTitleMatch[2].trim();
  } else {
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1Match) {
      title = decodeHtmlEntities(h1Match[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ''))
        .replace(/\(Cifra verificada\)/i, '')
        .trim();
    }
    if (!title && rawTitleTag) {
      title = rawTitleTag.split('-')[0].trim();
    }
  }

  // Extract original key (Tom) if available
  let originalKey = '';
  const tomMatch = html.match(/Tom:\s*(?:<[^>]+>)*\s*([A-G](?:#|b)?m?)/i);
  if (tomMatch) {
    const rawKey = tomMatch[1];
    originalKey = rawKey.charAt(0).toUpperCase() + rawKey.slice(1);
  }

  // Extract capo if available
  let capo = 0;
  const capoMatch = html.match(/Capotraste\s+na\s+(\d+)/i);
  if (capoMatch) {
    capo = Number(capoMatch[1]) || 0;
  }

  return {
    title: title || 'Cifra Importada',
    artist: artist || 'Artista',
    originalKey,
    capo,
    content,
    sourceUrl: parsedUrl.toString(),
  };
}

export function cifraProxyPlugin(): Plugin {
  const attachMiddlewares = (middlewares: {
    use: (
      path: string,
      handler: (
        req: { url?: string },
        res: {
          statusCode: number;
          setHeader: (k: string, v: string) => void;
          end: (body: string) => void;
        }
      ) => void
    ) => void;
  }) => {
    middlewares.use('/api/cifra/search', async (req, res) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      try {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const q = reqUrl.searchParams.get('q') || '';
        const results = await handleSearch(q);
        res.statusCode = 200;
        res.end(JSON.stringify({ results }));
      } catch (err) {
        res.statusCode = 500;
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : 'Erro ao buscar cifras.',
            results: [],
          })
        );
      }
    });

    middlewares.use('/api/cifra/import', async (req, res) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      try {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const target = reqUrl.searchParams.get('url') || '';
        const song = await handleImport(target);
        res.statusCode = 200;
        res.end(JSON.stringify(song));
      } catch (err) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : 'Erro ao importar cifra.',
          })
        );
      }
    });
  };

  return {
    name: 'cifra-search-proxy',
    configureServer(server) {
      attachMiddlewares(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddlewares(server.middlewares);
    },
  };
}
