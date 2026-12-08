// Serves the shop pages and the API docs. The browser scripts are modules, so
// open them from this server rather than as files on disk.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./', import.meta.url)));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') {
      response.writeHead(302, { location: '/frontend/index.html' });
      response.end();
      return;
    }
    const relative = pathname.replace(/^\/+/, '');
    const file = normalize(join(root, relative));

    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }

    const body = await readFile(file);
    const type = types[extname(file)] ?? 'text/plain; charset=utf-8';
    response.writeHead(200, { 'content-type': type });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
});

server.listen(0, () => {
  const address = server.address();
  const port = address && typeof address === 'object' ? address.port : 0;
  console.log(`http://localhost:${port}/frontend/index.html`);
});
