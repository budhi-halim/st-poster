import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './export-contract.mjs';

const options = { directory: 'dist', host: '127.0.0.1', port: process.env.PORT || '4173' };
const args = process.argv.slice(2);
for (let i = 0; i < args.length;) {
  // Managed preview uses the same flag as common development servers. Node's
  // HTTP server already fails rather than picking a different occupied port.
  if (args[i] === '--strictPort' || args[i] === '--strict-port') { i++; continue; }
  const key = args[i].replace(/^--/, '');
  if (!Object.hasOwn(options, key) || !args[i + 1]) throw new Error(`Unknown or incomplete option: ${args[i]}`);
  options[key] = args[i + 1];
  i += 2;
}
const directory = path.resolve(ROOT, options.directory);
const port = Number(options.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.pdf': 'application/pdf', '.woff': 'font/woff',
  '.wasm': 'application/wasm', '.bcmap': 'application/octet-stream',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
const server = http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return;
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let target = path.resolve(directory, '.' + pathname);
    if (target !== directory && !target.startsWith(directory + path.sep)) {
      response.writeHead(403).end('Forbidden'); return;
    }
    let info = await stat(target);
    if (info.isDirectory()) { target = path.join(target, 'index.html'); info = await stat(target); }
    if (!info.isFile()) { response.writeHead(404).end('Not found'); return; }
    response.writeHead(200, {
      'Content-Type': mime[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size, 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(target).on('error', () => response.destroy()).pipe(response);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 400).end('Not found');
  }
});
server.listen(port, options.host, () => console.log(`Local: http://${options.host}:${port}/\nServing ${directory}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
