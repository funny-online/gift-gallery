// 圣诞老人：长款绣金红袍、披肩、毛边、圆框眼镜、一束束的白胡子；左手提灯，右肩背袋
import { Group, CanvasTexture, SRGBColorSpace, RepeatWrapping, DoubleSide, Vector3 } from 'three';
import { uber, glow, ADD, U, C3 } from './mat.js';
import { Surf, Tube, curve, sdf, sd, lathe, cbox, tube, plate, rrect, paint, Bag, at, lin } from './geo.js';
import { Path } from 'three';
import { mesh, fur, strands, Arm, mitten, boot, foot, aim } from './puppet.js';
import { TAU, PI, clamp, lerp, smooth, noise, rng, V, gauss } from './util.js';

function embroidery() { // 金线纹样：下摆一圈北欧雪花与藤蔓。alpha 即金线
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.clearRect(0, 0, 2048, 1024); x.strokeStyle = x.fillStyle = '#e8b659'; x.lineCap = 'round';
  const Y = (v) => v * 1024, y0 = Y(0.845), n = 16, w = 2048 / n;
  x.lineWidth = 7; for (const y of [0.765, 0.925]) { x.beginPath(); x.moveTo(0, Y(y)); x.lineTo(2048, Y(y)); x.stroke(); } x.lineWidth = 3; for (const y of [0.752, 0.938]) { x.beginPath(); x.moveTo(0, Y(y)); x.lineTo(2048, Y(y)); x.stroke(); }
  for (let i = 0; i < n; i++) { const cx = (i + 0.5) * w; x.save(); x.translate(cx, y0); x.scale(1, 0.78);
    if (i % 2) { for (let k = 0; k < 8; k++) { x.save(); x.rotate(k * PI / 4); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 8); x.lineTo(0, 62); x.stroke(); x.lineWidth = 4; for (const q of [30, 46]) { x.beginPath(); x.moveTo(-13, q + 12); x.lineTo(0, q); x.lineTo(13, q + 12); x.stroke(); } x.beginPath(); x.arc(0, 68, 5, 0, TAU); x.fill(); x.restore(); } }
    else { x.lineWidth = 5; for (const s of [1, -1]) for (const t of [1, -1]) { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * 20, t * 50, s * 56, t * 46, s * 50, t * 18); x.bezierCurveTo(s * 46, t * 4, s * 30, t * 12, s * 34, t * 24); x.stroke(); x.beginPath(); x.ellipse(s * 22, t * 14, 9, 5, s * t * 0.7, 0, TAU); x.fill(); } x.beginPath(); x.arc(0, 0, 10, 0, TAU); x.fill(); } x.restore(); }
  for (let i = 0; i < n * 4; i++) { x.beginPath(); x.arc((i + 0.5) * w / 4, Y(0.785), 5, 0, TAU); x.fill(); x.beginPath(); x.arc((i + 0.5) * w / 4, Y(0.905), 5, 0, TAU); x.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.flipY = false; t.anisotropy = 8; return t;
}
const PROF = [[0, 0.10], [0.05, 0.170], [0.10, 0.228], [0.17, 0.268], [0.28, 0.300], [0.42, 0.340], [0.545, 0.346], [0.60, 0.338], [0.70, 0.356], [0.85, 0.396], [1, 0.448]];
const prof = (v) => { let i = 0; while (i < PROF.length - 2 && v > PROF[i + 1][0]) i++; const a = PROF[i], b = PROF[i + 1], t = clamp((v - a[0]) / (b[0] - a[0])); const p = PROF[Math.max(0, i - 1)][1], q = PROF[Math.min(PROF.length - 1, i + 2)][1], t2 = t * t, t3 = t2 * t; return 0.5 * (2 * a[1] + (b[1] - p) * t * 0.9 + (2 * p - 5 * a[1] + 4 * b[1] - q) * t2 * 0.9 + (3 * a[1] - p - 3 * b[1] + q) * t3 * 0.9) + (a[1] * 0 + b[1] * 0) + (b[1] - a[1]) * 0.1 * t * t; };
const Y0 = 1.43, Y1 = 0.30;

