// 机芯：前窗走时轮系（轴向 z）、夹板上的轮系（轴向 y）、音筒与音梳（轴向 x）、花座光圈
import { Group, InstancedMesh, Object3D, Shape } from 'three';
import { D } from './dims.js';
import { TAU, clamp, rng } from './util.js';
import { gear, ratchet, bevelGear, meshPhase, lathe, plate, rrShape, disc, merge, at, rivet, screw, tube } from './geo.js';
import { mesh } from './casing.js';
import { NOTES, PITCHES, BEATS_PER_REV, cylAngle } from './music.js';
const KEYR = (TAU * 0.98) / cylAngle(1e3); // 放条轮与音筒的传动比：曲终时发条恰好回到接近水平，让出下方的出纸口
import { Path } from 'three';

const jewel = (r = 0.03) => lathe([[r, 0], [r, 0.008], [r * 0.82, 0.016], [r * 0.4, 0.014], [0, 0.01]], 18, 60);
const bezel = (r = 0.03) => lathe([[r * 1.7, 0], [r * 1.7, 0.006], [r * 1.5, 0.012], [r * 1.12, 0.012], [r * 1.0, 0.004]], 22);
const arbor = (z0, z1, r = 0.016) => lathe([[r, z0], [r, z1 - 0.008], [r * 0.6, z1], [0, z1]], 12);

export class Mechanism {
  constructor(scene, M) {
    this.g = new Group(); scene.add(this.g); this.M = M; this.sp = [];
    this.front(M); this.deck(M); this.drum(M); this.iris(M);
  }
  /** 注册一个转动件；ratio 由齿数推得，仅供测试核对 */
  spin(node, axis, name, z, m) { const s = { node, axis, name, z, m, a: 0 }; this.sp.push(s); return s; }

