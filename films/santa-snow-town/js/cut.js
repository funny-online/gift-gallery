// 剪纸：用 Canvas2D 画出图形（可随意叠加、挖空），再描出轮廓、三角化、挤出厚度，得到一张真正有切边的纸
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Vector2 } from 'three';

/** 走方格描边：返回像素坐标下的闭合折线，inside 总在前进方向的同一侧 */
function trace(a, W, H) {
  const N = W * H, next = new Int32Array(N * 2).fill(-1), T = (x, y) => y * W + x, L = (x, y) => N + y * W + x;
  for (let y = 0; y < H - 1; y++) for (let x = 0, q = y * W; x < W - 1; x++, q++) {
    const c = (a[q] > 127 ? 1 : 0) | (a[q + 1] > 127 ? 2 : 0) | (a[q + W + 1] > 127 ? 4 : 0) | (a[q + W] > 127 ? 8 : 0); if (c === 0 || c === 15) continue;
    const t = T(x, y), b = T(x, y + 1), l = L(x, y), r = L(x + 1, y);
    switch (c) { case 1: next[l] = t; break; case 14: next[t] = l; break; case 2: next[t] = r; break; case 13: next[r] = t; break; case 4: next[r] = b; break; case 11: next[b] = r; break; case 8: next[b] = l; break; case 7: next[l] = b; break; case 3: next[l] = r; break; case 12: next[r] = l; break; case 6: next[t] = b; break; case 9: next[b] = t; break; case 5: next[l] = t; next[r] = b; break; case 10: next[t] = r; next[b] = l; break; }
  }
  const out = [], pt = (e) => { if (e < N) { const x = e % W, y = (e - x) / W, p = a[e], q = a[e + 1]; return [x + (127.5 - p) / (q - p), y]; } e -= N; const x = e % W, y = (e - x) / W, p = a[e], q = a[e + W]; return [x, y + (127.5 - p) / (q - p)]; };
  for (let s = 0; s < next.length; s++) { if (next[s] < 0) continue; const P = []; let e = s; while (next[e] >= 0) { P.push(pt(e)); const n = next[e]; next[e] = -1; e = n; } if (P.length > 5) out.push(P); }
  return out;
}
function simplify(P, tol) { // 闭合折线的道格拉斯–普克
  const n = P.length; let far = 0, m = -1; for (let i = 1; i < n; i++) { const d = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (d > m) { m = d; far = i; } }
  const keep = new Uint8Array(n + 1); keep[0] = keep[far] = keep[n] = 1; const st = [[0, far], [far, n]], at = (i) => P[i % n];
  while (st.length) { const [i, j] = st.pop(), A = at(i), B = at(j), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1e-6; let k = -1, mm = tol; for (let q = i + 1; q < j; q++) { const p = at(q), d = Math.abs((p[0] - A[0]) * dy - (p[1] - A[1]) * dx) / l; if (d > mm) { mm = d; k = q; } } if (k > 0) { keep[k] = 1; st.push([i, k], [k, j]); } }
  const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(P[i]); return o;
}
const area = (P) => { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return s / 2; };
const inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

/**
 * box = [x0,y0,x1,y1]（世界单位，y 向上），ppm 每单位像素数，draw(ctx) 用黑色画出要保留的纸。
 * 返回 { geo, tex, box }：geo 正面在 z=0、厚 th；tex 为缩小的遮罩（用来做边缘透光）
 */
export function cut(box, ppm, draw, th = 0.03, tol = 0.28, flat = false) {
  const [x0, y0, x1, y1] = box, W = Math.ceil((x1 - x0) * ppm) + 2, H = Math.ceil((y1 - y0) * ppm) + 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(ppm, 0, 0, -ppm, 1 - x0 * ppm, H - 1 + y0 * ppm); g.lineJoin = g.lineCap = 'round'; draw(g); g.setTransform(1, 0, 0, 1, 0, 0);
  const D = g.getImageData(0, 0, W, H).data, a = new Uint8Array(W * H); for (let i = 0; i < a.length; i++) a[i] = D[i * 4 + 3]; for (let x = 0; x < W; x++) a[x] = a[(H - 1) * W + x] = 0; for (let y = 0; y < H; y++) a[y * W] = a[y * W + W - 1] = 0;
  const wx = (p) => [x0 + (p[0] - 0.5) / ppm, y0 + (H - 1.5 - p[1]) / ppm]; const loops = trace(a, W, H).map((P) => simplify(P, tol)).filter((P) => P.length > 2).map((P) => { const Q = P.map(wx); return { P: Q, A: area(Q) }; }).filter((l) => Math.abs(l.A) > 6 / ppm / ppm).sort((a, b) => Math.abs(b.A) - Math.abs(a.A));
  const pos = [], nor = [], idx = [], edge = []; if (!loops.length) return { geo: new BufferGeometry(), box };
  const sg = Math.sign(loops[0].A), outs = loops.filter((l) => Math.sign(l.A) === sg).map((l) => ({ ...l, h: [] })), holes = loops.filter((l) => Math.sign(l.A) !== sg);
  for (const h of holes) { let b = null; for (const o of outs) if (Math.abs(o.A) > Math.abs(h.A) && inside(h.P[0], o.P)) b = o; if (b) b.h.push(h.P); }
  for (const o of outs) {
    const V = (P) => P.map((p) => new Vector2(p[0], p[1])), C = V(o.P), Hs = o.h.map(V); if (ShapeUtils.isClockWise(C)) C.reverse(); Hs.forEach((h) => { if (!ShapeUtils.isClockWise(h)) h.reverse(); });
    const tri = ShapeUtils.triangulateShape(C, Hs), base = pos.length / 3; for (const p of [C, ...Hs].flat()) { pos.push(p.x, p.y, 0); nor.push(0, 0, 1); edge.push(0); } for (const t of tri) idx.push(base + t[0], base + t[1], base + t[2]);
    { const b2 = pos.length / 3; for (const p of [C, ...Hs].flat()) { pos.push(p.x, p.y, -th); nor.push(0, 0, -1); edge.push(0); } for (const t of tri) idx.push(b2 + t[0], b2 + t[2], b2 + t[1]); }
    if (!flat) for (const P of [C, ...Hs]) { const n = P.length, E = P.map((p, i) => { const q = P[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
      const mixN = (i, j) => { const A = E[i], B = E[j]; if (A[0] * B[0] + A[1] * B[1] < 0.72) return A; const x = A[0] + B[0], y = A[1] + B[1], l = Math.hypot(x, y); return [x / l, y / l]; };
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = P[i], q = P[j], na = mixN(i, (i + n - 1) % n), nb = mixN(i, j), b = pos.length / 3; pos.push(p.x, p.y, 0, q.x, q.y, 0, q.x, q.y, -th, p.x, p.y, -th); nor.push(na[0], na[1], 0, nb[0], nb[1], 0, nb[0], nb[1], 0, na[0], na[1], 0); edge.push(1, 1, 1, 1); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } }
  }
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new Float32BufferAttribute(nor, 3)); geo.setAttribute('edge', new Float32BufferAttribute(edge, 1)); geo.setIndex(idx);
  const s = Math.min(1, 1024 / Math.max(W, H)), m = document.createElement('canvas'); m.width = Math.ceil(W * s); m.height = Math.ceil(H * s); m.getContext('2d').drawImage(cv, 0, 0, m.width, m.height); const tex = new CanvasTexture(m); tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter; tex.generateMipmaps = true;
  return { geo, tex, mb: [x0 - 1 / ppm, y0 - 1 / ppm, W / ppm, H / ppm], box, tris: idx.length / 3 };
}
