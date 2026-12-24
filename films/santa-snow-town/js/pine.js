// 松枝：一根根针叶的小枝，拼成圣诞树、花环、门环与远处的松林
import { BufferGeometry, Float32BufferAttribute, InstancedMesh, Object3D, Vector3, Matrix4, Quaternion, Color, mergeGeometries } from 'three';
import { Surf, lathe, tube, curve, at, paint, frames, lin, cbox } from './geo.js';
import { TAU, PI, clamp, lerp, smooth, noise, rng, V } from './util.js';

/** 小枝：沿 +z 长 1，约 n 圈针叶 */
export function twig(rings = 11, per = 4, L = 0.30, w = 0.030, seed = 1) {
  const p = [], n = [], c = [], uv = [], r = rng(seed), dk = lin(0x0c2a1c), md = lin(0x1d5236), tp = lin(0x3f8350);
  for (let i = 0; i < rings; i++) for (let k = 0; k < per; k++) { const z = (i + r() * 0.8) / rings, a = (k + r() * 0.7) / per * TAU + i * 1.1, l = L * (0.75 + 0.5 * r()) * (1 - 0.35 * z), d = V.norm([Math.cos(a), Math.sin(a) * 0.8 + 0.05, 0.75 + 0.5 * z]), s = V.norm(V.cross(d, [Math.sin(a), -Math.cos(a), 0.3])), b = [0, 0, z], e = V.add(b, V.mul(d, l)), N = V.norm(V.add(V.mul(d, 0.7), [0, 0.65, 0])); p.push(...V.add(b, V.mul(s, -w / 2)), ...V.add(b, V.mul(s, w / 2)), ...e); n.push(...N, ...N, ...N); c.push(...dk, ...dk, ...V.mix(md, tp, r())); uv.push(0, 0, 1, 0, 0.5, 1); }
  for (const a of [0, PI * 2 / 3, PI * 4 / 3]) { const q = 0.014; p.push(Math.cos(a) * q, Math.sin(a) * q, 0, Math.cos(a + 2.1) * q, Math.sin(a + 2.1) * q, 0, 0, 0, 0.95); n.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 0, 0, 0, 1); for (let i = 0; i < 3; i++) c.push(0.05, 0.025, 0.012); uv.push(0, 0, 1, 0, 0, 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(Array.from({ length: p.length / 3 }, (_, i) => i)); return g;
}
const O = new Object3D(), Z = new Vector3(0, 0, 1), Q = new Quaternion(), D = new Vector3();
export const orient = (p, d, s, roll = 0) => { O.position.set(...p); O.quaternion.setFromUnitVectors(Z, D.set(...d).normalize()); if (roll) O.rotateZ(roll); Array.isArray(s) ? O.scale.set(...s) : O.scale.setScalar(s); O.updateMatrix(); return O.matrix.clone(); };
export function inst(geo, mat, ms, parent, cast = true, cols) { const m = new InstancedMesh(geo, mat, ms.length); ms.forEach((x, i) => { m.setMatrixAt(i, x); if (cols) m.setColorAt(i, cols[i]); }); m.frustumCulled = false; if (cast) m.layers.enable(1); parent.add(m); return m; }

/** 圣诞树的枝条布置：返回小枝矩阵、挂球位、灯位 */
export function treeLayout(H, R0, seed = 3, dens = 1) {
  const r = rng(seed), tw = [], balls = [], bulbs = [], lv = Math.round(15 * Math.sqrt(dens) * (H > 6 ? 1.5 : 1)); const sc = H / 14;
  for (let i = 0; i < lv; i++) { const t = i / (lv - 1), y = lerp(0.10 * H, 0.965 * H, Math.pow(t, 0.92)), R = R0 * Math.pow(1 - t, 0.86) + 0.02 * H, n = Math.max(5, Math.round((H > 6 ? 21 : 13) * (1 - t * 0.68) * Math.sqrt(dens)));
    for (let k = 0; k < n; k++) { const a = (k + 0.5 * (i % 2) + (r() - 0.5) * 0.5) / n * TAU, L = R * (0.88 + 0.22 * r()), dr = -0.30 - 0.16 * (1 - t), m = Math.max(2, Math.round(L / (0.62 * Math.max(sc, 0.18)))), dir = (q) => [Math.sin(a), dr + 0.62 * q, Math.cos(a)], P = (q) => [Math.sin(a) * L * q, y + L * (dr * q + 0.31 * q * q), Math.cos(a) * L * q];
      for (let j = 0; j < m; j++) { const q = (j + 0.6) / m, s = 0.86 * Math.max(sc, 0.18) * (1.18 - 0.35 * q) * (0.85 + 0.3 * r()); if (q < 0.25 && r() < 0.6) continue; tw.push(orient(P(q * 0.93), dir(q), s, r() * TAU)); for (const sd of [1, -1]) if (r() < 0.9 && q > 0.3) tw.push(orient(P(q * 0.88), [Math.sin(a + sd * 0.75), dr + 0.45 * q + 0.1, Math.cos(a + sd * 0.75)], s * 0.82, r() * TAU)); }
      if (r() < 0.55) { const e = P(0.97); balls.push([e[0], e[1] - 0.16 * Math.max(sc, 0.25), e[2]]); } } }
  const turns = 9, nb = Math.round((H > 6 ? 420 : 90) * Math.sqrt(dens)); for (let i = 0; i < nb; i++) { const t = Math.sqrt((i + 0.5) / nb), y = lerp(0.95 * H, 0.10 * H, t), R = (R0 * Math.pow(1 - (y / H - 0.10) / 0.865, 0.86) + 0.02 * H) * 0.96, a = t * turns * TAU + r() * 0.2; bulbs.push([Math.sin(a) * R, y - R * 0.10 + 0.16 * Math.sin(a * 3) * sc, Math.cos(a) * R]); }
  return { tw, balls, bulbs };
}
/** 垂挂的松枝带：沿路径铺小枝。返回小枝矩阵与灯位 */
export function garland(path, thick, seed, dens = 34, bulbGap = 0.32) {
  const r = rng(seed), tw = [], bulbs = [], F = frames(path); let len = 0; const S = path.map((p, i) => (i ? (len += V.len(V.sub(p, path[i - 1]))) : 0)); const P = (s) => { let i = 0; while (i < S.length - 2 && S[i + 1] < s) i++; const t = clamp((s - S[i]) / (S[i + 1] - S[i])); return [V.mix(path[i], path[i + 1], t), F[i]]; };
  for (let s = 0; s < len; s += 1 / dens) { const [p, f] = P(s), a = r() * TAU, o = V.add(V.mul(f[1], Math.cos(a)), V.mul(f[2], Math.sin(a))); tw.push(orient(V.add(p, V.mul(o, thick * 0.15)), V.add(V.mul(f[0], r() < 0.5 ? 0.8 : -0.8), o), thick * (1.0 + 0.5 * r()), r() * TAU)); }
  for (let s = bulbGap / 2; s < len; s += bulbGap) { const [p, f] = P(s), a = r() * TAU, o = V.add(V.mul(f[1], Math.cos(a)), V.mul(f[2], Math.sin(a))); bulbs.push(V.add(p, V.mul(o, thick * 0.85))); } return { tw, bulbs, len, P };
}
export const ring = (c, R, n = 24, axis = 'z') => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return axis === 'z' ? [c[0] + Math.sin(a) * R, c[1] + Math.cos(a) * R, c[2]] : [c[0] + Math.sin(a) * R, c[1], c[2] + Math.cos(a) * R]; });
/** 远景小松树：锯齿层叠的低面数模型，枝面积雪 */
export function farPine(seed = 1) {
  const r = rng(seed), G = [], n = 6; for (let i = 0; i < n; i++) { const t = i / n, y = 0.12 + 0.80 * t, R = 0.24 * (1 - t * 0.88), h = 0.27 * (1 - t * 0.35), N = 14, g = new Surf(N, 3, { flip: true }).update((u, v, q) => { const a = u * TAU + i, j = (q % 2 ? 0.72 : 1.08) + 0.1 * noise(q * 3, i, seed), k = [1, 0.92, 0.45, 0.02][Math.round(v * 3)]; return [Math.sin(a) * R * k * (v < 0.5 ? j : 1), y + [-0.02 * j, 0.012, 0.50, 1][Math.round(v * 3)] * h, Math.cos(a) * R * k * (v < 0.5 ? j : 1)]; }).geo; paint(g, 0x1f4a38, (q) => 0.5 + 0.7 * r()); G.push(g); }
  const tr = lathe([[0.022, 0], [0.018, 0.2], [0.012, 0.4]], 6); paint(tr, 0x2a180e); G.push(tr); return mergeGeometries(G);
}
/** 蝴蝶结 */
export function bow(s = 1) { const G = [], lp = (sg) => curve([[0, 0, 0], [sg * 0.10, 0.055, 0.035], [sg * 0.17, 0.02, 0.04], [sg * 0.10, -0.03, 0.03], [0, 0, 0.005]], 16), rib = (P, w) => { const F = frames(P, [0, 0, 1]); return new Surf(4, P.length - 1, { wrap: false }).update((u, v, i, j) => { const k = (u - 0.5) * w * (0.35 + 0.65 * Math.sin(PI * clamp(v * 0.94 + 0.03))); return V.add(P[j], [0, k * 0.55, k * 0.9]); }).geo; }; for (const s2 of [1, -1]) { G.push(rib(lp(s2), 0.085)); const P = curve([[0, 0, 0.01], [s2 * 0.05, -0.10, 0.03], [s2 * 0.075, -0.20, 0.015], [s2 * 0.10, -0.28, 0.03]], 10); G.push(new Surf(3, 10, { wrap: false }).update((u, v, i, j) => V.add(P[j], [(u - 0.5) * 0.055, 0, 0.006 * Math.sin(u * PI)])).geo); } G.push(cbox(0.05, 0.055, 0.045, 0.018).translate(0, 0, 0.02)); return mergeGeometries(G).scale(s, s, s); }
