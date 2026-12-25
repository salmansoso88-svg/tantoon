// Tantoon's bee, live in 3D. One small transparent canvas, one skeleton, shell fur, no external requests.
//   const bee = await createBee(host); bee.play('wave'); bee.look(x, y); bee.reach(x, y); bee.talk(.6) ...
// The bee fills the host box the way www/img/bee/wave.webp would (object-fit: contain, feet on the bottom edge); the canvas itself is
// larger than the box so that raised arms, wings and jumps are never cut off. It ignores the pointer.
import * as T from '../vendor/three.bee.js';

const { Vector3: V3, Quaternion: Q4, Matrix4: M4 } = T;
const VIEW_W = 1.875, VIEW_H = 2.43, PAD_X = .46, PAD_TOP = .52, PAD_BOTTOM = .13;               // reference picture and safety margins, in bee units (the bee is 2.4 tall)
const QUALITY = { low: { shells: 8, dpr: 1.25 }, mid: { shells: 14, dpr: 1.75 }, high: { shells: 24, dpr: 2 } };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const FACE = ['smile', 'mouth_open', 'mouth_o', 'mouth_wide', 'sad', 'brow_up', 'brow_sad', 'blink_L', 'blink_R', 'squint_happy'], FI = Object.fromEntries(FACE.map((n, i) => [n, i]));

// ------------------------------------------------------------------------------------------------ shaders
const LIGHT = /* glsl */`
const vec3 KEY = vec3(-.482, .610, .628), FILL = vec3(.80, .12, .59);
vec3 ambient(vec3 n) { return mix(vec3(.70, .60, .50), vec3(.80, .81, .83), smoothstep(-.9, .9, n.y)); }
// a painted studio: bright ceiling, large window up left, warm floor
vec3 studio(vec3 r, float rough) {
  float s = .02 + rough * .55; vec3 c = mix(vec3(.46, .40, .34), vec3(.90, .93, .97), smoothstep(-.35 - s, .55 + s, r.y)); c *= mix(1., .72, smoothstep(.2, -.9, r.z));
  vec3 q = r - KEY * dot(r, KEY); float d = dot(r, KEY); vec3 u = normalize(cross(vec3(0., 1., 0.), KEY)), v = cross(KEY, u); vec2 w = abs(vec2(dot(q, u), dot(q, v)));
  float win = (1. - smoothstep(.27 - s * .5, .27 + s, w.x)) * (1. - smoothstep(.34 - s * .5, .34 + s, w.y)) * step(0., d); c += vec3(1., .98, .94) * win * mix(2.4, .35, clamp(rough * 1.6, 0., 1.));
  float st = (1. - smoothstep(.10, .16 + s, abs(dot(r, vec3(.94, .1, -.32)) - .80))) * .55; return c + st * (1. - rough); }
float ggx(vec3 n, vec3 v, vec3 l, float rough) { vec3 h = normalize(v + l); float a = rough * rough, a2 = a * a, nh = clamp(dot(n, h), 0., 1.), nl = clamp(dot(n, l), 0., 1.), d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.1416 * d * d) * nl * .25 / max(mix(.35, 1., nl), .1); }
float fres(vec3 n, vec3 v, float f0) { float f = 1. - clamp(dot(n, v), 0., 1.); f *= f; return f0 + (1. - f0) * f * f * (1. - .0); }`;

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
#ifndef EYE
attribute vec4 _x;
#endif
varying vec3 vN, vP, vRest, vRN; varying vec4 vC, vX; varying vec2 vT;
#ifdef FUR
attribute vec3 _comb; uniform float uShells, uLen; uniform vec3 uSway; varying float vH, vL; varying vec3 vS;
#endif
#ifdef LID
uniform vec3 uEyeC[2], uEyeR; uniform float uYaw;
#endif
#ifdef WING
uniform vec3 uRoot[2]; uniform float uBlur; varying float vGhost;
#endif
void main() {
  #ifdef EYE
  vec4 _x = vec4(0.);
  #endif
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  objectNormal = normalize(objectNormal); vec3 nObj = objectNormal;
  #include <begin_vertex>
  #include <morphtarget_vertex>
  vRest = position; vRN = normal; vX = _x; vX.z *= 4.; vT = uv;
  #ifdef USE_COLOR_ALPHA
  vC = color;
  #else
  vC = vec4(1.);
  #endif
  #ifdef LID   // a half closed lid must slide over the eyeball, not cut through it
  { float id = _x.w * 4.; bool right = abs(id - 2.) < .5 || id > 3.5; vec3 c = right ? uEyeC[1] : uEyeC[0]; float a = right ? -uYaw : uYaw, ca = cos(a), sa = sin(a); vec3 q = transformed - c; q = vec3(ca * q.x - sa * q.z, q.y, sa * q.x + ca * q.z) / uEyeR;
    float l = length(q), lim = id > 2.5 ? 1.052 : 1.034; if (l < lim) { q *= lim / l * 1.0; q *= uEyeR; transformed = c + vec3(ca * q.x + sa * q.z, q.y, -sa * q.x + ca * q.z); } }
  #endif
  #ifdef FUR
  { float h = (float(gl_InstanceID) + 1.) / uShells, l = length(_comb), len = _x.x * uLen; vH = h; vL = _x.x; transformed += len * (nObj * (h - .36 * l * h * h) + _comb * h * h * .95 + uSway * h * h); objectTangentHack }
  #endif
  #ifdef WING
  { float s = sign(position.x), g = float(gl_InstanceID); vec3 r = uv.y < .725 ? uRoot[0] : uRoot[1]; r.x *= s; float a = -uBlur * g * s, ca = cos(a), sa = sin(a); vec2 q = transformed.xy - r.xy; transformed.xy = r.xy + vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y); vGhost = g; }
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vN = normalize(normalMatrix * objectNormal);
  #ifdef FUR
  { vec4 t = vec4(nObj * .55 + _comb, 0.); mat4 sm = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW; vS = normalMatrix * (sm * t).xyz; }
  #endif
  #include <project_vertex>
  vP = mvPosition.xyz;
}`.replace('objectTangentHack', '');

const FRAG = /* glsl */`
#include <common>
varying vec3 vN, vP, vRest, vRN; varying vec4 vC, vX; varying vec2 vT; uniform sampler2D uNoise, uClump; uniform float uTile, uOpacity;
#ifdef BODY
uniform vec2 uStripe[3]; uniform float uBow;
vec3 bodyColour(vec3 p, float j) { float y = p.y - uBow * (p.x / .40) * (p.x / .40) + j, d = 0.; for (int i = 0; i < 3; i++) d = max(d, smoothstep(-.005, .005, uStripe[i].x - y) * smoothstep(-.005, .005, y - uStripe[i].y)); return mix(vec3(BODY_Y), vec3(BODY_D), d); }
#endif
#ifdef FUR
varying float vH, vL; varying vec3 vS; uniform float uClumpK, uPull, uStretch, uGrad;
#endif
#if defined(EYE) || defined(WING)
uniform sampler2D uMap;
#endif
#ifdef EYE
uniform vec2 uHi, uGaze[2]; uniform vec3 uEyeC[2], uEyeR; uniform mat3 uEyeB[2]; uniform float uYaw, uIris;
#endif
#ifdef WING
varying float vGhost; uniform float uGhosts;
#endif
${LIGHT}
vec3 soft(vec3 alb, vec3 n, vec3 v, float ao, vec3 deep) {   // velvet: wrapped key light whose shadow side turns warm, with a pale sheen, as in the original
  float k = dot(n, KEY), w = smoothstep(-.80, .92, k), f = smoothstep(-.5, 1., dot(n, FILL)), o = mix(.42, 1., ao); vec3 shade = alb * mix(deep, vec3(1.), smoothstep(.10, .80, w * mix(.7, 1., ao)));
  vec3 lit = shade * (ambient(n) * mix(vec3(.80, .62, .48), vec3(1.), ao) * .68 + vec3(1.04, 1.0, .95) * w * w * o * .60 + vec3(1., .98, .95) * f * .10 * o); return lit + SHEEN * mix(.04, 1., smoothstep(.05, .40, dot(alb, vec3(.4, .5, .1)))) * (w * .85 + .10) * o * (.45 + .55 * pow(1. - clamp(dot(n, v), 0., 1.), 2.)); }