  front(M) {
    const y0 = D.KEY.y, Z = 1.06, back = new Shape(rrShape(2.86, 0.94, 0.05).getPoints(4));
    mesh(at(plate(back, 0.04, 0.006), 0, y0, Z - 0.05), M.deck, this.g, false);
    const S = {
      main: { z: 32, m: 0.0235, x: 0, y: y0, lz: Z + 0.035, mat: 'brassSatin', o: { spokes: 6, spokeW: 0.05, hub: 0.34 } },
      r1: { z: 20, m: 0.0235, from: 'main', ang: 20, lz: Z + 0.035, mat: 'copper', o: { spokes: 5, spokeW: 0.036, hub: 0.36 } },
      r2: { z: 28, m: 0.0235, from: 'r1', ang: -35, lz: Z + 0.035, mat: 'brassSatin', o: { spokes: 5, spokeW: 0.04, hub: 0.3, swirl: 0.5 } },
      l1: { z: 26, m: 0.0235, from: 'main', ang: 194, lz: Z + 0.035, mat: 'gold', o: { spokes: 5, spokeW: 0.04, hub: 0.32, swirl: -0.5 } },
      l2: { z: 16, m: 0.0235, from: 'l1', ang: 130, lz: Z + 0.035, mat: 'copper', o: { spokes: 4, spokeW: 0.034, hub: 0.42 } },
      l2b: { z: 24, m: 0.018, coax: 'l2', lz: Z + 0.1, mat: 'brassSatin', o: { spokes: 5, spokeW: 0.028, hub: 0.34 } },
      l3: { z: 14, m: 0.018, from: 'l2b', ang: 252, lz: Z + 0.1, mat: 'steel', o: { spokes: 0 } },
      r1b: { z: 12, m: 0.022, coax: 'r1', lz: Z + 0.1, mat: 'steel', o: { spokes: 0 } },
      r3: { z: 22, m: 0.022, from: 'r1b', ang: 212, lz: Z + 0.1, mat: 'gold', o: { spokes: 4, spokeW: 0.03, hub: 0.34 } },
    };
    delete S.r3; // 会与发条轴干涉
    this.train = []; const jw = [], bz = [], sc = [];
    for (const [k, w] of Object.entries(S)) {
      if (w.from) { const p = S[w.from]; w.beta = (w.ang * Math.PI) / 180; const d = ((p.z + w.z) * w.m) / 2; w.x = p.x + Math.cos(w.beta) * d; w.y = p.y + Math.sin(w.beta) * d; }
      if (w.coax) { w.x = S[w.coax].x; w.y = S[w.coax].y; }
      const G = new Group(); G.position.set(w.x, w.y, w.lz); this.g.add(G);
      mesh(gear(w.z, w.m, 0.045, { ...w.o, bore: 0 }), M[w.mat], G);
      if (k !== 'main' && !w.coax) { const top = k === 'r1' || k === 'l2' || k === 'l3' ? 0.115 : 0.06; mesh(at(arbor(-0.06, k === 'l3' ? 0.06 : top), 0, 0, 0, Math.PI / 2), M.steel, G, false); }
      this.spin(G, 'z', k, w.z, w.m); w.G = G; this.train.push([k, w]);
      if (!w.coax && k !== 'main') { bz.push(at(bezel(0.032), w.x, w.y, Z - 0.03, Math.PI / 2)); }
    }
    this.S = S;
    // 棘轮 + 棘爪
    const R = (this.ratG = new Group()); R.position.set(0, y0, Z + 0.105); this.g.add(R);
    mesh(ratchet(24, 0.3, 0.035), M.steel, R);
    const P = (this.pawl = new Group()); P.position.set(0.27, y0 + 0.255, Z + 0.105); this.g.add(P);
    const s = new Shape(); s.moveTo(0.035, 0.03); s.bezierCurveTo(0.05, -0.02, 0.0, -0.04, -0.03, -0.03); s.lineTo(-0.118, -0.045); s.lineTo(-0.105, -0.02); s.bezierCurveTo(-0.06, 0.005, -0.03, 0.05, 0.035, 0.03);
    mesh(merge([plate(s, 0.03, 0.006), at(screw(0.024, 0.02), 0, 0, 0.015)]), M.blued, P);
    for (const [x, y] of [[-1.3, 0.36], [1.3, 0.36], [-1.3, -0.36], [1.3, -0.36], [0.62, -0.28], [-0.36, 0.3]]) sc.push(at(screw(0.028, 0.022, x * 3), x, y0 + y, Z - 0.03));
    mesh(merge(bz), M.gold, this.g, false); mesh(merge(sc), M.blued, this.g, false);
  }

