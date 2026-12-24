// 几何工具：倒角盒、旋成体、放样管、可逐帧更新的参数曲面，以及把隐式曲面（SDF）变成网格的 surface nets
import { BufferGeometry, Float32BufferAttribute, BufferAttribute, DynamicDrawUsage, Matrix4, Color, Shape, Path, ExtrudeGeometry, mergeGeometries, toCreasedNormals, Vector3 } from 'three';
import { TAU, clamp, lerp, smooth, V } from './util.js';

const mk = (p, n, uv, idx) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); return g; };

/** 倒角盒：44 个三角形，法线在倒角上过渡，看上去是圆角。uv 以米为单位，u 沿最长边 */
export function cbox(w, h, d, b = 0.02) {
  const H = [w / 2, h / 2, d / 2]; b = Math.min(b, ...H.map((x) => x * 0.9)); const p = [], n = [], uv = [], idx = [], id = {}, ax = [w, h, d], long = ax.indexOf(Math.max(...ax));
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const c = [0, 0, 0], u = (a + 1) % 3, v = (a + 2) % 3; c[a] = s * H[a]; c[u] = i * (H[u] - b); c[v] = j * (H[v] - b); id[`${a}${s}${i}${j}`] = p.length / 3; p.push(...c); const N = [0, 0, 0]; N[a] = s; n.push(...N);
    const [e, f] = u === long ? [u, v] : v === long ? [v, u] : [u, v]; uv.push(c[e] + (a === long ? 7 : 0), c[f] + a * 3.7);
  }
  const at = (a, s, c) => { const u = (a + 1) % 3, v = (a + 2) % 3; return id[`${a}${s[a]}${s[u]}${s[v]}`]; };
  const tri = (a, b2, c) => { const P = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], N = V.cross(V.sub(P(b2), P(a)), V.sub(P(c), P(a))), m = V.add(V.add(P(a), P(b2)), P(c)); V.dot(N, m) > 0 ? idx.push(a, b2, c) : idx.push(a, c, b2); };
  const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); };
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const u = (a + 1) % 3, v = (a + 2) % 3, S = (i, j) => { const k = [0, 0, 0]; k[a] = s; k[u] = i; k[v] = j; return at(a, k); }; quad(S(-1, -1), S(1, -1), S(1, 1), S(-1, 1)); }
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const i of [1, -1]) for (const j of [1, -1]) { const S = (k) => { const s = [0, 0, 0]; s[a] = k; s[u] = i; s[v] = j; return s; }; quad(at(u, S(-1)), at(u, S(1)), at(v, S(1)), at(v, S(-1))); } }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]));
  return mk(p, n, uv, idx);
}

