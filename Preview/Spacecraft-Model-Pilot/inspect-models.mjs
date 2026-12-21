import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { Box3, Matrix4, Quaternion, Vector3 } from '../../node_modules/three/build/three.core.js';

const files = {
  nasaJWST: 'originals/nasa-goddard-jwst-a.glb',
  nasaJWSTB: 'originals/nasa-jwst-b.glb',
  nasaISS: 'originals/nasa-vtad-iss-stationary.glb',
  currentJWST: '../../public/models/jwst.glb',
  currentISS: '../../public/models/iss.glb',
};
const components = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function accessorBytes(accessor) { return accessor.count * widths[accessor.type] * components[accessor.componentType]; }
function localMatrix(node) {
  if (node.matrix) return new Matrix4().fromArray(node.matrix);
  return new Matrix4().compose(
    new Vector3().fromArray(node.translation || [0, 0, 0]),
    new Quaternion().fromArray(node.rotation || [0, 0, 0, 1]),
    new Vector3().fromArray(node.scale || [1, 1, 1]),
  );
}

async function inspect(path) {
  const bytes = await readFile(resolve(import.meta.dirname, path));
  if (bytes.toString('utf8', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) throw new Error(`Invalid GLB: ${path}`);
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
  const binOffset = 28 + jsonLength;
  const sceneBounds = new Box3();
  const failures = [];
  const usedMeshes = [];
  const visit = (index, parent) => {
    const node = json.nodes[index];
    const matrix = parent.clone().multiply(localMatrix(node));
    if (node.mesh !== undefined) {
      usedMeshes.push(node.mesh);
      for (const primitive of json.meshes[node.mesh].primitives) {
        const position = json.accessors[primitive.attributes?.POSITION];
        if (!position?.min || !position?.max) { failures.push(`mesh ${node.mesh}: missing POSITION bounds`); continue; }
        sceneBounds.union(new Box3(new Vector3().fromArray(position.min), new Vector3().fromArray(position.max)).applyMatrix4(matrix));
      }
    }
    for (const child of node.children || []) visit(child, matrix);
  };
  for (const index of json.scenes[json.scene || 0].nodes) visit(index, new Matrix4());
  let vertices = 0, triangles = 0, primitives = 0, gpuGeometryBytes = 0;
  for (const mesh of json.meshes || []) for (const primitive of mesh.primitives) {
    primitives++;
    const position = json.accessors[primitive.attributes?.POSITION];
    if (!position) { failures.push(`primitive ${primitives}: missing POSITION`); continue; }
    vertices += position.count;
    const count = primitive.indices === undefined ? position.count : json.accessors[primitive.indices]?.count;
    if (count === undefined) failures.push(`primitive ${primitives}: missing index accessor`);
    else if ((primitive.mode || 4) === 4) triangles += count / 3;
    else failures.push(`primitive ${primitives}: non-triangle mode ${primitive.mode}`);
    for (const index of Object.values(primitive.attributes)) gpuGeometryBytes += accessorBytes(json.accessors[index]);
    if (primitive.indices !== undefined) gpuGeometryBytes += accessorBytes(json.accessors[primitive.indices]);
  }
  const textures = [];
  for (const [index, image] of (json.images || []).entries()) {
    if (image.uri && !image.uri.startsWith('data:')) { failures.push(`image ${index}: external URI ${image.uri}`); continue; }
    if (image.bufferView === undefined) { failures.push(`image ${index}: no embedded bufferView`); continue; }
    const view = json.bufferViews?.[image.bufferView];
    if (!view) { failures.push(`image ${index}: missing bufferView`); continue; }
    const data = bytes.subarray(binOffset + (view.byteOffset || 0), binOffset + (view.byteOffset || 0) + view.byteLength);
    const png = data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    const width = png ? data.readUInt32BE(16) : null;
    const height = png ? data.readUInt32BE(20) : null;
    textures.push({ index, format: image.mimeType || (png ? 'image/png' : 'unknown'), width, height, fileBytes: data.length });
  }
  const externalBuffers = (json.buffers || []).filter((buffer) => buffer.uri && !buffer.uri.startsWith('data:'));
  if (externalBuffers.length) failures.push(`${externalBuffers.length} external buffer(s)`);
  const gpuTextureBytes = textures.reduce((sum, item) => sum + (item.width && item.height ? item.width * item.height * 4 * 4 / 3 : 0), 0);
  return {
    file: path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
    generator: json.asset.generator, nodes: json.nodes?.length || 0, meshes: json.meshes?.length || 0,
    meshInstances: usedMeshes.length, primitives, materials: json.materials?.length || 0,
    vertices, triangles, textures, textureCount: json.textures?.length || 0,
    gpuGeometryBytes, gpuTextureBytes: Math.round(gpuTextureBytes),
    sceneBounds: sceneBounds.isEmpty() ? null : { min: sceneBounds.min.toArray(), max: sceneBounds.max.toArray(), size: sceneBounds.getSize(new Vector3()).toArray() },
    extensionsRequired: json.extensionsRequired || [], externalBuffers: externalBuffers.length, failures,
  };
}

const report = {};
for (const [name, path] of Object.entries(files)) report[name] = await inspect(path);
await writeFile(resolve(import.meta.dirname, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([name, item]) => [name, {
  bytes: item.bytes, sha256: item.sha256, nodes: item.nodes, meshes: item.meshes, primitives: item.primitives,
  materials: item.materials, vertices: item.vertices, triangles: item.triangles, textures: item.textures.length,
  gpuGeometryMiB: +(item.gpuGeometryBytes / 1048576).toFixed(1), gpuTextureMiB: +(item.gpuTextureBytes / 1048576).toFixed(1),
  size: item.sceneBounds?.size, failures: item.failures,
}])), null, 2));
