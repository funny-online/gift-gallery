export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = (x, a = 0, b = 1) => { const t = ramp(x, a, b); return t * t * (3 - 2 * t); };
export const smoother = (x, a = 0, b = 1) => { const t = ramp(x, a, b); return t * t * t * (t * (t * 6 - 15) + 10); };
export const deg = (d) => (d * Math.PI) / 180;

/** 二阶系统的阶跃响应：t 秒，角频率 w，阻尼比 z（<1 会轻微过冲）。所有带重量的动作都用它。 */
export function spring(t, w, z = 0.8) {
  if (t <= 0) return 0;
  if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * t);
  return 1 - e * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
