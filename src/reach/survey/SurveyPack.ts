import { Vector3 } from 'three';
import { DESI_BOOTES_FIELD_BIN, DESI_BOOTES_SURVEY_MANIFEST, DESI_COMA_FIELD_BIN, DESI_COMA_SURVEY_MANIFEST } from './DesiAttribution';

export const SURVEY_FIELD_STRIDE = 14;
const FIELD_BIN_SHA256 = '98ccd84b9cc3afa27625fe06a653be7f3ee601bd715b921cc338e840e23b50ea';

export interface SurveyMemberRow {
  readonly source: bigint;
  readonly seed: number;
  readonly id: number;
  readonly p: Vector3;
  readonly X: Vector3;
  readonly Y: Vector3;
  readonly r: number;
  readonly light: number;
  readonly count: number;
  readonly rgb: Vector3;
  readonly type: number;
  readonly env: number;
  readonly arms: number;
  readonly pitch: number;
  readonly axis: number;
}

export interface BootesSurveyManifest {
  readonly rows: number;
  readonly targetMpc: readonly [number, number, number];
  readonly hashes: { readonly 'field.bin': string };
}

export type ComaSurveyManifest = BootesSurveyManifest & {
  readonly provenance?: string;
  readonly depthSeed?: number;
};

function fingerprint(bytes: Uint8Array): number {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
  return h >>> 0;
}

export function decodeSurveyField(buffer: ArrayBuffer, offset: number, count: number,
  aggregate: boolean, highlightTarget: string | null): SurveyMemberRow[] {
  const f = new Float32Array(buffer);
  const u = new Uint32Array(buffer);
  const rows: SurveyMemberRow[] = [];
  for (let i = 0; i < count; i++, offset += SURVEY_FIELD_STRIDE) {
    const source = new DataView(buffer, offset * 4, 8).getBigInt64(0, true);
    const seed = fingerprint(new Uint8Array(buffer, offset * 4, 8).slice());
    const h = (k: number) => ((Math.imul(seed ^ (k * 0x9e3779b1), 0x85ebca6b) >>> 0) / 4294967296);
    const cz = 2 * h(1) - 1;
    const az = 2 * Math.PI * h(2);
    const spin = 2 * Math.PI * h(3);
    const sz = Math.sqrt(1 - cz * cz);
    const Y = new Vector3(sz * Math.cos(az), sz * Math.sin(az), cz);
    const side = new Vector3(-Math.sin(az), Math.cos(az), 0);
    const other = new Vector3().crossVectors(Y, side);
    const X = side.multiplyScalar(Math.cos(spin)).addScaledVector(other, Math.sin(spin)).normalize();
    rows.push({
      source, seed, id: i,
      p: new Vector3().fromArray(f, offset + 2),
      X, Y,
      r: f[offset + 5],
      light: f[offset + 6],
      count: u[offset + 7],
      rgb: new Vector3().fromArray(f, offset + 8),
      type: aggregate ? 2 : f[offset + 11],
      env: f[offset + 12],
      arms: 2 + seed % 3,
      pitch: 11 + seed % 13,
      axis: aggregate ? 0 : 0.55 + 0.42 * h(4),
    });
    void highlightTarget;
  }
  return rows;
}

async function fetchVerified(url: string, expectedSha256: string): Promise<ArrayBuffer> {
  const buffer = await (await fetch(url)).arrayBuffer();
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)),
    b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== expectedSha256) throw new Error('Survey pack hash mismatch for ' + url);
  return buffer;
}

export async function loadBootesSurveyMembers(): Promise<{ rows: SurveyMemberRow[]; manifest: BootesSurveyManifest }> {
  const manifest = await (await fetch(DESI_BOOTES_SURVEY_MANIFEST)).json() as BootesSurveyManifest;
  const expected = manifest.hashes['field.bin'] ?? FIELD_BIN_SHA256;
  const buffer = await fetchVerified(DESI_BOOTES_FIELD_BIN, expected);
  const rows = decodeSurveyField(buffer, 0, manifest.rows, false, null);
  if (rows.length !== manifest.rows) throw new Error('Boötes survey row count mismatch');
  if (new Set(rows.map(r => r.source)).size !== manifest.rows) throw new Error('Boötes survey identity check failed');
  return { rows, manifest };
}

export async function loadComaSurveyMembers(): Promise<{ rows: SurveyMemberRow[]; manifest: ComaSurveyManifest }> {
  const manifest = await (await fetch(DESI_COMA_SURVEY_MANIFEST)).json() as ComaSurveyManifest;
  const expected = manifest.hashes['field.bin'];
  if (!expected) throw new Error('Coma survey manifest missing field.bin hash');
  const buffer = await fetchVerified(DESI_COMA_FIELD_BIN, expected);
  const rows = decodeSurveyField(buffer, 0, manifest.rows, false, null);
  if (rows.length !== manifest.rows) throw new Error('Coma survey row count mismatch');
  if (new Set(rows.map(r => r.source)).size !== manifest.rows) throw new Error('Coma survey identity check failed');
  return { rows, manifest };
}