/** 参数曲面：f(u,v,i,j) 返回 [x,y,z]；wrap 表示 u 方向闭合。可反复 update */
export class Surf {
  constructor(nu, nv, { wrap = true, flip = false, su = 1, sv = 1, dyn = false } = {}) {
    this.nu = nu; this.nv = nv; this.wrap = wrap; this.flip = flip; const W = nu + 1, n = W * (nv + 1), uv = new Float32Array(n * 2), idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i; uv[k * 2] = i / nu * su; uv[k * 2 + 1] = j / nv * sv; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
    this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); const g = this.geo = new BufferGeometry(); this.ap = new BufferAttribute(this.p, 3); this.an = new BufferAttribute(this.n, 3); if (dyn) { this.ap.setUsage(DynamicDrawUsage); this.an.setUsage(DynamicDrawUsage); }
    g.setAttribute('position', this.ap); g.setAttribute('normal', this.an); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx);
  }
  update(f) {
    const { nu, nv, p, n, wrap } = this, W = nu + 1, sg = this.flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = (j * W + i) * 3; if (wrap && i === nu) { const q = j * W * 3; p[k] = p[q]; p[k + 1] = p[q + 1]; p[k + 2] = p[q + 2]; } else { const r = f(i / nu, j / nv, i, j); p[k] = r[0]; p[k + 1] = r[1]; p[k + 2] = r[2]; } }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const i0 = i > 0 ? i - 1 : wrap ? nu - 1 : 0, i1 = i < nu ? i + 1 : wrap ? 1 : nu, a = (j * W + i0) * 3, b = (j * W + i1) * 3; let j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1); const c = (j0 * W + i) * 3, d = (j1 * W + i) * 3;
      let ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]; const vx = p[d] - p[c], vy = p[d + 1] - p[c + 1], vz = p[d + 2] - p[c + 2];
      if (ux * ux + uy * uy + uz * uz < 1e-12) { const jj = j < nv / 2 ? j + 1 : j - 1, a2 = (jj * W + i0) * 3, b2 = (jj * W + i1) * 3; ux = p[b2] - p[a2]; uy = p[b2 + 1] - p[a2 + 1]; uz = p[b2 + 2] - p[a2 + 2]; }
      let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = sg / (Math.hypot(x, y, z) || 1), k = (j * W + i) * 3; n[k] = x * l; n[k + 1] = y * l; n[k + 2] = z * l;
    }
    this.ap.needsUpdate = this.an.needsUpdate = true; return this;
  }
}
/** 旋成体。pts = [[半径, 高]...]，自下而上，尖点之间自动细分倒圆由调用者给出 */
export function lathe(pts, n = 24) { const m = pts.length - 1; return new Surf(n, m, { flip: pts[m][1] >= pts[0][1] }).update((u, v, i, j) => { const a = u * TAU, r = pts[j][0]; return [Math.sin(a) * r, pts[j][1], Math.cos(a) * r]; }).geo; }
/** 平滑折线：Catmull-Rom 重采样 */
export function curve(pts, n, closed = false) {
  const N = pts.length, out = [], seg = closed ? N : N - 1, P = (i) => closed ? pts[((i % N) + N) % N] : i < 0 ? V.sub(V.mul(pts[0], 2), pts[1]) : i >= N ? V.sub(V.mul(pts[N - 1], 2), pts[N - 2]) : pts[i];
  for (let k = 0; k <= n; k++) { const x = k / n * seg, i = Math.min(seg - 1, Math.floor(x)), t = x - i, t2 = t * t, t3 = t2 * t, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); }
  return out;
}
/** 沿路径的标架（平行移动，不打结）。up 给定时用固定上方向 */
export function frames(path, up) {
  const n = path.length, T = path.map((p, i) => V.norm(V.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]))), out = []; let N = up ? null : V.norm(V.cross(T[0], Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  for (let i = 0; i < n; i++) { if (up) { const B = V.norm(V.cross(up, T[i])); out.push([T[i], B, V.cross(T[i], B)]); } else { const d = V.dot(N, T[i]); N = V.norm(V.sub(N, V.mul(T[i], d))); out.push([T[i], N, V.cross(T[i], N)]); } } return out;
}
/** 可更新的放样管；rad(v,a) 半径，cap 让两端收拢 */
export class Tube extends Surf {
  constructor(nr, nl, o = {}) { super(nr, nl, { flip: true, ...o }); this.cap = o.cap ?? 0; }
  path(pts, rad, up) { const F = frames(pts, up), R = typeof rad === 'function' ? rad : () => rad, c = this.cap; return this.update((u, v, i, j) => { const a = u * TAU, [, N, B] = F[j], e = c ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - clamp(Math.min(v, 1 - v) / c), 2))) : 1, r = R(v, a) * e, x = Math.cos(a) * r, y = Math.sin(a) * r, p = pts[j]; return [p[0] + N[0] * x + B[0] * y, p[1] + N[1] * x + B[1] * y, p[2] + N[2] * x + B[2] * y]; }); }
}
export const tube = (pts, rad, nr = 8, cap = 0, up) => new Tube(nr, pts.length - 1, { cap }).path(pts, rad, up).geo;

export function rrect(w, h, r, S = Shape) { const s = new S(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2); s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
/** 挤出板，厚度居中在 z=0 */
export function plate(shape, d, b = 0, seg = 2, curveSeg = 8, crease = 0.7) { const g = new ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curveSeg }); g.translate(0, 0, -d / 2 + b); return toCreasedNormals(g, crease); }