void main() {
  vec3 n = normalize(vN), v = normalize(-vP); float ao = vC.a; vec3 col = vC.rgb; float alpha = 1.;
#if defined(FUR)
  vec3 a3 = abs(vRN), p = vRest / uTile, dx = dFdx(p), dy = dFdy(p); vec2 u, gx, gy; float st = uStretch;   // the chart is picked per pixel from the rest normal; strands are longer along the fall of the coat
  if (a3.x > a3.y && a3.x > a3.z) { u = p.zy; gx = dx.zy; gy = dy.zy; } else if (a3.y > a3.z) { u = p.xz; gx = dx.xz; gy = dy.xz; st = mix(1., st, .4); } else { u = p.xy; gx = dx.xy; gy = dy.xy; }
  { float g = max(dot(gx, gx), dot(gy, gy)); g = min(1., uGrad / sqrt(max(g, 1e-9))); gx *= g; gy *= g; }   // strands stay separate on the outline, where the surface turns away
  vec4 c = textureGrad(uClump, u * uClumpK, gx * uClumpK, gy * uClumpK); vec2 off = (c.rg * 2. - 1.) / (CLUMPS * uClumpK); float k = uPull * vH; u += off * k / (1. - k); vec2 e = vec2(1., st);
  vec4 s = textureGrad(uNoise, u * e, gx * e, gy * e); float lim = mix(LMIN, 1., pow(s.g, LPOW)) * mix(.74, 1., c.b), q = vH / lim, th = mix(.02, .86, pow(clamp(q, 0., 1.2), .72)); alpha = smoothstep(th - .13, th + .15, s.r) * (1. - smoothstep(.90, 1.04, q)) * smoothstep(.02, .30, vL);
  if (alpha < .02) discard;
  #ifdef BODY
  col = bodyColour(vRest, (s.b - .5) * .020 + (c.b - .5) * .016);
  #endif
  float occ = mix(1., mix(ROOT, 1.05, smoothstep(.0, .80, vH)), smoothstep(.15, .7, vL)); vec3 t = normalize(vS), h = normalize(KEY + v), n0 = n; n = normalize(n + t * .16 + vec3(c.rg - .5, 0.) * .12 + vec3(s.b - .5, s.g - .5, 0.) * .30);
  float sp = pow(max(1. - pow(dot(t, h), 2.), 0.), 18.) * smoothstep(-.3, .5, dot(n0, KEY)); col *= 1. + (s.b - .5) * VARY + (c.b - .5) * .10; { float tp = smoothstep(.35, 1., vH) * (.35 + .65 * s.b) * smoothstep(-.1, .9, dot(n0, KEY)); col = mix(col, mix(col, vec3(1., .86, .46), .62) , tp * TIP * smoothstep(.10, .35, col.r)); } vec3 lit = soft(col, n, v, ao, DEEP) * occ;
  float rim = pow(1. - clamp(dot(n0, v), 0., 1.), 2.4), tip = smoothstep(.25, 1., vH); lit += (col * .65 + SHEEN * 1.2) * (sp * .34 * tip + rim * tip * (.18 + .34 * smoothstep(-.4, .8, n0.y))) * mix(.4, 1., ao); col = lit;
#elif defined(SKIN)
  #ifdef BODY
  col = bodyColour(vRest, 0.);
  #endif
  float g = vX.y, fz = vX.z; 
  #ifdef HAIRY   // arms, legs, brows, curls: fine strands drawn along the limb
  if (fz > .1) { vec2 q = vT.x + vT.y < 1e-3 ? vec2(vRest.x * 5. + vRest.y * 3., vRest.y * 9. - abs(vRest.x) * 14.) : vec2(vT.x * HAIR_AROUND, vT.y * 5.); q.x += q.y * .12; float s = texture2D(uNoise, q * vec2(1.6, .42)).b, s2 = texture2D(uNoise, q * vec2(3.1, .75) + .37).b; float m = (s + s2 - 1.) * fz; n = normalize(n + vec3(m * .35, m * .2, 0.)); col *= 1. + m * mix(.46, .30, smoothstep(.1, .5, col.r)); }
  #endif
  float furry = smoothstep(.30, .9, vX.x); float grain = texture2D(uNoise, vRest.xy * 6. + vRest.zy * 3.).b - .5; col *= 1. + grain * .05 * (1. - g);
  vec3 lit = soft(col, n, v, ao, DEEP) * mix(1., .72, furry); float rough = mix(.62, .16, g), f = fres(n, v, .035); lit += studio(reflect(-v, n), rough) * f * mix(.25, 1.1, g) * ao * (1. - furry); lit += ggx(n, v, KEY, rough) * mix(.05, .16, g) * ao * (1. - furry);
  float rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.); lit += col * rim * .35 * ao * (1. - furry * .7); col = lit;
#elif defined(PROPS)
  float rough = mix(.92, .22, vX.y), metal = vX.w, kind = vX.z; vec3 nn = n;
  if (kind > .5 && kind < 1.5 || kind > 3.5) {   // canvas and webbing
    float sc = kind > 3.5 ? 8.5 : 11.; vec2 q = vT * sc; float e = 1. / 256.; float h0 = texture2D(uClump, q).a, hx = texture2D(uClump, q + vec2(e * 1.5, 0.)).a, hy = texture2D(uClump, q + vec2(0., e * 1.5)).a; vec3 dpx = dFdx(vP), dpy = dFdy(vP); vec2 du = dFdx(vT), dv = dFdy(vT); vec3 tx = normalize(dpx * dv.y - dpy * du.y + 1e-6), ty = normalize(-dpx * dv.x + dpy * du.x + 1e-6); float fade = 1. - smoothstep(.25, .9, length(fwidth(q)) * 32.); nn = normalize(n - (tx * (hx - h0) + ty * (hy - h0)) * 1.4 * fade); col *= 1. + (h0 - .5) * .30 * fade; col *= .96 + .08 * texture2D(uNoise, vT * 2.).b; }
  else if (kind > 1.5 && kind < 2.5) { vec2 q = vT * 62.; float d = abs(fract(q.x + q.y) - .5) + abs(fract(q.x - q.y) - .5); float fade = 1. - smoothstep(.15, .5, length(fwidth(q))); col *= 1. - .10 * smoothstep(.55, .9, d) * fade; }
  vec3 r = reflect(-v, nn); float f = mix(fres(nn, v, .04), 1., metal); vec3 lit = soft(col, nn, v, ao, DEEP) * (1. - metal); lit += studio(r, rough) * mix(vec3(1.), col * 1.5, metal) * f * mix(.45 + .55 * vX.y, .95, metal) * mix(.35, 1., ao); lit += ggx(nn, v, KEY, max(rough, .2)) * mix(vec3(.12 + .25 * vX.y), col * .8, metal) * ao; col = lit;
