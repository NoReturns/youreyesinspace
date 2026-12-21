import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const pilot = resolve(import.meta.dirname);
const root = resolve(pilot, '..', '..');
const routes = [
  ['/pilot/', pilot],
  ['/baseline/', resolve(root, 'public', 'models')],
  ['/node_modules/', resolve(root, 'node_modules')],
];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.png': 'image/png' };
const port = Number(process.env.PORT || 41575);

createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (req.method === 'POST' && /^\/capture\/iss-opt-(three-quarter|front|rear|modules|arrays)-(neutral|space)\.png$/.test(pathname)) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 25_000_000) { res.writeHead(413).end(); return; }
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') { res.writeHead(415).end(); return; }
    await writeFile(resolve(pilot, 'screenshots', pathname.split('/').at(-1)), bytes);
    res.writeHead(204).end();
    return;
  }
  const route = routes.find(([prefix]) => pathname.startsWith(prefix));
  if (req.method !== 'GET' || !route) { res.writeHead(404).end(); return; }
  const [prefix, base] = route;
  const file = resolve(base, pathname.slice(prefix.length));
  if (!file.startsWith(base + sep)) { res.writeHead(403).end(); return; }
  try {
    const bytes = await readFile(file);
    const ext = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(bytes);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`ISS optimization pilot: http://127.0.0.1:${port}/pilot/iss-optimization.html`));
