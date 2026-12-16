import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Plugin leve para executar as mesmas Vercel Serverless Functions (/api/*.js)
 * durante `npm run dev` localmente, sem precisar rodar `vercel dev`.
 */
function vercelApiDevPlugin() {
  return {
    name: 'vercel-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }
        const route = req.url.split('?')[0].replace(/^\/api\//, '');
        const allowed = new Set(['export-docx', 'export-pdf']);
        if (!allowed.has(route)) {
          return next();
        }

        try {
          // Ler corpo JSON da requisição
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          req.body = rawBody ? JSON.parse(rawBody) : {};

          // Compatibilidade com helper res.status().json() / res.send() da Vercel
          res.status = (code) => {
            res.statusCode = code;
            return res;
          };
          res.json = (data) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(data));
          };
          res.send = (data) => {
            res.end(data);
          };

          const mod = await server.ssrLoadModule(`/api/${route}.js`);
          await mod.default(req, res);
        } catch (err) {
          console.error('[local-api-error]', err);
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: err.message || 'Erro interno no servidor local.' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), vercelApiDevPlugin()],
});