  deck(M) {
    const Y = D.DECK, Rg = D.RING, hole = 0.5;
    const s = rrShape(D.W - 0.24, D.D - 0.24, 0.08);
    // y 轴零件在 XY 平面里画好再放平：(x, y)→(x, -z)
    const flat = (g, x, y, z) => at(g, x, y, z, -Math.PI / 2);
    const h = new Path(); h.absarc(Rg.x, -Rg.z, hole, 0, TAU, true); s.holes.push(h);
    const slot = new Path(); const q = rrShape(2.08, 0.5, 0.05).getPoints(5); slot.setFromPoints(q.map((p) => p.clone().set(p.x - 0.02, p.y - 0.55)).reverse()); s.holes.push(slot);
    mesh(flat(plate(s, 0.05, 0.008, { center: true }), 0, Y - 0.025, 0), M.deck, this.g);
    mesh(at(plate(rrShape(2.2, 0.62, 0.05), 0.02, 0.004), -0.02, Y - 0.22, 0.55, -Math.PI / 2), M.dark, this.g, false);

    const mA = 0.04, ring = { z: 36, m: mA, x: Rg.x, y: -Rg.z }, side = { z: 18, m: mA }, b2 = { z: 14, m: mA, x: 1.27, y: -0.55 };
    const place = (a, b, c, sgn) => { // 求同时与 a、b 啮合的轮心
      const ra = ((a.z + c.z) * mA) / 2, rb = ((b.z + c.z) * mA) / 2, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), t = (ra * ra - rb * rb + d * d) / (2 * d), k = Math.sqrt(ra * ra - t * t) * sgn;
      c.x = a.x + (dx * t - dy * k) / d; c.y = a.y + (dy * t + dx * k) / d; };
    place(ring, b2, side, 1);
    const lw = { z: 18, m: mA }, la = Math.PI - 0.2, ld = ((ring.z + lw.z) * mA) / 2; lw.x = ring.x + Math.cos(la) * ld; lw.y = ring.y + Math.sin(la) * ld;
    const lw2 = { z: 40, m: 0.018, x: lw.x, y: lw.y }, fan = { z: 10, m: 0.018 }, fa = -1.95, fd = ((lw2.z + fan.z) * 0.018) / 2; fan.x = lw2.x + Math.cos(fa) * fd; fan.y = lw2.y + Math.sin(fa) * fd;
    this.D = { ring, side, b2, lw, lw2, fan };
    const put = (w, y, geo, mat, name) => { const G = new Group(); G.position.set(w.x, y, -w.y); this.g.add(G); mesh(flat(geo, 0, 0, 0), mat, G); w.s = this.spin(G, 'y', name, w.z, w.m); w.G = G; return G; };
    const gy = Y + 0.05;
    { // 环形花座齿轮
      const sh = new Shape(gear2(ring.z, mA)); const hh = new Path(); hh.absarc(0, 0, 0.535, 0, TAU, true); sh.holes.push(hh);
      const g = merge([plate(sh, 0.06, 0.008, { seg: 1, crease: 32 }), at(lathe([[0.64, 0.028], [0.64, 0.045], [0.63, 0.052], [0.56, 0.052], [0.545, 0.045], [0.535, 0.02]], 60), 0, 0, 0, Math.PI / 2), ...Array.from({ length: 12 }, (_, i) => at(rivet(0.016), Math.cos((i / 12) * TAU) * 0.595, Math.sin((i / 12) * TAU) * 0.595, 0.05))]);
      put(ring, gy, g, M.gold, 'ring');
    }
    put(side, gy, gear(18, mA, 0.06, { spokes: 5, spokeW: 0.05, hub: 0.36 }), M.copper, 'side');
    put(b2, gy, gear(14, mA, 0.06, { spokes: 4, spokeW: 0.05, hub: 0.42 }), M.brassSatin, 'b2');
    put(lw, gy, gear(18, mA, 0.05, { spokes: 5, spokeW: 0.05, hub: 0.36 }), M.brassSatin, 'lw');
    put(lw2, gy + 0.085, gear(40, 0.018, 0.035, { spokes: 5, spokeW: 0.035, hub: 0.28, swirl: 0.45 }), M.copper, 'lw2');
    const F = put(fan, gy + 0.085, merge([gear(10, 0.018, 0.05, { spokes: 0 }), at(arbor(-0.12, 0.26, 0.012), 0, 0, 0, Math.PI / 2)]), M.steel, 'fan');
    const bl = []; for (const k of [0, 1]) { const w = plate(rrShape(0.15, 0.1, 0.02), 0.008, 0.002); w.translate(0.09, 0, 0); bl.push(at(w, 0, 0.16, 0, 0.25, k * Math.PI)); } mesh(merge(bl), M.gold, F);