#elif defined(EYE)   // the eyes are not round, so the iris slides over the white instead of the whole eye turning under the lids
  float ball = step(vC.r + .15, vC.b); bool right = vRest.x < 0.; float yw = right ? -uYaw : uYaw, cy = cos(yw), sy = sin(yw); vec3 q = vRest - (right ? uEyeC[1] : uEyeC[0]); q = normalize(vec3(cy * q.x - sy * q.z, q.y, sy * q.x + cy * q.z) / uEyeR);
  vec2 gz = right ? uGaze[1] : uGaze[0]; float ga = cos(gz.x), gb = sin(gz.x), gc = cos(gz.y), gd = sin(gz.y); q = vec3(ga * q.x - gb * q.z, q.y, gb * q.x + ga * q.z); q = vec3(q.x, gc * q.y + gd * q.z, -gd * q.y + gc * q.z); q = q * (right ? uEyeB[1] : uEyeB[0]);
  vec2 dd = q.xy; if (q.z < 0.) dd *= (2. - length(dd)) / max(length(dd), 1e-3); vec2 tc = .5 + vec2(dd.x * uEyeR.x, -dd.y * uEyeR.y) / uIris; vec3 tex = texture2D(uMap, tc).rgb; vec2 d = (tc - .5) / .404; float r = length(d), aa = fwidth(r) * .8, iris = 1. - smoothstep(.985 - aa, .985 + aa, r); tex = mix(vec3(.93, .925, .92), tex * (1. - .6 * smoothstep(.86, .98, r)), iris); vec3 alb = mix(tex, col, ball);
  float k = dot(n, KEY); float edge = clamp(dot(n, v), 0., 1.); vec3 white = alb * mix(vec3(.52, .47, .44), vec3(.93, .925, .92), smoothstep(-.55, .80, k)) * mix(vec3(.60, .50, .44), vec3(1.), ao) * mix(vec3(.80, .74, .70), vec3(1.), smoothstep(.15, .75, edge)); vec3 ir = alb * (.70 + .10 * smoothstep(-.2, .9, k)) * mix(.55, 1.30, smoothstep(-.8, .85, d.y + d.x * .25)) * mix(.6, 1., ao); vec3 teal = soft(alb, n, v, ao, vec3(.55, .80, .86)) * .92; col = mix(mix(white * 1.02, ir, iris), teal, ball);
  float f = fres(n, v, .045); vec3 rr = reflect(-v, n), rf = mix(mix(vec3(.62, .58, .54), vec3(.95, .97, 1.), smoothstep(-.8, .9, rr.y)), studio(rr, .10), ball); col = col * (1. - f) + rf * f * mix(.55 - .35 * iris, 1.15, ball) * mix(.5, 1., ao); col = mix(col, vec3(.86, .97, .96), ball * .92 * smoothstep(.915, .965, dot(rr, normalize(vec3(-.55, .62, .62)))) ); col += ball * (ggx(n, v, KEY, .3) * .10 + pow(clamp(1. - dot(n, v), 0., 1.), 3.) * vec3(.05, .16, .17));
  vec2 hp = d - uHi; float hi = 1. - smoothstep(.13, .235, length(hp)), hs = (1. - smoothstep(.04, .16, length(d + uHi * .95))) * .20; col = mix(col, vec3(.98, .985, 1.), (hi * .92 + hs) * (1. - ball)); col += (1. - ball) * exp(-dot(hp, hp) * 7.) * .05;
  vec2 wp = (vT - vec2(.30, .20)) * vec2(1., .82); float gl = exp(-dot(wp, wp) * 95.) * (1. - ball); col = mix(col, vec3(1.), gl * .75 * (1. - iris * .6));   // the broad soft window on the white of the eye
#elif defined(WING)
  vec4 m = texture2D(uMap, vT); if (!gl_FrontFacing) n = -n; float ndv = abs(dot(n, v)), fr = pow(1. - ndv, 2.5), vein = m.r, sp = m.g, rim = vX.y; float ph = m.b * 2.2 + vRest.y * 1.1 + (1. - ndv) * 1.6; vec3 film = .5 + .5 * cos(6.2831 * (ph + vec3(.02, .36, .64)));
  vec3 glass = mix(vec3(.58, .73, .81), film * vec3(1., .86, 1.), .09 + fr * .26); float core = smoothstep(.55, .95, m.r) * (1. - rim), halo = smoothstep(.12, .55, m.r), glit = smoothstep(.30, .75, sp); vec3 r = reflect(-v, n); float win = pow(clamp(dot(r, normalize(vec3(-.35, .5, .8))), 0., 1.), 9.);
  col = glass * mix(.92, 1.12, m.b); col = mix(col, vec3(.98), halo * .85); col = mix(col, vec3(.62, .52, .56), core * .75); col = mix(col, vec3(1., .985, .95), max(glit, rim * .8)); col += win * .08; alpha = .46 + .16 * m.b + fr * .20 + win * .08; alpha = clamp(max(max(alpha, halo * .82), max(glit * .95, rim * .85)), 0., .97); alpha *= vGhost < .5 ? mix(1., .62, uGhosts) : .34;
#endif
  col = mix(col, .80 + .20 * (1. - exp(-(col - .80) * 4.2)), step(.80, col)); gl_FragColor = vec4(col, alpha * uOpacity);
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------------------------------------ painted-in-code textures
function rng(s) { return () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296); }
function cells(N, M, seed, fn) {   // jittered cells on a torus: fn(distance, dx, dy, cellId, out index)
  const r = rng(seed), px = new Float32Array(M * M), py = new Float32Array(M * M); for (let i = 0; i < M * M; i++) { px[i] = .5 + (r() - .5) * .78; py[i] = .5 + (r() - .5) * .78; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + .5) / N * M, v = (y + .5) / N * M, ci = Math.floor(u), cj = Math.floor(v); let best = 9, bx = 0, by = 0, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = (ci + i + M) % M, b = (cj + j + M) % M, k = b * M + a, dx = ci + i + px[k] - u, dy = cj + j + py[k] - v, d = dx * dx + dy * dy; if (d < best) { best = d; bx = dx; by = dy; id = k; } } fn(Math.sqrt(best), bx, by, id, (y * N + x) * 4); } }
const CLUMPS = 9, STRANDS = 44;
function noiseTextures() {
  const N = 256, a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), r = rng(7), h = new Float32Array(STRANDS * STRANDS * 2), g = new Float32Array(CLUMPS * CLUMPS); for (let i = 0; i < h.length; i++) h[i] = r(); for (let i = 0; i < g.length; i++) g[i] = r();
  cells(N, STRANDS, 11, (d, x, y, id, o) => { a[o] = 255 * clamp(1 - d * 1.55, 0, 1); a[o + 1] = 255 * h[id * 2]; a[o + 2] = 255 * h[id * 2 + 1]; a[o + 3] = 255; });
  cells(N, CLUMPS, 5, (d, x, y, id, o) => { b[o] = 127.5 + 127.5 * clamp(x, -1, 1); b[o + 1] = 127.5 + 127.5 * clamp(y, -1, 1); b[o + 2] = 255 * g[id]; const i = o / 4 % N, j = Math.floor(o / 4 / N), f = Math.PI * 2 * 16 / N, over = Math.sin(i * f / 2) * Math.sin(j * f / 2) > 0; b[o + 3] = 255 * (.28 + .72 * (over ? Math.abs(Math.sin(i * f / 2)) : Math.abs(Math.sin(j * f / 2)))); });
  return [a, b].map(d => { const t = new T.DataTexture(d, N, N, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t; });
}

let glbPromise = null;
function loadModel() { return glbPromise ??= new T.GLTFLoader().loadAsync(new URL('../bee3d/bee.glb', import.meta.url).href).catch(e => { glbPromise = null; throw e; }); }

export async function createBee(host, { quality = 'auto' } = {}) {
  const canvas = document.createElement('canvas'); let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'default', stencil: false }); } catch { return null; }
  let gltf; try { gltf = await loadModel(); } catch (e) { console.warn('bee3d: model not available', e); renderer.dispose(); return null; }
  glbPromise = null;                                                                                // every bee owns its bones, so a second one parses its own copy (the file itself is cached)
  return new Bee(host, canvas, renderer, gltf, quality).api;
}