/* ---------- 隐式曲面 ---------- */
export const sd = {
  sphere: (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
  ell: (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; },
  cap: (p, a, b, r0, r1 = r0) => { const ba = V.sub(b, a), pa = V.sub(p, a), h = clamp(V.dot(pa, ba) / V.dot(ba, ba)); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - lerp(r0, r1, h); },
  box: (p, c, h, r = 0) => { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; },
  un: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
  sub: (a, b, k) => { const h = Math.max(k - Math.abs(-b - a), 0) / k; return Math.max(a, -b) + h * h * k * 0.25; },
};
/** f(p)<0 为内部；min,max 包围盒；n 为最长边格数；col(p,n) 返回线性 rgb（可选） */
export function sdf(f, min, max, n = 48, col) {
  const S = V.sub(max, min), h = Math.max(...S) / n, N = S.map((s) => Math.ceil(s / h) + 1), [nx, ny, nz] = N, d = new Float32Array(nx * ny * nz), P = [0, 0, 0], id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { P[0] = min[0] + i * h; P[1] = min[1] + j * h; P[2] = min[2] + k * h; d[id(i, j, k)] = f(P); }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = d[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); q++; }
    vid[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + x / q) * h, min[1] + (j + y / q) * h, min[2] + (k + z / q) * h);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = d[id(i, j, k)] < 0;
    const Q = (o, p1, p2, p3, p4) => { const b = d[o] < 0; if (a === b) return; const w = [p1, p2, p3, p4].map((q) => vid[q]); if (w.some((q) => q < 0)) return; a ? idx.push(w[0], w[1], w[2], w[0], w[2], w[3]) : idx.push(w[0], w[2], w[1], w[0], w[3], w[2]); };
    if (j && k) Q(id(i + 1, j, k), id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k)); if (i && k) Q(id(i, j + 1, k), id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1)); if (i && j) Q(id(i, j, k + 1), id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k)); }
  const m = pos.length / 3, nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), c = col ? new Float32Array(m * 3) : null, e = h * 0.35;
  for (let i = 0; i < m; i++) { let p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], g; for (let it = 0; it < 2; it++) { g = [0, 1, 2].map((a) => { const q = [...p], r = [...p]; q[a] += e; r[a] -= e; return f(q) - f(r); }); const l = V.len(g) || 1; const s = f(p) / (l / (2 * e)); g = V.mul(g, 1 / l); if (it === 0) p = V.sub(p, V.mul(g, clamp(s, -h * 0.5, h * 0.5))); }
    pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; nor.set(g, i * 3); uv[i * 2] = p[0] + p[2]; uv[i * 2 + 1] = p[1]; if (c) c.set(col(p, g), i * 3); }
  const g = mk(pos, nor, uv, idx); if (c) g.setAttribute('color', new BufferAttribute(c, 3)); return g;
}

/* ---------- 合并 ---------- */
const M = new Matrix4(), C = new Color();
export const lin = (hex) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const at = (g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => { if (s !== 1) Array.isArray(s) ? g.scale(...s) : g.scale(s, s, s); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
export function paint(g, hex, fn) { const n = g.attributes.position.count, a = new Float32Array(n * 3), c = Array.isArray(hex) ? hex : lin(hex); for (let i = 0; i < n; i++) { const k = fn ? fn(i, g) : 1; a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k; } g.setAttribute('color', new BufferAttribute(a, 3)); return g; }
/** 按材质收集零件，最后合并成少量网格 */
export class Bag {
  constructor() { this.b = {}; }
  add(key, g, hex = 0xffffff, m) { if (!g.attributes.color) paint(g, hex); else if (hex !== 0xffffff) { const c = lin(hex), a = g.attributes.color.array; for (let i = 0; i < a.length; i++) a[i] *= c[i % 3]; } if (m) g.applyMatrix4(m); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); if (!g.index) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); } (this.b[key] ||= []).push(g); return g; }
  addAll(o, m) { for (const k in o.b) for (const g of o.b[k]) { const c = m ? g.clone().applyMatrix4(m) : g; (this.b[k] ||= []).push(c); } return this; }
  merge() { const r = {}; for (const k in this.b) r[k] = mergeGeometries(this.b[k]); return r; }
}
