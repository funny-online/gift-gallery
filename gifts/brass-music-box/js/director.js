// 时间线与镜头：所有画面都是 (上弦进度, 释放后秒数 T, 环境时间) 的纯函数，可任意跳转
import { Vector3 } from 'three';
import { D } from './dims.js';
import { clamp, lerp, ramp, smooth, smoother, spring, deg } from './util.js';
import { MUSIC_START, MUSIC_END, beatAt, cylAngle, BEATS_PER_REV } from './music.js';
import { TAPE_LEN } from './tape.js';

// 各段起点（释放发条后的秒数），与小节对齐
export const CUE = { hasp: 0.35, crack: 0.95, lid: 1.35, iris: 3.5, rise: 3.9, bloom: 5.35, core: 10.3, plaque: 11.4, unroll: 13.0, tape: 15.4, pull: 21.6, end: MUSIC_END + 1.2 };
export const LABELS = { poster: -1, open: 5.0, bud: 5.3, bloom: 11.0, plaque: 15.0, message: 20.6, end: CUE.end + 1.5 };

// 每个机位只声明「哪些点必须入画」和画面安全框（NDC：左 右 下 上），距离与偏移由此反解，任何长宽比都不会裁切
const box = (x, y0, y1, z0, z1) => [-x, x].flatMap((a) => [y0, y1].flatMap((b) => [z0, z1].map((c) => [a, b, c])));
const BOX = box(1.88, 0, 2.05, -1.45, 1.5), LID = [[-1.8, 4.38, -2.15], [1.8, 4.38, -2.15]], PAPER = [[-1.03, 0.1, 3.45], [1.03, 0.1, 3.45]], KEYP = box(0.6, 0.5, 1.5, 1.7, 1.7);
const R = D.RING, FL = box(1.12, 1.75, 2.75, R.z - 1.12, R.z + 1.12);
const FOV = 26;
const SHOT = {
  poster: { p: BOX, pL: [[-3.45, 0, -1.7], [-3.45, 1.2, -1.75]], az: -25, el: 14, elP: 24, L: [-0.93, 0.66, -0.70, 0.62], P: [-0.88, 0.92, -0.62, 0.42], f: [0.1, 1.05, 1.25], ap: 0.030 },
  wind: { p: (q) => (q > 0.5 ? box(1.30, 0.42, 1.62, 1.45, 1.45) : box(1.92, 0, 2.05, 1.35, 1.5)), az: -9, azP: -3, el: 10, elP: 13, L: [-0.80, 0.80, -0.70, 0.80], P: [-0.97, 0.97, -0.56, 0.40], f: [0, 1.0, 1.6], ap: 0.024 },
  open: { p: [...BOX, ...LID], az: -20, el: 21, L: [-0.9, 0.9, -0.90, 0.90], P: [-0.95, 0.95, -0.8, 0.7], f: [0, 1.6, 0.5], ap: 0.020 },
  bloom: { p: FL, pP: box(1.45, 1.9, 3.9, R.z - 0.6, R.z - 0.6), azP: 2, az: 13, el: 27, elP: 25, L: [-0.8, 0.8, -0.66, 0.42], P: [-0.90, 0.90, -0.22, 0.60], f: [0, 2.2, 0.15], ap: 0.018 },
  plaque: { p: () => box(Math.max(plaqueW / 2 + 0.08, 0.95), 2.0, plaqueT, R.z, R.z), pP: box(1.18, 1.9, 3.3, R.z, R.z + 0.3), az: 3, azP: 1.5, el: 13, L: [-0.86, 0.86, -0.62, 0.64], P: [-0.90, 0.90, -0.24, 0.58], f: [0, 2.7, 0.05], ap: 0.015 },
  tape: { p: [...PAPER, ...box(0.9, 0.35, 0.35, 1.5, 1.5), [0, 3.45, R.z]], az: -7, el: 32, L: [-0.9, 0.9, -0.86, 0.84], P: [-0.86, 0.86, -0.74, 0.8], f: [0, 0.6, 1.9], ap: 0.010 },
  end: { p: [...BOX, ...LID, ...PAPER], az: -14, el: 21, L: [-0.80, 0.98, -0.88, 0.90], P: [-0.86, 0.92, -0.74, 0.72], f: [0, 1.0, 1.35], ap: 0.0042 },
};
let plaqueW = 1.2, plaqueT = 3.46; export const setPlaque = (w, h) => { plaqueW = w; plaqueT = 3.46 + (h - 0.52) * 1.25; cache.clear(); };
const cache = new Map();
function solve(k, aspect) {
  const id = k + aspect.toFixed(4); if (cache.has(id)) return cache.get(id);
  const s = SHOT[k], q = clamp((1.2 - aspect) / 0.5), pts = [...(typeof s.p === 'function' ? s.p(q) : s.p), ...(s.pL && q < 0.5 ? s.pL : []), ...(s.pP && q > 0.5 ? s.pP : [])], [l, r, b, t] = s.L.map((v, i) => lerp(v, s.P[i], q)), T = Math.tan(deg(FOV) / 2), azz = q > 0.5 && s.azP !== undefined ? s.azP : s.az, ell = q > 0.5 && s.elP !== undefined ? s.elP : s.el, a = deg(azz), e = deg(ell);
  const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], rt = [Math.cos(a), 0, -Math.sin(a)], up = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  let c = [0, 1.5, 0], d = 12;
  for (let i = 0; i < 24; i++) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], w = (d - dot(v, n)) * T, x = dot(v, rt) / w / aspect, y = dot(v, up) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const dx = ((x0 + x1) / 2 - (l + r) / 2) * d * T * aspect, dy = ((y0 + y1) / 2 - (b + t) / 2) * d * T; c = c.map((v, j) => v + rt[j] * dx + up[j] * dy); d *= Math.max((x1 - x0) / (r - l), (y1 - y0) / (t - b));
  }
  const o = { c, d, az: azz, el: ell, f: s.f, ap: s.ap }; cache.set(id, o); return o;
}
const CUTS = [['open', 0.2, 3.6], ['bloom', 3.9, 8.6], ['plaque', 10.6, 13.9], ['tape', 14.9, 17.9], ['end', CUE.pull, CUE.pull + 7.2]];

