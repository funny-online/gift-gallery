// 动作：星尘彗尾、爆开的闪光、走路、奔跑、弹起、云幕
import { Points, BufferGeometry, Float32BufferAttribute, Group } from 'three';
import { dustMat, halo, sheet } from './paper.js';
import { TAU, PI, clamp, lerp, smooth, smoother, rng, noise } from './util.js';
import { disc, rect, poly, curl, cutout } from './draw.js';

/** 弹簧：从 0 弹到 1，会稍稍过头再稳住 */
export const spring = (t, w = 11, d = 5.5) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * (Math.cos(w * t) + (d / w) * Math.sin(w * t)));
/** 一次小跳：高 h，历时 d */
export const hop = (t, d, h) => (t <= 0 || t >= d ? 0 : h * 4 * (t / d) * (1 - t / d));

/** 一群会动的光点。P = [{b 出生时刻, c 出生位置, o 偏移, v 速度, s 大小, p 相位, k 亮度}] */
class Sparks {
  constructor(par, P, o = {}) {
    Object.assign(this, { P, life: o.life ?? 3, floor: o.floor ?? 0, drag: o.drag ?? 1.2, g: o.g ?? 0.10, sw: o.swirl ?? 0.05, end: o.end ?? 1e9, fadeOut: o.fadeOut ?? 0.6 }); const n = P.length, g = this.geo = new BufferGeometry(); this.pos = new Float32BufferAttribute(new Float32Array(n * 3), 3); this.k = new Float32BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.pos); g.setAttribute('k', this.k);
    const m = this.mesh = new Points(g, dustMat(o.hex ?? 0xffbe5c)); m.frustumCulled = false; m.renderOrder = 12; par.add(m);
  }
  at(t) {
    const { P, pos, k, life, floor, drag, g, sw } = this, all = 1 - smooth(t, this.end, this.end + this.fadeOut); this.mesh.visible = all > 0; if (!all) return; for (let i = 0; i < P.length; i++) {
      const q = P[i], a = t - q.b, j = i * 3; if (a < 0) { k.array[j + 2] = 0; continue; } const e = (1 - Math.exp(-drag * a)) / drag, w = 0.35 + 0.65 * smooth(a, 0, 0.5), s = sw * smooth(a, 0, 1), d = q.z;
      pos.array[j] = q.c[0] + q.o[0] * w + q.v[0] * e + s * d * Math.sin(a * 1.3 + q.p * 9); pos.array[j + 1] = q.c[1] + q.o[1] * w + q.v[1] * e - g * d * e * e * 0.5 + s * d * Math.cos(a * 1.1 + q.p * 7); pos.array[j + 2] = q.c[2] + q.v[2] * e;
      k.array[j] = q.s; k.array[j + 1] = q.p; k.array[j + 2] = q.k * all * smooth(a, 0, 0.05) * (floor + (1 - floor) * Math.exp(-a / life) + 1.5 * Math.exp(-a / 0.10));
    } pos.needsUpdate = k.needsUpdate = true;
  }
}
/** 彗尾：光点沿 E(τ) 一路洒下，τ 从 t0 到 t1。E 返回世界坐标 */
export function comet(par, E, t0, t1, o = {}) {
  const M = 500, L = [0], A = []; for (let i = 0; i <= M; i++) { A.push(E(lerp(t0, t1, i / M))); if (i) { const p = A[i], q = A[i - 1], d = 24 / Math.max(4, 24 - p[2]); L.push(L[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], (p[2] - q[2]) * 0.5) * d + 1e-6); } }
  const r = rng(o.seed ?? 55), P = [], G = () => (r() + r() + r() - 1.5) / 1.5, w0 = (o.w ?? 1) * 0.16; for (let i = 0; i < (o.n ?? 900); i++) {
    const x = r() * L[M]; let a = 0, b = M; while (b - a > 1) { const m = (a + b) >> 1; L[m] < x ? a = m : b = m; } const f = (x - L[a]) / (L[b] - L[a] || 1), c = A[a].map((v, j) => lerp(v, A[b][j], f)), z = (o.near ? 1 : Math.max(4, 24 - c[2]) / 24), big = r() ** 8, d = o.drift ?? 0.12;
    P.push({ b: lerp(t0, t1, (a + f) / M), c, z, o: [G() * w0 * 1.1 * z, G() * w0 * z, 0], v: [G() * d * z + (o.vx ?? 0), G() * d * z + (o.vy ?? 0), 0], s: (o.s ?? 1) * (0.060 + 0.46 * big) * z, p: r() * 6, k: (o.k ?? 1) * (0.6 + r()) });
  }
  const S = new Sparks(par, P, o), H = halo(par, 0, 0, 0, (o.head ?? 1.1), 0xffc060, 1); H.material.uniforms.c.value.multiplyScalar(1); const base = H.material.uniforms.c.value.clone();
  return { at(t) { S.at(t); const e = E(clamp(t, t0, t1)), on = smooth(t, t0, t0 + 0.15) * (1 - smooth(t, t1, t1 + 0.35)); H.visible = on > 0; H.position.set(e[0], e[1], e[2] + 0.05); H.material.uniforms.c.value.copy(base).multiplyScalar(on * 0.8); this.pos = e; this.on = on; }, E, mesh: S.mesh };
}
/** 一团爆开的金光 */
export function burst(par, c, t0, o = {}) { const r = rng(o.seed ?? 5), P = []; for (let i = 0; i < (o.n ?? 160); i++) { const a = r() * TAU, v = (o.v ?? 3.2) * (0.25 + r()); P.push({ b: t0 + r() * 0.06, c, z: 1, o: [0, 0, 0], v: [Math.cos(a) * v, Math.sin(a) * v * 0.9 + 0.3, (r() - 0.5) * 0.4], s: (o.s ?? 1) * (0.07 + 0.40 * r() ** 6), p: r() * 6, k: (o.k ?? 1.3) * (0.5 + r()) }); } const S = new Sparks(par, P, { life: o.life ?? 0.55, drag: 3.2, g: 1.1, swirl: 0.03 }), H = halo(par, c[0], c[1], c[2], o.r ?? 2.6, 0xffc668, 1), base = H.material.uniforms.c.value.clone(); return { at(t) { S.at(t); const a = t - t0, k = a < 0 ? smooth(a, -0.10, 0) : Math.exp(-a * 3.6); H.visible = k > 0.004; H.material.uniforms.c.value.copy(base).multiplyScalar(k * (o.hk ?? 1.1)); this.k = k; } }; }

