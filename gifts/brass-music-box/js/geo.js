// 几何工具：所有金属件都由「轮廓 + 倒角」生成，不直接使用裸的盒子、圆柱、球。
import {
  BufferGeometry, Float32BufferAttribute, Path, Shape, ExtrudeGeometry, Vector2, Matrix4,
  mergeGeometries, toCreasedNormals,
} from 'three';
import { TAU, clamp, lerp } from './util.js';

/** 统一属性，便于合并 */
export function clean(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.clearGroups?.();
  g.morphAttributes = {};
  if (!g.index) {
    const n = g.attributes.position.count, a = new Uint32Array(n);
    for (let i = 0; i < n; i++) a[i] = i;
    g.setIndex(Array.from(a));
  }
  return g;
}
export const merge = (list) => mergeGeometries(list.map(clean), false);
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
  const m = new Matrix4();
  if (rx) g.applyMatrix4(m.makeRotationX(rx));
  if (ry) g.applyMatrix4(m.makeRotationY(ry));
  if (rz) g.applyMatrix4(m.makeRotationZ(rz));
  if (s !== 1) g.scale(s, s, s);
  g.translate(x, y, z);
  return g;
};

/** 让三角形朝向与顶点法线一致 */
function fixWinding(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const d = cx * (n[a] + n[b] + n[c]) + cy * (n[a + 1] + n[b + 1] + n[c + 1]) + cz * (n[a + 2] + n[b + 2] + n[c + 2]);
    if (d < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
  return g;
}

/** 轮廓折线 → 带法线的顶点；转折超过 crease 度的地方断开成硬边 */
function profile(pts, crease = 34) {
  const P = pts.map((p) => (p.isVector2 ? [p.x, p.y] : p)).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5);
  const seg = [], out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy);
    seg.push({ nx: dy / l, ny: -dx / l, l });
  }
  let len = 0;
  const lim = Math.cos((crease * Math.PI) / 180);
  for (let i = 0; i < P.length; i++) {
    const a = seg[i - 1], b = seg[i];
    if (a) len += a.l;
    if (a && b && a.nx * b.nx + a.ny * b.ny < lim) {
      out.push({ x: P[i][0], y: P[i][1], nx: a.nx, ny: a.ny, v: len, brk: true });
      out.push({ x: P[i][0], y: P[i][1], nx: b.nx, ny: b.ny, v: len });
    } else {
      let nx = (a ? a.nx : 0) + (b ? b.nx : 0), ny = (a ? a.ny : 0) + (b ? b.ny : 0);
      const l = Math.hypot(nx, ny) || 1;
      out.push({ x: P[i][0], y: P[i][1], nx: nx / l, ny: ny / l, v: len });
    }
  }
  return out;
}

/** 圆角矩形平面轮廓；o 为向外偏移 */
export function rectPlan(hw, hd, r, cs = 7, es = 1) {
  return (o) => {
    const a = hw + o, b = hd + o, rr = Math.max(r + o, Math.min(r, 0.05)), out = [];
    const c = [[a - rr, b - rr, 0], [-(a - rr), b - rr, 1], [-(a - rr), -(b - rr), 2], [a - rr, -(b - rr), 3]];
    for (let k = 0; k < 4; k++) {
      const [cx, cz, q] = c[k];
      for (let i = 0; i <= cs; i++) {
        const t = ((q + i / cs) * Math.PI) / 2;
        out.push([cx + Math.cos(t) * rr, cz + Math.sin(t) * rr, Math.cos(t), Math.sin(t)]);
      }
      if (es > 1) {
        const n = c[(k + 1) % 4], t = ((q + 1) * Math.PI) / 2, p0 = out[out.length - 1];
        const p1 = [n[0] + Math.cos(t) * rr, n[1] + Math.sin(t) * rr];
        for (let i = 1; i < es; i++) out.push([lerp(p0[0], p1[0], i / es), lerp(p0[1], p1[1], i / es), Math.cos(t), Math.sin(t)]);
      }
    }
    return out;
  };
}

/** 沿平面轮廓扫掠线脚。pts: [向外偏移, 高度] */
export function sweep(plan, pts, crease) {
  const pr = profile(pts, crease), base = plan(0), n = base.length, pos = [], nor = [], uv = [], idx = [];
  const per = [0];
  for (let i = 1; i <= n; i++) per.push(per[i - 1] + Math.hypot(base[i % n][0] - base[i - 1][0], base[i % n][1] - base[i - 1][1]));
  for (const q of pr) {
    const ring = plan(q.x);
    for (let i = 0; i <= n; i++) {
      const p = ring[i % n];
      pos.push(p[0], q.y, p[1]); nor.push(p[2] * q.nx, q.ny, p[3] * q.nx); uv.push(per[i], q.v);
    }
  }
  for (let j = 0; j < pr.length - 1; j++) {
    if (pr[j].brk) continue;
    for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  return fixWinding(build(pos, nor, uv, idx));
}
function build(pos, nor, uv, idx) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (!nor) g.computeVertexNormals();
  return g;
}