    { // 风叶小轴：下端坐进带宝石的轴承座，上端由一座单柱小桥托住
      const top = gy + 0.085 + 0.262, G = new Group(); G.position.set(fan.x, 0, -fan.y); G.rotation.y = 2.5; this.g.add(G); // 小桥朝盒子左后角伸出，避开齿轮
      mesh(merge([lathe([[0.075, Y - 0.002], [0.075, Y + 0.012], [0.06, Y + 0.02], [0.04, Y + 0.024], [0.034, Y + 0.05], [0.02, Y + 0.054]], 24), at(bezel(0.022), 0, top + 0.012, 0)]), M.gold, G);
      const sh = new Shape(); sh.absarc(0, 0, 0.055, 0.6, TAU - 0.6); sh.quadraticCurveTo(0.12, -0.026, 0.2, -0.032); sh.absarc(0.245, 0, 0.052, -2.3, 2.3); sh.quadraticCurveTo(0.12, 0.026, Math.cos(0.6) * 0.055, Math.sin(0.6) * 0.055);
      mesh(flat(plate(sh, 0.026, 0.007), 0, top, 0), M.gold, G);
      mesh(at(lathe([[0.062, Y - 0.002], [0.062, Y + 0.014], [0.036, Y + 0.03], [0.03, Y + 0.05], [0.03, top - 0.05], [0.04, top - 0.03], [0.044, top - 0.012]], 22), 0.245, 0, 0), M.brass, G);
      mesh(at(screw(0.03, 0.022, 0.9), 0.245, top + 0.012, 0, -Math.PI / 2), M.blued, G, false); mesh(at(jewel(0.02), 0, top + 0.014, 0), M.ruby, G, false);
    }
    // 桥板（压住 side、lw 两轮），红宝石轴承，蓝钢螺丝
    const bridge = (w, ang, y) => {
      const sh = new Shape(); sh.absarc(0, 0, 0.085, 0.5, TAU - 0.5); sh.quadraticCurveTo(0.2, -0.05, 0.36, -0.06); sh.absarc(0.44, 0, 0.075, -2.2, 2.2); sh.quadraticCurveTo(0.2, 0.05, Math.cos(0.5) * 0.085, Math.sin(0.5) * 0.085);
      const G = new Group(); G.position.set(w.x, y, -w.y); G.rotation.y = ang; this.g.add(G);
      mesh(flat(plate(sh, 0.035, 0.009), 0, 0, 0), M.gold, G);
      mesh(merge([lathe([[0.05, -y + Y + 0.0], [0.05, -0.02], [0.05, 0]], 18)]).translate(0.44, 0, 0), M.brass, G);
      mesh(at(screw(0.038, 0.028, 0.4), 0.44, 0.017, 0, -Math.PI / 2), M.blued, G); mesh(at(bezel(0.03), 0, 0.016, 0), M.gold, G, false); mesh(at(jewel(0.03), 0, 0.018, 0), M.ruby, G, false);
      mesh(at(lathe([[0.02, -y + Y], [0.02, -0.01]], 10), 0, 0, 0), M.steel, G, false);
    };
    bridge(side, 0.75, gy + 0.075); bridge(lw, 2.4, gy + 0.15);
    const sc = []; for (const x of [-1, 1]) for (const z of [-1.02, 1.05]) sc.push(at(screw(0.045, 0.03, x * z), x * 1.46, Y, z, -Math.PI / 2)); for (const x of [-0.75, 0.75]) sc.push(at(screw(0.034, 0.026, x), x, Y, -1.06, -Math.PI / 2));
    mesh(merge(sc), M.blued, this.g, false);

