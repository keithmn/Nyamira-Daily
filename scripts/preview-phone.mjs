// Serve the built site (dist/) on the local network so a phone on the same Wi-Fi can open it.
//   npm run preview:phone            (after a build: ND_PREVIEW_BUILD=1 npx astro build)
//   npm run preview:phone -- 8080    (choose a port; default 8080)
// Free and local: nothing leaves your Wi-Fi. Static files only; stop it with Ctrl+C.
// The public site is hosted free on Cloudflare Pages (every push to main publishes it); this is only for previewing.
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve(process.cwd(), 'dist');
const port = Number(process.argv[2] || process.env.PORT || 8080);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.ics': 'text/calendar; charset=utf-8', '.pdf': 'application/pdf', '.zip': 'application/zip',
};

if (!existsSync(join(root, 'index.html'))) {
  console.error('No build found in dist/. Build first:\n  ND_PREVIEW_BUILD=1 npx astro build');
  process.exit(1);
}

function resolvePath(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split('?')[0].split('#')[0])).replace(/^([/\\])+/, '');
  const file = resolve(root, clean);
  if (file !== root && !file.startsWith(root + sep)) return null; // never leave dist/
  if (existsSync(file) && statSync(file).isDirectory()) return join(file, 'index.html');
  if (existsSync(file)) return file;
  if (existsSync(file + '.html')) return file + '.html';
  return null;
}

const server = http.createServer((req, res) => {
  let file = null;
  try { file = resolvePath(req.url || '/'); } catch { file = null; }
  if (!file || !existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    const notFound = join(root, '404.html');
    return existsSync(notFound) ? createReadStream(notFound).pipe(res) : res.end('Not found');
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  const addrs = Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
  console.log('Gusii Daily preview is running. On your phone (same Wi-Fi) open:');
  for (const a of addrs) console.log(`  http://${a}:${port}/`);
  console.log(`On this computer: http://localhost:${port}/`);
  console.log('If the phone cannot connect, allow "Node.js" through the Windows firewall for Private networks when prompted.');
  console.log('Press Ctrl+C to stop.');
});
