// 盒体、盒盖、前窗、发条、锁扣
import { Group, Mesh, Shape, Path, InstancedMesh, Object3D } from 'three';
import { D } from './dims.js';
import { TAU, deg, lerp, clamp, smooth, spring } from './util.js';
import { sweep, rectPlan, lathe, plate, rrShape, disc, merge, at, dome, patch, rivet, screw, path, tube, ringSweep } from './geo.js';

const HW = D.W / 2, HD = D.D / 2, ARM = [-0.47, 1.52]; // 撑臂下端铰点 (z, y)

export function mesh(g, m, parent, cast = true, recv = true) { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; parent.add(o); return o; }

/** 每个零件各取一块黄铜纹理，划痕不会跨零件连成一线 */
const loose = (g, i) => { const u = g.attributes.uv, a = (i * 0.618 + 0.37) % 1, b = (i * 0.755 + 0.11) % 1; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) + a, u.getY(k) + b); return g; };

/** 平面框线脚（朝 +z），pts 由外缘到内缘 */
export const frame = (hw, hh, r, pts, cs = 6) => at(sweep(rectPlan(hw, hh, r, cs), pts), 0, 0, 0, Math.PI / 2);

export class Casing {
  constructor(scene, M) {
    const g = (this.g = new Group()); scene.add(g);
    const plan = rectPlan(HW, HD, D.R, 8), brass = [], gold = [], dark = [];

    // —— 台座 ——
    brass.push(sweep(plan, path((p) => {
      p.moveTo(-0.12, D.FOOT); p.lineTo(0.165, D.FOOT); p.quadraticCurveTo(0.185, D.FOOT, 0.185, 0.19); p.lineTo(0.185, 0.215); p.quadraticCurveTo(0.185, 0.228, 0.17, 0.23); p.lineTo(0.128, 0.234);
      p.lineTo(0.118, 0.238); p.lineTo(0.118, 0.45); p.lineTo(0.128, 0.454); p.quadraticCurveTo(0.158, 0.456, 0.158, 0.47); p.quadraticCurveTo(0.158, 0.486, 0.132, 0.488);
      p.lineTo(0.105, 0.49); p.quadraticCurveTo(0.03, 0.495, 0.02, 0.55); p.lineTo(-0.06, 0.552);
    }, 5)));
    const band = sweep(plan, [[0.124, 0.243], [0.124, 0.445]]), bu = band.attributes.uv;
    for (let i = 0; i < bu.count; i++) bu.setXY(i, bu.getX(i) / 0.88, i < bu.count / 2 ? 0.02 : 0.98);
    mesh(band, M.band, g);

    // —— 墙板 ——
    const fr = rrShape(D.W - 0.3, 1.0, 0.02), hole = rrShape(D.WIN.w, D.WIN.h, D.WIN.r, Path); fr.holes.push(hole);
    brass.push(at(plate(fr, 0.1, 0.008), 0, D.WIN.y, HD - 0.05));
    for (const s of [1, -1]) brass.push(at(plate(rrShape(D.D - 0.3, 1.0, 0.02), 0.08, 0.008), s * (HW - 0.05), D.WIN.y, 0, 0, (s * Math.PI) / 2));
    brass.push(at(plate(rrShape(D.W - 0.3, 1.0, 0.02), 0.08, 0.008), 0, D.WIN.y, -HD + 0.05, 0, Math.PI));
    // 侧面雕花板 + 压框 + 铆钉
    const sw = D.D - 0.62, sh = 0.78;
    const side = [];
    for (const s of [1, -1]) {
      const p = patch((u, v) => { const x = (u - 0.5) * sw, y = (v - 0.5) * sh; return [x, y, 0.012 + 0.028 * (1 - Math.pow(Math.abs(u * 2 - 1), 4)) * (1 - Math.pow(Math.abs(v * 2 - 1), 4))]; }, 18, 8);
      side.push(at(p, s * (HW - 0.012), D.WIN.y, 0, 0, (s * Math.PI) / 2));
      brass.push(at(frame(sw / 2, sh / 2, 0.05, FRAME(0.075, 0.05)), s * (HW - 0.012), D.WIN.y, 0, 0, (s * Math.PI) / 2));
      for (const x of [-1, 1]) for (const y of [-1, 1]) gold.push(at(rivet(0.022), s * (HW - 0.012), D.WIN.y + y * (sh / 2 + 0.036), x * (sw / 2 + 0.036), 0, (s * Math.PI) / 2));
      for (let i = -3; i <= 3; i++) for (const y of [-1, 1]) gold.push(at(rivet(0.013), s * (HW + 0.022), D.WIN.y + y * (sh / 2 + 0.036), i * 0.27, 0, (s * Math.PI) / 2));
    }
    mesh(merge(side), M.side, g);

    // —— 前窗框 ——
    const W = D.WIN;
    brass.push(at(frame(W.w / 2, W.h / 2, W.r, FRAME(0.085, 0.07), 8), 0, W.y, HD));
    const fw = W.w / 2 + 0.043, fh = W.h / 2 + 0.043, R0 = W.r + 0.043;
    const rv = [];
    for (let i = -6; i <= 6; i++) for (const s of [1, -1]) rv.push([i * 0.178, s * fh]);
    for (const s of [1, -1]) for (const t of [1, -1]) { rv.push([s * (fw - R0 + R0 * 0.707), t * (fh - R0 + R0 * 0.707)]); rv.push([s * fw, t * 0.09]); }
    for (const [x, y] of rv) gold.push(at(rivet(0.0135), x, W.y + y, HD + 0.047));

    // —— 四角凹槽立柱 ——
    const flute = (t, y) => (y > 0.68 && y < 1.34 ? 1 - 0.075 * Math.pow(Math.abs(Math.sin(t * 6)), 0.7) * smooth(y, 0.68, 0.72) * (1 - smooth(y, 1.3, 1.34)) : 1);
    const colP = path((p) => {
      p.moveTo(0.19, 0.545); p.lineTo(0.19, 0.572); p.quadraticCurveTo(0.19, 0.584, 0.176, 0.586); p.quadraticCurveTo(0.142, 0.59, 0.144, 0.606); p.quadraticCurveTo(0.176, 0.612, 0.174, 0.63); p.quadraticCurveTo(0.17, 0.646, 0.146, 0.648);
      p.lineTo(0.136, 0.655);
    }, 4).map((v) => [v.x, v.y]);
    const shaft = []; for (let i = 0; i <= 16; i++) { const y = 0.66 + (i / 16) * 0.7; shaft.push([0.132 + 0.01 * Math.sin(((y - 0.66) / 0.7) * Math.PI), y]); }
    const capP = path((p) => { p.moveTo(0.136, 1.365); p.lineTo(0.15, 1.368); p.quadraticCurveTo(0.168, 1.376, 0.15, 1.39); p.lineTo(0.14, 1.394); p.quadraticCurveTo(0.142, 1.42, 0.186, 1.432); p.lineTo(0.19, 1.438); p.lineTo(0.19, 1.48); }, 4).map((v) => [v.x, v.y]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const cx = x * (HW - 0.13), cz = z * (HD - 0.13);
      brass.push(at(lathe(colP, 30), cx, 0, cz), at(lathe(shaft, 60, 40, flute), cx, 0, cz), at(lathe(capP, 30), cx, 0, cz));
      // 覆钟形脚
      brass.push(at(lathe(path((p) => { p.moveTo(0.05, 0); p.lineTo(0.12, 0); p.quadraticCurveTo(0.135, 0.002, 0.135, 0.015); p.quadraticCurveTo(0.128, 0.03, 0.115, 0.036); p.bezierCurveTo(0.21, 0.05, 0.225, 0.135, 0.15, 0.15); p.lineTo(0.17, 0.158); p.lineTo(0.17, 0.18); }, 7).map((v) => [v.x, v.y]), 30), cx, 0, cz));
    }

    // —— 上沿 ——
    brass.push(sweep(plan, path((p) => {
      p.moveTo(-0.02, 1.462); p.lineTo(0.036, 1.462); p.quadraticCurveTo(0.058, 1.464, 0.058, 1.48); p.quadraticCurveTo(0.058, 1.496, 0.036, 1.5); p.lineTo(0.026, 1.505);
      p.bezierCurveTo(0.03, 1.56, 0.06, 1.6, 0.112, 1.612); p.lineTo(0.124, 1.62); p.lineTo(0.124, 1.665); p.quadraticCurveTo(0.124, 1.68, 0.108, 1.682); p.lineTo(0.07, 1.686); p.lineTo(0.062, 1.692); p.lineTo(0.062, 1.708); p.quadraticCurveTo(0.062, 1.72, 0.05, 1.72);
      p.lineTo(-0.09, 1.72); p.quadraticCurveTo(-0.104, 1.72, -0.104, 1.706); p.lineTo(-0.104, D.DECK - 0.06);
    }, 6)));
    const beads = []; // 上沿联珠
    const pl = plan(0.045), per = pl.length; let acc = 0; const gap = 0.074;
    for (let i = 0; i < per; i++) { const a = pl[i], b = pl[(i + 1) % per], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < l) { const t = acc / l; beads.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); acc += gap; } acc -= l; }
    const bm = new InstancedMesh(lathe([[0.0225, -0.005], [0.024, 0.006], [0.02, 0.0185], [0.011, 0.0255], [0, 0.027]], 9, 60), M.gold, beads.length), o = new Object3D();
    beads.forEach(([x, z], i) => { const c = Math.max(Math.abs(x) - (HW - D.R), 0) * Math.sign(x), d = Math.max(Math.abs(z) - (HD - D.R), 0) * Math.sign(z); o.position.set(x, 1.53, z); o.rotation.set(0, 0, 0); o.lookAt(x + c, 1.53 - Math.hypot(c, d) * 0.5, z + d); o.rotateX(Math.PI / 2); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); });
    g.add(bm);

    // —— 出纸口 ——
    const tp = D.TAPE;
    brass.push(at(frame(tp.w / 2 + 0.035, 0.026, 0.026, FRAME(0.05, 0.05)), 0, tp.y, HD + 0.122));
    dark.push(at(plate(rrShape(tp.w + 0.07, 0.052, 0.026), 0.012, 0.002), 0, tp.y, HD + 0.123));
    for (const s of [1, -1]) gold.push(at(screw(0.024, 0.02, 0.5 * s), s * (tp.w / 2 + 0.135), tp.y, HD + 0.13));

    // —— 合页 ——
    for (const s of [-0.95, 0.95]) for (let i = 0; i < 5; i++) brass.push(at(lathe([[0, -0.05], [0.038, -0.05], [0.042, -0.045], [0.042, 0.045], [0.038, 0.05], [0, 0.05]], 16), s + (i - 2) * 0.105, 1.72, -HD - 0.12, 0, 0, Math.PI / 2));

    mesh(merge(brass.map(loose)), M.brass, g); mesh(merge(gold), M.gold, g); mesh(merge(dark), M.dark, g, false);
    this.glass = mesh(at(plate(rrShape(W.w + 0.02, W.h + 0.02, W.r), 0.03, 0.01, { seg: 2 }), 0, W.y, HD - 0.03), M.glass, g, false, false); this.glass.renderOrder = 5;
    // 盒内衬
    { // 竖向绗缝：一条条鼓起的软垫，缝线处收紧
      const base = rectPlan(HW - 0.1, HD - 0.1, 0.1, 8, 150)(0), n = base.length, per = [0]; for (let i = 1; i <= n; i++) per.push(per[i - 1] + Math.hypot(base[i % n][0] - base[i - 1][0], base[i % n][1] - base[i - 1][1]));
      const cnt = Math.round(per[n] / 0.17), rows = 8, y0 = D.DECK, y1 = 1.70;
      const at0 = (q, v) => { const x = q * n, i = Math.floor(x) % n, f = x - Math.floor(x), a = base[i], b = base[(i + 1) % n], s = lerp(per[i], per[i + 1], f), puff = Math.pow(Math.abs(Math.sin((Math.PI * s * cnt) / per[n])), 0.55) * Math.pow(Math.sin(Math.PI * clamp(v * 0.9 + 0.05)), 0.4), o = -0.004 - 0.034 * puff; return [lerp(a[0], b[0], f) + lerp(a[2], b[2], f) * o, lerp(y0, y1, v), lerp(a[1], b[1], f) + lerp(a[3], b[3], f) * o]; };
      const w = patch(at0, n, rows), u = w.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * per[n], u.getY(i) * 0.36); mesh(w, M.velvetWall, g, false);
    }
    dark.length = 0; mesh(at(plate(rrShape(2.9, 0.2, 0.01), 0.02, 0.004), 0, 1.44, HD - 0.125), M.dark, g, false); // 前窗上沿后的挡板
    brass.length = 0; mesh(merge([sweep(rectPlan(HW - 0.1, HD - 0.1, 0.1, 5), path((p) => { p.moveTo(0, 1.702); p.lineTo(-0.02, 1.7); p.quadraticCurveTo(-0.034, 1.69, -0.02, 1.678); p.lineTo(0, 1.676); }, 5)), sweep(rectPlan(HW - 0.1, HD - 0.1, 0.1, 5), path((p) => { p.moveTo(0, D.DECK + 0.036); p.lineTo(-0.018, D.DECK + 0.034); p.quadraticCurveTo(-0.034, D.DECK + 0.02, -0.03, D.DECK); }, 5))]), M.gold, g, false); // 丝绒上下包边

    this.lid(M); this.key(M); this.arms(M);
  }

  lid(M) {
    const L = (this.lidG = new Group()); L.position.set(0, 1.735, -HD - 0.12); this.g.add(L);
    const off = HD + 0.12, plan = rectPlan(HW, HD, D.R, 8), brass = [], gold = [];
    brass.push(at(sweep(plan, path((p) => {
      p.moveTo(-0.13, 0.03); p.lineTo(-0.13, 0.0); p.lineTo(0.1, 0.0); p.quadraticCurveTo(0.124, 0, 0.124, 0.018); p.lineTo(0.124, 0.05); p.quadraticCurveTo(0.124, 0.064, 0.11, 0.067); p.lineTo(0.092, 0.071);
      p.bezierCurveTo(0.085, 0.14, 0.03, 0.155, 0.0, 0.205); p.lineTo(-0.012, 0.21); p.quadraticCurveTo(0.012, 0.214, 0.012, 0.23); p.quadraticCurveTo(0.012, 0.248, -0.014, 0.25);
      p.lineTo(-0.035, 0.252); p.bezierCurveTo(-0.045, 0.285, -0.075, 0.305, -0.12, 0.306); p.lineTo(-0.15, 0.306); p.quadraticCurveTo(-0.166, 0.306, -0.168, 0.292); p.lineTo(-0.172, 0.268);
    }, 7)), 0, 0, off));
    const hw = HW - 0.165, hd = HD - 0.165;
    mesh(at(dome(hw, hd, 0.06, (s) => 0.278 + 0.115 * (1 - Math.pow(s, 2.6)), 16, 5, 10), 0, 0, off), M.lid, L);
    // 顶面四角螺丝
    for (const x of [-1, 1]) for (const z of [-1, 1]) gold.push(at(screw(0.042, 0.03, 0.7 * x * z), x * (HW - 0.1), 0.3, off + z * (HD - 0.1), -Math.PI / 2));
    // 内框
    brass.push(at(sweep(rectPlan(HW - 0.13, HD - 0.13, 0.09, 5), [[-0.075, 0.03], [-0.07, 0.004], [-0.055, -0.008], [-0.03, -0.012], [-0.012, -0.004], [0.004, 0.0]]), 0, 0, off));
    mesh(merge(brass.map(loose)), M.brass, L);
    // 软包丝绒：菱形绗缝 + 包扣
    const sx = 0.52, sz = 0.46, f = (x, z) => { const a = x / sx + z / sz, b = x / sx - z / sz; return Math.pow(Math.pow(Math.sin(Math.PI * a) * Math.sin(Math.PI * b), 2) + 0.0022, 0.235); };
    const K = 14, nu = 2 * Math.round((D.W - 0.36) / 2 / (sx / K)), nv = 2 * Math.round((D.D - 0.36) / 2 / (sz / K)), w = (nu * sx) / K, d = (nv * sz) / K; // 网格与菱格对齐，缝线才不会有锯齿
    const hf = (x, z) => 0.1 - 0.1 * f(x, z) * Math.sqrt(smooth(Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)), -0.01, 0.13));
    const v = patch((u, t) => { const x = (u - 0.5) * w, z = (t - 0.5) * d; return [x, hf(x, z), z]; }, nu, nv);
    const vu = v.attributes.uv; for (let i = 0; i < vu.count; i++) vu.setXY(i, vu.getX(i) * 1.4, vu.getY(i));
    { const ix = v.index.array, Y = (i) => v.attributes.position.getY(i); for (let i = 0; i < ix.length; i += 6) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], e = ix[i + 4]; ix.set(Y(a) + Y(e) > Y(b) + Y(c) ? [a, e, b, a, c, e] : [b, a, c, b, c, e], i); } const p = v.attributes.position, n = v.attributes.normal, e = 0.012; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), gx = (hf(x + e, z) - hf(x - e, z)) / (2 * e), gz = (hf(x, z + e) - hf(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); n.setXYZ(i, gx / l, -1 / l, gz / l); } }
    mesh(at(v, 0, 0, off), M.velvetIn || M.velvet, L, false);
    for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) { const x = ((a + b) / 2) * sx, z = ((a - b) / 2) * sz; if (Math.abs(x) < w / 2 - 0.12 && Math.abs(z) < d / 2 - 0.12) gold.push(at(rivet(0.026), x, 0.088, off + z, Math.PI / 2)); }
    mesh(merge(gold), M.gold, L, false);

    const lp = rectPlan(HW - 0.03, HD - 0.03, 0.16, 8)(0), lb = []; let ac = 0; for (let i = 0; i < lp.length; i++) { const a = lp[i], b = lp[(i + 1) % lp.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (ac < l) { lb.push([lerp(a[0], b[0], ac / l), lerp(a[1], b[1], ac / l)]); ac += 0.098; } ac -= l; }
    const lm = new InstancedMesh(lathe([[0.026, 0.002], [0.026, -0.006], [0.019, -0.016], [0.01, -0.022], [0, -0.023]], 9, 60), M.gold, lb.length), lo = new Object3D(); lb.forEach(([x, z], i) => { lo.position.set(x, 0, off + z); lo.updateMatrix(); lm.setMatrixAt(i, lo.matrix); }); L.add(lm);

    // 锁扣
    const H = (this.hasp = new Group()); H.position.set(0, 0.035, off + HD + 0.13); L.add(H);
    const s = new Shape(); s.moveTo(-0.13, 0.03); s.lineTo(0.13, 0.03); s.bezierCurveTo(0.15, -0.05, 0.1, -0.08, 0.075, -0.11); s.bezierCurveTo(0.06, -0.14, 0.035, -0.16, 0, -0.185); s.bezierCurveTo(-0.035, -0.16, -0.06, -0.14, -0.075, -0.11); s.bezierCurveTo(-0.1, -0.08, -0.15, -0.05, -0.13, 0.03);
    mesh(merge([at(plate(s, 0.03, 0.01), 0, 0, 0.02), at(lathe([[0.034, 0], [0.034, 0.02], [0.022, 0.03], [0.026, 0.045], [0.036, 0.058], [0.03, 0.074], [0.012, 0.082], [0, 0.083]], 20), 0, -0.09, 0.03, Math.PI / 2), at(lathe([[0, -0.15], [0.022, -0.15], [0.026, -0.146], [0.026, 0.146], [0.022, 0.15], [0, 0.15]], 14), 0, 0.03, 0.012, 0, 0, Math.PI / 2), at(rivet(0.012), 0.075, -0.02, 0.035), at(rivet(0.012), -0.075, -0.02, 0.035)]), M.gold, H);
  }

  key(M) {
    const K = D.KEY;
    // 固定的护盘
    const esc = merge([
      at(lathe(path((p) => { p.moveTo(0.2, 0); p.lineTo(0.2, 0.012); p.quadraticCurveTo(0.2, 0.024, 0.186, 0.026); p.lineTo(0.17, 0.028); p.quadraticCurveTo(0.155, 0.018, 0.145, 0.03); p.lineTo(0.12, 0.038); p.quadraticCurveTo(0.115, 0.055, 0.1, 0.058); p.lineTo(0.06, 0.06); }, 5).map((v) => [v.x, v.y]), 40), 0, K.y, HD - 0.016, Math.PI / 2),
    ]);
    mesh(esc, M.brass, this.g);
    const sc = []; for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; sc.push(at(rivet(0.012), Math.cos(a) * 0.182, K.y + Math.sin(a) * 0.182, HD + 0.008)); } mesh(merge(sc), M.gold, this.g, false);

    const G = (this.keyG = new Group()); G.position.set(0, K.y, 0); this.g.add(G);
    // 蝶形柄：两只镜像的水滴环，整圈扫掠成形，截面中间鼓起、正反面各一道浅槽
    const parts = [];
    for (const k of [1, -1]) {
      const c = new Path(); c.moveTo(0.02, 0.012); c.bezierCurveTo(0.12, 0.07, 0.15, 0.205, 0.3, 0.205); c.bezierCurveTo(0.415, 0.205, 0.475, 0.11, 0.475, 0); c.bezierCurveTo(0.475, -0.11, 0.415, -0.205, 0.3, -0.205); c.bezierCurveTo(0.15, -0.205, 0.12, -0.07, 0.02, -0.012);
      parts.push(at(ringSweep(c.getSpacedPoints(84).map((p) => [p.x * k, p.y]), (t) => 0.047 + 0.013 * Math.pow(Math.sin(Math.PI * t), 2), 0.044), 0, 0, K.z));
      // 环外端的小珠、环根的束腰箍
      parts.push(at(lathe([[0, -0.012], [0.03, -0.006], [0.036, 0.006], [0.024, 0.014], [0.03, 0.03], [0.034, 0.044], [0.026, 0.062], [0.012, 0.071], [0, 0.073]], 20, 60), k * 0.527, 0, K.z, 0, 0, (-k * Math.PI) / 2));
      parts.push(at(lathe([[0.05, -0.022], [0.066, -0.016], [0.07, 0], [0.066, 0.016], [0.05, 0.022]], 24, 60).scale(1, 1, 0.86), k * 0.118, 0, K.z, 0, 0, Math.PI / 2));
    }
    parts.push(at(lathe(path((p) => { p.moveTo(0.05, -0.36); p.lineTo(0.05, -0.2); p.lineTo(0.082, -0.19); p.quadraticCurveTo(0.098, -0.17, 0.082, -0.15); p.lineTo(0.066, -0.142); p.lineTo(0.066, -0.1); p.quadraticCurveTo(0.068, -0.06, 0.105, -0.05); p.lineTo(0.11, 0.04); p.quadraticCurveTo(0.108, 0.058, 0.09, 0.062); p.lineTo(0.074, 0.066); p.quadraticCurveTo(0.07, 0.092, 0.045, 0.102); p.quadraticCurveTo(0.02, 0.11, 0, 0.11); }, 6).map((v) => [v.x, v.y]), 32), 0, 0, K.z, Math.PI / 2));
    this.keyMesh = mesh(merge(parts), M.gold, G);
  }

  arms(M) {
    this.links = [];
    const l = 0.8;
    const s = new Shape(); s.absarc(0, 0, 0.045, Math.PI / 2, Math.PI * 1.5); s.bezierCurveTo(l * 0.15, -0.022, l * 0.35, -0.03, l * 0.5, -0.034); s.bezierCurveTo(l * 0.65, -0.03, l * 0.85, -0.022, l, -0.045); s.absarc(l, 0, 0.045, -Math.PI / 2, Math.PI / 2); s.bezierCurveTo(l * 0.85, 0.022, l * 0.65, 0.03, l * 0.5, 0.034); s.bezierCurveTo(l * 0.35, 0.03, l * 0.15, 0.022, 0, 0.045);
    const geo = merge([plate(s, 0.036, 0.011, { seg: 2 }), at(rivet(0.017), 0, 0, 0.016), at(rivet(0.017), l, 0, 0.016), at(rivet(0.017), 0, 0, -0.016, Math.PI), at(rivet(0.017), l, 0, -0.016, Math.PI)]);
    // 撑臂下端的铰耳：铆在盒内壁上的底板 + 夹住臂端的耳片；上端的铰耳铆在盖框上
    const ear = new Shape(); ear.moveTo(-0.085, -0.17); ear.lineTo(0.085, -0.17); ear.bezierCurveTo(0.085, -0.07, 0.056, -0.05, 0.056, 0); ear.absarc(0, 0, 0.056, 0, Math.PI); ear.bezierCurveTo(-0.056, -0.05, -0.085, -0.07, -0.085, -0.17);
    const ears = []; for (const s of [1, -1]) { for (const o of [0.034, -0.034]) ears.push(at(plate(ear, 0.018, 0.005), s * 1.5 + o, ARM[1], ARM[0], 0, Math.PI / 2)); ears.push(at(plate(rrShape(0.3, 0.13, 0.03), 0.022, 0.006), s * 1.5, ARM[1] - 0.172, ARM[0], -Math.PI / 2, 0, 0), at(plate(rrShape(0.13, 0.3, 0.03), 0.022, 0.006), s * 1.5, ARM[1] - 0.168, ARM[0], -Math.PI / 2), at(lathe([[0, -0.056], [0.024, -0.056], [0.028, -0.05], [0.028, 0.05], [0.024, 0.056], [0, 0.056]], 16), s * 1.5, ARM[1], ARM[0], 0, 0, Math.PI / 2)); for (const z of [-0.115, 0.115]) ears.push(at(rivet(0.02), s * 1.5, ARM[1] - 0.158, ARM[0] + z, -Math.PI / 2)); }
    mesh(merge(ears), M.gold, this.g);
    const top = merge([at(plate(rrShape(0.12, 0.26, 0.03), 0.02, 0.005), 0, -0.012, 0, Math.PI / 2), ...[-0.095, 0.095].map((z) => at(rivet(0.018), 0, -0.022, z, Math.PI / 2)), at(lathe([[0, -0.05], [0.022, -0.05], [0.026, -0.045], [0.026, 0.045], [0.022, 0.05], [0, 0.05]], 16), 0, 0, 0, 0, 0, Math.PI / 2)]);
    for (const s of [1, -1]) mesh(at(top.clone(), s * 1.482, 0, 0.95), M.gold, this.lidG);
    const im = (this.armM = new InstancedMesh(geo, M.gold, 4)); im.castShadow = true; im.frustumCulled = false; this.g.add(im); this.armL = l; this.o = new Object3D();
  }

  /** lid: 开盖角（弧度）；key: 发条转角（顺时针为正）；hasp: 0~1 */
  update(lid, key, hasp) {
    this.lidG.rotation.x = -lid; this.hasp.rotation.x = -hasp * 2.8; this.keyG.rotation.z = -key;
    const l = this.armL, A = ARM, r = 0.95, pz = -HD - 0.12, py = 1.735;
    const B = [pz + Math.cos(lid) * r, py + Math.sin(lid) * r], dx = B[0] - A[0], dy = B[1] - A[1], d = Math.min(Math.hypot(dx, dy), 2 * l - 1e-3), a = Math.atan2(dy, dx), h = Math.acos(d / 2 / l);
    const o = this.o; let i = 0;
    for (const s of [1, -1]) {
      const t1 = a - h, E = [A[0] + Math.cos(t1) * l, A[1] + Math.sin(t1) * l], t2 = Math.atan2(B[1] - E[1], B[0] - E[0]);
      for (const [p, t, off] of [[A, t1, 0], [E, t2, 0.036]]) { o.position.set(s * (1.5 - off), p[1], p[0]); o.rotation.set(0, -Math.PI / 2, 0); o.rotateZ(t); o.updateMatrix(); this.armM.setMatrixAt(i++, o.matrix); }
    }
    this.armM.instanceMatrix.needsUpdate = true;
  }
}
/** 通用压框线脚：w 宽，h 高 */
export const FRAME = (w, h) => path((p) => {
  p.moveTo(w, 0); p.lineTo(w, h * 0.3); p.quadraticCurveTo(w, h * 0.45, w * 0.88, h * 0.47); p.lineTo(w * 0.8, h * 0.5); p.lineTo(w * 0.78, h * 0.62); p.lineTo(w * 0.36, h * 0.66); p.lineTo(w * 0.33, h * 0.78); p.quadraticCurveTo(w * 0.3, h, w * 0.17, h); p.quadraticCurveTo(w * 0.02, h, 0, h * 0.7); p.lineTo(0, -h);
}, 4);
