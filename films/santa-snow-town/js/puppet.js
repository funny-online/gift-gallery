// 人物共用零件：毛皮（壳层法）、毛发束、两段式手臂、行走步态
import { Mesh, Group, InstancedBufferGeometry, InstancedBufferAttribute, DoubleSide, mergeGeometries, Matrix4, Vector3, Quaternion } from 'three';
import { uber } from './mat.js';
import { Surf, Tube, curve, sdf, sd, lin, tube } from './geo.js';
import { TAU, PI, clamp, lerp, smooth, noise, rng, V, hash } from './util.js';

export const mesh = (g, m, parent, cast = true) => { const o = new Mesh(g, m); if (cast) o.layers.enable(1); if (parent) parent.add(o); o.frustumCulled = false; return o; };
/** 毛皮：底面 + N 层外壳，着色器里按发丝剔除 */
export function fur(geo, o, parent) {
  const n = o.n ?? 14, g = new InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv', 'color']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); g.instanceCount = n;
  g.setAttribute('shell', new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i / (n - 1))), 1)); const m = new Mesh(g, uber({ color: 0xf1ece4, rough: 0.9, sss: 0.8, shells: 1, len: 0.03, den: [60, 60], ...o })); m.frustumCulled = false; if (parent) parent.add(m); return m;
}
/** 毛发束：list = [{p:路径点, r:半径, flat, seed}] */
export function strands(list, seg = 10, rad = 6) {
  return mergeGeometries(list.map((s) => { const P = curve(s.p, seg), t = new Tube(rad, seg), F = s.flat ?? 0.6; t.path(P, (v, a) => s.r * smooth(v, -0.45, 0.25) * Math.pow(Math.max(0, 1 - Math.pow(v, 1.7)), 0.72) * (1 - (1 - F) * Math.abs(Math.sin(a))) + 0.0004); const uv = t.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + (s.seed ?? 0) * 7.13, uv.getY(i) + (s.seed ?? 0) * 3.7); return t.geo; }));
}
/** 两段 IK：返回肘的位置 */
export function elbow(S, H, l1, l2, pole) { const d = V.sub(H, S), L = Math.min(V.len(d), (l1 + l2) * 0.999), u = V.norm(d), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = V.norm(V.sub(pole, V.mul(u, V.dot(pole, u)))); return V.add(S, V.add(V.mul(u, a), V.mul(p, h))); }
/** 行走：ph 一个周期 0..1，返回脚的前后、抬高、俯仰 */
export function foot(ph, stride, lift = 0.12) { ph = ((ph % 1) + 1) % 1; const st = 0.60; if (ph < st) { const q = ph / st; return { z: lerp(stride / 2, -stride / 2, q), y: 0.035 * smooth(q, 0.72, 1), rx: lerp(-0.32, 0, smooth(q, 0, 0.18)) + 0.55 * smooth(q, 0.68, 1) }; } const q = (ph - st) / (1 - st); return { z: lerp(-stride / 2, stride / 2, q * q * (3 - 2 * q)), y: 0.035 * (1 - q) + lift * Math.pow(Math.sin(PI * Math.pow(q, 0.8)), 1.2), rx: lerp(0.55, -0.32, smooth(q, 0.05, 0.95)) }; }
export function aim(o, from, to, roll = 0) { const d = new Vector3(...V.sub(to, from)).normalize(); o.position.set(...from); o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d); if (roll) o.rotateY(roll); return o; }

/** 袖子：肩—肘—腕，肘弯处有褶 */
export class Arm {
  constructor(parent, mat, o = {}) { this.o = { l1: 0.27, l2: 0.27, r0: 0.105, r1: 0.082, r2: 0.098, seed: 1, ...o }; this.t = new Tube(18, 22, { dyn: true }); this.m = mesh(this.t.geo, mat, parent); this.g = parent; }
  set(S, H, pole) {
    const o = this.o, E = elbow(S, H, o.l1, o.l2, pole); this.E = E; this.dir = V.norm(V.sub(H, E)); const P = curve([S, V.mix(S, E, 0.55), V.add(V.mix(E, V.mix(S, H, 0.5), 0.10), [0, 0, 0]), V.mix(E, H, 0.5), H], 22), sd2 = o.seed * 5;
    this.t.path(P, (v, a) => { let r = v < 0.5 ? lerp(o.r0, o.r1, smooth(v, 0, 0.5)) : lerp(o.r1, o.r2, smooth(v, 0.5, 1)); const b = Math.exp(-Math.pow((v - 0.5) / 0.22, 2)); r *= 1 + 0.055 * b * Math.sin(v * 62 + a * 1.5 + sd2) + 0.05 * noise(v * 5 + sd2, Math.cos(a) * 1.4, Math.sin(a) * 1.4); return r * (0.7 + 0.3 * smooth(v, 0, 0.12)); });
  }
}
/** 连指手套；局部 +y 为手腕指向指尖，+x 为拇指侧 */
export function mitten(s = 1, fist = 1) {
  return sdf((p) => { const [x, y, z] = p; let d = sd.ell(p, [0, 0.045, 0.002], [0.052, 0.062, 0.043]); d = sd.un(d, sd.ell(p, [0, fist ? 0.075 : 0.11, fist ? 0.026 : 0.006], [0.046, fist ? 0.040 : 0.058, fist ? 0.036 : 0.028]), 0.03); d = sd.un(d, sd.cap(p, [0.035, 0.035, 0.012], [fist ? 0.045 : 0.075, fist ? 0.080 : 0.078, fist ? 0.045 : 0.014], 0.022, 0.018), 0.018); return sd.un(d, sd.cap(p, [0, -0.02, 0], [0, 0.03, 0], 0.036), 0.03); }, [-0.09, -0.07, -0.07], [0.12, 0.19, 0.09], 34).scale(s, s, s);
}
/** 靴子：原点在脚踝正下方地面 */
export function boot(h = 0.34, w = 1) {
  return sdf((p) => { const [x, y, z] = p; let d = sd.ell(p, [0, 0.062, 0.095], [0.070, 0.066, 0.115]); d = sd.un(d, sd.ell(p, [0, 0.07, -0.02], [0.062, 0.075, 0.075]), 0.05); d = sd.un(d, sd.cap(p, [0, 0.09, -0.015], [0, h, -0.02], 0.062, 0.078), 0.06); d += 0.0035 * Math.sin(y * 85 + z * 25) * smooth(y, 0.09, 0.13) * (1 - smooth(y, 0.2, 0.26)); d = Math.max(d, -y + 0.004); const sole = sd.box([x, y, z], [0, 0.018, 0.045], [0.066 - 0.012 * smooth(z, 0.05, 0.2) , 0.02, 0.155], 0.018); return Math.min(d, sole); }, [-0.12 * w, -0.01, -0.13], [0.12 * w, h + 0.02, 0.24], 46, (p) => (p[1] < 0.034 ? [0.35, 0.3, 0.28] : [1, 1, 1]));
}
