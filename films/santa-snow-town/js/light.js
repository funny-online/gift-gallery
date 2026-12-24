// 光场：把所有静态暖光（路灯、窗、灯串、圣诞树）连同房屋遮挡一起烘焙进三维网格。
// T0 = 总照度 rgb；T1 = 方向 × 亮度。任何材质、雪花、雾都从里面取光，所以灯再多也不增加着色开销
import { Data3DTexture, RGBAFormat, HalfFloatType, LinearFilter, ClampToEdgeWrapping, DataUtils } from 'three';
import { U } from './mat.js';
import { lin } from './geo.js';
export class LightField {
  constructor() { this.src = []; this.occ = []; }
  /** r 影响半径；soft 光源大小；skip 不被该编号的房屋遮挡 */
  point(p, hex, k, r = 12, o = {}) { const c = Array.isArray(hex) ? hex : lin(hex); this.src.push({ p, c: c.map((x) => x * k), r, s: o.soft ?? 0.15, n: o.n, skip: o.skip ?? -1 }); }
  box(x, z, ry, w, d, y0, y1, id = -2) { this.occ.push({ x, z, c: Math.cos(ry), s: Math.sin(ry), hw: w / 2, hd: d / 2, y0, y1, id, R: Math.hypot(w, d) / 2 }); }
  bake(min, size, h, tag) {
    const n = size.map((s) => Math.max(2, Math.round(s / h))), [nx, ny, nz] = n, N = nx * ny * nz, A = new Float32Array(N * 3), D = new Float32Array(N * 3), st = [size[0] / nx, size[1] / ny, size[2] / nz], one = h > 1.2;
    for (const L of this.src) {
      const [px, py, pz] = L.p, r = L.r, r2 = r * r, lo = [0, 1, 2].map((a) => Math.max(0, Math.floor((L.p[a] - r - min[a]) / st[a]))), hi = [0, 1, 2].map((a) => Math.min(n[a] - 1, Math.ceil((L.p[a] + r - min[a]) / st[a]))); if (lo.some((v, a) => v > hi[a])) continue;
      const oc = this.occ.filter((o) => o.id !== L.skip && Math.hypot(o.x - px, o.z - pz) < r + o.R), [cr, cg, cb] = L.c, s2 = L.s + (one ? h * h * 0.12 : 0), nn = L.n;
      for (let k = lo[2]; k <= hi[2]; k++) { const z = min[2] + (k + 0.5) * st[2], dz = pz - z; for (let j = lo[1]; j <= hi[1]; j++) { const y = min[1] + (j + 0.5) * st[1], dy = py - y; for (let i = lo[0]; i <= hi[0]; i++) {
        const x = min[0] + (i + 0.5) * st[0], dx = px - x, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r2) continue; const d = Math.sqrt(d2) + 1e-4; let w = 1 - d2 / r2; w = w * w / (d2 + s2);
        if (nn) { const q = -(dx * nn[0] + dy * nn[1] + dz * nn[2]) / d; if (q < -0.05) continue; w *= Math.min(1, q + 0.05) * 1.6; }
        let hit = false; for (const o of oc) { const ax = x - o.x, az = z - o.z, lx = ax * o.c - az * o.s, lz = ax * o.s + az * o.c, vx = dx * o.c - dz * o.s, vz = dx * o.s + dz * o.c; let t0 = 0.02, t1 = 0.98;
          for (let a = 0; a < 3 && t0 < t1; a++) { const p = a === 0 ? lx : a === 1 ? y - (o.y0 + o.y1) / 2 : lz, v = a === 0 ? vx : a === 1 ? dy : vz, e = a === 0 ? o.hw : a === 1 ? (o.y1 - o.y0) / 2 : o.hd; if (Math.abs(v) < 1e-6) { if (Math.abs(p) > e) t0 = 2; } else { let q0 = (-e - p) / v, q1 = (e - p) / v; if (q0 > q1) { const t = q0; q0 = q1; q1 = t; } if (q0 > t0) t0 = q0; if (q1 < t1) t1 = q1; } }
          if (t0 < t1) { hit = true; break; } }
        if (hit) continue; const q = ((k * ny + j) * nx + i) * 3, a = cr * w, b = cg * w, c = cb * w, l = (a * 0.4 + b * 0.4 + c * 0.2) / d; A[q] += a; A[q + 1] += b; A[q + 2] += c; D[q] += dx * l; D[q + 1] += dy * l; D[q + 2] += dz * l;
      } } }
    }
    const f = DataUtils.toHalfFloat, mk = (S) => { const o = new Uint16Array(N * 4); for (let i = 0; i < N; i++) { o[i * 4] = f(Math.min(S[i * 3], 6e4)); o[i * 4 + 1] = f(S[i * 3 + 1]); o[i * 4 + 2] = f(S[i * 3 + 2]); o[i * 4 + 3] = 15360; } const t = new Data3DTexture(o, nx, ny, nz); t.format = RGBAFormat; t.type = HalfFloatType; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = ClampToEdgeWrapping; t.needsUpdate = true; return t; };
    U[`t${tag}0`].value = mk(A); U[`t${tag}1`].value = mk(D); U[`u${tag}0`].value.set(...min); U[`u${tag}1`].value.set(...size); return N;
  }
}
