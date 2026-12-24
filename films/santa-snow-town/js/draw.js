// 画稿：剪纸用的基本笔法。坐标单位与场景一致，y 向上
import { TAU, PI, clamp, lerp, smooth, noise, rng } from './util.js';

/** 过点的光滑曲线（向心 Catmull-Rom）；点的第三项为 1 表示尖角 */
export function dense(P, closed = false, n = 14) {
  const m = P.length, at = (i) => closed ? P[(i + m) % m] : P[clamp(i, 0, m - 1)], out = [], D = P[0].length, seg = closed ? m : m - 1;
  for (let i = 0; i < seg; i++) { let a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); if (b.c) a = b; if (c.c) d = c; const t = (p, q) => Math.max(1e-4, Math.pow(Math.hypot(q[0] - p[0], q[1] - p[1]), 0.5)), t1 = t(a, b), t2 = t(b, c), t3 = t(c, d);
    for (let k = 0; k < n; k++) { const u = k / n, r = []; for (let q = 0; q < D; q++) { const m1 = a === b ? (c[q] - b[q]) : t2 * ((b[q] - a[q]) / t1 - (c[q] - a[q]) / (t1 + t2) + (c[q] - b[q]) / t2), m2 = d === c ? (c[q] - b[q]) : t2 * ((c[q] - b[q]) / t2 - (d[q] - b[q]) / (t2 + t3) + (d[q] - c[q]) / t3), u2 = u * u, u3 = u2 * u; r.push((2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c[q] + (u3 - u2) * m2); } out.push(r); } }
  if (!closed) out.push(P[m - 1].slice()); return out;
}
export const K = (x, y) => { const p = [x, y]; p.c = 1; return p; }; // 尖角点
export const path = (g, Q) => { g.beginPath(); Q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
export const blob = (g, P) => { path(g, dense(P, true)); g.closePath(); g.fill(); };
export const poly = (g, P) => { path(g, P); g.closePath(); g.fill(); };
export const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
export const rect = (g, x, y, w, h) => g.fillRect(x, y, w, h);
export const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export const line = (g, P, w) => { g.lineWidth = w; path(g, P); g.stroke(); };
/** 挖空 */
export const cutout = (g, f) => { g.save(); g.globalCompositeOperation = 'destination-out'; f(g); g.restore(); };
/** 只保留重叠部分 */
export const clipTo = (g, f) => { g.save(); g.globalCompositeOperation = 'destination-in'; f(g); g.restore(); };
/** 粗细渐变的一笔：P = [[x, y, 半径], ...] */
export function limb(g, P, n = 16) {
  const Q = P.length > 2 ? dense(P, false, n) : [...Array(n + 1)].map((_, i) => P[0].map((v, k) => lerp(v, P[1][k], i / n))), A = [], B = [], m = Q.length; Q.forEach((p) => { p[2] = Math.max(p[2], 0.0008); });
  for (let i = 0; i < m; i++) { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(m - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, x = -dy / l * Q[i][2], y = dx / l * Q[i][2]; A.push([Q[i][0] + x, Q[i][1] + y]); B.push([Q[i][0] - x, Q[i][1] - y]); }
  poly(g, [...A, ...B.reverse()]); disc(g, Q[0][0], Q[0][1], Q[0][2]); disc(g, Q[m - 1][0], Q[m - 1][1], Q[m - 1][2]); return Q;
}
/** 卷须：从 (x,y) 沿 a 方向长 len 后卷成螺旋 */
export function curl(g, x, y, a, len, r, turns, dir, w0, w1 = 0.2) {
  const P = [], n = 14; for (let i = 0; i <= n; i++) P.push([x + Math.cos(a) * len * i / n, y + Math.sin(a) * len * i / n]); let cx = x + Math.cos(a) * len, cy = y + Math.sin(a) * len, h = a; const N = Math.ceil(turns * 30), ds = TAU * turns / N;
  for (let i = 0; i < N; i++) { const R = r * Math.pow(1 - i / N, 0.85) + r * 0.06; h += dir * ds; cx += Math.cos(h) * R * ds; cy += Math.sin(h) * R * ds; P.push([cx, cy]); }
  const m = P.length; const Q = P.map((p, i) => [p[0], p[1], w0 * lerp(1, w1, Math.pow(i / (m - 1), 0.8))]); limb(g, Q.filter((_, i) => i % 2 === 0 || i === m - 1), 3); disc(g, cx, cy, w0 * w1 * 1.9); return [cx, cy];
}
/** 毛边：沿折线铺一串大小不一的圆 */
export function fluff(g, P, r, seed = 1, gap = 0.55) { const Q = dense(P, false, 20); let s = 0; const R = rng(seed * 97 + 5); let nx = 0; for (let i = 0; i < Q.length; i++) { if (i) s += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (s >= nx) { nx = s + r * gap; const k = r * (0.72 + 0.42 * R()); const a = R() * TAU; disc(g, Q[i][0] + Math.cos(a) * r * 0.24, Q[i][1] + Math.sin(a) * r * 0.24, k); } } line(g, Q, r * 1.3); }
export function star(g, x, y, R, r = 0.42, n = 5, rot = 0) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + PI / 2 + i * PI / n, q = i % 2 ? R * r : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
export function heart(g, x, y, s) { g.beginPath(); g.moveTo(x, y - s); g.bezierCurveTo(x - s * 1.5, y + s * 0.1, x - s * 0.75, y + s * 1.15, x, y + s * 0.42); g.bezierCurveTo(x + s * 0.75, y + s * 1.15, x + s * 1.5, y + s * 0.1, x, y - s); g.fill(); }
/** 六角雪花 */
export function flake(g, x, y, R, seed = 1, w = 0.055) {
  const r = rng(seed * 31 + 7), a1 = 0.32 + 0.16 * r(), a2 = a1 + 0.22, l1 = 0.20 + 0.14 * r(), l2 = 0.16 + 0.12 * r(), k = r(); g.save(); g.translate(x, y); g.lineWidth = R * w * 2;
  for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, R); for (const [q, l] of [[a1, l1], [a2, l2], [0.84, 0.12]]) for (const s of [1, -1]) { g.moveTo(0, R * q); g.lineTo(s * R * l * 0.86, R * (q + l * 0.55)); } g.stroke(); if (k < 0.5) { g.beginPath(); g.moveTo(0, R * 0.14); g.lineTo(R * 0.075, R * 0.25); g.lineTo(0, R * 0.36); g.lineTo(-R * 0.075, R * 0.25); g.fill(); } else disc(g, 0, R * 0.98, R * 0.05); g.restore(); }
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; g.lineTo(Math.cos(a) * R * 0.17, Math.sin(a) * R * 0.17); } g.closePath(); g.fill(); g.restore();
}
/** 冬天的枯枝：主干分叉，枝梢带卷 */
export function bareTree(g, x, y, h, seed = 1, o = {}) {
  const r = rng(seed * 131 + 3), tips = []; const go = (x, y, a, len, w, d) => { const b = (r() - 0.5) * 0.5, P = [[x, y, Math.max(o.min ?? 0.0078, w)]], n = 4; let cx = x, cy = y, h = a; for (let i = 0; i < n; i++) { h += b / n + (r() - 0.5) * 0.16 + (PI / 2 - h) * 0.03; cx += Math.cos(h) * len / n; cy += Math.sin(h) * len / n; P.push([cx, cy, Math.max(o.min ?? 0.0078, lerp(w, w * 0.62, (i + 1) / n))]); } limb(g, P, 6); o.segs?.push(P); tips.push([cx, cy, d]);
    if (d <= 0 || w < h * 0.0008) { return; } const m = d > 3 ? 2 : (r() < 0.45 ? 3 : 2); for (let i = 0; i < m; i++) { const s = m === 2 ? (i ? 1 : -1) : i - 1; go(cx, cy, h + s * (0.34 + 0.24 * r()) * (o.spread ?? 1), len * (0.70 + 0.16 * r()), w * (m === 2 ? 0.60 : 0.52), d - 1); } if (r() < 0.8 && d < 6) { const q = P[1 + Math.floor(r() * 3)]; go(q[0], q[1], h + (r() < 0.5 ? 1 : -1) * (0.6 + 0.4 * r()), len * 0.55, w * 0.34, Math.min(d - 1, 2)); } };
  go(x, y, o.a ?? PI / 2, h * 0.27, o.w ?? h * 0.030, o.d ?? 6); if (!o.noroot) { limb(g, [[x - h * 0.055, y - h * 0.01, h * 0.008], [x - h * 0.016, y + h * 0.03, h * 0.022], [x, y + h * 0.1, h * 0.026]], 8); limb(g, [[x + h * 0.06, y - h * 0.01, h * 0.008], [x + h * 0.018, y + h * 0.03, h * 0.022], [x, y + h * 0.1, h * 0.026]], 8); } return tips;
}
/** 冷杉：一层层下垂的枝，枝沿有针叶状的锯齿。k = 0 树形，k = 1 只画枝上的积雪 */
export function pine(g, x, y, h, w, seed = 1, k = 0, tiers = 0) {
  const T = tiers || Math.max(5, Math.round(5 + h * 0.8)), r = rng(seed * 57 + 11); if (!k) limb(g, [[x, y - h * 0.02, h * 0.018], [x, y + h * 0.2, h * 0.014]], 4);
  for (let i = 0; i < T; i++) { const t = i / T, yy = y + h * (0.07 + 0.86 * t), W = w * 0.5 * Math.pow(1 - t, 0.86) + w * 0.028, H = h * (0.24 - 0.10 * t); const top = yy + H, L = [], n = Math.max(5, Math.round(6 + W / h * 34)), j = r() * 9;
    if (!k) { L.push([x, Math.min(top, y + h)]); for (const s of [1, -1]) { const E = []; for (let q = 0; q <= n; q++) { const u = q / n, X = s * W * u, base = yy - H * 0.16 * Math.sin(u * PI * 0.55) + H * 0.10 * u * u; E.push([x + X, base - H * 0.10 * (0.5 + 0.7 * r()) * (1 - 0.3 * u)], [x + X + s * W * 0.45 / n, base + H * 0.055]); } const side = [[x + s * W * 0.18, yy + H * 0.70], [x + s * W * 0.52, yy + H * 0.36], [x + s * W * 0.86, yy + H * 0.15], [x + s * W * 1.05, yy + H * 0.09]]; if (s > 0) L.push(...side, ...E.reverse()); else L.push(...E, ...side.reverse()); } poly(g, L); }
    else { const up = [], dn = [], m = 26; for (let q = 0; q <= m; q++) { const u = q / m * 2 - 1, au = Math.abs(u), X = u * W * 0.97, Y = yy + H * (0.56 * Math.pow(1 - Math.min(1, au / 0.9), 1.35) + 0.13 + 0.03 * Math.sin(u * 9 + j)); up.push([x + X, Y + H * 0.02]); dn.push([x + X, Y - H * (0.08 + 0.24 * Math.pow(0.5 + 0.5 * noise(u * 5 + j, i * 3.1, seed), 1.4) * (1 - 0.7 * au)) * (au > 0.94 ? 0.1 : 1)]); } poly(g, dense([...up, ...dn.reverse()], true, 3)); } }
}
/** 松枝：中轴 + 两侧针叶 */
export function sprig(g, P, L = 0.3, w = 0.012, seed = 1, dens = 26) { const Q = dense(P, false, 24), r = rng(seed); limb(g, P.map((p, i) => [p[0], p[1], lerp(w * 2.2, w, i / (P.length - 1))])); let s = 0, nx = 0, tot = 0; for (let i = 1; i < Q.length; i++) tot += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); for (let i = 1; i < Q.length; i++) { const dx = Q[i][0] - Q[i - 1][0], dy = Q[i][1] - Q[i - 1][1], d = Math.hypot(dx, dy); s += d; while (nx < s) { const a = Math.atan2(dy, dx), u = nx / tot, l = L * (1 - 0.55 * u * u) * (0.8 + 0.35 * r()); for (const k of [1, -1]) { const b = a + k * (0.62 + 0.18 * r()); g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(Q[i][0], Q[i][1]); g.quadraticCurveTo(Q[i][0] + Math.cos(b) * l * 0.6, Q[i][1] + Math.sin(b) * l * 0.6, Q[i][0] + Math.cos(b - k * 0.16) * l, Q[i][1] + Math.sin(b - k * 0.16) * l); g.stroke(); } nx += 1 / dens; } } }
/** 糖霜般的积雪：沿折线（自左向右），上缘圆润，下缘有垂滴 */
export function icing(g, P, th, seed = 1, drip = 0.5) {
  const Q = dense(P, false, 16), S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const T = S[S.length - 1], up = [], n = Math.max(8, Math.round(T / (th * 0.35))), at = (s) => { let i = 0; while (i < S.length - 2 && S[i + 1] < s) i++; const u = (s - S[i]) / (S[i + 1] - S[i] || 1); return [lerp(Q[i][0], Q[i + 1][0], u), lerp(Q[i][1], Q[i + 1][1], u)]; };
  for (let i = 0; i <= n; i++) { const s = T * i / n, p = at(s), e = Math.min(1, Math.sqrt(Math.min(s, T - s) / (th * 1.9) + 0.02)); up.push([p[0], p[1] + th * e * (0.82 + 0.30 * noise(s * 1.1 / th * 0.35 + seed * 7.7, seed))]); } const dn = up.map((p, i) => { const q = at(T * i / n); return [q[0], q[1] - th * 0.12]; }).reverse(); poly(g, [...dense(up, false, 4), ...dn]);
  const r = rng(seed * 17 + 1); let s = th * 0.7; while (s < T - th * 0.6) { const p = at(s), w = th * (0.24 + 0.20 * r()), l = th * drip * (0.25 + 1.6 * r() * r()); limb(g, [[p[0], p[1] + th * 0.25, w * 1.35], [p[0], p[1] - l * 0.4, w * 0.95], [p[0], p[1] - l, w * 0.78]], 6); s += w * (2.0 + 1.5 * r()); }
}
/** 剪纸云：几条圆头长条错开叠放，上面鼓起一排圆弧；e 收缩量，用来做里层的浅色云 */
export function cloud(g, x, y, w, h, seed = 1, e = 0) {
  const r = rng(seed * 71 + 9), pill = (cx, cy, W, H) => { const q = H / 2 - e; if (q > 0.01) rrect(g, cx - W / 2 + e, cy - H / 2 + e, W - 2 * e, H - 2 * e, q); }, H = h * 0.34; pill(x, y, w, H); pill(x - w * (0.10 + 0.10 * r()), y - H * 0.74, w * 0.58, H * 0.8); pill(x + w * (0.16 + 0.12 * r()), y - H * 0.66, w * 0.44, H * 0.62); pill(x + w * (r() - 0.5) * 0.2, y + H * 0.7, w * 0.74, H);
  const n = Math.max(4, Math.round(w / h * 1.5)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, k = Math.sin(u * PI), R = h * (0.15 + 0.24 * k * (0.65 + 0.6 * r())); if (R > e) disc(g, x + (u - 0.5) * w * 0.80, y + H * 0.55 + R * 0.42, R - e); }
}
/** 云上的卷纹 */
export function cloudCurl(g, x, y, w, h, seed = 1) { const r = rng(seed * 71 + 90), W = h * 0.020; for (const [u, v, d, s] of [[-0.12, 0.42, 1, 1], [0.17, 0.30, -1, 0.75], [-0.30, 0.08, -1, 0.55], [0.32, 0.02, 1, 0.5]]) curl(g, x + u * w, y + v * h, d > 0 ? 0.1 : PI - 0.1, h * 0.26 * s, h * 0.12 * s, 1.15, d * (r() < 0.8 ? 1 : -1), W * (0.7 + 0.5 * s), 0.35); }
/** 枝上的薄雪：贴着偏水平的枝条上缘 */
export function branchSnow(g, segs, min = 0.02) { for (const P of segs) { const a = P[0], b = P[P.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (a[2] < min || Math.abs(b[0] - a[0]) / l < 0.42) continue; limb(g, P.map((p, i) => [p[0], p[1] + p[2] * 0.72, i === 0 || i === P.length - 1 ? 0.004 : Math.max(0.012, p[2] * 0.50)]), 8); } }
export const arch = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x + w / 2, y + h - r); g.ellipse(x, y + h - r, w / 2, r, 0, 0, PI); g.closePath(); g.fill(); };