export class Santa {
  constructor(parent) {
    const G = this.g = new Group(); parent.add(G); const R = rng(5);
    this.red = uber({ name: 'red', color: 0xa80d14, rough: 0.82, sheen: 0.55, sss: 0.28, pat: 'cloth', pat4: [6, 5], bump: 1.2, side: DoubleSide }); this.coatM = uber({ name: 'coat', color: 0xa80d14, rough: 0.82, sheen: 0.55, sss: 0.28, pat: 'cloth', pat4: [18, 12], bump: 1.2, map: embroidery(), gold: 1, side: DoubleSide });
    this.capeM = uber({ color: 0x8c0a12, rough: 0.8, sheen: 0.6, sss: 0.25, pat: 'cloth', pat4: [14, 5], side: DoubleSide });
    this.skin = uber({ color: 0xffffff, vc: 1, rough: 0.52, sss: 0.55, pat: 'skin', sheen: 0.15 }); this.beardM = uber({ color: 0xf0ece6, rough: 0.6, sss: 0.75, sheen: 0.35, pat: 'hair', pat4: [38, 1] });
    this.leather = uber({ color: 0x17110f, vc: 1, rough: 0.36, spec: 1.6, pat: 'leather' }); this.belt = uber({ color: 0x1b120d, rough: 0.4, spec: 1.5, pat: 'leather' }); this.gold = uber({ color: 0xd9a03c, rough: 0.26, metal: 1 }); this.mit = uber({ color: 0x1d4a34, rough: 0.9, sheen: 0.5, sss: 0.3, pat: 'cloth', pat4: [40, 40], bump: 2 });
    this.eye = uber({ color: 0x140b08, rough: 0.08, spec: 3 }); this.glint = glow(5);
    // 身体
    this.coat = new Surf(84, 46, { dyn: true }); mesh(this.coat.geo, this.coatM, G); this.cape = new Surf(72, 14, { dyn: true }); mesh(this.cape.geo, this.capeM, G);
    this.beltT = new Surf(72, 6, { dyn: true }); mesh(this.beltT.geo, this.belt, G);
    const fr = (nl, den, len, o = {}) => { const t = new Tube(12, nl, { dyn: true, cap: o.cap ?? 0 }); mesh(t.geo, uber({ color: 0xd8d0c4, rough: 0.95, sss: 0.8 }), G); fur(t.geo, { den, len, n: 15, ...o }, G); return t; };
    this.hem = fr(84, [26, 300], 0.036); this.plk = fr(40, [22, 110], 0.032, { cap: 0.05 }); this.capeHem = fr(72, [24, 220], 0.030); this.cuffL = fr(24, [20, 56], 0.026); this.cuffR = fr(24, [20, 56], 0.026);
    // 腰带扣
    { const s = rrect(0.150, 0.118, 0.022); s.holes.push(rrect(0.096, 0.066, 0.010, Path)); this.buckle = new Group(); G.add(this.buckle); mesh(plate(s, 0.022, 0.006, 3), this.gold, this.buckle); mesh(cbox(0.086, 0.014, 0.014, 0.005).translate(0.012, 0, 0.012), this.gold, this.buckle); }
    this.btn = [0, 1, 2].map(() => mesh(lathe([[0, -0.006], [0.016, -0.004], [0.019, 0.001], [0.014, 0.006], [0, 0.008]], 18).rotateX(PI / 2), this.gold, G));
    // 靴
    this.boots = [1, -1].map((s) => { const b = new Group(); G.add(b); mesh(boot(0.33), this.leather, b); const t = new Tube(12, 24); t.path(Array.from({ length: 25 }, (_, i) => [Math.sin(i / 24 * TAU) * 0.078, 0.325, Math.cos(i / 24 * TAU) * 0.078 - 0.02]), 0.026, [0, 1, 0]); fur(t.geo, { den: [18, 52], len: 0.024 }, b); return b; });
    // 臂与手
    this.armL = new Arm(G, this.red, { seed: 1 }); this.armR = new Arm(G, this.red, { seed: 2 }); const mt = mitten(1.12); this.hL = new Group(); this.hR = new Group(); G.add(this.hL, this.hR); mesh(mt.clone(), this.mit, this.hL); mesh(mt, this.mit, this.hR); this.hR.children[0].geometry.scale(1, 1, 1);
    this.openHand = mesh(mitten(1.12, 0), this.mit, this.hR); this.openHand.visible = false;
    this.head(R); this.sackG(R); this.lanternG();
  }
  head() {
    const H = this.h = new Group(); this.g.add(H); const r = rng(9);
    const skin = lin(0xe3a582), blush = lin(0xd8604c), deepc = lin(0xb9694e);
    const f = (p) => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = sd.ell(p, [0, 0.015, -0.005], [0.168, 0.195, 0.172]); d = sd.un(d, sd.ell(p, [0, -0.095, 0.035], [0.130, 0.095, 0.115]), 0.08); d = sd.un(d, sd.ell(q, [0.083, -0.040, 0.112], [0.060, 0.050, 0.056]), 0.045); d = sd.un(d, sd.cap(q, [0.02, 0.062, 0.148], [0.095, 0.056, 0.118], 0.026, 0.020), 0.045); d = sd.sub(d, sd.ell(q, [0.063, 0.016, 0.192], [0.036, 0.030, 0.030]), 0.035); d = sd.un(d, sd.cap(p, [0, 0.035, 0.150], [0, -0.014, 0.184], 0.018, 0.026), 0.025); d = sd.un(d, sd.ell(p, [0, -0.022, 0.196], [0.040, 0.035, 0.036]), 0.016); d = sd.un(d, sd.ell(q, [0.030, -0.030, 0.176], [0.020, 0.017, 0.020]), 0.014); d = sd.un(d, sd.ell(q, [0.168, -0.005, -0.005], [0.018, 0.040, 0.030]), 0.015); return d; };
    mesh(sdf(f, [-0.20, -0.21, -0.19], [0.20, 0.22, 0.25], 84, (p) => { const q = [Math.abs(p[0]), p[1], p[2]], c = gauss(V.len(V.sub(q, [0.092, -0.042, 0.150])), 0.055), n = gauss(V.len(V.sub(p, [0, -0.024, 0.222])), 0.042), e = gauss(V.len(V.sub(q, [0.063, 0.018, 0.160])), 0.034), t = clamp(c * 0.62 + n * 0.75); return [0, 1, 2].map((i) => lerp(lerp(skin[i], blush[i], t), deepc[i], e * 0.35)); }), this.skin, H);
    // 眼睛：乌亮的圆眼、上下眼睑、眼角笑纹
    const surfZ = (x, y) => { let z = 0.26; for (let i = 0; i < 60; i++) { const d = f([x, y, z]); if (d < 0.0004) break; z -= d * 0.8; } return z; }, ez = surfZ(0.0635, 0.014); this.lids = []; const lidM = uber({ color: 0xd3906f, rough: 0.55, sss: 0.5, side: DoubleSide });
    for (const s of [1, -1]) { const e = new Group(); e.position.set(s * 0.0635, 0.014, ez - 0.0055); e.rotation.y = s * 0.24; H.add(e); mesh(new Surf(24, 16, { flip: true }).update((u, v) => { const a = u * TAU, b = v * PI; return [Math.sin(b) * Math.sin(a) * 0.0225, -Math.cos(b) * 0.0262, Math.sin(b) * Math.cos(a) * 0.020]; }).geo, this.eye, e, false);
      const g = mesh(new Surf(10, 8).update((u, v) => { const a = u * TAU, b = v * PI; return [Math.sin(b) * Math.sin(a) * 0.0052 - 0.0072, Math.cos(b) * 0.0060 + 0.0098, Math.sin(b) * Math.cos(a) * 0.003 + 0.0172]; }).geo, this.glint, e, false); paint(g.geometry, 0xfff2dc); const g2 = mesh(new Surf(8, 6).update((u, v) => { const a = u * TAU, b = v * PI; return [Math.sin(b) * Math.sin(a) * 0.0026 + 0.008, Math.cos(b) * 0.0028 - 0.0095, Math.sin(b) * Math.cos(a) * 0.002 + 0.0176]; }).geo, this.glint, e, false); paint(g2.geometry, 0x9a7a50);
      const lid = new Surf(20, 10, { wrap: false, dyn: true }); mesh(lid.geo, lidM, e, false); const low = new Surf(20, 6, { wrap: false, dyn: true }); mesh(low.geo, lidM, e, false); this.lids.push({ lid, low, s });
    }
    // 眼镜
    { const b = new Bag(); for (const s of [1, -1]) { b.add('g', tube(Array.from({ length: 33 }, (_, i) => [s * 0.063 + Math.sin(i / 32 * TAU) * 0.043, -0.012 + Math.cos(i / 32 * TAU) * 0.038, 0.206 - Math.abs(Math.sin(i / 32 * TAU) * 0.043 + (s * 0.063) * 0) * 0.02 - (s * Math.sin(i / 32 * TAU) > 0 ? 0.012 * Math.abs(Math.sin(i / 32 * TAU)) : 0)]), 0.0032, 8)); b.add('g', tube(curve([[s * 0.104, -0.006, 0.193], [s * 0.150, 0.004, 0.140], [s * 0.178, 0.010, 0.02]], 10), 0.0026, 6)); } b.add('g', tube(curve([[-0.021, -0.006, 0.206], [0, 0.006, 0.224], [0.021, -0.006, 0.206]], 8), 0.003, 6)); mesh(b.merge().g, this.gold, H, false);
      const gl = uber({ color: 0x0a0a0a, rough: 0.05, spec: 2 }); Object.assign(gl, ADD); this.lens = gl; }
    // 胡子：从两鬓沿下颌一圈一圈铺下来，梢头微卷
    const L = [], rows = 8; for (let k = 0; k < rows; k++) { const n = 46 - k * 3; for (let i = 0; i < n; i++) { const a = ((i + 0.5 + (r() - 0.5) * 0.7) / n * 2 - 1), th = a * 1.92, c = Math.cos(th * 0.82), q = k / (rows - 1); const side = smooth(Math.abs(a), 0.55, 1);
      const root = [Math.sin(th) * (0.150 - 0.055 * q), -0.055 - 0.090 * q * (1 - side * 0.7) - 0.028 * (1 - side) + 0.055 * side, 0.012 + Math.cos(th) * (0.148 - 0.03 * q)], out = V.norm([Math.sin(th), -0.15, Math.cos(th) + 0.12]);
      const len = (0.12 + 0.27 * Math.pow(Math.max(0, c), 1.2)) * lerp(0.62, 1.0, q) * (0.9 + 0.22 * r()), ph = r() * TAU, w = 0.010 + 0.010 * r(), cu = (r() - 0.5) * 0.9 + Math.sign(a) * 0.35, P = [];
      for (let s = 0; s <= 6; s++) { const t = s / 6, pu = 0.052 * Math.sin(PI * Math.min(1, t * 1.15)) * (1.1 - q * 0.6) + 0.012, conv = 1 - 0.42 * Math.pow(t, 1.5) * (0.4 + 0.6 * Math.max(0, c)); P.push([(root[0] + out[0] * pu) * conv + w * Math.sin(t * 6.5 + ph) * t + cu * 0.075 * Math.pow(t, 3.0), root[1] - len * t + 0.018 * Math.pow(t, 4) * 2, root[2] + out[2] * pu + 0.125 * Math.pow(t, 1.1) * Math.max(0, c) + w * 0.5 * Math.cos(t * 7 + ph)]); }
      L.push({ p: P, r: 0.0105 + 0.0065 * r(), flat: 0.6, seed: r() * 9 }); } }
    this.beard = mesh(strands(L, 16, 6), this.beardM, H); mesh(sdf((p) => sd.un(sd.ell(p, [0, -0.15, 0.085], [0.135, 0.085, 0.105]), sd.ell(p, [0, -0.255, 0.155], [0.085, 0.11, 0.055]), 0.08), [-0.16, -0.39, -0.05], [0.16, -0.04, 0.24], 26), uber({ color: 0xb9b0a6, rough: 0.8, sss: 0.6 }), H);
    // 八字胡
    const Mo = []; for (const s of [1, -1]) for (let i = 0; i < 17; i++) { const q = i / 16, j = r(), l = 0.135 + 0.03 * j - 0.03 * Math.abs(q - 0.45), y0 = -0.056 - 0.016 * q; Mo.push({ p: [[s * 0.004, y0 + 0.004, 0.202 - 0.006 * q], [s * 0.040, y0 + 0.002 - 0.006 * q, 0.206 - 0.004 * q + 0.004 * j], [s * 0.085, y0 - 0.030 - 0.012 * q, 0.186 + 0.004 * j], [s * (0.085 + l * 0.38), y0 - 0.052 - 0.020 * q + 0.008 * j, 0.158], [s * (0.09 + l * 0.68), y0 - 0.034 - 0.020 * q + 0.014 * j, 0.135], [s * (0.088 + l * 0.80), y0 - 0.004 - 0.02 * q + 0.016 * j, 0.132]], r: 0.0135, flat: 0.62, seed: r() * 9 }); }
    this.mo = mesh(strands(Mo, 14, 7), this.beardM, H);
    // 眉、鬓发
    this.brow = []; for (const s of [1, -1]) { const E = []; for (let i = 0; i < 11; i++) { const q = i / 10, x = lerp(0.022, 0.108, q); E.push({ p: [[s * x, 0.052 + 0.018 * Math.sin(q * PI) - 0.004 * r(), surfZ(x, 0.058) + 0.002], [s * (x + 0.014), 0.062 + 0.016 * Math.sin(q * PI), surfZ(x + 0.014, 0.062) + 0.007], [s * (x + 0.034), 0.058 + 0.012 * Math.sin(q * PI) - 0.012 * q, surfZ(x + 0.034, 0.056) + 0.003]], r: 0.0088, flat: 0.7, seed: r() * 9 }); } const g = new Group(); H.add(g); mesh(strands(E, 6, 6), this.beardM, g); this.brow.push(g); }
    const S = []; for (let i = 0; i < 54; i++) { const a = lerp(1.25, TAU - 1.25, i / 53), j = r(); for (const lv of [0, 1]) S.push({ p: [[Math.sin(a) * 0.165, 0.05 - lv * 0.05, Math.cos(a) * 0.165], [Math.sin(a) * 0.190, -0.02 - lv * 0.05, Math.cos(a) * 0.190], [Math.sin(a + 0.05) * 0.190, -0.090 - lv * 0.06, Math.cos(a + 0.05) * 0.190], [Math.sin(a + 0.25 * (j - 0.3)) * (0.180 + 0.045 * j), -0.135 - 0.05 * j - lv * 0.05, Math.cos(a + 0.25 * (j - 0.3)) * (0.180 + 0.045 * j)]], r: 0.016, flat: 0.6, seed: j * 9 }); } mesh(strands(S, 9, 6), this.beardM, H);
    // 帽子
    this.hat = new Tube(40, 30, { dyn: true }); mesh(this.hat.geo, this.red, H); const bt = this.band = new Tube(14, 72); bt.path(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * TAU + PI; return [Math.sin(a) * 0.180, 0.098 - 0.030 * Math.cos(a) * -1 - 0.0, Math.cos(a) * 0.183 - 0.004]; }), (v, a) => 0.036 + 0.004 * noise(v * 30, a), [0, 1, 0]); mesh(bt.geo, uber({ color: 0xd8d0c4, rough: 0.95, sss: 0.8 }), H); fur(bt.geo, { den: [32, 230], len: 0.034, n: 18 }, H);
    this.pom = new Group(); H.add(this.pom); const pg = new Surf(24, 18, { flip: true }).update((u, v) => { const a = u * TAU, b = v * PI; return [Math.sin(b) * Math.sin(a) * 0.038, -Math.cos(b) * 0.038, Math.sin(b) * Math.cos(a) * 0.038]; }).geo; mesh(pg, uber({ color: 0xd8d0c4, rough: 0.95, sss: 0.8 }), this.pom); fur(pg, { den: [54, 30], len: 0.030, n: 16 }, this.pom);
  }
  sackG(r) {
    const K = this.sack = new Group(); this.g.add(K); this.sackUV = 1; // 原点在扎口处，袋身沿 -y
    const f = (p) => { const [x, y, z] = p, a = Math.atan2(x, z), rr = Math.hypot(x, z); let d = sd.ell(p, [0, -0.44, 0], [0.285, 0.315, 0.255]); d = sd.un(d, sd.cap(p, [0, -0.02, 0], [0, -0.22, 0], 0.040, 0.13), 0.14); d = sd.un(d, sd.ell(p, [0.10, -0.58, 0.05], [0.17, 0.15, 0.17]), 0.10); d = sd.un(d, sd.ell(p, [-0.12, -0.42, -0.06], [0.17, 0.17, 0.17]), 0.10); const k = smooth(y, -0.42, -0.05); d += 0.016 * k * Math.sin(a * 11 + 3 * y) * (1 - smooth(y, -0.04, 0.0)) + 0.010 * noise(x * 9, y * 9, z * 9) * (1 - k); const ru = Math.abs(rr - lerp(0.035, 0.115, smooth(y, 0.0, 0.10)) - 0.012 * Math.sin(a * 9)) - 0.009; return Math.min(d, Math.max(ru, -y - 0.01, y - 0.062)); };
    const sg = sdf(f, [-0.34, -0.80, -0.33], [0.34, 0.12, 0.33], 90), su = sg.attributes.uv, sp = sg.attributes.position; for (let i = 0; i < su.count; i++) su.setXY(i, Math.atan2(sp.getX(i), -sp.getZ(i)) * 0.24, sp.getY(i)); mesh(sg, uber({ color: 0x9a6f40, rough: 0.95, sheen: 0.25, sss: 0.2, pat: 'burlap', pat4: [90, 90, 0, 0.12], bump: 0.8, side: DoubleSide }), K);
    const b = new Bag(); for (let k = 0; k < 3; k++) b.add('g', tube(Array.from({ length: 29 }, (_, i) => { const a = i / 28 * TAU; return [Math.sin(a) * 0.046, -0.012 + k * 0.011, Math.cos(a) * 0.046]; }), 0.0065, 7)); b.add('g', tube(curve([[0.04, -0.01, 0.02], [0.10, -0.04, 0.06], [0.13, -0.13, 0.10], [0.12, -0.20, 0.13]], 14), 0.006, 6)); mesh(b.merge().g, uber({ color: 0xc99236, rough: 0.6, sheen: 0.4 }), K);
  }
  lanternG() {
    const L = this.lan = new Group(); this.g.add(L); const b = new Bag(), n = 6, Y = -0.30; // 原点在提环顶端
    b.add('m', tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; return [Math.sin(a) * 0.032, -0.032 + Math.cos(a) * 0.032, 0]; }), 0.0042, 7)); b.add('m', lathe([[0, 0.225], [0.010, 0.222], [0.012, 0.21], [0.018, 0.205], [0.020, 0.195], [0.030, 0.185], [0.052, 0.165], [0.078, 0.150], [0.084, 0.143], [0.082, 0.136], [0, 0.134]].map(([x, y]) => [x, y]).reverse(), 6).translate(0, Y, 0)); b.add('m', lathe([[0, -0.030], [0.060, -0.030], [0.074, -0.024], [0.076, -0.014], [0.064, -0.006], [0.062, 0.002], [0, 0.003]], 6).translate(0, Y, 0));
    for (let i = 0; i < n; i++) { const a = i / n * TAU; b.add('m', at(cbox(0.0075, 0.138, 0.0075, 0.002), Math.sin(a) * 0.064, Y + 0.068, Math.cos(a) * 0.064, a)); const a2 = a + PI / n; b.add('m', at(cbox(0.058, 0.004, 0.004, 0.001), Math.sin(a2) * 0.0565, Y + 0.095, Math.cos(a2) * 0.0565, a2)); }
    mesh(b.merge().m, this.gold, L); mesh(paint(lathe([[0, 0.004], [0.020, 0.004], [0.020, 0.036], [0.016, 0.040], [0, 0.040]], 16), 0xfff0d8), glow(2.2), L).position.y = Y;
    this.flame = mesh(paint(lathe([[0, 0], [0.009, 0.006], [0.0125, 0.016], [0.009, 0.032], [0.004, 0.046], [0, 0.056]], 14), 0xffb45a), glow(26), L, false); this.flame.position.y = Y + 0.046; this.flameP = new Vector3(0, Y + 0.07, 0);
    const gl = uber({ color: 0x000000, rough: 0.08, spec: 1.5, em: 0xff9a40, emk: 0.16, side: DoubleSide }); Object.assign(gl, ADD); const gm = mesh(new Surf(6, 1).update((u, v) => [Math.sin(u * TAU) * 0.061, Y + v * 0.135, Math.cos(u * TAU) * 0.061]).geo, gl, L, false); gm.renderOrder = 5;
  }
  /** 身体表面某处：角度 a（0 为正前），v 0=领口 1=下摆 */
  body(a, v, o) {
    const y = lerp(Y0, Y1, v), r = prof(v), c = Math.cos(a), s = Math.sin(a); let R = r * (1 + 0.05 * Math.abs(s) - 0.04 * Math.abs(c)); const fold = Math.pow(smooth(v, 0.52, 1), 1.3); R += fold * (0.020 * Math.sin(a * 9 + 1.5 * Math.sin(a * 2 + 1)) + 0.012 * Math.sin(a * 15 + 2)) + 0.008 * noise(s * 2.2, v * 7, c * 2.2 + 4) * smooth(v, 0.1, 0.3); R -= 0.016 * gauss(v - 0.575, 0.035);
    let x = s * R, z = c * R + 0.055 * gauss(v - 0.43, 0.26) * Math.max(0, c) + 0.01;
    if (o.legs) { const w = Math.pow(smooth(v, 0.56, 1), 1.25); for (const L of o.legs) { const la = Math.atan2(L.x, L.z + 0.0), d = Math.atan2(Math.sin(a - la), Math.cos(a - la)); z += w * L.z * 0.42 * (0.5 + 0.5 * Math.cos(d)) * 0.8; R += 0; x += w * s * 0.02 * Math.abs(L.z); } }
    const q = 1 - v; x += o.sway * lerp(0.35, 1, q) + (o.lag ?? 0) * v * v * 0.5; z += (o.wind ?? 0) * Math.pow(v, 3) * 0.12 * (1.2 - c) + (o.lean ?? 0) * q * q * 0.5; return [x, y + o.bob + (o.sit ? 0 : 0), z];
  }
  /** o: {walk 相位, amp, hands:{L,R}, head:[yaw,pitch,roll], blink, smile, sack, lantern, wind, t, wave} */
  pose(o = {}) {
    const t = o.t ?? 0, ph = o.walk ?? 0, A = o.amp ?? (o.walk === undefined ? 0 : 1), S = 0.60 * A, fL = foot(ph, S, 0.13 * A), fR = foot(ph + 0.5, S, 0.13 * A), w = TAU * ph;
    const B = { bob: -0.018 * A + 0.022 * A * Math.cos(2 * w - 0.6) + 0.004 * Math.sin(t * 1.9), sway: 0.030 * A * Math.sin(w - 0.4), wind: (o.wind ?? 0) + 0.25 * A, lag: -0.05 * A * Math.sin(w - 1.2), lean: o.lean ?? 0.10 * A, legs: [{ x: 0.13, z: fL.z }, { x: -0.13, z: fR.z }] }; this.B = B;
    for (const [i, f] of [fL, fR].entries()) { const b = this.boots[i], s = i ? -1 : 1; b.position.set(s * 0.125 + B.sway * 0.2, f.y * A, f.z); b.rotation.set(f.rx * A, s * 0.10, 0); b.visible = o.legs !== false; }
    this.coat.update((u, v) => this.body(u * TAU, v, B)); const off = (a, v, k) => { const p = this.body(a, v, B), q = this.body(a, v, { ...B }); const c = [B.sway, p[1], 0.01], d = V.norm([p[0] - c[0], 0, p[2] - c[2]]); return V.add(q, V.mul(d, k)); };
    this.cape.update((u, v) => { const a = u * TAU, p = this.body(a, 0.015 + v * 0.255, B), d = [Math.sin(a), 0, Math.cos(a)], sd3 = Math.pow(Math.abs(Math.sin(a)), 2.2), k = 0.012 + 0.030 * v + 0.010 * v * Math.sin(a * 10 + 1) + 0.125 * Math.pow(v, 0.7) * sd3; return [p[0] + d[0] * k, p[1] + 0.012 + v * (0.030 * d[2] - 0.045 * sd3), p[2] + d[2] * k * 0.8]; });
    const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * TAU)); this.capeHem.path(ring(72, (a) => { const p = this.body(a, 0.27, B), sd3 = Math.pow(Math.abs(Math.sin(a)), 2.2), k = 0.042 + 0.010 * Math.sin(a * 10 + 1) + 0.125 * sd3; return [p[0] + Math.sin(a) * k, p[1] + 0.012 + 0.030 * Math.cos(a) - 0.045 * sd3, p[2] + Math.cos(a) * k * 0.8]; }), 0.021, [0, 1, 0]);
    this.hem.path(ring(84, (a) => off(a, 0.992, 0.004)), 0.030, [0, 1, 0]); this.plk.path(Array.from({ length: 41 }, (_, i) => off(0, lerp(0.20, 0.985, i / 40), 0.006)), 0.025);
    this.beltT.update((u, v) => { const a = u * TAU, k = 0.010 + 0.008 * Math.sin(v * PI); return off(a, lerp(0.545, 0.60, v), v === 0 || v === 1 ? 0.0 : k); }); const bp = off(0, 0.572, 0.030); this.buckle.position.set(...bp); this.buckle.rotation.set(0.06, 0, 0); this.btn.forEach((b, i) => { b.visible = i < 2; const p = off(0.17, 0.36 + i * 0.09, 0.006); b.position.set(...p); b.rotation.y = 0.17; });
    // 头
    const hd = o.head ?? [0, 0, 0]; this.h.position.set(B.sway * 1.1, 1.560 + B.bob, 0.050 + B.lean * 0.5); this.h.scale.setScalar(1.16); this.h.rotation.set(hd[1], hd[0], hd[2] - 0.03 * A * Math.sin(w), 'YXZ');
    const hl = o.hat ?? [0, 0], sw = 0.05 * A * Math.sin(2 * w - 1.4) + hl[0], hx = 0.06 * A * Math.sin(w - 1.1) + hl[1]; const T = [[0, 0.075, -0.006], [0, 0.165, -0.018], [-0.022 + hx * 0.2, 0.250, -0.050], [-0.085 + hx * 0.6, 0.285 + sw * 0.3, -0.105], [-0.165 + hx, 0.235 + sw * 0.7, -0.135], [-0.215 + hx * 1.2, 0.130 + sw, -0.130]], HP = curve(T, 30);
    this.hat.path(HP, (v, a) => { const r = v < 0.35 ? lerp(0.182, 0.136, smooth(v, 0, 0.35)) : lerp(0.136, 0.026, Math.pow((v - 0.35) / 0.65, 0.85)); return r * (1 + 0.05 * Math.sin(v * 34 + a) * smooth(v, 0.2, 0.45) * (1 - smooth(v, 0.8, 1)) + 0.04 * noise(v * 6, Math.cos(a), Math.sin(a))); }); this.pom.position.set(...HP[30]);
    // 眼睑
    const bl = clamp(o.blink ?? 0), sm = o.smile ?? 0.5; const LID = (lat, be, k) => [Math.sin(lat) * 0.0225 * k, Math.cos(lat) * Math.cos(be) * 0.0262 * k, Math.cos(lat) * Math.sin(be) * 0.020 * k];
    for (const { lid, low } of this.lids) { const up = lerp(0.98 + 0.12 * sm, 1.95, bl), dn = lerp(2.62 - 0.42 * sm, 2.0, bl); lid.update((u, v) => { const la = lerp(-1.5, 1.5, u), arch = 0.10 * (la * la) * (1 - bl); return LID(la, lerp(-0.45, up + arch, v), 1.10 + 0.05 * Math.sin(v * PI)); }); low.update((u, v) => { const la = lerp(-1.5, 1.5, u); return LID(la, lerp(3.5, dn - 0.05 * la * la * sm, v), 1.09); }); }
    this.brow.forEach((g, i) => { g.position.y = 0.006 * sm + (o.brow ?? 0) * 0.012; g.rotation.z = (i ? 1 : -1) * 0.04 * sm; });
    // 手
    const Lh = o.hands?.L ?? [0.440, 0.975 + 0.02 * A * Math.cos(2 * w), 0.30 + 0.05 * A * Math.sin(w)], Rh = o.hands?.R ?? [-0.235, 1.300, 0.235], sL = [0.245 + B.sway, 1.215 + B.bob, 0.0 + B.lean * 0.25], sR = [-0.245 + B.sway, 1.215 + B.bob, 0.0 + B.lean * 0.25], LH = V.add(Lh, [B.sway, B.bob, 0]), RH = V.add(Rh, [B.sway, B.bob, 0]);
    this.armL.set(sL, LH, o.poleL ?? [0.35, -0.9, -0.5]); this.armR.set(sR, RH, o.poleR ?? [-0.8, -0.8, 0.15]); aim(this.hL, LH, V.add(LH, this.armL.dir), o.rollL ?? PI * 0.6); aim(this.hR, RH, V.add(RH, this.armR.dir), o.rollR ?? -0.6); this.openHand.visible = !!o.open; this.hR.children[0].visible = !o.open;
    for (const [c, a, H2] of [[this.cuffL, this.armL, LH], [this.cuffR, this.armR, RH]]) { const d = a.dir, u = V.norm(V.cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = V.cross(d, u), C = V.add(H2, V.mul(d, -0.012)); c.path(ring(24, (q) => V.add(C, V.add(V.mul(u, Math.cos(q) * 0.082), V.mul(v, Math.sin(q) * 0.082)))), 0.026, d); }
    this.lan.visible = o.lantern !== false; const lw = 0.10 * A * Math.sin(w + 0.9) + (o.lanSwing ?? 0), lp = V.add(LH, V.mul(this.armL.dir, 0.065)); this.lan.position.set(lp[0], lp[1] - 0.012, lp[2]); this.lan.rotation.set(lw, 0.5, 0.06 * A * Math.sin(2 * w)); const fl = 1 + 0.10 * Math.sin(t * 13.1) * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 23); this.flame.scale.set(1, fl, 1); this.flick = 0.92 + 0.08 * fl;
    this.sack.visible = o.sack !== false; const sp = V.add(RH, [-0.045, 0.030, -0.045]); this.sack.position.set(...sp); this.sack.rotation.set(0.60 + 0.03 * A * Math.sin(2 * w), 0.2, 0.16 + 0.03 * A * Math.sin(w), 'YXZ'); this.sack.position.set(-0.20 + B.sway, 1.345 + B.bob, -0.03);
  }
  /** 灯笼火焰的世界坐标 */
  light(out) { this.lan.updateWorldMatrix(true, false); return out.copy(this.flameP).applyMatrix4(this.lan.matrixWorld); }
}