/** 车削件，pts: [半径, 高度]，自下而上、外侧在右 */
export function lathe(pts, seg = 28, crease = 34, flute = null) {
  const pr = profile(pts, crease), pos = [], nor = [], uv = [], idx = [];
  for (const q of pr) for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * TAU, c = Math.cos(t), s = Math.sin(t), r = q.x * (flute ? flute(t, q.y) : 1);
    pos.push(c * r, q.y, s * r); nor.push(c * q.nx, q.ny, s * q.nx); uv.push(t * Math.max(q.x, 0.06), q.v);
  }
  for (let j = 0; j < pr.length - 1; j++) {
    if (pr[j].brk) continue;
    for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = fixWinding(build(pos, nor, uv, idx));
  if (flute) g.computeVertexNormals();
  return g;
}

/** 路径构造器：混合直线与弧，返回点列 */
export function path(fn, div = 6) { const p = new Path(); fn(p); return p.getPoints(div); }

/** 圆角矩形浅拱面；height(s) 中 s 为离中心 0→1 */
export function dome(hw, hd, r, height, rings = 14, cs = 6, es = 8) {
  const ring = rectPlan(hw, hd, r, cs, es)(0), n = ring.length, pos = [0, height(0), 0], uv = [0.5, 0.5], idx = [];
  for (let k = 1; k <= rings; k++) {
    const s = k / rings;
    for (const p of ring) { pos.push(p[0] * s, height(s), p[1] * s); uv.push(0.5 + (p[0] * s) / hw / 2, 0.5 - (p[1] * s) / hd / 2); }
  }
  for (let i = 0; i < n; i++) idx.push(0, 1 + ((i + 1) % n), 1 + i);
  for (let k = 0; k < rings - 1; k++) for (let i = 0; i < n; i++) {
    const a = 1 + k * n + i, b = 1 + k * n + ((i + 1) % n), c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  return build(pos, null, uv, idx);
}

/** 矩形网格曲面 f(u,v)→[x,y,z] */
export function patch(f, nu, nv) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return build(pos, null, uv, idx);
}

/** 倒角挤出件，z 向居中 */
export function plate(shape, depth, bevel = 0.012, { seg = 2, curve = 10, crease = 40, center = true } = {}) {
  let g = new ExtrudeGeometry(shape, { depth: Math.max(depth - bevel * 2, 0.0005), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve });
  g.clearGroups();
  if (center) g.translate(0, 0, bevel - depth / 2); else g.translate(0, 0, bevel);
  g = toCreasedNormals(g, (crease * Math.PI) / 180);
  return clean(g);
}

