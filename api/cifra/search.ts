import { handleSearch } from '../../server/cifraService.js';

export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const q = reqUrl.searchParams.get('q') || '';
    const results = await handleSearch(q);
    return new Response(JSON.stringify({ results }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Erro ao buscar cifras.',
        results: [],
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}
