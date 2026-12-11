import { AddEquation, BackSide, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SphereGeometry, Vector3,
  ZeroFactor, type IUniform } from 'three';
import type { ReachV17Stage3Scene } from './ReachV17Stage3';
import { grainTexture, traceVertex } from './ReachV17Stage2Layers';
import { common, DEG, main, tau, vec } from './ReachV17Trace';

type FrameUniforms = Record<'basis' | 'center' | 'pxPerRad' | 'skyRadius' | 'opacity', IUniform>;

/** Local direction for a position angle and a tilt toward Earth, under a scene's roll. */
export function skyDirection(angle: number, toward: number, roll: number): Vector3 {
  const a = (angle - roll) * DEG, t = toward * DEG;
  return new Vector3(Math.sin(-a) * Math.cos(t), Math.cos(a) * Math.cos(t), Math.sin(t));
}

// ------------------------------------------------------------------------------------------------ HH 211
/**
 * Axis and wiggle from Lee et al. 2010: position angles 116.1 and 297.1 degrees, wavelength 1,530 au and a
 * half-opening of 0.0094, the same on both sides. The near lobe tilts 11.6 degrees toward Earth (JWST). Knots are
 * about 750 au apart and move outward near 115 km/s (2016), about 2,400 au a century.
 */
export const HH211 = { unit: 15000, near: skyDirection(116.1, 11.6, 26.6), far: skyDirection(297.1, -11.6, 26.6),
  spacing: 750 / 15000, wiggle: .0094, wave: 1530 / 15000, years: 100, speed: 115 * .2108 / 15000 };