class Bee {
  constructor(host, canvas, renderer, gltf, quality) {
    Object.assign(this, { host, canvas, renderer }); const X = gltf.parser.json.asset.extras; this.X = X; renderer.setClearColor(0, 0); renderer.toneMapping = T.NoToneMapping; renderer.sortObjects = true; renderer.info.autoReset = false;
    this.auto = quality === 'auto'; this.level = QUALITY[quality] ? quality : 'mid'; this.shells = QUALITY[this.level].shells; this.dprCap = QUALITY[this.level].dpr;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(15, 1, 4, 16); this.cam.position.set(0, X.cam.y, X.cam.d); this.cam.updateMatrixWorld(); this.cam.matrixAutoUpdate = false;
    this.pivot = new T.Group(); this.scene.add(this.pivot); this.pivot.add(gltf.scene);
    this.buildMeshes(gltf); this.buildAnimation(gltf); this.initLife(); this.mount(); this.makeApi();
    this.last = 0; this.tick = t => { this.raf = 0; this.frame(t); }; this.running = true; this.visible = true; this.watch(); this.step(1 / 60); this.draw(); this.kick();
  }
  // ---------------------------------------------------------------------------------------------- meshes and materials
  buildMeshes(gltf) {
    const X = this.X, [sc, cx, cy, cz] = X.dq, [noise, clump] = noiseTextures(); this.owned = [noise, clump]; const found = {}; gltf.scene.traverse(o => { if (o.isSkinnedMesh) found[o.name.replace('bee_', '')] = o; });
    // vertices back to plain floats once, so that shaders work in bee units
    const dq = new M4().makeScale(1 / sc, 1 / sc, 1 / sc).multiply(new M4().makeTranslation(-cx, -cy, -cz)), first = found.body.skeleton; this.skeleton = new T.Skeleton(first.bones, first.boneInverses.map(m => m.clone().multiply(dq))); this.bone = Object.fromEntries(first.bones.map(b => [b.name, b]));
    const off = [cx, cy, cz], real = (a, s, add) => { const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = a.getComponent(i, k) * s + (add ? off[k] : 0); return new T.BufferAttribute(f, 3); };
    const E = X.eyes, u = (o = {}) => { const r = { uNoise: { value: noise }, uClump: { value: clump }, uTile: { value: .30 }, uOpacity: { value: 1 } }; for (const k in o) r[k] = { value: o[k] }; return r; }; const deep = 'vec3(1.10, .74, .36)', lin = h => { const c = new T.Color(h); return `${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}`; };
    const mat = (defines, uniforms, o = {}) => { const m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { CLUMPS: CLUMPS + '.', DEEP: deep, SHEEN: 'vec3(.060, .055, .040)', TIP: '.45', LMIN: '.45', LPOW: '2.', HAIR_AROUND: '1.', BODY_Y: lin('#F7BA28'), BODY_D: lin('#33241B'), ...defines }, uniforms, vertexColors: true, ...o }); this.owned.push(m); return m; };
    const stripes = X.stripes.map(s => new T.Vector2(s[0], s[1])), bodyU = { uStripe: stripes, uBow: X.bow }; this.sway = { head: new V3(), body: new V3() };
    this.parts = {}; const put = (k, m, order, geo = found[k].geometry) => { const o = found[k] ; o.material.dispose(); o.material = m; o.renderOrder = order; o.frustumCulled = false; o.bind(this.skeleton, new M4()); this.parts[k] = o; return o; };
    for (const k in found) { const g = found[k].geometry; g.setAttribute('position', real(g.attributes.position, sc, true)); const mp = g.morphAttributes; if (mp.position) { mp.position = mp.position.map(a => real(a, sc)); mp.normal = mp.normal.map(a => real(a, 1)); } if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Uint8Array(g.attributes.position.count * 2), 2)); this.owned.push(g); }
    const iris = found.eyes.material.map; iris.anisotropy = 4; const eyeU = { uEyeC: [new V3(...E.L.c), new V3(...E.R.c)], uEyeR: new V3(...E.L.r), uYaw: E.L.yaw * Math.PI / 180 };
    put('head', mat({ SKIN: 1, HAIRY: 1 }, u()), 0); put('lids', mat({ SKIN: 1, LID: 1 }, u(eyeU)), 0); this.hi = new T.Vector2(-.37, -.42); this.gaze = [new T.Vector2(), new T.Vector2()]; const basis = e => new T.Matrix3().set(e.b[0][0], e.b[1][0], e.b[2][0], e.b[0][1], e.b[1][1], e.b[2][1], e.b[0][2], e.b[1][2], e.b[2][2]); put('eyes', mat({ EYE: 1 }, u({ uMap: iris, uHi: this.hi, uGaze: this.gaze, uEyeB: [basis(E.L), basis(E.R)], uIris: X.iris, ...eyeU })), 0); put('body', mat({ SKIN: 1, BODY: 1 }, u(bodyU)), 0); put('ruff', mat({ SKIN: 1, DEEP: 'vec3(1.04, .82, .56)' }, u()), 0); put('limbs', mat({ SKIN: 1, HAIRY: 1 }, u()), 0); put('props', mat({ PROPS: 1, DEEP: 'vec3(.86, .62, .62)', SHEEN: 'vec3(.016, .012, .012)' }, u()), 0);
    this.pending = gltf.parser.getDependency('texture', 1).then(t => { t.colorSpace = T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; this.parts.wings.material.uniforms.uMap.value = t; this.owned.push(t); this.dirty = true; }); this.owned.push(iris);
    const roots = ['wing_up_L', 'wing_low_L'].map(n => { const i = this.skeleton.bones.indexOf(this.bone[n]); return new V3().setFromMatrixPosition(this.skeleton.boneInverses[i].clone().invert()); }); this.wingU = u({ uMap: null, uRoot: roots, uBlur: 0, uGhosts: 0 });
    { const o = found.wings, g = new T.InstancedBufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(o.geometry.index); g.instanceCount = 1; o.geometry = g; this.wingGeo = g; put('wings', mat({ WING: 1 }, this.wingU, { transparent: true, depthWrite: false, side: T.DoubleSide, vertexColors: false, forceSinglePass: true }), 1); }
    // shells: the same vertices drawn again and again, a little further out each time, in one instanced call per coat
    this.fur = []; const coat = (k, name, order, uni, def) => { const src = found[k], g = src.geometry, x = g.attributes._x, ix = g.index, keep = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (x.getX(a) + x.getX(b) + x.getX(c) > .12) keep.push(a, b, c); } const f = new T.InstancedBufferGeometry(); for (const n in g.attributes) f.setAttribute(n, g.attributes[n]); f.setIndex(new T.BufferAttribute(new Uint16Array(keep), 1)); f.instanceCount = this.shells; if (g.morphAttributes.position) { f.morphAttributes = g.morphAttributes; f.morphTargetsRelative = true; }
      const U = u({ uShells: this.shells, uLen: X.fur[k], uClumpK: 1, uPull: .4, uStretch: 1, uGrad: .016, ...uni }), m = mat({ FUR: 1, ...def }, U, { transparent: true, depthWrite: false }), o = new T.SkinnedMesh(f, m); o.name = 'fur_' + k; o.renderOrder = order; o.frustumCulled = false; o.bind(this.skeleton, new M4()); if (src.morphTargetInfluences) o.morphTargetInfluences = src.morphTargetInfluences; src.parent.add(o); this.fur.push(o); this.owned.push(f); return o; };
    coat('body', 'body', 2, { ...bodyU, uSway: this.sway.body, uPull: .28, uStretch: .24 }, { BODY: 1, ROOT: '.66', VARY: '.34', TIP: '.75' }); coat('head', 'head', 3, { uSway: this.sway.head, uPull: .42, uClumpK: 1.25, uStretch: .5 }, { ROOT: '.88', VARY: '.20', LMIN: '.34', LPOW: '4.' }); coat('ruff', 'ruff', 4, { uSway: this.sway.body, uPull: .26, uClumpK: .9, uStretch: .22 }, { ROOT: '.64', VARY: '.34', DEEP: 'vec3(1.04, .82, .56)' });
    // contact shadow
    this.shadowU = { uA: { value: .3 }, uF: { value: [new T.Vector2(.2, .12), new T.Vector2(-.2, .12)] }, uW: { value: .6 } }; const sg = new T.PlaneGeometry(2.3, 1.3); sg.rotateX(-Math.PI / 2); const sm = new T.ShaderMaterial({ uniforms: this.shadowU, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vP; uniform float uA, uW; uniform vec2 uF[2]; void main() { float s = 0.; for (int i = 0; i < 2; i++) { vec2 d = (vP - uF[i]) / vec2(.21, .22); s = max(s, exp(-dot(d, d) * 1.5)); } vec2 e = (vP - (uF[0] + uF[1]) * .5 - vec2(.02, -.06)) / vec2(uW, uW * .52); float b = exp(-dot(e, e) * 2.); float a = clamp((s * .55 + b * .42) * uA, 0., .8); a *= 1. - smoothstep(.75, 1., max(abs(vP.x) / 1.15, abs(vP.y) / .65)); gl_FragColor = vec4(.17, .09, .03, a); }' }); this.owned.push(sg, sm); this.shadow = new T.Mesh(sg, sm); this.shadow.renderOrder = -5; this.shadow.position.y = .001; this.pivot.add(this.shadow); this.gltf = gltf; }
  // ---------------------------------------------------------------------------------------------- clips
  buildAnimation(gltf) {
    this.mixer = new T.AnimationMixer(gltf.scene); this.clips = {}; for (const c of gltf.animations) { c.tracks = c.tracks.filter(t => !(c.name === 'fly' && /^wing_/.test(t.name))); const e = gltf.parser.json.animations.find(a => a.name === c.name).extras, d = c.duration; this.clips[c.name] = { name: c.name, dur: d, loop: e.loop, hold: e.hold || null, turn: 0, acts: [c, c.clone()].map(k => { const a = this.mixer.clipAction(k); a.setLoop(e.loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = true; a.w0 = 0; a.clip = this.clips; return a; }) }; }
    this.active = []; this.fade = { t: 1, d: 1 }; this.cur = null; this.curLoop = true; this.isFlying = false; const b = Object.values(this.bone); this.all = b; this.clean = new Float32Array(b.length * 4); this.hips = this.bone.hips; this.hipsRest = this.hips.position.clone(); this.hipsClean = this.hips.position.clone(); this.hm = this.parts.head; this.lm = this.parts.lids; this.fh = Object.entries(this.hm.morphTargetDictionary); this.fl = Object.entries(this.lm.morphTargetDictionary); this.faceClip = new Float32Array(10); this.face = new Float32Array(10); this.infH = new Float32Array(this.fh.length); this.infL = new Float32Array(this.fl.length); this.infH.set(this.hm.morphTargetInfluences); this.saveClean(); this.start('idle', true, 0);
  }
  start(name, loop, fade) {
    const c = this.clips[name]; if (!c) return; const a = c.acts[c.turn ^= 1]; a.stop(); a.reset(); a.w0 = 0; for (const o of this.active) if (o !== a) o.w0 = o.weight; a.play(); a.weight = 0; if (!this.active.includes(a)) this.active.push(a); this.cur = c; this.act = a; this.curLoop = loop; this.fade.t = 0; this.fade.d = Math.max(fade, 1e-4); }
  applyFade(dt) { const f = this.fade; if (f.t < 1) f.t = Math.min(1, f.t + dt / f.d); const k = f.t * f.t * (3 - 2 * f.t); for (let i = this.active.length - 1; i >= 0; i--) { const a = this.active[i]; if (a === this.act) a.weight = a.w0 + (1 - a.w0) * k; else { a.weight = a.w0 * (1 - k); if (f.t >= 1) { a.stop(); this.active.splice(i, 1); } } } }
  weightOf(name) { let w = 0; const c = this.clips[name]; for (const a of this.active) if (c.acts[0] === a || c.acts[1] === a) w += a.weight; return w; }
  saveClean() { const c = this.clean; this.all.forEach((b, i) => b.quaternion.toArray(c, i * 4)); this.hipsClean.copy(this.hips.position); this.infH.set(this.hm.morphTargetInfluences); this.infL.set(this.lm.morphTargetInfluences); }
  loadClean() { const c = this.clean, n = this.all.length; for (let i = 0; i < n; i++) this.all[i].quaternion.fromArray(c, i * 4); this.hips.position.copy(this.hipsClean); for (let i = 0; i < this.infH.length; i++) this.hm.morphTargetInfluences[i] = this.infH[i]; for (let i = 0; i < this.infL.length; i++) this.lm.morphTargetInfluences[i] = this.infL[i]; }

  // ---------------------------------------------------------------------------------------------- springs and moods
  initLife() {
    const q = a => new Q4(a[0], a[1], a[2], a[3]), H = this.X.hands, B = this.bone; this.point = {}; for (const s of 'LR') this.point[s] = Object.entries(H['point_' + s]).map(([n, v]) => [B[n], q(v)]); this.tuck = Object.entries(H.tuck).map(([n, v]) => [B[n], q(v)]);
    this.t = 0; this.flyW = 0; this.flapW = 0; this.phase = 0; this.lookAt = null; this.reachAt = null; this.blink = { next: 1.6, t: 9, twice: false }; this.glance = { t: 2, x: 0, y: 0 }; this.talkIn = 0; this.talkAge = 9; this.moodName = 'happy'; this.moodW = 0; this.moodF = new Float32Array(10); this.bankIn = [0, 0]; this.bankAge = 9; this.hostV = new V3(); this.hostP = new V3();
    const S = (n, w, z = 1) => ({ x: new Float32Array(n), v: new Float32Array(n), to: new Float32Array(n), w, z }); this.sp = { eye: S(2, 26), head: S(2, 8.5), lookW: S(1, 7), bank: S(3, 7, .85), talk: S(1, 32), fly: S(1, 6), surf: S(1, 6), mood: S(10, 9) }; this.arm = {}; for (const s of 'LR') this.arm[s] = { side: s === 'L' ? 1 : -1, w: S(1, 8), pos: S(3, 11, .9), dir: S(3, 13), fresh: true, up: B['upperarm_' + s], fo: B['forearm_' + s], ha: B['hand_' + s], cl: B['clavicle_' + s] }; this.l1 = B.forearm_L.position.length(); this.l2 = B.hand_L.position.length(); this.reachSide = null;
    this.dangle = [['antenna_1_L', 'antenna_2_L', 'antenna_3_L', 78, 6.0, 1.05], ['antenna_1_R', 'antenna_2_R', 'antenna_3_R', 70, 5.6, 1.05], ['tuft_L', null, null, 210, 12, .55], ['tuft_C', null, null, 180, 11, .6], ['tuft_R', null, null, 195, 12, .55]].map(d => ({ b: [B[d[0]], B[d[1]], B[d[2]]], k: d[3], c: d[4], g: d[5], a: [0, 0], v: [0, 0], p: new V3(), lv: new V3(), init: false }));
    this.eyes = [B.eye_L, B.eye_R]; this.wings = ['wing_up_L', 'wing_up_R', 'wing_low_L', 'wing_low_R'].map((n, i) => ({ b: B[n], s: i % 2 ? -1 : 1, low: i > 1 })); this.headV = new V3(); this.headP = new V3(); this.bodyV = new V3(); this.bodyP = new V3(); this.fresh = true; this.rest = {}; for (const b of this.all) this.rest[b.name] = b.quaternion.clone();
    this.tmp = { a: new V3(), b: new V3(), c: new V3(), d: new V3(), e: new V3(), f: new V3(), g: new V3(), u: new V3(), v: new V3(), x: new V3(), y: new V3(), z: new V3(), q: new Q4(), q2: new Q4(), q3: new Q4(), m: new M4(), eu: new T.Euler() }; }
  spring(s, dt) { const w = s.w, c = 2 * s.z * w; for (let i = 0; i < s.x.length; i++) { s.v[i] += (w * w * (s.to[i] - s.x[i]) - c * s.v[i]) * dt; s.x[i] += s.v[i] * dt; } }
  static MOODS = { happy: null, surprised: { mouth_o: .95, brow_up: 1 }, sad: { sad: 1, brow_sad: 1 }, calm: { smile: .08 } };

  // ---------------------------------------------------------------------------------------------- one step of life
  step(dt) {
    const B = this.bone, t = this.t += dt, k = this.tmp, sp = this.sp, X_ = 0; this.loadClean(); this.applyFade(dt);
    const c = this.cur, a = this.act; if (this.curLoop && c.hold && a.time > c.hold[1]) a.time -= c.hold[1] - c.hold[0]; if (!c.loop && (!this.curLoop || !c.hold) && a.time > c.dur - .12) { if (this.curLoop) this.start(c.name, true, .25); else this.start(this.isFlying ? 'fly' : 'idle', true, .35); }
    this.mixer.update(dt); this.saveClean(); const flyClip = this.weightOf('fly'), sleepW = this.weightOf('sleep');
    // flight on top of any clip: lift, tucked legs, a slight lean
    sp.fly.to[0] = this.isFlying ? 1 : 0; this.sub(sp.fly, dt); const fw = clamp(sp.fly.x[0], 0, 1), over = fw * (1 - flyClip), fly = Math.max(fw, flyClip); const bob = Math.sin(t * Math.PI); this.hips.position.y += over * (.150 + .026 * bob);
    if (over > .001) { for (const [b, q] of this.tuck) b.quaternion.slerp(q, over); this.turn(this.hips, 6 * over, 0, 0); this.turn(B.head, -4 * over, 0, 0); }
    // travel lean
    this.bankAge += dt; const vx = this.bankAge < .12 ? this.bankIn[0] : 0, vy = this.bankAge < .12 ? this.bankIn[1] : 0, n = Math.hypot(vx, vy), lim = Math.tanh(n / 700) / Math.max(n, 1e-3), bx = vx * lim, by = vy * lim; sp.bank.to[0] = -bx * .34; sp.bank.to[1] = bx * .55; sp.bank.to[2] = by * .16 + Math.abs(bx) * .14; this.sub(sp.bank, dt); k.eu.set(sp.bank.x[2], sp.bank.x[1], sp.bank.x[0], 'ZYX'); this.pivot.quaternion.setFromEuler(k.eu); k.a.set(0, .8, 0); k.b.copy(k.a).applyQuaternion(this.pivot.quaternion); this.pivot.position.copy(k.a).sub(k.b); this.shadow.quaternion.copy(this.pivot.quaternion).invert();
    // eyes first, head after
    sp.lookW.to[0] = this.lookAt ? 1 : 0; this.sub(sp.lookW, dt); const lw = clamp(sp.lookW.x[0], 0, 1); this.pivot.updateMatrixWorld(true); let yaw = 0, pitch = 0;
    if (this.lookAt) { this.toWorld(this.lookAt[0], this.lookAt[1], 1.15, k.a); k.b.set(0, .42, .1).applyMatrix4(B.head.matrixWorld); k.a.sub(k.b); B.neck.getWorldQuaternion(k.q); k.a.applyQuaternion(k.q.invert()); yaw = clamp(Math.atan2(k.a.x, Math.max(k.a.z, .2)), -1.0, 1.0); pitch = clamp(-Math.atan2(k.a.y, Math.hypot(k.a.x, k.a.z)), -.75, .75); this.ly = yaw; this.lp = pitch; } else { yaw = this.ly || 0; pitch = this.lp || 0; }
    sp.head.to[0] = clamp(yaw * .46, -.36, .36) * lw; sp.head.to[1] = clamp(pitch * .50, -.28, .11) * lw; this.sub(sp.head, dt); const g = this.glance; g.t -= dt; if (g.t < 0) { g.t = 1.8 + Math.random() * 3.2; const still = Math.random() < .5; g.x = still ? 0 : (Math.random() - .5) * .22; g.y = still ? 0 : (Math.random() - .5) * .12; }
    sp.eye.to[0] = clamp((yaw - sp.head.x[0]) * lw + g.x * (1 - lw), -.37, .37); sp.eye.to[1] = clamp((pitch - sp.head.x[1]) * lw + g.y * (1 - lw), -.27, .27); this.sub(sp.eye, dt); const aw = 1 - sleepW; this.turnR(B.head, sp.head.x[1] * aw, sp.head.x[0] * aw, -sp.head.x[0] * .10 * aw); this.turnR(B.neck, sp.head.x[1] * .15 * aw, sp.head.x[0] * .18 * aw, 0); this.turnR(B.chest, 0, sp.head.x[0] * .10 * aw, 0); for (const s of 'LR') this.turnR(B['eye_' + s], sp.eye.x[1] * aw, sp.eye.x[0] * aw, 0);
    this.pivot.updateMatrixWorld(true); this.doReach(dt); this.doFace(dt, sleepW); this.doWings(dt, fly, sleepW); this.doDangle(dt);
    const lift = Math.max(0, this.hips.position.y - this.hipsRest.y), U = this.shadowU, sit = clamp(-(this.hips.position.y - this.hipsRest.y) / .3, 0, 1); U.uA.value = mix(1, .30, smooth(.01, .30, lift)); U.uW.value = mix(mix(.52, .62, sit), .40, smooth(0, .3, lift)); for (const [i, s] of [[0, 'L'], [1, 'R']]) { k.a.setFromMatrixPosition(B['foot_' + s].matrixWorld); U.uF.value[i].set(k.a.x * 1.45, k.a.z + .07 * (1 - sit)); }
  }
  sub(s, dt) { const n = dt > .02 ? 2 : 1; for (let i = 0; i < n; i++) this.spring(s, dt / n); }
  turn(b, x, y, z) { this.turnR(b, x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180); }
  turnR(b, x, y, z) { const k = this.tmp; k.eu.set(x, y, z, 'YXZ'); b.quaternion.multiply(k.q3.setFromEuler(k.eu)); }
  toWorld(cx, cy, z, out) { const r = this.rect; const x = this.x0 + (cx - r.left) / r.width * this.uw, y = this.y1 - (cy - r.top) / r.height * this.uh, d = this.X.cam.d, f = (d - z) / d; return out.set(x * f, this.X.cam.y + (y - this.X.cam.y) * f, z); }

  // the nearer arm follows a point: shoulder limits, a two-bone solution whose elbow can only bend the natural way, and a pointing hand
  doReach(dt) {
    const k = this.tmp, at = this.reachAt; if (at) { this.toWorld(at[0], at[1], .52, k.g); const x = k.g.x - this.pivot.position.x; if (!this.reachSide) this.reachSide = x >= 0 ? 'L' : 'R'; else if (this.reachSide === 'L' && x < -.16) this.reachSide = 'R'; else if (this.reachSide === 'R' && x > .16) this.reachSide = 'L'; }
    for (const s of 'LR') {
      const A = this.arm[s], on = at && this.reachSide === s; A.w.to[0] = on ? 1 : 0; this.sub(A.w, dt); const w = clamp(A.w.x[0], 0, 1); if (w < .002 && !on) { A.fresh = true; continue; }
      const S = k.a.setFromMatrixPosition(A.up.matrixWorld), sd = A.side;
      if (on) { // where the wrist should be: on the way to the point, one hand length short of it
        k.b.copy(k.g).sub(S); let d = k.b.length(); k.u.copy(k.b).divideScalar(Math.max(d, 1e-4)); k.u.x = Math.max(k.u.x * sd, -.42) * sd; k.u.z = Math.max(k.u.z, .05); k.u.normalize(); const r = clamp(d - .24, .20, (this.l1 + this.l2) * .985); const T_ = k.c.copy(S).addScaledVector(k.u, r); this.keepOut(T_, sd); k.d.copy(k.g).sub(T_); if (k.d.length() < .12) k.d.copy(k.u); k.d.normalize(); k.d.x = Math.max(k.d.x * sd, -.62) * sd; k.d.normalize(); for (let i = 0; i < 3; i++) { A.pos.to[i] = T_.getComponent(i); A.dir.to[i] = k.d.getComponent(i); } }
      if (A.fresh) { A.fresh = false; k.e.setFromMatrixPosition(A.ha.matrixWorld); k.f.set(0, 1, 0).transformDirection(A.ha.matrixWorld); for (let i = 0; i < 3; i++) { A.pos.x[i] = k.e.getComponent(i); A.pos.v[i] = 0; A.dir.x[i] = k.f.getComponent(i); A.dir.v[i] = 0; } }
      this.sub(A.pos, dt); this.sub(A.dir, dt); const W = k.c.fromArray(A.pos.x), f = k.d.fromArray(A.dir.x); if (f.lengthSq() < .02) f.set(sd, 0, .2); f.normalize(); this.keepOut(W, sd);
      // elbow side: below the arm when it is raised, outside the body when it hangs
      k.b.copy(W).sub(S); const len = k.b.length(), u = k.u.copy(k.b).divideScalar(Math.max(len, 1e-4)), low = smooth(.05, -.75, u.y); const pole = k.v.set(mix(.45, .95, low) * sd, mix(-1, -.1, low), mix(-.12, -.50, low)); pole.addScaledVector(u, -pole.dot(u)).normalize(); const d = clamp(len, .10, (this.l1 + this.l2) * .9985), cs = (this.l1 * this.l1 + d * d - this.l2 * this.l2) / (2 * this.l1 * d), sn = Math.sqrt(Math.max(0, 1 - cs * cs)); const a1 = k.e.copy(u).multiplyScalar(cs).addScaledVector(pole, sn).normalize(), a2 = k.f.copy(u).multiplyScalar(d).addScaledVector(a1, -this.l1).normalize(), hx = k.x.crossVectors(pole, u).normalize();
      A.cl.getWorldQuaternion(k.q); this.basis(hx, a1, k.q2); k.q3.copy(k.q).invert().multiply(k.q2); A.up.quaternion.slerp(k.q3, w); k.q.copy(k.q2); this.basis(hx, a2, k.q2); k.q3.copy(k.q).invert().multiply(k.q2); A.fo.quaternion.slerp(k.q3, w); k.q.copy(k.q2);
      // hand: thumb up when pointing sideways, thumb inwards when pointing up, back of the hand to the viewer when pointing down
      const ang = Math.atan2(f.y, f.x * sd), roll = smooth(-.15, -1.25, ang) * Math.PI * .92, pf = k.y.set(0, 0, 1).addScaledVector(f, -f.z); if (pf.lengthSq() < .05) pf.set(0, -1, 0).addScaledVector(f, f.y); pf.normalize(); k.z.crossVectors(f, pf).multiplyScalar(-sd); const nrm = pf.multiplyScalar(Math.cos(roll)).addScaledVector(k.z, -Math.sin(roll) * -1); k.x.copy(nrm).multiplyScalar(sd); this.basis(k.x, f, k.q2); k.q3.copy(k.q).invert().multiply(k.q2); A.ha.quaternion.slerp(k.q3, w); for (const [b, q] of this.point[s]) b.quaternion.slerp(q, w); A.cl.updateMatrixWorld(true); } }
  basis(x, y, out) { const k = this.tmp; k.z.crossVectors(x, y).normalize(); k.m.makeBasis(x, y, k.z); return out.setFromRotationMatrix(k.m); }
  keepOut(p, sd) { // the hand never sinks into the head or the tummy
    for (const [cy, rx, ry, rz] of Bee.SOLIDS) { const x = p.x / rx, y = (p.y - cy) / ry, z = p.z / rz, l = Math.sqrt(x * x + y * y + z * z); if (l < 1) { const o = 1 / Math.max(l, .2); p.x *= cy > 1 ? o * o : o; p.z *= o; p.y = cy + (p.y - cy) * o; } } }
  static SOLIDS = [[1.536, .66, .60, .60], [.66, .50, .52, .47]];

  doFace(dt, sleepW) {
    const F = this.face, C = this.faceClip, sp = this.sp; for (const [n, i] of this.fh) C[FI[n]] = this.infH[i]; for (const [n, i] of this.fl) C[FI[n]] = this.infL[i]; const md = Bee.MOODS[this.moodName], m = md ? 1 : 0; sp.surf.to[0] = m; this.sub(sp.surf, dt); if (md) for (let i = 0; i < 10; i++) sp.mood.to[i] = md[FACE[i]] || 0; this.sub(sp.mood, dt); const mw = clamp(sp.surf.x[0], 0, 1) * (1 - sleepW); for (let i = 0; i < 10; i++) F[i] = i < 7 ? mix(C[i], clamp(sp.mood.x[i], 0, 1), mw) : C[i];
    this.talkAge += dt; if (this.talkAge > .09) this.talkIn *= Math.exp(-dt * 11); sp.talk.to[0] = this.talkIn; this.sub(sp.talk, dt); const L = clamp(sp.talk.x[0], 0, 1), t = this.t; if (L > .004) { const a = Math.sin(t * 9.7) + Math.sin(t * 6.1 + 1.3) * .8, q = smooth(0, .35, L); F[FI.smile] *= 1 - .62 * q; F[FI.sad] *= 1 - .6 * q; F[FI.mouth_o] = F[FI.mouth_o] * (1 - .7 * q) + Math.max(0, a - .15) * .42 * L; F[FI.mouth_wide] = Math.max(0, -a - .1) * .38 * L; F[FI.mouth_open] = Math.max(F[FI.mouth_open], L * (.80 + .16 * Math.sin(t * 13.3))); F[FI.brow_up] = Math.max(F[FI.brow_up], .30 * L); }
    F[FI.mouth_open] = Math.min(F[FI.mouth_open], 1 - .50 * F[FI.smile]);
    const b = this.blink; b.next -= dt; b.t += dt; if (b.next < 0) { b.t = 0; b.next = b.twice ? 2.4 + Math.random() * 3.4 : Math.random() < .16 ? .26 : 2.2 + Math.random() * 3.6; b.twice = b.next < .3; } const bt = b.t, bl = bt < .07 ? smooth(0, .07, bt) : bt < .10 ? 1 : 1 - smooth(.10, .24, bt), sq = F[FI.squint_happy], lid = Math.max(bl * (1 - sleepW), 0) * (1 - sq); F[FI.blink_L] = Math.max(F[FI.blink_L] * (1 - sq), lid); F[FI.blink_R] = Math.max(F[FI.blink_R] * (1 - sq), lid);
    const hi = this.hm.morphTargetInfluences, li = this.lm.morphTargetInfluences; for (const [n, i] of this.fh) hi[i] = F[FI[n]]; for (const [n, i] of this.fl) li[i] = F[FI[n]];
    for (let i = 0; i < 2; i++) { const q = this.eyes[i].quaternion; this.gaze[i].set(2 * Math.atan2(q.y, q.w) * .80, 2 * Math.atan2(q.x, q.w) * .70); q.identity(); }
    this.bone.head.getWorldQuaternion(this.tmp.q); const r = Math.atan2(2 * (this.tmp.q.w * this.tmp.q.z + this.tmp.q.x * this.tmp.q.y), 1 - 2 * (this.tmp.q.y ** 2 + this.tmp.q.z ** 2)), cs = Math.cos(r), sn = Math.sin(r); this.hi.set(-.37 * cs - .42 * sn * -1 * -1, -.42 * cs + -.37 * sn * -1 * -1); }

  doWings(dt, fly, sleepW) {
    const hz = 8.2; this.phase += dt * hz * 2 * Math.PI * mix(.25, 1, fly); const p = this.phase, amp = smooth(.02, .9, fly); let v = 0;
    for (const w of this.wings) { const f = Math.sin(p - (w.low ? .75 : 0)), a = w.low ? 14 : 18; this.turn(w.b, amp * (7 * Math.cos(p - (w.low ? .75 : 0))), 0, w.s * amp * ((w.low ? 2 : 5) + a * f)); if (!w.low) v = Math.cos(p) * a * Math.PI / 180 * hz * 2 * Math.PI * amp; }
    const n = amp > .1 ? 3 : 1; this.wingGeo.instanceCount = n; this.wingU.uBlur.value = v / 130; this.wingU.uGhosts.value = n > 1 ? amp : 0; }

  // antennae, curls and fur lag behind the head
  doDangle(dt) {
    const k = this.tmp, H = this.bone.head, i = 1 / Math.max(dt, .004); this.bone.head.getWorldQuaternion(k.q); k.q2.copy(k.q).invert(); this.pivot.updateMatrixWorld(true); const host = this.hostV;
    for (const d of this.dangle) { const tip = d.b[2] || d.b[0]; k.a.set(0, .12, 0).applyMatrix4(d.b[0].matrixWorld); if (!d.init) { d.p.copy(k.a); d.init = true; } k.b.copy(k.a).sub(d.p).multiplyScalar(i).add(host); d.p.copy(k.a); k.c.copy(k.b).sub(d.lv); d.lv.copy(k.b); k.c.applyQuaternion(k.q2).clampLength(0, 1.6); d.v[0] -= k.c.z * d.g * 2.6; d.v[1] += k.c.x * d.g * 2.6; const m = dt > .02 ? 2 : 1, h = dt / m; for (let q = 0; q < m; q++) for (let j = 0; j < 2; j++) { d.v[j] += (-d.k * d.a[j] - d.c * d.v[j]) * h; d.a[j] = clamp(d.a[j] + d.v[j] * h, -.55, .55); } if (d.b[1]) { this.turnR(d.b[0], d.a[0] * .22, 0, d.a[1] * .22); this.turnR(d.b[1], d.a[0] * .36, 0, d.a[1] * .36); this.turnR(d.b[2], d.a[0] * .46, 0, d.a[1] * .46); } else this.turnR(d.b[0], d.a[0], 0, d.a[1]); }
    k.a.set(0, .4, 0).applyMatrix4(H.matrixWorld); k.b.setFromMatrixPosition(this.bone.chest.matrixWorld); if (this.fresh) { this.headP.copy(k.a); this.bodyP.copy(k.b); this.fresh = false; } const e = 1 - Math.exp(-dt * 9); for (const [p, now, s] of [[this.headP, k.a, this.sway.head], [this.bodyP, k.b, this.sway.body]]) { k.c.copy(now).sub(p).multiplyScalar(i).add(host).multiplyScalar(-.42).clampLength(0, .42); k.c.y -= .06; s.lerp(k.c, e); p.copy(now); } }

  // ---------------------------------------------------------------------------------------------- canvas, sizes, loop
  mount() {
    const h = this.host, s = this.canvas.style; if (getComputedStyle(h).position === 'static') h.style.position = 'relative'; Object.assign(s, { position: 'absolute', pointerEvents: 'none', display: 'block', maxWidth: 'none', maxHeight: 'none', transform: 'none' }); this.canvas.setAttribute('aria-hidden', 'true'); h.appendChild(this.canvas); this.resize(); this.ro = new ResizeObserver(() => { this.resize(); this.dirty = true; if (this.cur) this.draw(); this.kick(); }); this.ro.observe(h); }
  resize() {
    const w = this.host.clientWidth || 200, h = this.host.clientHeight || 260, s = Math.min(w / VIEW_W, h / VIEW_H), foot = -.064; this.unit = s; this.uw = VIEW_W + 2 * PAD_X; this.uh = VIEW_H + PAD_TOP + PAD_BOTTOM; this.x0 = -this.uw / 2; const y0 = foot - PAD_BOTTOM; this.y1 = y0 + this.uh; const W = this.uw * s, H = this.uh * s, st = this.canvas.style; st.width = W + 'px'; st.height = H + 'px'; st.left = (w - W) / 2 + 'px'; st.top = h - H + PAD_BOTTOM * s + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2, this.dprCap, 1500 / H); this.renderer.setPixelRatio(dpr); this.renderer.setSize(W, H, false); const n = this.cam.near, k = n / this.X.cam.d, cy = this.X.cam.y; this.cam.projectionMatrix.makePerspective(this.x0 * k, -this.x0 * k, (this.y1 - cy) * k, (y0 - cy) * k, n, this.cam.far); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); const px = s * dpr, tile = STRANDS * Math.max(.0058, 1.9 / px); for (const f of this.fur) f.material.uniforms.uTile.value = tile; }
  applyQuality() { for (const f of this.fur) { f.geometry.instanceCount = this.shells; f.material.uniforms.uShells.value = this.shells; } this.resize(); }
  watch() {
    this.onVis = () => { this.visible = !document.hidden && this.onScreen !== false; this.last = 0; this.kick(); }; document.addEventListener('visibilitychange', this.onVis); this.io = new IntersectionObserver(e => { this.onScreen = e[e.length - 1].isIntersecting; this.onVis(); }, { rootMargin: '80px' }); this.io.observe(this.canvas); this.canvas.addEventListener('webglcontextlost', this.onLost = e => { e.preventDefault(); this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', this.onBack = () => { this.lost = false; this.kick(); }); }
  kick() { if (!this.raf && !this.dead && !this.lost && this.visible && (this.running || this.dirty)) this.raf = requestAnimationFrame(this.tick); }
  frame(now) {
    if (this.dead || this.lost || !this.visible) return; if (!this.running) { if (this.dirty) { this.dirty = false; this.draw(); } return; }
    const raw = this.last ? now - this.last : 16.7; if (this.last && raw < (this.eco && !this.isFlying ? 31 : 14.2)) { this.raf = requestAnimationFrame(this.tick); return; }                                                                                    // at most ~60 pictures a second on fast screens
    this.last = now; if (this.lookAt || this.reachAt) this.rect = this.canvas.getBoundingClientRect(); this.step(Math.min(raw, 50) / 1000); this.draw(); if (this.auto && !this.eco) this.adapt(raw); this.raf = requestAnimationFrame(this.tick); }
  draw() { this.renderer.info.reset(); this.renderer.render(this.scene, this.cam); }
  adapt(ms) { // slow device: fewer shells first, then a smaller picture; quick device: a little more fur
    const a = this.ad ??= { e: 16.7, t: 0, calm: 0, slow: 0 }; a.t += ms;
    if (ms > 200) { if (++a.slow < 3) return; a.e = 60; a.t = 999; } else { a.slow = 0; a.e += (ms - a.e) * (ms > 40 ? .15 : .05); }   // one long frame is a hiccup of the page, three in a row are the device
    if (a.t < 750) return;
    if (a.e > 23) { const big = a.e > 45; a.t = 0; a.slow = 0; a.calm = -1e9; if (this.shells > 6) this.shells = big ? 6 : Math.max(6, Math.round(this.shells * .68)); else if (this.dprCap > 1) this.dprCap = big ? 1 : Math.max(1, this.dprCap - .35); else return; this.applyQuality(); a.e = 17; }
    else if (a.e < 17.6 && ++a.calm > 150 && this.shells < 20) { a.calm = 0; a.t = 0; this.shells += 3; this.dprCap = Math.min(2, this.dprCap + .25); this.applyQuality(); } }
  dispose() { if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); document.removeEventListener('visibilitychange', this.onVis); this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack); this.io.disconnect(); this.ro.disconnect(); this.mixer.stopAllAction(); for (const o of this.owned) o.dispose(); this.skeleton.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove(); }

  makeApi() {
    const me = this; this.api = {
      canvas: this.canvas,
      play(name, { loop, fade } = {}) { const c = me.clips[name]; if (!c) return; const l = loop ?? c.loop; if (c === me.cur && c.loop && l) return; me.start(name, l, fade ?? (name === 'sleep' || me.cur.name === 'sleep' ? .7 : .28)); },
      set eco(v) { me.eco = !!v; },
      get flying() { return me.isFlying; }, set flying(v) { v = !!v; if (v === me.isFlying) return; me.isFlying = v; if (v && me.cur.name === 'idle') me.start('fly', true, .5); else if (!v && me.cur.name === 'fly') me.start('idle', true, .55); },
      bank(vx, vy) { me.bankIn[0] = +vx || 0; me.bankIn[1] = +vy || 0; me.bankAge = 0; me.hostV.set(clamp(me.bankIn[0] / me.unit, -6, 6), clamp(-me.bankIn[1] / me.unit, -6, 6), 0); },
      look(x, y) { me.lookAt = x == null ? null : [x, y]; }, reach(x, y) { if (x == null) { me.reachAt = null; me.reachSide = null; } else me.reachAt = [x, y]; if (me.reachAt || me.lookAt) me.rect = me.canvas.getBoundingClientRect(); },
      talk(v) { me.talkIn = clamp(+v || 0, 0, 1); me.talkAge = 0; }, mood(m) { if (m in Bee.MOODS) me.moodName = m; },
      pause() { me.running = false; }, resume() { if (!me.running) { me.running = true; me.last = 0; me.kick(); } }, dispose() { me.dispose(); }, setQuality(q) { me.auto = q === 'auto'; const v = QUALITY[q]; if (v) { me.level = q; me.shells = v.shells; me.dprCap = v.dpr; me.applyQuality(); } },
      get info() { return { ...me.renderer.info.render, shells: me.shells, dpr: me.renderer.getPixelRatio(), clip: me.cur.name, core: me }; } }; }
}