export function rrShape(w, h, r, S = Shape) {
  const s = new S(), x = w / 2, y = h / 2;
  r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
export function disc(r, hole = 0) {
  const s = new Shape(); s.absarc(0, 0, r, 0, TAU);
  if (hole) { const h = new Path(); h.absarc(0, 0, hole, 0, TAU, true); s.holes.push(h); }
  return s;
}

/* ---------- 齿轮：20° 压力角渐开线齿形 ---------- */
const inv = (a) => Math.tan(a) - a;
export function gearOutline(z, m, scale = 1, backlash = 0.06) {
  const r = (z * m) / 2, pa = (20 * Math.PI) / 180, rb = r * Math.cos(pa), ra = r + m * 0.95, rf = r - m * 1.18;
  const half = (Math.PI / (2 * z)) * (1 - backlash), pts = [];
  const psi = (q) => half + inv(pa) - (q > rb ? inv(Math.acos(rb / q)) : 0);
  const rs = [rf, Math.max(rb, rf + m * 0.25), r, r + m * 0.55, ra];
  for (let i = 0; i < z; i++) {
    const c = (i / z) * TAU;
    for (const q of rs) pts.push([q, c - psi(q) - (q === rf ? 0.12 * half : 0)]);
    for (const q of rs.slice().reverse()) pts.push([q, c + psi(q) + (q === rf ? 0.12 * half : 0)]);
  }
  return pts.map(([q, a]) => new Vector2(Math.cos(a) * q * scale, Math.sin(a) * q * scale));
}

/** 辐条窗：在 r0～r1 之间切出 n 个带圆角的扇形孔 */
function spokeHoles(shape, n, r0, r1, w, sweepA = 0) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, f = Math.min(0.28 * (r1 - r0), 0.05);
    const g0 = w / 2 / r0, g1 = w / 2 / r1, h = new Path(), P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
    const s1 = a0 + g1 + sweepA, e1 = a1 - g1 + sweepA, s0 = a0 + g0, e0 = a1 - g0;
    const q = (r, a, r2, a2) => h.quadraticCurveTo(...P(r, a), ...P(r2, a2));
    h.moveTo(...P(r1, s1 + f / r1));
    h.absarc(0, 0, r1, s1 + f / r1, e1 - f / r1, false);
    q(r1, e1, r1 - f, lerp(e1, e0, f / (r1 - r0)));
    if (sweepA) h.quadraticCurveTo(...P((r0 + r1) / 2, lerp(e1, e0, 0.7)), ...P(r0 + f, lerp(e0, e1, f / (r1 - r0)))); else h.lineTo(...P(r0 + f, lerp(e0, e1, f / (r1 - r0))));
    if (e0 - s0 > (2 * f) / r0) { q(r0, e0, r0, e0 - f / r0); h.absarc(0, 0, r0, e0 - f / r0, s0 + f / r0, true); q(r0, s0, r0 + f, lerp(s0, s1, f / (r1 - r0))); }
    else q(r0, (s0 + e0) / 2, r0 + f, lerp(s0, s1, f / (r1 - r0)));
    if (sweepA) h.quadraticCurveTo(...P((r0 + r1) / 2, lerp(s1, s0, 0.7)), ...P(r1 - f, lerp(s1, s0, f / (r1 - r0)))); else h.lineTo(...P(r1 - f, lerp(s1, s0, f / (r1 - r0))));
    q(r1, s1, r1, s1 + f / r1);
    shape.holes.push(h);
  }
}

export function gear(z, m, t, { spokes = 5, hub = 0.28, rim = 0.8, bore = 0, spokeW = 0.05, swirl = 0, boss = true, bevel = 0.007 } = {}) {
  const r = (z * m) / 2, s = new Shape(gearOutline(z, m));
  if (spokes) spokeHoles(s, spokes, r * hub, (r - m * 1.2) * rim, spokeW, swirl);
  if (bore) { const h = new Path(); h.absarc(0, 0, bore, 0, TAU, true); s.holes.push(h); }
  const parts = [plate(s, t, Math.min(bevel, m * 0.2), { seg: 1, curve: 8, crease: 32 })];
  if (boss) { // 轮毂凸台 + 轮缘压线
    const b = r * hub * 0.82, h = t / 2;
    parts.push(at(lathe([[b, h - 0.002], [b, h + t * 0.28], [b - 0.012, h + t * 0.42], [b * 0.62, h + t * 0.42], [b * 0.56, h + t * 0.3], [bore || 0, h + t * 0.3]], 26), 0, 0, 0, Math.PI / 2));
  }
  return merge(parts);
}

/** 棘轮：单向斜齿 */
export function ratchet(z, r, t, holes = 6) {
  const s = new Shape(), d = r * 0.12;
  for (let i = 0; i < z; i++) {
    const a = (i / z) * TAU, b = ((i + 0.9) / z) * TAU;
    const p = [Math.cos(a) * (r - d), Math.sin(a) * (r - d)], q = [Math.cos(b) * r, Math.sin(b) * r];
    i ? s.lineTo(...p) : s.moveTo(...p); s.lineTo(...q);
  }
  s.closePath();
  for (let i = 0; i < holes; i++) { const a = ((i + 0.5) / holes) * TAU, h = new Path(); h.absarc(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64, r * 0.11, 0, TAU, true); s.holes.push(h); }
  return plate(s, t, 0.006, { seg: 1, crease: 30 });
}

/** 45° 伞齿轮：大端在 z=0，向 +z 收缩，锥顶在 z=r */
export function bevelGear(z, m, face = 0.4) {
  const r = (z * m) / 2, a = gearOutline(z, m), n = a.length, k = 1 - face, pos = [], uv = [], idx = [];
  for (const [s, h] of [[1, 0], [k, r * face]]) for (const p of a) { pos.push(p.x * s, p.y * s, h); uv.push(p.x, p.y + h); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, i + n, j, j + n, i + n); }
  let side = build(pos, null, uv, idx);
  side = clean(toCreasedNormals(side, 0.6));
  const cap = plate(new Shape(a.map((p) => p.clone().multiplyScalar(0.985))), 0.03, 0.006, { seg: 1 });
  const cap2 = plate(new Shape(a.map((p) => p.clone().multiplyScalar(k * 0.99))), 0.012, 0.003, { seg: 1 });
  const hub = lathe([[r * 0.5, 0], [r * 0.5, r * face + 0.03], [r * 0.45, r * face + 0.045], [0, r * face + 0.045]], 20);
  return merge([side, at(cap, 0, 0, -0.012), at(cap2, 0, 0, r * face), at(hub, 0, 0, 0, Math.PI / 2)]);
}