const hhShader = common + `
const vec3 NEAR = ${vec(HH211.near)};
const vec3 FAR = ${vec(HH211.far)};
const vec3 UP = ${vec(new Vector3(0, 1, 0))};
const float SHIFT = ${(HH211.speed * HH211.years).toFixed(5)};
// Advance of the large bow shocks, in demonstration progress. Equal to 'clock' on the accepted timeline; kept
// separate so a Stage 04B-1 observation can bring the shocks to rest while the knots keep flowing.
uniform float shock;
// A curved shock: its nose leads at 'at' and its wings sweep back. Returns light at this point.
float bow(float a, float rad, float at, float curve, float span, float thick, float tear) {
  float behind = at - a - curve * rad * rad + tear;
  if (behind < -3.0 * thick || behind > 14.0 * thick) return 0.0;
  float sheet = behind < 0.0 ? exp(-behind * behind / (thick * thick)) : 0.86 * exp(-behind / (thick * 1.3)) + 0.14 * exp(-behind / (thick * 5.0));
  return sheet * (1.0 - smoothstep(0.45 * span, span, rad));
}
// One jet where this ray passes it: light in rgb, distance in w. A jet is so thin that a closed form is exact enough,
// and it cannot show steps.
vec4 jetAt(vec3 eye, vec3 ray, vec3 axis, float lobe) {
  float b = dot(ray, axis), s = max(1.0 - b * b, 0.02);
  float t = max(0.0, (b * dot(eye, axis) - dot(eye, ray)) / s);
  vec3 p = eye + ray * t;
  float a = dot(p, axis);
  if (a < 0.0 || a > 1.0) return vec4(0.0, 0.0, 0.0, 1e5);
  vec3 side = p - axis * a - UP * a * ${HH211.wiggle} * 1.6 * cos((a - clock * SHIFT) * ${(tau / HH211.wave).toFixed(3)} + 2.7);
  vec3 across = normalize(cross(axis, ray));
  float miss = abs(dot(side, across)), pixel = t / pxPerRad;
  float w = max(0.0036 + 0.0105 * a, 0.8 * pixel);
  if (miss > 7.0 * w) return vec4(0.0, 0.0, 0.0, 1e5);
  vec3 q = vec3((a - clock * SHIFT) * 34.0, dot(side, across) * 70.0, lobe * 9.0 + 3.0);
  float torn = layered(q, pixel * 70.0, 4);
  // Knots are unevenly spaced and unequal. Each has a bright curved head and a fading tail.
  float at = (a + miss * miss * 3.0 / (0.25 + a) - clock * SHIFT) / ${HH211.spacing.toFixed(4)} + lobe * 5.0;
  at += 0.85 * noise(vec3(at * 0.43, lobe * 3.0, 5.0)) + 0.12 * torn;
  float f = fract(at), id = floor(at);
  float pick = fract(sin(id * 12.9898 + lobe * 4.1) * 43758.5453);
  float head = f < 0.80 ? pow(f / 0.80, 2.6) : pow((1.0 - f) / 0.20, 1.4);
  float bright = (0.10 + 1.6 * pick * pick) * head;
  float fat = w * (0.75 + 0.45 * pick);
  float core = exp(-miss * miss / (fat * fat)) * (0.20 + 1.25 * bright) + 0.030 * exp(-miss * miss / (9.0 * w * w));
  float run = smoothstep(0.010, 0.05, a) * (1.0 - smoothstep(0.50, 0.95, a));
  vec3 hue = mix(vec3(0.50, 0.78, 1.0), vec3(1.0, 0.84, 0.66), clamp(0.15 + bright, 0.0, 1.0));
  return vec4(hue * core * run * max(0.15, 1.0 + 2.6 * torn) * 0.60 / sqrt(s), t);
}
void trace(vec3 eye, vec3 ray) {
  float near, far;
  if (!within(eye, ray, 1.55, near, far)) return;
  vec4 jet0 = jetAt(eye, ray, NEAR, 1.0), jet1 = jetAt(eye, ray, FAR, 0.0);
  float t = near + 0.02 * dither();
  for (int i = 0; i < 150; i++) {
    if (t > far || open < 0.02) break;
    if (t > jet0.w) { light += open * jet0.rgb; jet0.w = 1e6; }
    if (t > jet1.w) { light += open * jet1.rgb; jet1.w = 1e6; }
    vec3 p = eye + ray * t;
    bool nearSide = dot(p, NEAR - FAR) > 0.0;
    vec3 axis = nearSide ? NEAR : FAR;
    float a = dot(p, axis);
    float r = length(p);
    // The source circles its partner, so both jets bend the same way at the same distance.
    vec3 side = p - axis * a;
    float phase = (a - clock * SHIFT) * ${(tau / HH211.wave).toFixed(3)} + 2.7;
    side -= UP * a * ${HH211.wiggle} * 1.6 * cos(phase);
    float rad = length(side);
    // Nothing shines outside a cone around the jets, or beyond the dark core.
    float wall = 0.030 + 0.27 * sqrt(max(a, 0.0)) * (1.0 - 0.25 * a);
    float room = min(max(rad - wall - 0.05, a - 1.22), r - 0.60);
    float dt = room > 0.0 ? max(room * 0.8, 0.016) : 0.0085 + 0.016 * (1.0 - smoothstep(0.30, 0.36, a)) + 0.004 * t;
    if (room < 0.02) {
      float pixel = t / pxPerRad;
      vec3 q = vec3(a * 7.0 - clock * SHIFT * 5.0, side.yz * 11.0 + side.x * 5.0 + (nearSide ? 3.0 : 17.0));
      float puff = layered(q, pixel * 11.0, 4);
      float torn = layered(q * vec3(1.6, 2.2, 2.2) + 9.0, pixel * 24.0, 4);
      vec3 glow = vec3(0.0);
      // Larger shocks where fast gas catches slower gas, then the ends of both jets.
      float tear = 0.050 * puff + 0.030 * torn, light0 = 0.0, light1 = 0.0;
      float drift = shock * SHIFT * 0.45;
      if (nearSide) {
        light0 = bow(a, rad, 0.46 + drift, 6.5, 0.11, 0.012, tear * 0.5) * 0.8;
        light1 = bow(a, rad, 0.74 + drift, 4.2, 0.17, 0.016, tear) + 1.25 * bow(a, length(side - UP * 0.045), 0.93 + drift, 3.2, 0.23, 0.019, tear * 1.2)
          + 0.75 * bow(a, length(side + UP * 0.07), 0.86 + drift, 3.6, 0.17, 0.016, tear * 1.3);
      } else {
        light0 = bow(a, rad, 0.40 + drift, 7.0, 0.10, 0.012, tear * 0.5) * 0.7;
        light1 = 0.95 * bow(a, rad, 0.66 + drift, 4.4, 0.17, 0.016, tear) + 1.1 * bow(a, length(side + UP * 0.03), 0.95 + drift, 3.0, 0.22, 0.019, tear * 1.2);
      }
      float strand = max(0.0, 0.34 + 3.6 * torn + 0.9 * puff);
      vec3 rim = mix(vec3(1.0, 0.42, 0.40), vec3(0.58, 0.82, 1.0), clamp(0.55 + 2.2 * puff - rad * 2.4, 0.0, 1.0));
      glow += (light0 + light1) * strand * rim * 7.0;
      // Faint light along the walls of the swept-out cavity.
      float shell = (rad - wall * 0.72) / (0.018 + 0.05 * a);
      glow += vec3(0.95, 0.46, 0.22) * exp(-shell * shell) * max(0.0, 0.25 + 1.5 * puff) * smoothstep(0.02, 0.16, a) * (1.0 - smoothstep(0.45, 1.0, a)) * 0.62;
      // The dark core is flattened across the jets and opaque at the centre. Its cavity is thinner.
      float flat0 = length(vec2(a * 1.75, rad));
      float clear = smoothstep(0.35, 1.1, rad / max(wall * 0.72, 0.01));
      float soil = (0.16 * pow(max(flat0, 0.030), -1.55) * (1.0 - smoothstep(0.34, 0.60, r))) * (1.0 + 1.5 * puff + 1.2 * torn) * mix(0.10, 1.0, clear)
        + 26.0 * (1.0 - smoothstep(0.030, 0.055, flat0));
      soil = max(soil, 0.0);
      // Dust reddens what shines through it and glows a little itself.
      vec3 ember = vec3(0.060, 0.024, 0.010) * (0.35 + 0.65 * smoothstep(0.05, 0.4, r)) + vec3(0.50, 0.20, 0.06) * exp(-flat0 / 0.045) * 0.10;
      float through = exp(-soil * dt);
      light += open * (glow * dt + ember * (1.0 - through));
      open *= through;
    }
    t += dt;
  }
  if (jet0.w < 1e5) light += open * jet0.rgb;
  if (jet1.w < 1e5) light += open * jet1.rgb;
}` + main;