/** 两段腿的反解：脚相对胯的位置 → 大腿、小腿的转角 */
const ik = (L, x, y) => { const d = Math.min(0.9999, Math.hypot(x, y)), a = Math.atan2(x, -y), b = Math.acos(d); L.rotation.z = a + b; L.shin.rotation.z = -2 * b; };
/** 走路：n 为走过的步数，A 为半步长。脚踩地时不打滑；o.x/o.y 为起点，返回当前横坐标 */
export function walk(G, n, o = {}) {
  const A = o.A ?? 0.30, s = G.scale.x, k = Math.floor(n + 1e-6), u = n - k, st = A - 2 * A * u, sw = lerp(-A, A, smoother(u)), lift = 0.17 * Math.sin(PI * u) ** 1.2, hh = Math.sqrt(1 - st * st) - 0.004, near = k % 2 === 0, [a, b] = near ? [G.nearLeg, G.farLeg] : [G.farLeg, G.nearLeg];
  ik(a, st, -hh); ik(b, sw, -hh + lift); G.position.y = (o.y ?? 0) + (hh - 1) * s; const c = Math.sin(PI * n); G.sack.rotation.z = 0.022 * Math.sin(TAU * n - 0.6); G.head.rotation.z = 0.018 * Math.sin(TAU * n + 0.4); G.lantern.rotation.z = -G.farArm.rotation.z + 0.10 * (o.swing ?? 1) * Math.sin(PI * n - 0.7) + (o.tilt ?? 0); return (o.x ?? 0) + 2 * A * s * n + c * 0;
}
/** 步数曲线：从 t0 起匀速走 k 步，首尾缓冲 */
export const steps = (t, t0, k, d, e = 0.25) => { const u = clamp((t - t0) / (k * d)); const m = e / (k), f = (x) => (x < m ? x * x / (2 * m) : x > 1 - m ? 1 - m - (1 - x) * (1 - x) / (2 * m) : x - m / 2); return k * f(u) / (1 - m); };
/** 站着时细微的呼吸 */
export const breathe = (G, t, k = 1) => { G.head.rotation.z += 0.012 * k * Math.sin(t * 1.9); G.nearArm.rotation.z += 0.010 * k * Math.sin(t * 1.9 + 0.8); G.lantern.rotation.z += 0.05 * k * Math.sin(t * 2.6); };
/** 雪橇队飞奔 */
export function gallop(T, t, k = 1) { T.deer.forEach((d, i) => { const p = t * 9.2 + i * 1.1, [fn, hn, ff, hf] = d.legs; fn.rotation.z = -0.18 + 0.42 * k * Math.sin(p); ff.rotation.z = -0.12 + 0.42 * k * Math.sin(p - 0.7); hn.rotation.z = 0.12 + 0.40 * k * Math.sin(p + PI * 0.8); hf.rotation.z = 0.10 + 0.40 * k * Math.sin(p + PI * 0.8 - 0.7); d.position.y = d.y0 + 0.045 * k * Math.sin(p + 0.6); d.rotation.z = 0.022 * k * Math.sin(p - 0.4); }); const s = T.sleigh; s.rotation.z = 0.018 * k * Math.sin(t * 3.1); s.position.y = 0.03 * k * Math.sin(t * 3.7 + 1); if (s.santa) { s.santa.head.rotation.z = 0.03 * Math.sin(t * 3.4); s.santa.nearArm.rotation.z = 0.045 * Math.sin(t * 9.2 + 0.5); s.santa.farArm.rotation.z = -0.10 + 0.045 * Math.sin(t * 9.2); } }
/** 铺满画面的云幕，用来转场：一排排云边叠上去，四周都是云边。hw 半宽，h 高 */
export function cloudCurtain(par, z, hw, h, seed, r0 = 1.1) {
  const r = rng(seed * 17), G = new Group(), N = Math.max(4, Math.round(h / 1.9)), C = [[0xb0709c, 0xf0a8a4], [0xd08a98, 0xffc8ac], [0xe8a498, 0xffdcc0], [0xc884a4, 0xffbcb0], [0x9c6cae, 0xe8a4b8]]; G.position.z = z; par.add(G);
  for (let q = 0; q < N; q++) {
    const y = h / 2 - (q + 0.2) * h / N, lo = q === N - 1 ? -h / 2 : y - h / N - 1.4, D = [], w = hw * (0.92 + 0.12 * r()), [c0, c1] = C[(q + seed) % C.length]; for (let x = -w; x < w;) { const R = r0 * (0.55 + 0.75 * r()); D.push([x, y + (r() - 0.5) * r0 * 0.7, R, 1]); if (q === N - 1) D.push([x + 0.3, lo + (r() - 0.5) * r0 * 0.6, R * 0.95, 0]); x += R * 1.15; } for (const s of [-1, 1]) for (let Y = y - 0.6; Y > lo; Y -= 1.1) D.push([s * w, Y, r0 * (0.6 + 0.4 * r()), 0]);
    const b = [-w - 1.8, lo - 1.8, w + 1.8, y + 1.8], f = (g, e) => { rect(g, -w, lo, 2 * w, y - lo); for (const [x, Y, R] of D) disc(g, x, Y, R - e); }, o = { ppm: 60, th: 0.10, trans: 0.5, nocast: 1 }; sheet(G, b, q * 0.16, { color: c0, top: c0, wrap: 1.3, ...o }, (g) => f(g, 0)); sheet(G, b, q * 0.16 + 0.09, { color: c0, top: c1, gy: [y - h / N * 1.1, y + r0], wrap: 1.1, ...o }, (g) => { f(g, r0 * 0.11); cutout(g, () => D.forEach(([x, Y, R, k], i) => { if (k && i % 2 === 0) curl(g, x - R * 0.2, Y + R * 0.05, i % 4 ? 0.2 : PI - 0.2, R * 0.55, R * 0.30, 1.15, i % 4 ? 1 : -1, R * 0.05, 0.35); })); });
  } return G;
}
/** 手里拿的闪烁：烛火、炉火 */
export const flick = (t, s = 0) => 1 + 0.14 * noise(t * 7.3, s, 1) + 0.08 * noise(t * 17, s, 5);