    // 音筒右端伞齿轮对：横轴 → 竖轴
    const mB = 0.025, zB = 16; this.cy = Y + 0.15; const cz = 0.55;
    const V = new Group(); V.position.set(b2.x, this.cy + 0.2, cz); this.g.add(V); mesh(at(bevelGear(zB, mB), 0, 0, 0, Math.PI / 2), M.gold, V); mesh(at(jewel(0.03), 0, 0.028, 0), M.ruby, V, false);
    mesh(lathe([[0.02, -0.4], [0.02, 0]], 10), M.steel, V, false);
    this.bv = this.spin(V, 'y', 'bevelV', zB, mB);
    this.cz = cz;
  }

  drum(M) {
    const r = 0.2, L = 1.76, cx = -0.06, G = (this.cyl = new Group()); G.position.set(cx, this.cy, this.cz); this.g.add(G);
    const slide = (this.cylS = new Group()); G.add(slide);
    mesh(at(lathe([[0, -L / 2], [r - 0.02, -L / 2], [r - 0.012, -L / 2 + 0.008], [r - 0.012, -L / 2 + 0.03], [r, -L / 2 + 0.036], [r, L / 2 - 0.036], [r - 0.012, L / 2 - 0.03], [r - 0.012, L / 2 - 0.008], [r - 0.02, L / 2], [0, L / 2]], 64), 0, 0, 0, 0, 0, -Math.PI / 2), M.brassSatin, slide);
    mesh(at(lathe([[0.026, -1.03], [0.026, 1.13], [0, 1.13]], 12), 0, 0, 0, 0, 0, -Math.PI / 2), M.steel, G, false);
    const bv = mesh(at(bevelGear(16, 0.025), 1.27 - 0.2 - cx, 0, 0, 0, Math.PI / 2, 0), M.copper, G);
    // 音梳：每根音片对应一个音高，低音长、高音短
    const n = PITCHES.length, span = 1.6, pitch = span / (n - 1); this.toothX = (i) => cx - span / 2 + i * pitch;
    const idx = new Map(PITCHES.map((m, i) => [m, i]));
    const pg = lathe([[0.0075, 0], [0.006, 0.024], [0.0035, 0.031], [0, 0.032]], 6, 60), pins = new InstancedMesh(pg, M.steel, NOTES.length + 270), o = new Object3D(); let k = 0;
    const pin = (x, a) => { o.position.set(x, Math.sin(a) * (r - 0.002), Math.cos(a) * (r - 0.002)); o.rotation.set(Math.PI / 2 - a, 0, 0); o.updateMatrix(); pins.setMatrixAt(k++, o.matrix); };
    for (const t of NOTES) { const rev = t.b >= BEATS_PER_REV ? 1 : 0; pin(this.toothX(idx.get(t.m)) - cx - rev * pitch / 2, -((t.b % BEATS_PER_REV) / BEATS_PER_REV) * TAU); }
    // 同一只音筒上还刻着别的曲子：横移到其他档位才会用到的销钉
    { const R = rng(41); for (let i = 0; i < 260; i++) { const c = Math.floor(R() * n), lane = R() < 0.5 ? 0.25 : -0.25; pin(this.toothX(c) - cx + pitch * lane, R() * TAU); } }
    pins.count = k; pins.castShadow = false; pins.frustumCulled = false; slide.add(pins); this.shift = pitch / 2;

    const tl = 0.3, tw = pitch * 0.8, s = new Shape(); s.moveTo(-tw / 2, 0); s.lineTo(tw / 2, 0); s.lineTo(tw * 0.42, tl * 0.75); s.lineTo(tw * 0.22, tl); s.lineTo(-tw * 0.22, tl); s.lineTo(-tw * 0.42, tl * 0.75);
    const tg = at(plate(s, 0.014, 0.003, { seg: 1 }), 0, 0, 0, -Math.PI / 2);
    this.teeth = new InstancedMesh(tg, M.steel, n); this.teeth.castShadow = true; this.teeth.frustumCulled = false; this.g.add(this.teeth); this.n = n; this.tz = this.cz + r + 0.026 + tl;
    const base = new Shape(); base.moveTo(-0.9, 0); base.lineTo(0.9, 0); base.lineTo(0.9, 0.1); base.lineTo(-0.9, 0.06); base.closePath();
    mesh(merge([at(plate(rrShape(1.78, 0.13, 0.02), 0.05, 0.008), cx, this.cy, this.tz + 0.045, -Math.PI / 2), at(plate(rrShape(1.7, 0.1, 0.02), this.cy - D.DECK, 0.006), cx, (this.cy + D.DECK) / 2 - 0.02, this.tz + 0.05, -Math.PI / 2)]), M.steel, this.g);
    mesh(merge([-0.7, -0.24, 0.24, 0.7].map((x) => at(screw(0.036, 0.028, x * 5), cx + x, this.cy + 0.025, this.tz + 0.045, -Math.PI / 2))), M.blued, this.g, false);
    // 音筒两端轴承座
    const st = new Shape(); st.moveTo(-0.13, 0); st.lineTo(0.13, 0); st.bezierCurveTo(0.12, 0.05, 0.07, 0.06, 0.066, this.cy - D.DECK); st.absarc(0, this.cy - D.DECK, 0.066, 0, Math.PI); st.bezierCurveTo(-0.07, 0.06, -0.12, 0.05, -0.13, 0);
    const bs = []; for (const x of [-1.0, 0.92]) bs.push(at(plate(st, 0.05, 0.01), cx + x, D.DECK, this.cz, 0, Math.PI / 2), at(bezel(0.03), cx + x - 0.024, this.cy, this.cz, 0, 0, Math.PI / 2));
    mesh(merge(bs), M.gold, this.g);
  }

  iris(M) {
    const n = 8, R = 0.52, s = new Shape(); // 叶片以外缘为轴，闭合时尖端在圆心
    s.moveTo(0.06, -0.05); s.bezierCurveTo(0.02, -0.26, -0.24, -0.26, -R - 0.03, -0.02); s.bezierCurveTo(-0.34, 0.02, -0.1, 0.2, 0.05, 0.24); s.closePath();
    const g = at(plate(s, 0.008, 0.002, { seg: 1 }), 0, 0, 0, -Math.PI / 2);
    this.irisM = new InstancedMesh(g, M.copper, n); this.irisM.receiveShadow = true; this.irisM.frustumCulled = false; this.g.add(this.irisM); this.irisR = R; this.o = new Object3D();
  }

  /** th：音筒累计转角；wind：上弦角；click：棘齿内的进度 0~1；iris：光圈开度；vib(i)：第 i 根音片的振幅 */
  update(th, wind, iris, vib, slide) {
    const S = this.S, set = (w, a) => { w.a = a; w.G.rotation.z = a; };
    set(S.main, KEYR * th);
    for (const [k, w] of this.train) { if (w.from) { const p = S[w.from]; set(w, meshPhase(p.a, p.z, w.z, w.beta)); } if (w.coax) set(w, S[w.coax].a); }
    const key = this.keyAngle = wind - KEYR * th; // 上弦时主轮不动、棘轮随发条转；放条时两者一起回转
    this.ratG.rotation.z = -key; const f = (((wind / TAU) * 24) % 1 + 1) % 1; this.pawl.rotation.z = -0.16 * Math.pow(f, 1.5) + 0.02;

    // 夹板轮系：音筒 → 伞齿轮 → b2 → side → ring → lw → lw2 → fan
    const d = this.D, zB = 16; this.cyl.rotation.x = -th; this.cylS.position.x = slide * this.shift;
    // 音筒正转（前表面向上）时，竖直伞齿轮的转向由啮合点线速度决定
    this.bv.a = -th + TAU / zB / 2; this.bv.node.rotation.y = this.bv.a;
    const g = (a, b, pa) => meshPhase(pa, a.z, b.z, Math.atan2(b.y - a.y, b.x - a.x));
    const A = {}; A.b2 = this.bv.a; A.side = g(d.b2, d.side, A.b2); A.ring = g(d.side, d.ring, A.side); A.lw = g(d.ring, d.lw, A.ring); A.lw2 = A.lw; A.fan = g(d.lw2, d.fan, A.lw2);
    for (const k in A) { d[k].a = A[k]; d[k].G.rotation.y = A[k]; }

    const o = this.o; o.scale.set(1, 1, 1);
    for (let i = 0; i < this.n; i++) { o.position.set(this.toothX(i), this.cy + 0.004, this.tz); o.rotation.set(vib ? vib(i) : 0, 0, 0); o.updateMatrix(); this.teeth.setMatrixAt(i, o.matrix); }
    this.teeth.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; o.position.set(D.RING.x + Math.cos(a) * this.irisR, D.DECK + 0.003 + i * 0.0012, D.RING.z - Math.sin(a) * this.irisR); o.rotation.set(0, a - iris * 1.36, 0.004); o.updateMatrix(); this.irisM.setMatrixAt(i, o.matrix); }
    this.irisM.instanceMatrix.needsUpdate = true;
  }
  /** 测试用：导出各轮齿数与转角 */
  report() { const r = {}; for (const [k, w] of this.train) r[k] = { z: w.z, m: w.m, x: w.x, y: w.y, a: w.a, from: w.from || null, coax: w.coax || null }; for (const k in this.D) { const w = this.D[k]; r['d_' + k] = { z: w.z, m: w.m, x: w.x, y: w.y, a: w.a }; } return r; }
}
import { gearOutline as gear2 } from './geo.js';