// ------------------------------------------------------------------------------------------------ SS 433 and W50
/**
 * Jets at 0.26 of light speed swing every 162.375 days on a cone 20 degrees wide about an axis tilted 78 degrees to our
 * sightline (Blundell and Bowler, Cherepashchuk et al.). X-rays reappear about 25 pc out, and the jets end near 100 pc
 * (H.E.S.S. 2024). W50's round part has a radius near 45 pc, with tips 121 pc east and 86 pc west (Goodall et al. 2011).
 */
export const SS433 = { axis: skyDirection(98.2, 12, 8.2), cone: 20, turns: 3, wave: .26 * 162.375 / 365.25 * .306601,
  shock: 25, end: 100, shell: 45, east: 121, west: 86 };
/** Parsecs in one scene unit. The view widens from the corkscrew to the whole remnant. */
export function ss433Span(progress: number): number {
  const ease = (a: number, b: number) => { const t = Math.max(0, Math.min(1, (progress - a) / (b - a))); return t * t * t * (t * (6 * t - 15) + 10); };
  return .070 * Math.exp(Math.log(1.6) * ease(.0, .40) + Math.log(1080) * ease(.40, .66));
}
const ssAxis = SS433.axis, ssSide = new Vector3(0, 1, 0).addScaledVector(ssAxis, -ssAxis.y).normalize();
const ssShader = common + `
uniform float span;
const vec3 AXIS = ${vec(ssAxis)};
const vec3 SIDE = ${vec(ssSide)};
const vec3 DEEP = ${vec(new Vector3().crossVectors(ssAxis, ssSide))};
const float WAVE = ${SS433.wave.toFixed(6)};
const float CONE = ${(SS433.cone * DEG).toFixed(6)};
void trace(vec3 eye, vec3 ray) {
  float near, far;
  // Corkscrew. Every blob flies straight out, and the pattern they trace turns.
  float corkscrew = 1.0 - smoothstep(0.35, 3.2, span);
  float reach = min(1.35, 0.118 / span);
  if (corkscrew > 0.0 && within(eye, ray, reach, near, far)) {
    float t = near + 0.004 * dither();
    for (int i = 0; i < 230; i++) {
      if (t > far) break;
      vec3 p = eye + ray * t;
      float r = length(p), away = r * span, s = dot(p, AXIS), lobe = s < 0.0 ? -1.0 : 1.0;
      float turns = away / WAVE - clock * ${SS433.turns.toFixed(1)};
      float angle = -6.2831853 * turns;
      vec3 jet = lobe * (AXIS * cos(CONE) + sin(CONE) * (SIDE * cos(angle) + DEEP * sin(angle)));
      float miss = length(p - jet * max(0.0, dot(p, jet)));
      float width = 0.0016 / span + 0.030 * r;
      // The strand lies at a steep pitch, so the distance to it is shorter than the miss.
      float gap = (miss - 3.0 * width) * 0.50;
      float dt = max(min(gap * 0.7, 0.09 * WAVE / span), width * 0.27);
      if (gap < 0.0) {
        float blob = fract(turns * 9.0), id = floor(turns * 9.0);
        float strong = 0.4 + 0.9 * fract(sin(id * 78.233 + lobe) * 43758.5453);
        float bead = 0.34 + 1.5 * strong * exp(-18.0 * (blob - 0.5) * (blob - 0.5));
        float ragged = max(0.2, 1.0 + 2.4 * layered(p * (0.36 / width) + vec3(0.0, 0.0, 7.0 * turns), t / pxPerRad * 0.36 / width, 3));
        float glow = exp(-miss * miss / (width * width)) * bead * ragged;
        glow *= exp(-away / 0.052) * (1.0 - smoothstep(0.085, 0.118, away)) * smoothstep(0.0, 0.0022, away);
        vec3 hue = mix(vec3(0.46, 0.74, 1.0), vec3(1.0, 0.52, 0.30), smoothstep(0.012, 0.085, away));
        light += corkscrew * open * hue * glow * min(dt, 2.0 * width) / width * 0.62;
      }
      t += dt;
    }
  }
  // The remnant and the far shocks.
  float remnant = smoothstep(6.0, 64.0, span);
  if (remnant > 0.0 && within(eye, ray, 128.0 / span, near, far)) {
    float t = near, step0 = max(1.5 / span, (far - near) / 100.0);
    t += step0 * dither();
    for (int i = 0; i < 100; i++) {
      if (t > far) break;
      vec3 p = (eye + ray * t) * span;
      float s = dot(p, AXIS), a = abs(s), rad = length(p - AXIS * s), r = length(p);
      float tip = s > 0.0 ? ${SS433.east}.0 : ${SS433.west}.0;
      // A round shell with an ear drawn out along each jet.
      float ear = 25.0 * sqrt(max(0.0, 1.0 - pow(a / tip, 2.6))) + 3.0;
      float ball0 = r - ${SS433.shell}.0, horn = max(rad - ear, a - tip);
      float h = max(9.0 - abs(ball0 - horn), 0.0) / 9.0;
      float skin = min(ball0, horn) - h * h * 2.25;
      vec3 glow = vec3(0.0);
      if (skin < 6.0) {
        float pixel = t / pxPerRad * span;
        vec3 q = p * 0.060 + vec3(4.0, 9.0, 1.0);
        vec3 warp = vec3(noise(q * 1.3), noise(q * 1.3 + 7.0), noise(q * 1.3 + 13.0));
        float wrinkle = layered(q * 1.7 + warp * 1.4, pixel * 0.10, 5);
        float ridge = 1.0 - abs(2.0 * layered(q * 2.9 + warp * 2.2 + 21.0, pixel * 0.18, 4)) * 3.4;
        float sheet = skin + 6.0 * wrinkle;
        float shell = exp(-sheet * sheet / (sheet > 0.0 ? 2.5 : 11.0));
        float thread = pow(max(0.0, ridge), 5.0);
        glow += mix(vec3(0.10, 0.34, 0.26), vec3(0.60, 0.20, 0.15), smoothstep(-0.1, 0.22, wrinkle + 0.05 * warp.x)) * shell * (0.16 + 1.35 * thread) * 0.085;
        glow += vec3(0.013, 0.020, 0.037) * smoothstep(2.0, -14.0, skin) * max(0.0, 0.5 + 2.5 * wrinkle) * 0.14;
      }
      // The jets light up again in X-rays, as narrow lances with bright knots.
      float lance = 1.5 + 0.050 * a;
      if (rad < 4.0 * lance && a > 20.0 && a < 112.0) {
        float lean = s > 0.0 ? 1.0 : 2.0;
        float knots = 0.30 + 2.5 * exp(-pow((a - 29.0) / 3.6, 2.0)) + 1.25 * exp(-pow((a - 43.0 - 3.0 * lean) / 5.5, 2.0)) + 0.9 * exp(-pow((a - 64.0 + 4.0 * lean) / 6.5, 2.0));
        float ragged = max(0.0, 0.55 + 4.6 * layered(vec3(a * 0.12, (p - AXIS * s).yz * 0.42) + lean, t / pxPerRad * span * 0.42, 4));
        glow += mix(vec3(0.62, 0.80, 1.0), vec3(0.55, 0.36, 0.95), smoothstep(30.0, 85.0, a)) * exp(-rad * rad / (lance * lance)) * knots * ragged
          * smoothstep(21.0, 26.5, a) * (1.0 - smoothstep(0.70 * tip, 0.97 * tip, a)) * 0.115;
      }
      light += remnant * glow * step0 * span;
      t += step0;
    }
  }
  // The pair and its hot disc are far below one pixel at every stage.
  float size = 0.0009 / span;
  light += vec3(0.72, 0.84, 1.0) * glare(eye, ray, vec3(0.0), max(size, 0.0035)) * mix(1.3, 0.55, smoothstep(0.3, 20.0, span));
}` + main;

