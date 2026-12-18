import { handleImport } from '../../server/cifraService.js';

export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const target = reqUrl.searchParams.get('url') || '';
    const song = await handleImport(target);
    return new Response(JSON.stringify(song), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Erro ao importar cifra.',
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}
