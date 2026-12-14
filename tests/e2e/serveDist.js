import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

export default async function globalSetup() {
  const distDir = resolve(process.cwd(), 'dist');

  const server = createServer((req, res) => {
    const rawPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const safeRelPath = rawPath.replace(/^\/+/, '');
    let candidate = join(distDir, safeRelPath || 'index.html');

    if (!candidate.startsWith(distDir) || !existsSync(candidate) || statSync(candidate).isDirectory()) {
      candidate = join(distDir, 'index.html');
    }

    const ext = extname(candidate).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(readFileSync(candidate));
  });

  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(4173, '127.0.0.1', resolveListen);
  });

  return async () => {
    await new Promise((resolveClose) => server.close(() => resolveClose()));
  };
}