export function camera(cam, S, aspect, par, zoom = 1) {
  const pose = (k) => ({ ...solve(k, aspect) });
  const mix = (a, b, t) => ({ c: a.c.map((v, i) => lerp(v, b.c[i], t)), f: a.f.map((v, i) => lerp(v, b.f[i], t)), d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), t)), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), ap: lerp(a.ap, b.ap, t) });
  let p = pose('poster'); p.d *= lerp(1.13, 1, S.intro); p.az -= 5 * (1 - S.intro);
  if (S.engage > 0) p = mix(p, pose('wind'), S.engage);
  for (const [k, a, b] of CUTS) if (S.T > a) p = mix(p, pose(k), smoother(S.T, a, b));
  const T = Math.max(0, S.T), az = deg(p.az + Math.sin(S.time * 0.16) * 0.7 + par.x * 3.2), el = deg(clamp(p.el + Math.sin(S.time * 0.13 + 1) * 0.35 + par.y * 1.8, 4, 60));
  cam.position.set(p.c[0] + Math.sin(az) * Math.cos(el) * p.d, p.c[1] + Math.sin(el) * p.d, p.c[2] + Math.cos(az) * Math.cos(el) * p.d);
  cam.fov = FOV; cam.aspect = aspect; cam.near = Math.max(0.5, p.d * 0.25); cam.far = 60; cam.lookAt(p.c[0], p.c[1], p.c[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const f = V.set(...p.f).applyMatrix4(cam.matrixWorldInverse); return { focus: -f.z, aperture: p.ap * (0.75 + 0.25 * Math.min(1, 10 / p.d)) };
}
const V = new Vector3();

/** T → 各部件姿态 */
export function pose(T) {
  const t = Math.max(0, T);
  // 盒盖：先裂开一条缝，停顿，再以大惯量掀起，末端轻微回弹
  const lid = deg(5.5) * spring(t - CUE.crack, 7, 0.75) + deg(100) * spring(t - CUE.lid, 1.95, 0.8);
  const rise = spring(t - CUE.rise, 2.75, 0.88);
  return {
    lid, hasp: spring(t - CUE.hasp, 8, 0.7), th: T > 0 ? cylAngle(t) : 0,
    iris: smoother(t, CUE.iris, CUE.iris + 0.95), rise, bt: t - CUE.bloom, core: t - CUE.core,
    pr: spring(t - CUE.plaque, 2.6, 0.74), un: spring(t - CUE.unroll, 3.0, 0.72),
    tape: (TAPE_LEN * 0.985) * feed(t - CUE.tape),
    open: smooth(lid, 0.03, 1.2), bloom: smooth(t, CUE.bloom, CUE.core + 1.5), glow: smooth(t, CUE.bloom, CUE.core) * (0.75 + 0.25 * Math.exp(-Math.max(0, t - CUE.core) * 0.5)),
    slide: smooth(beatAt(t), BEATS_PER_REV - 0.45, BEATS_PER_REV - 0.05), vel: T > 0 ? (cylAngle(t + 0.05) - cylAngle(t)) / 0.05 : 0,
  };
}
// 纸带一格一格地被棘齿推出，仍保持整体的加减速
function feed(t) { const x = smoother(t, 0, 4.4), n = 26, f = x * n, i = Math.floor(f); return (i + smooth(f - i, 0.05, 0.75)) / n; }

export function cues() {
  const c = [
    [0.0, (a, t) => { a.burst(t, 0.05, 700, 1.2, 0.3); a.ping(t, 190, 0.12, 0.16); }],
    [CUE.hasp, (a, t) => { a.ping(t, 2900, 0.09, 0.05); a.burst(t, 0.03, 4200, 3, 0.22); a.burst(t + 0.14, 0.03, 2600, 2, 0.12); }],
    [CUE.crack, (a, t) => { a.burst(t, 0.09, 1200, 1, 0.16); a.ping(t, 140, 0.18, 0.18); }],
    [CUE.lid + 0.1, (a, t) => { a.burst(t, 1.7, 330, 6, 0.055, a.dry, 'bandpass', 560); a.burst(t, 1.8, 900, 0.6, 0.03, a.rev, 'bandpass', 2400); }],
    [CUE.lid + 1.75, (a, t) => { a.ping(t, 118, 0.3, 0.2); a.burst(t, 0.06, 800, 1, 0.14); }],
    [CUE.iris, (a, t) => { for (let i = 0; i < 9; i++) a.burst(t + i * 0.09, 0.03, 3600 + i * 160, 4, 0.05); }],
    [CUE.rise, (a, t) => a.burst(t, 1.3, 620, 3, 0.035, a.dry, 'bandpass', 1250)],
    [CUE.plaque, (a, t) => { for (let i = 0; i < 12; i++) a.burst(t + i * 0.085, 0.018, 4800, 5, 0.035); }],
    [CUE.unroll, (a, t) => { a.burst(t, 0.75, 1900, 2.5, 0.05, a.dry, 'bandpass', 4200); a.ping(t + 0.72, 3520, 0.6, 0.03, a.rev); a.ping(t + 0.72, 1318, 0.3, 0.03); }],
  ];
  [0, 1, 2.4, 3.8].forEach((o, l) => { for (let i = 0; i < 6; i++) c.push([CUE.bloom + o + i * 0.075, (a, t) => { a.burst(t, 0.022, 3000 + l * 600 + i * 90, 5, 0.06); a.ping(t, 2093 * (1 + l * 0.125), 0.16, 0.012, a.rev); }]); });
  for (let i = 0; i < 26; i++) c.push([CUE.tape + 0.5 + i * 0.13, (a, t) => { a.burst(t, 0.05, 2400, 0.8, 0.035); a.burst(t + 0.02, 0.016, 5200, 4, 0.04); }]);
  for (let t = MUSIC_START; t < MUSIC_END; t += 0.187) c.push([t, (a, x) => a.burst(x, 0.012, 5600, 5, 0.011)]); // 调速器极轻的嗒嗒声
  return c.sort((x, y) => x[0] - y[0]);
}
export { D };
