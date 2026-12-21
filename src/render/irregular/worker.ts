import { meshIrregularShape } from './mesh';
import { IRREGULAR_SHAPES, type IrregularShapeId } from './shapes';

onmessage = ({ data }: MessageEvent<IrregularShapeId>) => {
  const mesh = meshIrregularShape(IRREGULAR_SHAPES[data]);
  postMessage(mesh, { transfer: [mesh.position.buffer, mesh.normal.buffer, mesh.paint.buffer, mesh.index.buffer] as Transferable[] });
};
