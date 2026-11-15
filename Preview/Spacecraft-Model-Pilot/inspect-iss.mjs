import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = process.argv[2] || new URL('./originals/nasa-vtad-iss-stationary.glb', import.meta.url);
const data = readFileSync(file);
const jsonLength = data.readUInt32LE(12);
const gltf = JSON.parse(data.subarray(20, 20 + jsonLength));
const binStart = 28 + jsonLength;
const viewBytes = (index) => {
  const view = gltf.bufferViews[index];
  return data.subarray(binStart + (view.byteOffset || 0), binStart + (view.byteOffset || 0) + view.byteLength);
};
const textureUses = new Map();
for (const [materialIndex, material] of gltf.materials.entries()) {
  for (const [slot, ref] of Object.entries({
    baseColor: material.pbrMetallicRoughness?.baseColorTexture,
    metalRough: material.pbrMetallicRoughness?.metallicRoughnessTexture,
    normal: material.normalTexture,
    occlusion: material.occlusionTexture,
    emissive: material.emissiveTexture,
  })) {
    if (ref) {
      const texture = gltf.textures[ref.index];
      const imageIndex = texture.extensions?.KHR_texture_basisu?.source ?? texture.source;
      (textureUses.get(imageIndex) || textureUses.set(imageIndex, []).get(imageIndex)).push(`${materialIndex}:${slot}`);
    }
  }
}
const readImage = (bytes) => {
  if (bytes.toString('ascii', 1, 4) === 'PNG') return {
    width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), format: 'PNG',
    channels: [0, 4, 6].includes(bytes[25]) ? { 0: 1, 4: 2, 6: 4 }[bytes[25]] : 3,
    gpuBytesPerPixel: 4,
  };
  if (bytes.subarray(0, 12).toString('hex') === 'ab4b5458203230bb0d0a1a0a') {
    const scheme = bytes.readUInt32LE(44);
    return { width: bytes.readUInt32LE(20), height: bytes.readUInt32LE(24), format: scheme === 1 ? 'KTX2 ETC1S' : scheme === 2 ? 'KTX2 UASTC/Zstd' : `KTX2 scheme ${scheme}`, gpuBytesPerPixel: scheme === 1 ? 0.5 : 1 };
  }
  return { format: 'other', gpuBytesPerPixel: 0 };
};
function mipBytes(image) {
  let width = image.width, height = image.height, total = 0;
  while (width && height) {
    total += image.format === 'PNG' ? width * height * 4 : Math.ceil(width / 4) * Math.ceil(height / 4) * (image.gpuBytesPerPixel === 0.5 ? 8 : 16);
    if (width === 1 && height === 1) break;
    width = Math.max(1, Math.floor(width / 2));
    height = Math.max(1, Math.floor(height / 2));
  }
  return total;
}
const imageInfo = gltf.images.map((image, index) => {
  const bytes = viewBytes(image.bufferView);
  const info = readImage(bytes);
  return { index, name: image.name, ...info, bytes: bytes.length, gpuMipEstimateBytes: mipBytes(info), sha256: createHash('sha256').update(bytes).digest('hex'), uses: textureUses.get(index) || [] };
});
const duplicateGroups = Object.values(Object.groupBy(imageInfo, (image) => image.sha256)).filter((group) => group.length > 1).map((group) => group.map((image) => image.index));
const primitiveInfo = gltf.meshes.flatMap((mesh, meshIndex) => mesh.primitives.map((primitive, primitiveIndex) => ({
  meshIndex, primitiveIndex, material: primitive.material,
  vertices: gltf.accessors[primitive.attributes.POSITION].count,
  triangles: primitive.indices !== undefined ? gltf.accessors[primitive.indices].count / 3 : gltf.accessors[primitive.attributes.POSITION].count / 3,
})));
const materialUse = Object.groupBy(primitiveInfo, (primitive) => primitive.material);
const imageViewIndices = new Set(gltf.images.map((image) => image.bufferView));
const summary = {
  file: String(file), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex'),
  scenes: gltf.scenes?.length || 0, nodes: gltf.nodes?.length || 0, meshes: gltf.meshes?.length || 0,
  primitives: primitiveInfo.length, vertices: primitiveInfo.reduce((n, p) => n + p.vertices, 0),
  triangles: primitiveInfo.reduce((n, p) => n + p.triangles, 0),
  materials: gltf.materials?.length || 0, images: gltf.images?.length || 0,
  extensionsUsed: gltf.extensionsUsed || [], extensionsRequired: gltf.extensionsRequired || [],
  embeddedImageBytes: imageInfo.reduce((n, image) => n + image.bytes, 0),
  gpuTextureMipEstimateBytes: imageInfo.reduce((n, image) => n + image.gpuMipEstimateBytes, 0),
  geometryBufferBytes: gltf.bufferViews.reduce((n, bufferView, index) => n + (imageViewIndices.has(index) ? 0 : bufferView.byteLength), 0),
  imageInfo, duplicateGroups,
  materialUse: gltf.materials.map((material, index) => ({ index, name: material.name, primitives: materialUse[index]?.length || 0 })),
  primitivesUnder100Triangles: primitiveInfo.filter((p) => p.triangles < 100).length,
  drawCallsUpperBound: primitiveInfo.length,
};
console.log(JSON.stringify(summary, null, 2));