// ------------------------------------------------------------------------------------------------ Epsilon Aurigae
/**
 * Angles from Kloppenborg et al. 2015, in units of 10 milliarcseconds: star radius 1.11, star to disc about 28, opaque
 * half-height about 0.75 and a characteristic radius near 6. An edge near 6 also gives the observed
 * eclipse length of almost two years. The orbit is inclined 88.9 degrees, so the disc covers the southern
 * half of the star. It moves toward position angle 297 degrees, about 7 a year.
 */
export const EPSAUR = { star: new Vector3(0, 0, -2.7), starRadius: .111, height: .075, radius: .58, drop: -.052, years: 3.9, speed: .72, middle: .42, gap: .25 };
export const epsAurDisc = (progress: number, out = new Vector3()) =>
  out.set(EPSAUR.speed * EPSAUR.years * (progress - EPSAUR.middle), EPSAUR.drop, 0);
/** Share of the star the disc leaves clear, seen from Earth's direction. */
export function epsAurBared(progress: number): number {
  const edge = Math.abs(EPSAUR.speed * EPSAUR.years * (progress - EPSAUR.middle)) - EPSAUR.radius;
  const t = Math.max(0, Math.min(1, (edge + EPSAUR.starRadius) / (2 * EPSAUR.starRadius)));
  return .46 + .54 * t * t * (3 - 2 * t);
}
const epsPole = new Vector3(Math.sin(1.6 * DEG), Math.cos(1.6 * DEG), Math.sin(1.3 * DEG)).normalize();
const epsShader = common + `
uniform vec3 disc;
uniform float bared; // share of the star not covered by the disc
const vec3 STAR = ${vec(EPSAUR.star)};
const float STAR_R = ${EPSAUR.starRadius};
const vec3 POLE = ${vec(epsPole)};
// Dust in the disc. It thins and flares outward, and stops at a ragged edge.
float dust(vec3 p, float footprint, out float r, out float h) {
  h = dot(p, POLE);
  vec3 flat0 = p - POLE * h;
  r = length(flat0);
  float angle = atan(flat0.z, flat0.x);
  // Turn with the inner part faster, as orbits do.
  float turn = angle + clock * 0.55 / pow(max(r, 0.2), 1.5);
  vec3 q = vec3(cos(turn), sin(turn), 0.0) * r;
  float band = layered(vec3(r * 24.0, q.xy * 1.6 + 5.0), footprint * 24.0, 4);
  float fine = layered(vec3(q.xy * 8.0, h * 46.0), footprint * 20.0, 5);
  float tall = ${(EPSAUR.height * .52).toFixed(4)} * (0.45 + 0.85 * pow(r, 1.15)) * (1.0 + 0.8 * fine);
  float rim = 1.0 - smoothstep(${(EPSAUR.radius - .10).toFixed(3)}, ${(EPSAUR.radius + .12).toFixed(3)}, r + 0.16 * fine);
  float hole = smoothstep(${(EPSAUR.gap - .08).toFixed(3)}, ${(EPSAUR.gap + .05).toFixed(3)}, r + 0.06 * fine);
  float z = h / tall;
  z *= z;
  // Nearly flat inside, with a sharp upper and lower edge.
  return exp(-0.12 * z * z) * rim * mix(0.004, 1.0, hole) * max(0.12, 1.0 + 2.0 * band + 1.2 * fine) * 62.0 / (0.35 + r);
}
void trace(vec3 eye, vec3 ray) {
  vec3 normal; float share;
  float starAt = ball(eye, ray, STAR, STAR_R, normal, share);
  float facing = max(0.0, -dot(normal, ray));
  // Slow, broad convection cells on a supergiant.
  float cells = layered(normal * 3.4 + vec3(0.0, 0.0, clock * 0.8), starAt / pxPerRad / STAR_R * 3.4, 4);
  vec3 photosphere = vec3(1.0, 0.90, 0.74) * (0.42 + 0.58 * sqrt(facing)) * (1.0 + 0.45 * cells) * 2.5;
  vec4 star = vec4(photosphere * share + vec3(1.0, 0.86, 0.66) * (0.45 * glare(eye, ray, STAR, STAR_R) + 0.20 * glare(eye, ray, STAR, STAR_R * 3.2)) * bared * (1.0 - share), share);
  bool starDone = false;
  // The hidden star is a hot dwarf, about four times the Sun's width.
  vec3 toHidden = disc - eye;
  float hiddenAt = dot(toHidden, ray);
  bool hiddenDone = hiddenAt <= 0.0;
  vec4 hidden = vec4(vec3(0.60, 0.78, 1.0) * (glare(eye, ray, disc, 0.0032) * 1.9 + 0.16 * glare(eye, ray, disc, 0.018)), 0.0);
  float near, far;
  if (within(eye - disc, ray, 0.86, near, far)) {
    // Only the slab around the disc needs fine steps.
    vec3 from = eye - disc;
    float rise = dot(ray, POLE), at = dot(from, POLE);
    float slab = 0.24;
    if (abs(rise) > 1e-4) {
      float p = (-slab - at) / rise, q = (slab - at) / rise;
      near = max(near, min(p, q)); far = min(far, max(p, q));
    } else if (abs(at) > slab) far = near - 1.0;
    float span0 = far - near;
    float t = near;
    float jitter = dither();
    vec3 starDir = normalize(STAR - disc);
    for (int i = 0; i < 130; i++) {
      if (t >= far || open < 0.01) break;
      if (!starDone && t > starAt) { cover(star); starDone = true; }
      if (!hiddenDone && t > hiddenAt) { cover(hidden); hiddenDone = true; }
      vec3 p = from + ray * t;
      float height = abs(dot(p, POLE));
      float dt = clamp(0.006 + 0.22 * max(0.0, height - 0.07), 0.006, 0.05);
      dt = max(dt, span0 / 260.0);
      if (i == 0) dt *= 0.3 + 0.7 * jitter;
      float r, h, density = dust(p, t / pxPerRad, r, h);
      if (density > 0.02) {
        // Light from the visible star skims the disc. One side is warm and the far side is cold and dark.
        float around = dot(normalize(p + 1e-4), starDir);
        float day = smoothstep(-0.25, 0.95, around) * smoothstep(0.22, 0.62, r);
        float lift = smoothstep(0.010, 0.075, abs(h));
        float forward = pow(max(0.0, dot(ray, normalize(STAR - disc - p))), 60.0);
        vec3 lit = vec3(1.0, 0.78, 0.55) * (0.010 + 0.42 * day + 0.035 * lift) * (0.45 + 0.55 * lift);
        lit += vec3(1.0, 0.80, 0.58) * forward * 0.40 * lift * bared;
        // The hidden star lights the walls of the gap.
        lit += vec3(0.42, 0.60, 1.0) * 0.030 / (0.03 + r * r) * exp(-max(0.0, r - ${EPSAUR.gap}) / 0.10) * (0.4 + 0.6 * lift);
        lit += vec3(0.30, 0.055, 0.012) * 0.12 * day;
        float through = exp(-density * dt);
        light += open * lit * 0.36 * (1.0 - through);
        open *= through;
      }
      t += dt;
    }
  }
  if (!hiddenDone) cover(hidden);
  if (!starDone) cover(star);
}` + main;

