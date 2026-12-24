// 《雪夜来客》剪影纸雕：一只打着灯的纸盒，由远到近是月亮、云环、教堂、三进街屋、圣诞老人、前景树框
import { Group, Mesh, CircleGeometry } from 'three';
import { sheet, lights, halo, flakes, bulb, U, C3 } from './paper.js';
import { blob, limb, curl, disc, star, K, rect, rrect, cutout, line, dense, heart, poly, flake, icing, pine, bareTree, branchSnow, cloud, cloudCurl } from './draw.js';
import { Row, gable, eave, church, garland, IN, wreath } from './town.js';
import * as CAST from './cast.js';
import { TAU, PI, lerp, rng, noise, smooth } from './util.js';

const hill = (P, seed, a = 0.08) => { const Q = dense(P, false, 18); return Q.map((p) => [p[0], p[1] + a * noise(p[0] * 0.9 + seed * 9.1, seed) + a * 0.35 * noise(p[0] * 3.1, seed + 3)]); };
/** 雪地：上缘起伏，垂到画外；带几道刻痕 */
function ground(par, z, P, col, top, o = {}) { const xs = P.map((p) => p[0]), x0 = xs[0], x1 = xs[xs.length - 1], hi = Math.max(...P.map((p) => p[1])), lo = o.lo ?? -3, Q = hill(P, o.seed ?? z, o.a ?? 0.08), q = rng((o.seed ?? 1) * 7 + 2); return sheet(par, [x0, lo, x1, hi + 0.5], z, { color: col, top, gy: [lo + 1, hi], ppm: o.ppm ?? 90, th: 0.12, trans: 0.30, wrap: 0.8 }, (g) => { poly(g, [...Q, [x1, lo], [x0, lo]]); if (o.cuts) cutout(g, () => { for (let i = 0; i < o.cuts; i++) { const k = Math.floor(q() * Q.length), p = Q[k], d = 0.25 + q() * q() * (o.deep ?? 2.6), l = 0.5 + q() * 1.5; limb(g, dense([[p[0] - l / 2, p[1] - d - 0.03], [p[0], p[1] - d + 0.05], [p[0] + l / 2, p[1] - d - 0.04]], false, 6).map((r, i, A) => [...r, 0.002 + 0.016 * Math.sin(i / (A.length - 1) * PI)]), 2); } }); o.more?.(g, Q); }); }

