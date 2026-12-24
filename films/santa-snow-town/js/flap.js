// 纸片立起的动作：快起，冲过头约一成，抖两三下，停住。
// 模型与参数取自 xikhar/papercraft（MIT License, Copyright (c) 2026 Shikhar，全文见 ../LICENSES/papercraft.txt）references/motion.md 第 2、4 节；
// 这里改写成预先积分好的查表，保证画面只是时间的函数，可以乱序渲染。
const F = { k: 62, c: 5, hz: 4.5, z: 0.04, drag: 3.5, fric: 2.2, H: 1 / 240 };
const build = (size) => {
  const t = Math.min(1, Math.max(0, (size - 0.12) / 0.58)), fs = 1.14 - 0.26 * t, wob = 1 + t, w = 2 * Math.PI * F.hz, w2 = w * w, k = F.k * fs * fs, c = F.c * fs * (1 - 0.5 * t), cL = 2 * w * F.z / Math.sqrt(wob), dr = F.drag / Math.sqrt(wob), fr = F.fric * fs * (1 + 0.8 * t);
  const P = [0]; let p = 0, v = 0, locked = false; for (let i = 0; i < 400; i++) { if (p >= 1) locked = true; const av = Math.abs(v), a = locked ? -w2 * (p - 1) - (cL + dr * av + fr / (av + 0.05)) * v : k * (1 - p) - c * v; v += a * F.H; p += v * F.H; if (locked && Math.abs(p - 1) < 0.002 && Math.abs(v) < 0.024) { p = 1; v = 0; } P.push(p); } return P;
};
const T = {}; 
/** 0 平躺，1 立直；t 为触发后的秒数，size 0.2（小，利落）到 0.7（大，稍慢、甩得更多） */
export const flap = (t, size = 0.4) => { if (t <= 0) return 0; const P = T[size] ??= build(size), x = t / F.H, i = Math.floor(x); return i >= P.length - 1 ? 1 : P[i] + (P[i + 1] - P[i]) * (x - i); };
/** 让一张纸绕底边立起；过冲时顺带扭一点，看着才像纸而不是木板。s 为 ±1，让相邻的纸扭向不同 */
export const rise = (G, t, size = 0.4, s = 1, lean = 0) => { const p = flap(t, size); G.visible = t > 0; G.rotation.x = -(Math.PI / 2 * 0.96) * (1 - p) - lean; G.rotation.y = p > 0.9 ? 0.9 * s * (p - 1) : 0; return p; };
/** 微风：同一阵风从左吹到右，每棵树慢慢轮到。返回弧度，最多约 1.6 度 */
export const wind = (t, x, k = 1) => { const g = 0.5 + 0.32 * Math.sin(x * 0.35 - t * 1.1) + 0.18 * Math.sin(x * 0.61 - t * 1.9 + 1.3); return 0.028 * k * (0.5 * (g - 0.3) + (0.35 + 0.65 * g) * 0.55 * Math.sin(t * 3.1 - x * 0.5)); };
