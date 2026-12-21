import { BufferAttribute, Scene, ShaderMaterial } from 'three';
import { GalaxySprites } from '../GalaxySprites';
import type { GalaxySource } from '../../galaxy/galaxies';
import { BOOTES_SURVEY_STYLE } from '../../reach/survey/BootesVoidChoreography';
import { COMA_SURVEY_STYLE } from '../../reach/survey/ComaClusterChoreography';
import type { SurveyMemberRow } from '../../reach/survey/SurveyPack';

function galaxySourceFromMembers(rows: readonly SurveyMemberRow[]): GalaxySource {
  const n = rows.length;
  const positions = new Float32Array(n * 3);
  const radius = new Float32Array(n);
  const absMag = new Float32Array(n);
  const type = new Uint8Array(n);
  const seed = new Uint32Array(n);
  const normal = new Float32Array(n * 3);
  const major = new Float32Array(n * 3);
  const axisRatio = new Float32Array(n);
  const arms = new Float32Array(n);
  const pitch = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const m = rows[i];
    m.p.toArray(positions, i * 3);
    radius[i] = m.r;
    absMag[i] = -21 - 2.5 * Math.log10(Math.max(m.light, 1e-6));
    type[i] = m.type;
    // The accepted 04B member batch seeds each sprite from the pack fingerprint (Stage 01 used id+1801 only
    // where no fingerprint existed).
    seed[i] = m.seed;
    m.Y.toArray(normal, i * 3);
    m.X.toArray(major, i * 3);
    axisRatio[i] = m.type === 0 ? m.axis : m.type === 4 ? 0.5 : 0.1;
    arms[i] = m.arms;
    pitch[i] = m.pitch;
  }
  return {
    count: n,
    catalogCount: 0,
    positions,
    radius,
    absMag,
    type,
    seed,
    normal,
    major,
    axisRatio,
    arms,
    pitch,
    name: () => '',
  };
}

function exactlyOnce(source: string, anchor: string, label: string): void {
  const first = source.indexOf(anchor);
  if (first < 0 || source.indexOf(anchor, first + 1) >= 0) throw new Error(`Survey ${label} boundary`);
}

/**
 * Accepted Stage 01 member batch (development/v18-stage01 fixture `batch`, individual galaxies). The 04B scenic layer and
 * both accepted survey encounters (05B-2B Boötes, 05B-3B Coma) were built on top of these edits, so they come first.
 */
function applyStage01MemberBatch(material: ShaderMaterial): void {
  let vertex = material.vertexShader;
  const replace = (from: string, to: string) => {
    exactlyOnce(vertex, from, 'Stage 01 vertex');
    vertex = vertex.replace(from, () => to);
  };
  replace('float px = uPxPerRad * radius / d;', 'float px = uPxPerRad * radius / max(-mv.z*d/uSkyRadius, 1.0);');
  replace('float pxDraw = max(px, mix(1.0, 3.5, uBoost));', `float pxDraw = sqrt(3.24+px*px);
   float blend = smoothstep(1.5,5.0,px);
   float lum = pow(10.0,-0.4*(absMag+21.0));
   peak = lum*uTierFade*mix(1.4/(pxDraw*pxDraw),gtype<0.5?1.65:1.2,blend);
   if(gindex<0.5)peak*=1.0-cloudWeight;`);
  replace('uniform vec3 uCamPc;', 'uniform float cloudWeight; uniform vec3 uCamPc;');
  replace('vScale = spritePx / pxDraw;', 'vScale = spritePx / (2.0*pxDraw);');
  replace('peak < 0.002', 'peak <= 0.0');
  material.vertexShader = vertex;
  material.uniforms.cloudWeight = { value: 0 };
  let fragment = material.fragmentShader;
  for (const [from, to] of [
    ['col = mix(col, uTint.rgb, vProc);', 'col = mix(col, vColor, small);'],
    ['vec3(0.72, 0.8, 1.0)', 'vec3(0.38,0.65,1.0)'],
    ['vec3(1.0, 0.85, 0.65)', 'vec3(1.0,0.74,0.44)'],
  ] as const) {
    exactlyOnce(fragment, from, 'Stage 01 fragment');
    fragment = fragment.replace(from, () => to);
  }
  material.fragmentShader = fragment;
}