// ------------------------------------------------------------------------------------------------ Scene assembly
const shaders: Record<ReachV17Stage3Scene, { fragment: string; radius: number; uniforms(): Record<string, IUniform> }> = {
  hh211: { fragment: hhShader, radius: 1.56, uniforms: () => ({ shock: { value: 0 } }) },
  ss433: { fragment: ssShader, radius: 4.6, uniforms: () => ({ span: { value: 1 } }) },
  epsaur: { fragment: epsShader, radius: 4.7, uniforms: () => ({ disc: { value: new Vector3() }, bared: { value: 1 } }) },
};
export function makeReachV17Stage3Materials(id: ReachV17Stage3Scene, shared: FrameUniforms): ShaderMaterial[] {
  const { fragment, uniforms } = shaders[id], grain = grainTexture();
  const material = new ShaderMaterial({
    vertexShader: traceVertex, fragmentShader: fragment,
    uniforms: { ...shared, ...uniforms(), grain: { value: grain }, clock: { value: 0 } },
    side: BackSide, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
    blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  material.addEventListener('dispose', () => grain.dispose());
  return [material];
}
export function makeReachV17Stage3Meshes(id: ReachV17Stage3Scene, materials: readonly ShaderMaterial[]): Mesh[] {
  const sphere = new SphereGeometry(shaders[id].radius, 48, 32);
  // Unused attributes would select a different program from the one prepared during cruise.
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const mesh = new Mesh(sphere, materials[0]);
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return [mesh];
}
/** Everything that moves is a function of progress, so every display and every restart agree. */
export function updateReachV17Stage3Materials(id: ReachV17Stage3Scene, [{ uniforms }]: readonly ShaderMaterial[], progress: number): void {
  uniforms.clock.value = progress;
  if (id === 'hh211') uniforms.shock.value = progress;
  if (id === 'ss433') uniforms.span.value = ss433Span(progress);
  if (id === 'epsaur') { epsAurDisc(progress, uniforms.disc.value as Vector3); uniforms.bared.value = epsAurBared(progress); }
}
