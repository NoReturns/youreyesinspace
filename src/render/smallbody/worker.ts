/// <reference lib="webworker" />
/**
 * Reads a body prepared by Screensaver DeveloperTools/v18-batch02/meshes.py. The vertices come from the file. The
 * triangles follow from how an icosphere is divided, so they are counted out here, off the main thread.
 */
export interface SmallBodyMesh {
  position: Uint16Array; normal: Int16Array; paint: Uint8Array; index: Uint32Array;
  low: [number, number, number]; high: [number, number, number];
}
const FACES = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];

/** Triangles of an icosphere whose edges are cut into `n`, in the vertex order of the generator. */
export function icosphereIndex(n: number): Uint32Array {
  const out = new Uint32Array(60 * n * n), edges = new Map<number, number[]>();
  let count = 12, at = 0;
  const edge = (a: number, b: number): number[] => {
    const known = edges.get(a * 12 + b);
    if (known) return known;
    const back = edges.get(b * 12 + a);
    if (back) return [...back].reverse();
    const row = [a];
    for (let i = 1; i < n; i++) row.push(count++);
    row.push(b);
    edges.set(a * 12 + b, row);
    return row;
  };
  for (let f = 0; f < 60; f += 3) {
    const ab = edge(FACES[f], FACES[f + 1]), ac = edge(FACES[f], FACES[f + 2]), bc = edge(FACES[f + 1], FACES[f + 2]);
    let up = [FACES[f]];
    for (let i = 1; i <= n; i++) {
      let down = bc;
      if (i < n) {
        down = [ab[i]];
        for (let j = 1; j < i; j++) down.push(count++);
        down.push(ac[i]);
      }
      for (let j = 0; j < i; j++) {
        out[at++] = up[j]; out[at++] = down[j]; out[at++] = down[j + 1];
        if (j < i - 1) { out[at++] = up[j]; out[at++] = down[j + 1]; out[at++] = up[j + 1]; }
      }
      up = down;
    }
  }
  return out;
}

export function readSmallBody(buffer: ArrayBuffer, body: string): SmallBodyMesh {
  const view = new DataView(buffer);
  if (buffer.byteLength < 8 || view.getUint32(0, true) !== 0x31425352) throw new Error('Not a prepared body');
  const start = 8 + view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, start - 8))) as {
    schema: number; body: string; parts: [number, number][]; vertices: number; low: [number, number, number]; high: [number, number, number] };
  const { vertices, parts, low, high } = head;
  if (head.schema !== 1 || head.body !== body || buffer.byteLength !== start + vertices * 16
    || parts.reduce((sum, [n, copies]) => sum + copies * (10 * n * n + 2), 0) !== vertices) throw new Error('Damaged body ' + body);
  const index = new Uint32Array(parts.reduce((sum, [n, copies]) => sum + copies * 60 * n * n, 0));
  let at = 0, base = 0;
  for (const [n, copies] of parts) {
    const one = icosphereIndex(n);
    for (let k = 0; k < copies; k++, base += 10 * n * n + 2) for (let i = 0; i < one.length; i++) index[at++] = one[i] + base;
  }
  return { position: new Uint16Array(buffer.slice(start, start + vertices * 8)), normal: new Int16Array(buffer.slice(start + vertices * 8, start + vertices * 12)),
    paint: new Uint8Array(buffer.slice(start + vertices * 12)), index, low, high };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  self.onmessage = async ({ data: { url, body } }: MessageEvent<{ url: string; body: string }>) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Missing body ' + body);
    const mesh = readSmallBody(await response.arrayBuffer(), body);
    self.postMessage(mesh, { transfer: [mesh.position.buffer, mesh.normal.buffer, mesh.paint.buffer, mesh.index.buffer] });
  };
