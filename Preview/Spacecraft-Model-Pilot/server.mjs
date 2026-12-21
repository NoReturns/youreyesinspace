import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const pilot = resolve(import.meta.dirname);
const routes = [
  ['/pilot/', pilot],
  ['/baseline/', resolve(root, 'public', 'models')],
  ['/node_modules/', resolve(root, 'node_modules')],
];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.png': 'image/png' };
const port = Number(process.env.PORT || 5174);

createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (req.method === 'POST' && /^\/capture\/(jwst|jwst-b|iss)-(front|rear|three-quarter|side)-(neutral|space)(-compare)?\.png$/.test(pathname)) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 12_000_000) { res.writeHead(413).end(); return; }
      chunks.push(chunk);
    }
    const data = Buffer.concat(chunks);
    if (data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') { res.writeHead(415).end(); return; }
    await writeFile(resolve(pilot, 'screenshots', pathname.split('/').at(-1)), data);
    res.writeHead(204).end();
    return;
  }
  const route = routes.find(([prefix]) => pathname.startsWith(prefix));
  if (req.method !== 'GET' || !route) { res.writeHead(404).end(); return; }
  const [prefix, base] = route;
  const file = resolve(base, pathname.slice(prefix.length));
  if (!file.startsWith(base + sep)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    const ext = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`Spacecraft pilot: http://127.0.0.1:${port}/pilot/index.html`));