/** 已知主动轮相位，求从动轮相位，使齿对准齿槽。beta 为从主动轮指向从动轮的方向角 */
export const meshPhase = (phiA, zA, zB, beta) => beta + Math.PI + Math.PI / zB + ((beta - phiA) * zA) / zB;

/** 一字槽螺丝（朝 +z） */
export function screw(r = 0.04, h = 0.03, ang = 0.6) {
  const parts = [at(lathe([[r * 1.0, -0.004], [r, h * 0.35], [r * 0.9, h * 0.45], [0, h * 0.45]], 18), 0, 0, 0, Math.PI / 2)];
  const w = r * 0.16, a = Math.asin(w / (r * 0.98));
  for (const k of [0, Math.PI]) {
    const s = new Shape(); s.absarc(0, 0, r * 0.98, k + a, k + Math.PI - a, false); s.closePath();
    parts.push(at(plate(s, h * 0.6, r * 0.14, { seg: 2, curve: 10 }), 0, 0, h * 0.7));
  }
  return at(merge(parts), 0, 0, 0, 0, 0, ang);
}
/** 铆钉（朝 +z），带压边 */
export function rivet(r = 0.03) {
  return at(lathe([[r * 1.25, 0], [r * 1.25, r * 0.16], [r * 1.02, r * 0.26], [r * 0.95, r * 0.42], [r * 0.74, r * 0.7], [r * 0.4, r * 0.88], [0, r * 0.94]], 14, 50), 0, 0, 0, Math.PI / 2);
}
/** 圆截面弯管 */
export function tube(points, radius, seg = 8, rad = null) {
  const pos = [], nor = [], uv = [], idx = [], n = points.length;
  let up = [0, 0, 1], len = 0;
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, n - 1)], p = points[i];
    let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t = t.map((v) => v / l);
    const d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2]; up = up.map((v, k) => v - d * t[k]); l = Math.hypot(...up);
    if (l < 1e-3) { up = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const e = up[0] * t[0] + up[1] * t[1]; up = up.map((v, k) => v - e * t[k]); l = Math.hypot(...up); }
    up = up.map((v) => v / l);
    const s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
    if (i) len += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1], p[2] - points[i - 1][2]);
    const r = radius * (rad ? rad(i / (n - 1)) : 1);
    for (let j = 0; j <= seg; j++) {
      const q = (j / seg) * TAU, c = Math.cos(q), sn = Math.sin(q), v = [0, 1, 2].map((k) => up[k] * c + s[k] * sn);
      pos.push(p[0] + v[0] * r, p[1] + v[1] * r, p[2] + v[2] * r); nor.push(...v); uv.push(q * radius, len);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return fixWinding(build(pos, nor, uv, idx));
}
/** 平面闭环扫掠：沿 XY 平面的点列扫一个圆润截面。w(t) 半宽，h 半厚；正反面带一道浅槽 */
export function ringSweep(pts, w, h) {
  const n = pts.length, M = 28, pos = [], uv = [], idx = [];
  const sec = Array.from({ length: M }, (_, i) => { const a = (i / M) * TAU, c = Math.cos(a), s = Math.sin(a), e = 0.72, x = Math.sign(c) * Math.pow(Math.abs(c), e), z = Math.sign(s) * Math.pow(Math.abs(s), e); return [x, z * (1 - 0.2 * Math.exp(-x * x * 16))]; });
  let len = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l, r = w(i / (n - 1));
    if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    for (let j = 0; j <= M; j++) { const q = sec[j % M]; pos.push(p[0] + nx * q[0] * r, p[1] + ny * q[0] * r, q[1] * h); uv.push(j / M * 0.3, len); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = build(pos, null, uv, idx), N = g.attributes.normal, P = g.attributes.position; // 接缝两侧法线取平均
  let out = 0; for (let i = 0; i < n; i++) { const a = i * (M + 1), b = a + M, v = [N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)], l = Math.hypot(...v) || 1; for (const k of [a, b]) N.setXYZ(k, v[0] / l, v[1] / l, v[2] / l); out += (P.getX(a) - pts[i][0]) * v[0] + (P.getY(a) - pts[i][1]) * v[1]; }
  if (out < 0) { for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  return g;
}
export { clamp };
