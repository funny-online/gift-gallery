// 数学小工具：全部是纯函数，随机数都带种子，保证任意一帧可重复画出
export const TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const deg = (d) => d * PI / 180;
export const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
export const pulse = (x, a, b, c, d) => smooth(x, a, b) * (1 - smooth(x, c, d));
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const f3 = (t) => t * t * (3 - 2 * t);
export function noise(x, y = 0, z = 0) { // 值噪声，-1..1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f3(x - X), v = f3(y - Y), w = f3(z - Z);
  const L = (k) => lerp(lerp(hash(X, Y, k), hash(X + 1, Y, k), u), lerp(hash(X, Y + 1, k), hash(X + 1, Y + 1, k), u), v);
  return lerp(L(Z), L(Z + 1), w) * 2 - 1;
}
export const fbm = (x, y = 0, z = 0, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; z = z * 2.03 + 1.7; a *= 0.5; } return s; };
/** 关键帧样条：rows = [[t, ...数值]]，单调保形，速度连续，不过冲 */
export function track(rows) {
  const n = rows.length, m = rows[0].length, S = rows.map((k, i) => k.map((v, j) => {
    if (!j || !i || i === n - 1) return 0; const a = rows[i - 1], b = rows[i + 1], h0 = k[0] - a[0], h1 = b[0] - k[0], p = (v - a[j]) / h0, q = (b[j] - v) / h1;
    if (p * q <= 0) return 0; const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; return (w0 + w1) / (w0 / p + w1 / q);
  }));
  return (t) => { let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const a = rows[i], b = rows[Math.min(i + 1, n - 1)], h = (b[0] - a[0]) || 1, s = clamp((t - a[0]) / h), s2 = s * s, s3 = s2 * s, r = [];
    for (let j = 1; j < m; j++) r.push((2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * S[i][j] + (3 * s2 - 2 * s3) * b[j] + (s3 - s2) * h * S[Math.min(i + 1, n - 1)][j]); return r; };
}
// 三元数组向量
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], rotY: (a, r) => { const c = Math.cos(r), s = Math.sin(r); return [a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c]; }, rotX: (a, r) => { const c = Math.cos(r), s = Math.sin(r); return [a[0], a[1] * c - a[2] * s, a[1] * s + a[2] * c]; }, rotZ: (a, r) => { const c = Math.cos(r), s = Math.sin(r); return [a[0] * c - a[1] * s, a[0] * s + a[1] * c, a[2]]; } };