/** Scenic Stage 04B member layer (individual galaxies only), on the accepted Stage 01 member batch. */
export function createSurveyMemberSprites(scene: Scene, maxPointPx: number, rows: readonly SurveyMemberRow[],
  cylindrical: boolean): GalaxySprites {
  const sprites = new GalaxySprites(galaxySourceFromMembers(rows), scene, maxPointPx, 0, cylindrical);
  const material = sprites.points.material as ShaderMaterial;
  const geo = sprites.points.geometry;
  applyStage01MemberBatch(material);
  const setAttr = (key: string, fn: (r: SurveyMemberRow) => number | number[], size: number) => {
    const data = rows.flatMap(r => {
      const v = fn(r);
      return typeof v === 'number' ? [v] : v;
    });
    geo.setAttribute(key, new BufferAttribute(new Float32Array(data), size));
  };
  setAttr('tone', r => r.rgb.toArray(), 3);
  setAttr('env', r => [r.env], 1);
  setAttr('shine', r => [r.light], 1);
  setAttr('axisRatio', r => [r.type === 0 ? r.axis : r.type === 4 ? 0.5 : 0.1], 1);

  const lod = material.vertexShader.indexOf('float ratio = d / radius;');
  const pxDraw = material.vertexShader.indexOf('float pxDraw =');
  const spritePx = material.vertexShader.indexOf('float spritePx =');
  if (lod < 0 || pxDraw < lod || spritePx < pxDraw) throw new Error('Survey vertex shader boundaries');

  let vertex = material.vertexShader;
  vertex = vertex.slice(0, vertex.indexOf('float px = uPxPerRad'))
    + `float span = max(-mv.z*d/uSkyRadius, 1.0);
  float px = uPxPerRad*radius*uGrow/span;
  ` + vertex.slice(lod, pxDraw) + `
  float glow = shine*mix(1.0, env, uEnv)*pow(uRef/max(d, uNear), uFall);
  float dot0 = uDot*clamp(pow(glow, 0.2), 0.8, 2.0);
  float pxDraw = sqrt(dot0*dot0 + px*px);
  float blend = smoothstep(1.5, 5.0, px);
  float core = uGain*glow*uDot*uDot/(pxDraw*pxDraw);
  peak = uTierFade*mix(core/(1.0 + core/1.15), uDisc*pow(shine, 0.3)*(gtype<0.5?1.25:1.0), blend);
  ` + vertex.slice(spritePx);

  const tint = vertex.lastIndexOf('vProc = gindex');
  if (tint < 0) throw new Error('Survey tint boundary');
  vertex = vertex.slice(0, tint) + 'vColor = mix(vec3(.95, .91, .89), tone, uTone); ' + vertex.slice(tint);
  vertex = vertex.replace('uniform vec3 uCamPc;', `attribute vec3 tone; attribute float env; attribute float shine;
  uniform float uGrow, uEnv, uRef, uFall, uNear, uDot, uGain, uDisc, uTone; uniform vec3 uCamPc;`);

  let fragment = material.fragmentShader;
  const was = 'col = mix(col, vColor, small);';
  if (!fragment.includes(was)) throw new Error('Survey fragment boundary');
  fragment = fragment.replace(was, 'col = mix(mix(col, col*vColor*1.12, 0.8), vColor, small);');
  const rim = 'smoothstep(0.85, 1.0, length(gl_PointCoord * 2.0 - 1.0))';
  if (!fragment.includes(rim)) throw new Error('Survey rim boundary');
  fragment = fragment.replace(rim, 'smoothstep(mix(0.12, 0.85, small), 1.0, length(gl_PointCoord * 2.0 - 1.0))');

  material.vertexShader = vertex;
  material.fragmentShader = fragment;
  for (const [key, value] of Object.entries({
    uGrow: 1, uEnv: 0, uRef: 1e8, uFall: 1, uNear: 3e6, uDot: 1.9, uGain: 1, uDisc: 0.95, uTone: 1,
  })) material.uniforms[key] = { value };

  return sprites;
}

type SurveyDisplayStyle = { readonly grow: number; readonly env: number; readonly ref: number; readonly fall: number;
  readonly near: number; readonly gain: number; readonly dot: number; readonly disc: number; readonly tone: number };

function applySurveyStyle(material: ShaderMaterial, viewportHeight: number, style: SurveyDisplayStyle): void {
  const u = material.uniforms;
  u.uGrow.value = style.grow;
  u.uEnv.value = style.env;
  u.uRef.value = style.ref * 1e6;
  u.uFall.value = style.fall;
  u.uNear.value = style.near * 1e6;
  u.uDot.value = style.dot * Math.max(0.74, viewportHeight / 1080);
  u.uDisc.value = style.disc;
  u.uGain.value = style.gain;
  u.uTone.value = style.tone;
}

export function applyBootesSurveyStyle(material: ShaderMaterial, viewportHeight: number): void {
  applySurveyStyle(material, viewportHeight, BOOTES_SURVEY_STYLE);
}

export function applyComaSurveyStyle(material: ShaderMaterial, viewportHeight: number): void {
  applySurveyStyle(material, viewportHeight, COMA_SURVEY_STYLE);
}