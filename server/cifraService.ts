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

export interface SearchCandidate {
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
  let score = 100 - itunesIndex * 6;
  const lowerTitle = title.toLowerCase();
  const lowerArtist = artist.toLowerCase();
  const q = query.toLowerCase().trim();

  if (lowerTitle === q || lowerArtist === q) score += 25;
  if (lowerTitle.includes(q)) score += 10;

  if (/(remix|karaok[eê]|cover|tributo|instrumental|playback|lofi|sped up|slowed)/i.test(lowerTitle + ' ' + lowerArtist)) {
    score -= 40;
  }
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
    artistVariants.add(slugify(a.replace(/&/g, ' ')));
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

async function searchCifraClubIndex(query: string): Promise<SearchCandidate[]> {
  try {
    const url = `https://solr.sscdn.co/cc/m2/?q=${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const raw = (await res.text()).trim();
    const jsonText = raw.startsWith('(') && raw.endsWith(')') ? raw.slice(1, -1) : raw;
    const parsed = JSON.parse(jsonText) as {
      response?: {
        docs?: Array<{
          t?: string;
          m?: string;
          a?: string;
          d?: string;
          u?: string;
          s?: number;
          i?: string;
        }>;
      };
    };

    const docs = parsed.response?.docs ?? [];
    const songs = docs.filter((doc) => doc.t === '2' && doc.m && doc.a && doc.d && doc.u);
    if (songs.length === 0) return [];

    const top = songs[0];
    return [
      {
        title: top.m!,
        artist: top.a!,
        url: `https://www.cifraclub.com.br/${top.d}/${top.u}/`,
        artwork: top.i ? `https://akamai.sscdn.co/letras/115x115/fotos/${top.i}` : undefined,
        available: true,
        isBest: true,
        score: top.s ?? 100,
      },
    ];
  } catch {
    return [];
  }
}

export async function handleSearch(query: string): Promise<SearchCandidate[]> {
  if (!query.trim()) return [];

  const direct = await searchCifraClubIndex(query);
  if (direct.length > 0) {
    return direct;
  }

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

  const availableList = verified
    .filter((c) => c.available)
    .sort((a, b) => b.score - a.score);

  if (availableList.length > 0) {
    availableList[0].isBest = true;
    return [availableList[0]];
  }

  return [];
}

export async function handleImport(targetUrl: string) {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error('URL inválida.');
  }

  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Protocolo não suportado.');
  }

  let html = '';
  let lastStatus = 0;

  try {
    const res = await fetch(parsedUrl.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        Referer: 'https://www.cifraclub.com.br/',
      },
    });
    lastStatus = res.status;
    if (res.ok) {
      html = await res.text();
    }
  } catch {
    // Will try fallback below
  }

  if (!html) {
    const fallbackRes = await fetch(`https://r.jina.ai/${parsedUrl.toString()}`, {
      headers: {
        'X-Return-Format': 'html',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!fallbackRes.ok) {
      throw new Error(
        `Não foi possível acessar a página (status ${lastStatus || fallbackRes.status}).`
      );
    }
    html = await fallbackRes.text();
  }

  const preMatch = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  if (!preMatch) {
    throw new Error('Nenhuma cifra formatada encontrada nesta página.');
  }

  const rawPre = preMatch[1]
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:div|p)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\u200B/g, '');

  const content = decodeHtmlEntities(rawPre).trim();

  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitleTag = titleTagMatch ? decodeHtmlEntities(titleTagMatch[1]).trim() : '';

  let title = '';
  let artist = '';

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

  let originalKey = '';
  const tomMatch = html.match(/Tom:\s*(?:<[^>]+>)*\s*([A-G](?:#|b)?m?)/i);
  if (tomMatch) {
    const rawKey = tomMatch[1];
    originalKey = rawKey.charAt(0).toUpperCase() + rawKey.slice(1);
  }

  let capo = 0;
  const capoMatch = html.match(/Capotraste\s+na\s+(\d+)/i);
  if (capoMatch) {
    capo = Number(capoMatch[1]) || 0;
  }

  let genre = '';
  const genreMatch = html.match(
    /"position"\s*:\s*2\s*,\s*"name"\s*:\s*"([^"]+)"\s*,\s*"item"\s*:\s*"[^"]*\/estilos\//i
  );
  if (genreMatch) {
    genre = decodeHtmlEntities(genreMatch[1]).trim();
  }

  return {
    title: title || 'Cifra Importada',
    artist: artist || 'Artista',
    originalKey,
    capo,
    genre: genre || undefined,
    content,
    sourceUrl: parsedUrl.toString(),
  };
}
