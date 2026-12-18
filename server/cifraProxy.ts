import type { Plugin } from 'vite';
import { handleImport, handleSearch } from './cifraService.js';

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
