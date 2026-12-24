// 成片时间表：♩=132，三拍子，20 小节，约 27.3 秒。画面和声音都从这里取时间，保证对得上。
// 每个镜头用一条变速曲线，把成片时间对应到镜头内部的动作时间（src.js）
import * as S from './src.js';
export const BEAT = 60 / 132, BAR = BEAT * 3, FPS = 30, at = (b, k = 0) => b * BAR + k * BEAT;
const E = 2 * S.BAR;
/** 变速曲线：过各点、不回头，两端保持速度（切镜前后不会停顿） */
const ramp = (R) => { const n = R.length, d = R.slice(1).map((r, i) => (r[1] - R[i][1]) / (r[0] - R[i][0])), m = R.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))); return (t) => { let i = 0; while (i < n - 2 && t > R[i + 1][0]) i++; const h = R[i + 1][0] - R[i][0], s = Math.min(1, Math.max(0, (t - R[i][0]) / h)), a = s * s, b = a * s; return (2 * b - 3 * a + 1) * R[i][1] + (b - 2 * a + s) * h * m[i] + (3 * a - 2 * b) * R[i + 1][1] + (b - a) * h * m[i + 1]; }; };
/** [镜头, 起始小节, 变速曲线 [[成片拍数, 镜头内秒], ...], 该镜头在 src 里的起点秒] */
export const SEG = [
  ['k0', 0, [[0, 0], [3, 1.3636]], null],
  ['k1', 1, [[0, 0.36], [2.3, 2.02], [6, S.T[1]]], 0],
  ['k2', 3, [[0, 2.6], [3.4, 5.1], [6, 7.9], [9, 10.0]], S.T[1]],
  ['k4', 6, [[0, 1.35], [2, 2 * S.BAR], [4, 3 * S.BAR], [6, 6.45]], S.T[3]],
  ['k5', 8, [[0, 0.80], [1, 1.95], [2.6, 2.95], [3.4, 3.6], [4.8, 4.45], [5.6, 5.05], [6.8, 5.6], [9, S.T[5] - S.T[4]]], S.T[4]],
  ['k6', 11, [[0, 0], [6, E]], S.T[5]],
  ['k7', 13, [[0, 0.15], [3, 1.85], [6, E]], S.T[6]],
  ['k8', 15, [[0, 0], [6, E]], S.T[7]],
  ['k9', 17, [[0, 0], [1, 0.80], [2.5, 3.40], [4.5, 5.19], [7.2, 7.0], [7.8, 7.6], [9, 8.5]], S.T[8]],
].map(([k, b, rows, src], i, A) => ({ k, src, t0: at(b), t1: at(A[i + 1]?.[1] ?? 20), warp: ramp(rows.map(([q, x]) => [q * BEAT, x])) }));
export const DUR = at(20), T = SEG.map((s) => s.t0).concat(DUR);
/** 镜头 s 里动作时间 x → 成片时间；落在剪掉的部分时返回 null */
export const when = (s, x, clip = false) => { const L = s.t1 - s.t0; let a = 0, b = L; if (x < s.warp(0) - 1e-4) return clip ? s.t0 : null; if (x > s.warp(L) + 1e-4) return clip ? s.t1 : null; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; s.warp(m) < x ? a = m : b = m; } return s.t0 + (a + b) / 2; };
/** src 的整片时间 → 成片时间 */
const map = (x) => { let s = SEG[1]; for (const q of SEG) if (q.src !== null && q.src <= x + 1e-6) s = q; return when(s, x - s.src); };
export const CUES = Object.fromEntries(Object.entries(S.CUES).map(([k, v]) => [k, Array.isArray(v) ? v.map(map).filter((x) => x !== null) : map(v)]));
/** 关键画面 */
export const KEY = Object.fromEntries([['k0', 0.35, 0], ['k1', 3.45, 1], ['k2', 5.1, 2], ['k3', 9.9, 2], ['k4', 2.3, 3], ['k5', 6.88, 4], ['k6', 2.55, 5], ['k7', 1.9, 6], ['k8', 1.75, 7], ['k9', 6.6, 8]].map(([k, x, i]) => [k, when(SEG[i], x, true)]));
export const CAPS = [['今夜，他路过这座小镇', 0.12, at(2, 1.2)], ['每扇窗里，都亮着灯', at(8, 0.1), at(9, 1.6)]];