function sky(S) {
  const M = [0.95, 14.7, -23];
  sheet(S, [-12, -4, 12, 28], -24, { color: 0x2f5cab, top: 0x12265a, gy: [11, 25], em: 0x1d4796, emk: 0.62, ppm: 24, th: 0.02, noshadow: 1, tx: 0.16 }, (g) => rect(g, -12, -4, 24, 32));
  const moon = new Group(); moon.position.set(...M); S.add(moon); sheet(moon, [-4, -4, 4, 4], 0, { color: 0xfff0cf, em: 0xffe2ac, emk: 1.15, ppm: 90, th: 0.05, noshadow: 1, tx: 0.2 }, (g) => disc(g, 0, 0, 3.55));
  sheet(moon, [-4, -4, 4, 4], 0.10, { color: 0xf6dfb4, em: 0xf7c98a, emk: 0.88, ppm: 90, th: 0.05, noshadow: 1, tx: 0.2 }, (g) => { const r = rng(12); for (const [x, y, s] of [[-1.2, 1.1, 0.9], [-0.35, 1.75, 0.55], [1.35, 0.5, 0.75], [-1.75, -0.45, 0.5], [0.75, -1.2, 0.62], [-0.5, -1.75, 0.42], [1.9, -0.7, 0.33]]) { const P = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; P.push([x + Math.cos(a) * s * (0.8 + 0.35 * r()), y + Math.sin(a) * s * (0.62 + 0.3 * r())]); } blob(g, P); } cutout(g, () => { disc(g, -0.9, 1.2, 0.20); disc(g, 1.5, 0.35, 0.16); disc(g, 0.7, -1.05, 0.13); }); });
  halo(S, M[0], M[1], M[2] + 0.3, 13, 0xb9ccf0, 0.42); halo(S, M[0], M[1], M[2] + 0.35, 7.5, 0xffdca0, 0.30);
  sheet(S, [-10, 5, 10, 27], -22.6, { color: 0xffe9bd, em: 0xffe0a4, emk: 1.6, ppm: 60, th: 0.02, noshadow: 1 }, (g) => { const r = rng(31); for (let i = 0; i < 120; i++) { const x = lerp(-9.5, 9.5, r()), y = lerp(9.5, 26, r()), d = Math.hypot(x - M[0], y - M[1]); if (d < 5) continue; const s = 0.035 + 0.11 * r() ** 4; r() < 0.35 ? star(g, x, y, s * 1.9, 0.30, 4) : disc(g, x, y, s * 0.6); } });
  // 云：每朵两层纸，外深内浅，刻着卷纹；越往外越深，围出月亮的光洞
  const layer = (z, c0, c1, L) => { const b = [-13, 6, 13, 27]; sheet(S, b, z, { color: c0, ppm: 62, th: 0.14, trans: 0.42, wrap: 1.3 }, (g) => L.forEach((c) => cloud(g, ...c))); sheet(S, b, z + 0.30, { color: c1, ppm: 62, th: 0.12, trans: 0.42, wrap: 1.0 }, (g) => { L.forEach((c) => cloud(g, ...c, 0.17)); cutout(g, () => L.forEach((c) => cloudCurl(g, c[0], c[1], c[2], c[3], c[4]))); }); };
  layer(-21.4, 0x7ea2dc, 0x9dbcec, [[-3.5, 11.9, 5.2, 1.9, 3], [5.6, 13.2, 4.6, 1.7, 5], [-7.6, 16.4, 4.4, 1.6, 4]]);
  layer(-19.8, 0x5077bd, 0x6690d2, [[-6.0, 20.3, 6.4, 2.1, 7], [6.9, 18.4, 5.4, 2.0, 8], [8.0, 10.9, 5.0, 1.9, 9], [-8.0, 11.2, 4.6, 1.8, 10]]);
  layer(-18.0, 0x355aa8, 0x4a72c0, [[-4.6, 23.3, 7.2, 2.3, 13], [5.6, 22.9, 8.0, 2.4, 12], [-8.4, 15.6, 4.2, 1.7, 14], [8.8, 15.0, 4.0, 1.7, 16]]);
}
/** 远山与松林 */
function hills(S) {
  ground(S, -16.6, [[-10, 7.0], [-6, 8.3], [-2, 6.6], [2, 6.4], [6, 8.0], [10, 7.2]], 0x86a9e0, 0x9dbcec, { seed: 3, ppm: 62, more: (g, Q) => { const r = rng(5); for (let i = 0; i < 46; i++) { const p = Q[Math.floor(r() * Q.length)], h = 0.7 + 0.9 * r(); if (Math.abs(p[0]) < 1.6) continue; pine(g, p[0], p[1] - 0.12, h, h * 0.46, i, 0, 5); } } });
}
const lampPost = (g) => { limb(g, [[0, 0, 0.085], [0, 0.5, 0.075], [0, 0.62, 0.05], [0, 3.6, 0.038]], 8); for (const [y, w, h] of [[0, 0.40, 0.14], [0.14, 0.30, 0.10], [0.62, 0.20, 0.07], [2.2, 0.15, 0.06], [3.5, 0.18, 0.07]]) rrect(g, -w / 2, y, w, h, 0.03); for (const s of [-1, 1]) { curl(g, 0, 3.0, s > 0 ? 0.15 : PI - 0.15, 0.18, 0.13, 1.0, s, 0.026, 0.5); curl(g, 0, 3.05, s > 0 ? 0.9 : PI - 0.9, 0.12, 0.10, 0.9, -s, 0.020, 0.5); } };
function lamp(S, x, y, z, s = 1, k = 1, col = 0x121a3e) {
  const G = new Group(); G.position.set(x, y, z); G.scale.setScalar(s); S.add(G); const b = [-0.75, -0.2, 0.75, 5.2]; sheet(G, b, 0, { color: col, ppm: 150, th: 0.05, wrap: 0.8 }, (g) => { lampPost(g); poly(g, [[-0.20, 3.57], [0.20, 3.57], [0.33, 4.25], [-0.33, 4.25]]); poly(g, [[-0.44, 4.24], [0.44, 4.24], [0.20, 4.52], [0.09, 4.56], [0, 4.80], [-0.09, 4.56], [-0.20, 4.52]]); disc(g, 0, 4.80, 0.055); for (let i = 0; i < 9; i++) disc(g, -0.38 + i * 0.095, 4.23, 0.034); cutout(g, () => { poly(g, [[-0.155, 3.64], [-0.03, 3.64], [-0.03, 4.17], [-0.255, 4.17]]); poly(g, [[0.155, 3.64], [0.03, 3.64], [0.03, 4.17], [0.255, 4.17]]); }); });
  sheet(G, b, -0.05, { color: 0xffd28a, em: 0xffae52, emk: 3.0 * k, ppm: 110, noshadow: 1 }, (g) => poly(g, [[-0.18, 3.6], [0.18, 3.6], [0.29, 4.22], [-0.29, 4.22]])); sheet(G, b, 0.07, { color: 0xe6ecfa, ppm: 150, th: 0.05 }, (g) => { icing(g, [[-0.46, 4.26], [-0.2, 4.51], K(0, 4.60), [0.2, 4.51], [0.46, 4.26]], 0.12, 5, 0.7); icing(g, [[-0.21, 0.12], [0.21, 0.12]], 0.12, 6, 0.2); });
  sheet(G, b, 0.09, { color: 0x24513f, top: 0x2e6a50, gy: [2.3, 3], ppm: 170, th: 0.04 }, (g) => wreath(g, 0, 2.62, 0.26, 8)); sheet(G, b, 0.13, { color: 0x9c1b28, ppm: 170, th: 0.03 }, (g) => { for (const q of [-1, 1]) { blob(g, [[0, 2.42], [q * 0.13, 2.50], [q * 0.15, 2.36]]); limb(g, [[0, 2.42, 0.018], [q * 0.08, 2.20, 0.024]], 3); } disc(g, 0, 2.42, 0.03); }); halo(G, 0, 3.92, 0.15, 3.0, 0xff9a3e, 0.55 * k); return G;
}
/** 广场上的圣诞树 */
function tree(S, x, y, z, h) {
  const w = h * 0.62, b = [x - w * 0.7, y - 0.4, x + w * 0.7, y + h + 1.1]; sheet(S, b, z, { color: 0x1c4a55, top: 0x2b6a70, gy: [y, y + h], ppm: 110, th: 0.10, wrap: 1 }, (g) => pine(g, x, y, h, w, 4, 0, 8)); sheet(S, b, z + 0.14, { color: 0xdbe7fb, ppm: 110, th: 0.06 }, (g) => pine(g, x, y, h, w * 0.92, 4, 1, 8));
  const r = rng(77), P = [], O = []; for (let i = 0; i < 9; i++) { const t0 = 0.10 + i * 0.095, Y = y + h * t0, W = w * 0.47 * Math.pow(1 - t0, 0.9), n = Math.max(3, Math.round(W * 6.5)); for (let k = 0; k <= n; k++) { const u = k / n * 2 - 1; P.push([x + u * W, Y + 0.16 * h * 0.1 * (u * u * 2 - 1) + 0.05 * u * h * 0.12]); if (r() < 0.36) O.push([x + u * W + 0.09, Y - 0.12]); } }
  sheet(S, b, z + 0.24, { color: 0xffe0a0, em: 0xffb14e, emk: 5, ppm: 120, th: 0.03, noshadow: 1 }, (g) => P.forEach((p, i) => disc(g, p[0], p[1], 0.042 + 0.018 * (i % 3 === 0)))); sheet(S, b, z + 0.20, { color: 0xb02430, ppm: 120, th: 0.05, foil: 0.5 }, (g) => O.forEach((p) => disc(g, p[0], p[1], 0.085)));
  sheet(S, b, z + 0.26, { color: 0xffe2a0, em: 0xffc566, emk: 4, ppm: 120, th: 0.06, noshadow: 1 }, (g) => { star(g, x, y + h * 1.02, 0.44, 0.42, 5); }); halo(S, x, y + h * 1.02, z + 0.4, 2.6, 0xffb050, 0.6); halo(S, x, y + h * 0.40, z + 0.4, 5.6, 0xff9a40, 0.34);
}
function streets(S) {
  const far = new Row(S, -13.2, [-9, 2, 9, 17], 86, { wall: 0x3a60a8, wallTop: 0x466fb8, gy: [5, 13], roof: 0x4c76bd, trim: 0x6e95d6, snow: 0xcfe0fa, gk: 1.7, glow: 0xffa648 });
  church(far, -1.75, 4.9, 0.86); gable(far, -5.6, 4.7, { w: 2.5, h: 2.6, r: 2.3, seed: 3, floors: 2, timber: 0 }); gable(far, -7.9, 4.6, { w: 2.3, h: 3.4, r: 2.1, seed: 4, floors: 3, timber: 0 }); gable(far, 4.6, 4.6, { w: 2.5, h: 3.0, r: 2.5, seed: 5, floors: 2, timber: 0 }); eave(far, 7.3, 4.6, { w: 3.0, h: 2.4, r: 1.5, seed: 6, dorm: 1, timber: 0, cols: 3 }); far.build();
  ground(S, -12.4, [[-9, 5.3], [-4, 5.0], [0, 4.75], [4, 5.0], [9, 5.4]], 0xa9c4ef, 0xc4d8f8, { seed: 5, ppm: 70, cuts: 14, deep: 1 });
  const R3 = new Row(S, -9.6, [-8, 1.5, 8, 16.5], 96, { wall: 0x274a8e, wallTop: 0x335ba6, gy: [4, 12], roof: 0x2f559c, roofTop: 0x3b66b2, trim: 0x4d78c2, snow: 0xc6d8f7, gk: 1.7 });
  eave(R3, -6.4, 4.2, { w: 3.6, h: 3.5, r: 2.0, seed: 12, floors: 2, dorm: 2, cols: 3, chim: 0.2 }); gable(R3, -3.75, 4.15, { w: 2.5, h: 4.2, r: 2.9, seed: 11, floors: 3, in: [IN.candle, IN.curtain, IN.cat, IN.curtain, IN.child, IN.curtain] }); gable(R3, 6.6, 4.2, { w: 3.0, h: 3.8, r: 2.8, seed: 14, floors: 2, chim: -0.25 }); gable(R3, 3.95, 4.15, { w: 2.6, h: 3.4, r: 2.6, seed: 13, floors: 2, chim: 0.24, in: [IN.curtain, IN.granny] }); R3.build();
  ground(S, -8.7, [[-8, 4.9], [-3.4, 4.5], [0, 4.15], [3.4, 4.45], [8, 4.8]], 0x86a6dd, 0xaac5f3, { seed: 7, ppm: 80, cuts: 16, deep: 1.2 });
  const R2 = new Row(S, -5.8, [-7.2, 1.5, 7.2, 16.5], 112, { wall: 0x1e387a, wallTop: 0x294a92, gy: [3, 11], roof: 0x26468c, roofTop: 0x3156a2, trim: 0x4872bc, snow: 0xb9cdf2, gk: 1.7 });
  gable(R2, -6.3, 3.6, { w: 3.0, h: 4.6, r: 3.0, seed: 23, floors: 3 }); gable(R2, -3.55, 3.55, { w: 2.9, h: 4.9, r: 3.1, seed: 21, floors: 3, chim: 0.24, door: 1, in: [IN.curtain, IN.child, IN.candle, IN.cat, IN.curtain] }); eave(R2, 5.0, 3.55, { w: 4.4, h: 4.4, r: 2.3, seed: 22, floors: 2, dorm: 2, cols: 3, chim: [-0.30, 0.22], shop: IN.bread, shopDoor: -1, in: [IN.granny, IN.curtain, IN.candle], dormIn: [IN.child, IN.curtain] }); R2.build();
  ground(S, -4.7, [[-7.2, 4.1], [-3.2, 3.75], [0, 3.35], [3.2, 3.7], [7.2, 4.0]], 0x6f90cf, 0x9dbbf0, { seed: 9, ppm: 95, cuts: 18, deep: 1.4 });
  const R1 = new Row(S, -2.2, [-7.4, 0.5, 7.4, 17], 128, { wall: 0x142456, wallTop: 0x1d3270, gy: [2, 11], roof: 0x1a2e68, roofTop: 0x233e84, trim: 0x3c62ac, snow: 0xa9c1ee, gk: 1.8 });
  gable(R1, -4.75, 2.75, { w: 4.0, h: 6.1, r: 3.9, seed: 31, floors: 2, shop: IN.toys, in: [IN.child, IN.candle], attic: IN.cat, chim: 0.26 }); gable(R1, 5.35, 2.75, { w: 3.7, h: 6.5, r: 3.6, seed: 34, floors: 3, chim: -0.25, door: 0, in: [IN.curtain, IN.granny, IN.curtain, IN.cat, IN.curtain], attic: IN.candle }); R1.build();
  garland(S, [-3.35, 9.6], [3.75, 9.2], 1.15, -5.3, 19, { wire: 0x16295c }); garland(S, [-3.0, 10.6], [3.0, 10.2], 1.0, -8.9, 17, { wire: 0x2a4a88, k: 3.6 }); garland(S, [-2.95, 8.4], [3.7, 8.9], 0.95, -1.6, 17, { wire: 0x0c1536 });
}
function front(S) {
  // 圣诞老人脚下的雪坡，和身后略亮的一道雪
  ground(S, -0.9, [[-6, 3.55], [-3, 3.2], [0, 2.95], [3, 3.15], [6, 3.6]], 0x7f9fda, 0xb7cff8, { seed: 11, ppm: 110, cuts: 16, deep: 1.0 });
  ground(S, 0.35, [[-6, 2.75], [-3.2, 2.66], [0, 2.56], [3, 2.62], [6, 2.85]], 0x4a69ad, 0x9ab6ec, { seed: 12, ppm: 120, cuts: 26, deep: 2.2, a: 0.05, more: (g) => cutout(g, () => { for (let i = 0; i < 6; i++) { const x = -1.35 - i * 0.62, y = 2.40 + 0.03 * i - (i % 2) * 0.10; blob(g, [[x - 0.13, y], [x, y + 0.045], [x + 0.17, y + 0.01], [x + 0.02, y - 0.045]]); } }) });
  // 前景：雪堆、栅栏、松树、小动物
  const zf = 4.4, D = 0x0a1130; ground(S, 3.0, [[-5.2, 2.35], [-3.4, 2.10], [-1.2, 1.55], [1.2, 1.45], [3.2, 1.95], [5.2, 2.5]], 0x24397a, 0x5a7cc4, { seed: 15, ppm: 130, cuts: 18, deep: 1.6 });
  sheet(S, [-5.2, 0.6, 5.2, 6.4], 2.7, { color: 0x101a42, top: 0x18265a, gy: [2, 6], ppm: 135, th: 0.08, wrap: 1 }, (g) => { pine(g, 4.05, 1.7, 3.9, 2.5, 15, 0, 8); pine(g, 2.95, 1.55, 2.0, 1.35, 16, 0, 6); pine(g, -4.35, 1.8, 2.7, 1.9, 17, 0, 7); });
  sheet(S, [-5.2, 0.6, 5.2, 6.4], 2.86, { color: 0x9db8ec, ppm: 135, th: 0.05, wrap: 0.8 }, (g) => { pine(g, 4.05, 1.7, 3.9, 2.3, 15, 1, 8); pine(g, 2.95, 1.55, 2.0, 1.24, 16, 1, 6); pine(g, -4.35, 1.8, 2.7, 1.75, 17, 1, 7); });
  const at = (g, x, y, d, f) => { g.save(); g.translate(x, y); g.scale(d, 1); f(); g.restore(); };
  sheet(S, [-5, 0.8, 5, 4], 3.2, { color: 0xb9c9ee, top: 0xf2f6ff, gy: [1.4, 2.1], ppm: 180, th: 0.05, wrap: 1 }, (g) => { at(g, 1.42, 1.44, -1, () => CAST.FAUNA.rabbit(g, 0.72)); at(g, 2.14, 1.53, -1, () => CAST.FAUNA.rabbit(g, 0.50)); });
  sheet(S, [-5, 0.8, 5, 4], 3.2, { color: 0x4c1c12, top: 0x7c3420, gy: [1.7, 2.8], ppm: 180, th: 0.05, wrap: 1.2 }, (g) => at(g, -2.25, 1.74, 1, () => CAST.FAUNA.fox(g, 0.80))); sheet(S, [-5, 0.8, 5, 4], 3.25, { color: 0xc9d2e8, ppm: 200, th: 0.03 }, (g) => at(g, -2.25, 1.74, 1, () => CAST.FAUNA.foxLight(g, 0.80)));
  // 树框：左右两棵枯树在画面上方合拢，枝上压着薄雪，垂着星星
  const segs = [], tr = (g) => { segs.length = 0; const m = (P) => { limb(g, P, 14); segs.push(P); }, br = (x, y, a, h, w, seed, d = 5) => bareTree(g, x, y, h, seed, { a, w, d, spread: 0.95, noroot: 1, segs });
    m([[-4.7, -0.5, 0.52], [-4.25, 1.6, 0.36], [-4.12, 4.0, 0.29], [-4.22, 7.0, 0.25], [-4.02, 9.6, 0.20], [-3.45, 11.9, 0.15], [-2.45, 13.5, 0.10], [-1.3, 14.4, 0.06]]); br(-1.3, 14.4, 0.42, 4.6, 0.055, 4, 4); br(-4.05, 9.3, 0.70, 4.3, 0.080, 6, 4); br(-3.72, 11.0, 1.75, 6.5, 0.10, 8); br(-2.9, 12.9, 0.10, 4.4, 0.065, 11, 4); br(-4.2, 7.2, 0.95, 2.8, 0.05, 13, 3); br(-2.4, 13.5, 1.5, 4.0, 0.06, 15, 4);
    m([[4.95, 6.5, 0.24], [4.45, 9.4, 0.19], [3.95, 11.8, 0.14], [3.0, 13.4, 0.09], [1.95, 14.3, 0.055]]); br(1.95, 14.3, PI - 0.45, 4.2, 0.05, 21, 4); br(4.35, 9.9, PI - 0.80, 3.9, 0.075, 23, 4); br(3.9, 11.9, 1.45, 6.0, 0.09, 25); br(3.3, 13.0, PI - 0.05, 3.8, 0.055, 27, 4); };
  sheet(S, [-5.4, -0.5, 5.4, 16.4], zf, { nocast: 1, color: D, top: 0x111c4c, gy: [2, 14], ppm: 128, th: 0.10, wrap: 1, trans: 0.10 }, tr); sheet(S, [-5.4, -0.5, 5.4, 16.4], zf + 0.05, { nocast: 1, color: 0xb9cbee, ppm: 128, th: 0.04, wrap: 0.6 }, (g) => branchSnow(g, segs, 0.018));
  ground(S, 5.0, [[-5.2, 1.75], [-3.2, 1.35], [-1, 0.62], [1.5, 0.45], [3.4, 0.95], [5.2, 1.6]], 0x0e1840, 0x24397c, { seed: 19, ppm: 130, cuts: 10, deep: 0.8 });
  const hang = [[-2.75, 12.6, 1.5, 0], [-1.75, 14.3, 1.6, 1], [2.55, 13.3, 1.4, 0], [1.55, 14.9, 1.3, 2], [3.3, 12.0, 1.3, 1]]; sheet(S, [-5, 8, 5, 16], 4.15, { color: 0xe2ab52, foil: 0.75, ppm: 150, th: 0.05, trans: 0.3 }, (g) => { for (const [x, y, l, k] of hang) { line(g, [[x, y + 1.5], [x, y - l + 0.3]], 0.011); if (k === 0) { star(g, x, y - l, 0.30, 0.42, 5); cutout(g, () => star(g, x, y - l, 0.13, 0.42, 5)); } else if (k === 1) flake(g, x, y - l, 0.27, 5, 0.06); else { disc(g, x, y - l, 0.20); cutout(g, () => star(g, x, y - l, 0.11, 0.4, 4)); } } });
}
export async function make(St) {
  const S = St.scene; U.uKey.value.set(-0.46, 0.66, 0.60).normalize(); U.uKeyC.value.copy(C3(0xb4caff, 0.55)); U.uUp.value.copy(C3(0x6d92da, 0.34)); U.uDn.value.copy(C3(0x33498c, 0.22)); U.uGp.value.set(0.35, 7.6, -13); U.uGr.value = 5.2; U.uGc.value.copy(C3(0xffd6a0, 0.95)); U.uFogC.value.copy(C3(0x5f8ad0)); U.uFog.value.set(26, 0.010);
  sky(S); hills(S); streets(S); tree(S, 1.15, 4.7, -11.6, 4.9); front(S); const L = lamp(S, 3.05, 2.55, -0.55, 1.12, 1); const nick = CAST.santa(S); nick.position.set(-0.30, 2.50, 0); nick.scale.setScalar(1.34); const snow = flakes(S, 900, [-9, -1, -16, 9, 19, 9], { size: 0.075, seed: 21 });
  return { DUR: 10, time: (t) => +t || 0, pose(t) {
    const c = St.cam; c.fov = 40; c.position.set(0, 8.0, 24); c.lookAt(0, 8.0, 0); snow.material.uniforms.uFo.value = 24; snow.material.uniforms.uAp.value = 0.012;
    lights([[1.35, 4.95, 0.62, 5.5, 0xff9e48, 2.1], [3.05, 6.9, 0.2, 7, 0xffa04a, 1.5], [-4.4, 4.7, -0.9, 5, 0xffa04c, 1.6], [4.6, 4.4, -1.2, 4, 0xffa04c, 0.9], [-3.3, 5.0, -4.3, 5, 0xffa04c, 1.3], [3.8, 5.0, -4.4, 5, 0xffa04c, 1.6], [-3.6, 5.6, -8.2, 5, 0xffa550, 1.3], [3.8, 5.4, -8.2, 5, 0xffa550, 1.3], [1.0, 6.4, -10.4, 7, 0xffae5a, 2.4], [-1.6, 6.2, -12.0, 5, 0xffae5a, 1.2], [0, 8.4, -5.0, 5, 0xffa850, 0.7], [0, 8.0, -1.2, 4.5, 0xffa850, 0.5]]);
    return { focus: 24, aperture: 0.0026, bloom: 0.10, vg: 0.34, ex: 1.0, shC: [0, 8, -8], shS: 15 }; } };
}
