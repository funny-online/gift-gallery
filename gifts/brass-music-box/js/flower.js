// 机械花：四层珐琅花瓣，各自绕根部铰链展开；花蕊；花心升起可展开的铭牌
import { Group, InstancedMesh, InstancedBufferAttribute, MeshDepthMaterial, Object3D, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Vector2, ClampToEdgeWrapping, Vector3, DynamicDrawUsage } from 'three';
import { D } from './dims.js';
import { TAU, lerp, rng, spring, smooth, clamp, deg } from './util.js';
import { lathe, merge, at, tube, rivet, plate, path, sweep } from './geo.js';
import { mesh } from './casing.js';
import { canvas, teardrop, dot } from './textures.js';
import { FONT_NAME as NAME_LATIN, FONT_NAME_CJK, fit } from './text.js';

export const HINGE_OPEN = 1.98, HINGE_CLOSED = 0.25;
const LAYERS = [ // n, 长, 半宽, 铰链半径, 铰链高, 鼓出半径, 展开角, 相位, 底色→尖色
  { n: 8, L: 1.0, W: 0.185, r0: 0.3, y: -0.02, rb: 0.40, open: 97, off: 0.5, a: '#05211e', b: '#125046', t: 0.0 },
  { n: 8, L: 1.0, W: 0.3, r0: 0.265, y: 0.02, rb: 0.36, open: 76, off: 0, a: '#5e0a22', b: '#c9405c', t: 1.0 },
  { n: 8, L: 0.84, W: 0.255, r0: 0.205, y: 0.06, rb: 0.29, open: 53, off: 0.5, a: '#8e1c3c', b: '#ea8482', t: 2.4 },
  { n: 6, L: 0.62, W: 0.215, r0: 0.14, y: 0.1, rb: 0.21, open: 32, off: 0.25, a: '#c84a62', b: '#f7cdb4', t: 3.8 },
];

/** 长名字分两行：优先在最靠近中间的空格或间隔号处断开 */
function splitName(n) {
  const a = Array.from(n), m = a.length / 2; let k = -1;
  a.forEach((c, i) => { if (/[\s·・.]/.test(c) && i > 0 && i < a.length - 1 && (k < 0 || Math.abs(i + 1 - m) < Math.abs(k + 1 - m))) k = i; });
  if (k < 0) { if (!/[\u3400-\u9fff]/.test(n)) return a.length < 16 ? n : a.slice(0, Math.ceil(m)).join('') + '-\n' + a.slice(Math.ceil(m)).join(''); k = Math.ceil(m) - 1; }
  return a.slice(0, k + 1).join('').replace(/[\s·・.]+$/, '').trim() + '\n' + a.slice(k + 1).join('').trim();
}
/** 花苞外形：v 沿花瓣 0→1，返回 [半径, 高度]。i 为层号，内层逐层缩小 */
const BUD = [{ H: 0.60, g: 0.045 }, { H: 1.04, g: 0 }, { H: 0.96, g: -0.05 }, { H: 0.80, g: -0.10 }];
function budProfile(h) { // h：相对花苞全高 0~1，饱满的下腹 + 收尖
  const b = 0.405 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(h, 0, 1), 0.62) * 0.985 + 0.012), 0.82);
  return Math.max(0.002, b * (1 - 0.16 * smooth(h, 0.55, 0.95)) * (1 - 0.86 * smooth(h, 0.93, 1)));
}
/** 单片花瓣：有厚度的封闭曲面。局部坐标：铰链在原点，y 向上，z 向外。基态为盛开形，另存一份花苞形供形变 */
function petal(l, layer, th = 0.014) {
  const { L, W, r0, rb } = l, nu = 10, nv = 26, uv = [], idx = [], ring = nu * 2 + 2;
  const open = (u, v) => {
    // 瓣尖收成圆弧：宽度按椭圆规律归零
    const s = u * 2 - 1, w = W * 1.62 * Math.pow(v + 0.004, 0.62) * Math.pow(1 - v, 0.5) + 0.032 * (1 - v) + 0.001;
    const r = r0 * (1 - v) + (rb - r0 * 0.5) * 1.02 * Math.sin(Math.PI * Math.pow(v, 0.86)) + 0.02 * v + 0.10 * Math.pow(Math.max(0, v - 0.78) / 0.22, 2);
    const x = s * w, curl = (x * x) / (2 * Math.max(0.17, r * 0.95)), rib = 0.018 * Math.exp(-s * s * 34) * Math.sin(Math.PI * Math.min(1, v * 1.15));
    return [x, L * v - curl * 0.12, r - r0 - curl * 0.85 + rib];
  };
  const B = BUD[layer], step = Math.PI / l.n;
  const closed = (u, v) => { // 依次叠压、同向旋拧：一侧压在邻瓣之上，另一侧藏在邻瓣之下
    const s = u * 2 - 1, y = B.H * Math.pow(v, 0.96), h = y / BUD[1].H * (layer > 1 ? BUD[1].H / (B.H + 0.05) : 1), leaf = !layer;
    const body = budProfile(leaf ? h : lerp(h, v, 0.85 * smooth(v, 0.3, 1))), t0 = smooth(v, 0, 0.3), R = lerp(r0, Math.max(0.002, body + B.g * Math.min(1, body / 0.2)), t0);
    const half = leaf ? step * 1.02 * Math.pow(1 - v, 0.55) * lerp(0.55, 1, smooth(v, 0, 0.3)) + 0.004 : step * lerp(0.62, 1.72, smooth(v, 0.02, 0.4)) * (1 - 0.35 * smooth(v, 0.8, 1));
    const f = s * half + (leaf ? 0.10 : 1.05) * v * v * (leaf ? 1 : 0.9), lap = leaf ? 0.004 * (1 - s * s) : 0.017 * s * t0 * Math.min(1, body / 0.12), q = R + lap;
    return [Math.sin(f) * q, y - (leaf ? 0 : 0.02 * s * s * smooth(v, 0.5, 1)), Math.cos(f) * q - r0];
  };
  const grid = (f, thick) => {
    const e = 1e-3, pos = [];
    const nrm = (u, v) => {
      const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(0.9995, v + e), a = f(u0, v), b = f(u1, v), c = f(u, v0), d = f(u, v1);
      const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n) || 1; return n.map((k) => k / l);
    };
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, v = (1 - Math.pow(1 - t, 1.9)) * 0.9985; // 越近瓣尖越密，弧尖才圆
      for (let k = 0; k < ring; k++) {
        const front = k <= nu, u = front ? k / nu : 1 - (k - nu - 1) / nu, p = f(u, v), n = nrm(Math.min(0.995, Math.max(0.005, u)), v), edge = 1 - Math.pow(Math.abs(u * 2 - 1), 8) * 0.75, o = (front ? -1 : 1) * thick * 0.5 * edge;
        pos.push(p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o); if (f === open) uv.push(u, v);
      }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  for (let j = 0; j < nv; j++) for (let k = 0; k < ring; k++) { const a = j * ring + k, b = j * ring + ((k + 1) % ring), c = a + ring, d = b + ring; idx.push(a, c, b, b, c, d); }
  const g = grid(open, th), c = grid(closed, 0.010); g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('bPos', c.attributes.position); g.setAttribute('bNor', c.attributes.normal);
  g.setAttribute('bud', new InstancedBufferAttribute(new Float32Array(l.n).fill(1), 1));
  return g;
}
/** 让材质（及阴影深度材质）按实例在花苞形与盛开形之间过渡 */
function morphing(m) {
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bPos,bNor; attribute float bud;')
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mix(normal,bNor,bud)+vec3(1e-5));').replace('#include <begin_vertex>', 'vec3 transformed=mix(position,bPos,bud);'); };
  return m;
}

function petalArt(w, h, leaf) { // 掐丝：边线 + 主脉 + 侧脉。R 掐丝遮罩，G 釉下机刻线
  const [cv, c] = canvas(w, h); c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = 'rgb(0,90,0)'; c.lineWidth = 1.2;
  for (let i = -26; i <= 26; i++) { c.beginPath(); c.moveTo(w / 2 + i * 1.2, h); c.bezierCurveTo(w / 2 + i * 4, h * 0.7, w / 2 + i * 6.5, h * 0.4, w / 2 + i * 7, 0); c.stroke(); }
  c.strokeStyle = 'rgb(255,0,0)'; c.lineCap = 'round';
  c.lineWidth = w * 0.075; c.strokeRect(0, -h * 0.01, w, h * 1.1);
  c.lineWidth = w * 0.036; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, h * 0.045); c.stroke();
  c.lineWidth = w * 0.022;
  if (!leaf) { // 花脉：自根部散开，向尖端收拢
    c.lineWidth = w * 0.021;
    for (const s of [1, -1]) for (let i = 1; i <= 4; i++) { const k = i / 4.6, top = h * (0.045 + 0.10 * k * k + (i % 2) * 0.035); c.beginPath(); c.moveTo(w / 2 + s * w * 0.03 * i, h); c.bezierCurveTo(w / 2 + s * w * 0.42 * k, h * 0.78, w / 2 + s * w * 0.50 * k, h * 0.46, w / 2 + s * w * 0.44 * k, top); c.stroke(); c.beginPath(); c.arc(w / 2 + s * w * 0.44 * k, top, w * 0.02, 0, TAU); c.fillStyle = 'rgb(255,0,0)'; c.fill(); }
  } else for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const y = h * (0.88 - i * 0.125); c.beginPath(); c.moveTo(w / 2, y); c.bezierCurveTo(w / 2 + s * w * 0.12, y - h * 0.08, w / 2 + s * w * 0.27, y - h * 0.09, w / 2 + s * w * (0.40 - i * 0.012), y - h * 0.2); c.stroke(); }
  c.fillStyle = 'rgb(255,0,0)'; c.fillRect(0, h * 0.955, w, h);
  return cv;
}

export class Flower {
  constructor(scene, M, T, cfg) {
    this.M = M; const G = (this.g = new Group()); G.position.set(D.RING.x, 0, D.RING.z); scene.add(G);
    const B = T.baker, arts = [true, false].map((k) => B.tex(petalArt(384, 768, k), { wrap: ClampToEdgeWrapping }));
    this.layers = LAYERS.map((l, i) => {
      const t = B.bake(384, 768, `uniform sampler2D uA; uniform vec3 ca,cb;
        void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ vec2 q=texture(uA,uv).rg; float w=smoothstep(.25,.75,q.r); float n=fbm(uv*vec2(5.,9.),vec2(64.));
          vec3 en=mix(ca,cb,smoothstep(.10,.98,uv.y+(n-.5)*.22)); en=mix(en,en*1.25+.02,q.g*.9); en*=.86+.28*n; float ed=smoothstep(.0,.35,q.r)*(1.-w); en*=1.-.5*ed;
          a=mix(en,vec3(.90,.66,.34),w); r=vec3(1.,mix(.16+.08*n,.36,w),w); h=w*3.2-q.g*.35*(1.-w)+n*.9*(1.-w); }`, { uA: arts[i ? 1 : 0], ca: lin(l.a), cb: lin(l.b) }, { bump: 0.6, wrap: ClampToEdgeWrapping });
      const mat = morphing(new MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, normalMap: t.normal, roughness: 1, metalness: 1, normalScale: new Vector2(0.6, 0.6), emissiveMap: t.map, emissive: 0xffffff, emissiveIntensity: 0, envMapIntensity: 1.15 }));
      const m = new InstancedMesh(petal(l, i), mat, l.n); m.customDepthMaterial = morphing(new MeshDepthMaterial()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); G.add(m);
      return { ...l, m, mat };
    });
    // 每片花瓣根部的铰链
    this.total = LAYERS.reduce((s, l) => s + l.n, 0);
    const hg = merge([at(lathe([[0, -0.048], [0.013, -0.048], [0.016, -0.044], [0.016, 0.044], [0.013, 0.048], [0, 0.048]], 10), 0, 0, 0, 0, 0, Math.PI / 2), at(rivet(0.01), 0, 0.045, 0.012)]);
    this.hinges = new InstancedMesh(hg, M.gold, this.total); this.hinges.frustumCulled = false; G.add(this.hinges);
    // 花托、立柱
    const stem = (this.stem = new Group()); G.add(stem);
    mesh(merge([
      lathe(path((p) => { p.moveTo(0.07, -1.24); p.lineTo(0.07, -0.42); p.lineTo(0.1, -0.41); p.quadraticCurveTo(0.125, -0.395, 0.1, -0.375); p.lineTo(0.075, -0.365); p.bezierCurveTo(0.075, -0.26, 0.15, -0.22, 0.27, -0.13); p.quadraticCurveTo(0.318, -0.095, 0.322, -0.05); p.lineTo(0.318, -0.03); p.lineTo(0.3, -0.026); p.lineTo(0.285, 0.0); p.lineTo(0.24, 0.02); p.lineTo(0.22, 0.045); p.lineTo(0.165, 0.065); p.lineTo(0.15, 0.09); p.lineTo(0.11, 0.1); p.quadraticCurveTo(0.1, 0.15, 0, 0.16); }, 7), 44),
      ...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return tube(Array.from({ length: 8 }, (_, k) => { const t = k / 7, r = lerp(0.085, 0.312, t * t * 0.55 + t * 0.45), y = lerp(-0.345, -0.085, t); return [Math.cos(a) * (r + 0.004), y, Math.sin(a) * (r + 0.004)]; }), 0.009, 5); }),
    ]), M.gold, stem);
    // 花蕊
    const fl = [], bd = [];
    const r = rng(3);
    this.stN = 26; const curve = Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [0, t * 0.36, 0.02 * t + 0.12 * t * t]; });
    this.fil = new InstancedMesh(tube(curve, 0.0052, 5), M.gold, this.stN); this.bead = new InstancedMesh(at(lathe([[0, -0.021], [0.013, -0.017], [0.021, 0], [0.013, 0.017], [0, 0.021]].map(([a, b]) => [a, b]), 10, 180), 0, 0.366, 0.142), M.pearl, this.stN);
    this.stR = Array.from({ length: this.stN }, () => [r(), r()]);
    for (const m of [this.fil, this.bead]) { m.frustumCulled = false; m.castShadow = true; G.add(m); }
    this.o = new Object3D();
    this.plaque(M, B, cfg);
  }

  plaque(M, B, cfg) {
    // 铭牌：上下带压边的弯板，两端是立轴，像展开的铜卷轴
    const [mc, mx] = canvas(8, 8), name = String(cfg.to).trim() || '你', FONT_NAME = /[\u3400-\u9fff]/.test(name) ? FONT_NAME_CJK : NAME_LATIN, px = 860;
    mx.font = FONT_NAME(100); const nat = mx.measureText(name).width / 100, duo = nat > 5 ? splitName(name) : name, H = duo === name ? 0.52 : 0.68, inner = clamp((nat > 5.6 ? 5.6 : nat) * 0.31 + 0.36, 1.1, 1.86), W = inner + 0.12;
    this.pw = W; const cw = Math.round(W * px), ch = Math.round(H * px), [cv, c] = canvas(cw, ch); c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch);
    const tw = nat > 5 ? (inner - 0.2) * px : (inner - 0.3) * px, f = duo === name ? fit(c, name, FONT_NAME, tw, ch * 0.72, ch * 0.64, ch * 0.2, 1.06, 1) : fit(c, duo, FONT_NAME, tw, ch * 0.80, ch * (/[\u3400-\u9fff]/.test(name) ? 0.31 : 0.375), ch * 0.11, 1.06, 2);
    c.fillStyle = 'rgb(255,0,0)'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = FONT_NAME(f.size);
    const ms = f.lines.map((l) => c.measureText(l)), asc = Math.max(...ms.map((m) => m.actualBoundingBoxAscent)), dsc = Math.max(...ms.map((m) => m.actualBoundingBoxDescent)), lh = f.size * (/[\u3400-\u9fff]/.test(name) ? 1.26 : 1.04), block = asc + dsc + lh * (f.lines.length - 1);
    c.strokeStyle = 'rgb(255,0,0)'; const K = clamp((f.size / px - 0.19) / 0.13, 0.12, 1); c.lineWidth = f.size * lerp(0.046, 0.018, K); // 小字笔画加粗、刀口高光减弱，远看才清楚 c.lineJoin = 'round';
    f.lines.forEach((l, i) => { const y = ch / 2 - block / 2 + asc + i * lh; c.fillText(l, cw / 2, y); c.strokeText(l, cw / 2, y); });
    this.nameFit = { size: f.size / px, lines: f.lines, plaque: W };
    // 两侧小卷草 + 细边线
    const wide = Math.max(...ms.map((m) => m.width)) / 2, room = cw / 2 - wide - 0.1 * px;
    if (room > 0.1 * px) for (const s of [1, -1]) { c.save(); c.translate(cw / 2 + s * (wide + room * 0.52), ch / 2); c.scale(s, 1); for (const a of [-0.75, 0, 0.75]) rteardrop(c, -0.035 * px, 0, 0.075 * px, 0.016 * px, a); c.beginPath(); c.arc(-0.055 * px, 0, 0.011 * px, 0, TAU); c.fill(); c.restore(); }
    c.strokeStyle = 'rgb(255,0,0)'; c.lineWidth = 0.006 * px; c.strokeRect(-9, 0.062 * px, cw + 18, ch - 0.124 * px);
    const tex = B.tex(cv, { wrap: ClampToEdgeWrapping });
    const t = B.bake(cw, ch, `uniform sampler2D uN; uniform vec2 sz; uniform float uK;
      void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ float m=smoothstep(.30,.70,texture(uN,uv).r); vec2 p=uv*sz; float br=vn(p*vec2(3.,560.),vec2(997.))*.5+vn(p*vec2(9.,900.),vec2(997.))*.5; float n=fbm(p*5.,vec2(97.));
        vec2 e=vec2(.0032,0.)/sz.x, f=vec2(0.,.0032)/sz.y; vec2 gr=vec2(textureLod(uN,uv+e,1.8).r-textureLod(uN,uv-e,1.8).r,textureLod(uN,uv+f,1.8).r-textureLod(uN,uv-f,1.8).r); float lit=dot(gr,vec2(-.62,.78))*uK; // 刻槽：左上来光，右下壁受光、左上壁背光
        float vig=smoothstep(0.,.16,min(uv.y,1.-uv.y)); a=vec3(.95,.72,.40)*mix(.78,1.,vig)*(.95+.10*n); r=vec3(1.,.34+.05*br+.10*(n-.5),.92);
        a*=1.-.42*(1.-uK)*(1.-m)*smoothstep(.0,.5,textureLod(uN,uv,2.5).r); a*=1.+.30*clamp(lit,0.,1.)*(1.-m)-.55*clamp(-lit,0.,1.)*(1.-m); r.y+=.12*abs(lit)*(1.-m);
        vec3 fl=vec3(.020,.0065,.0035)*(.75+.5*n)+vec3(.30,.17,.07)*smoothstep(.12,.75,lit); a=mix(a,fl,m); r=mix(r,vec3(.45,.82-.10*br,.0),m); h=-m*1.4*uK-br*.07; }`, { uN: tex, uK: K, sz: new Vector2(W, H) }, { bump: 0.7, wrap: ClampToEdgeWrapping });
    const mat = (this.plMat = new MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, normalMap: t.normal, roughness: 1, metalness: 1, envMapIntensity: 1.25 }));
    const P = (this.pl = new Group()); this.g.add(P);
    // 面板（逐帧展开）
    const nx = 36, prof = [[-H / 2, 0], [H / 2, 0]], pg = new BufferGeometry(); this.nx = nx;
    const mk = (sec, uvOf) => { const n = sec.length, pos = new Float32Array((nx + 1) * n * 3), nor = new Float32Array((nx + 1) * n * 3), uv = new Float32Array((nx + 1) * n * 2), ix = []; for (let i = 0; i < nx; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); return { g, sec, uvOf }; };
    const face = mk([[-H / 2, 0.0, 0, 1], [H / 2, 0.0, 0, 1]], (x, y) => [x / W + 0.5, y / H + 0.5]);
    const back = mk([[H / 2, -0.03, 0, -1], [-H / 2, -0.03, 0, -1]], (x, y) => [x, y]);
    const rim = (s) => { const o = []; for (let k = 0; k <= 12; k++) { const a = (k / 12) * TAU; o.push([s * (H / 2 + 0.004) + Math.sin(a) * 0.03, -0.004 + Math.cos(a) * 0.034, Math.sin(a), Math.cos(a)]); } return s ? o : o; };
    const rims = [mk(rim(1).reverse(), (x, y) => [x, y]), mk(rim(-1).reverse(), (x, y) => [x, y])];
    this.sheets = [face, back, ...rims];
    this.sheets.forEach((s, i) => { s.m = mesh(s.g, i === 0 ? mat : i === 1 ? M.brass : M.gold, P); s.m.frustumCulled = false; });
    // 两端立轴
    const rod = lathe(path((p) => { p.moveTo(0, -0.385); p.quadraticCurveTo(0.03, -0.38, 0.03, -0.352); p.quadraticCurveTo(0.028, -0.33, 0.014, -0.324); p.lineTo(0.03, -0.316); p.quadraticCurveTo(0.046, -0.306, 0.046, -0.292); p.lineTo(0.044, -0.278); p.lineTo(0.036, -0.27); p.lineTo(0.036, 0.27); p.lineTo(0.044, 0.278); p.lineTo(0.046, 0.292); p.quadraticCurveTo(0.046, 0.306, 0.03, 0.316); p.lineTo(0.014, 0.324); p.quadraticCurveTo(0.028, 0.33, 0.03, 0.352); p.quadraticCurveTo(0.03, 0.38, 0, 0.385); }, 5), 18, 40);
    rod.scale(1, H / 0.52, 1); this.plH = H;
    this.rods = [1, -1].map(() => mesh(rod, M.gold, P));
    // 顶饰与托座
    const fan = []; for (let i = -3; i <= 3; i++) { const a = i * 0.36, l = 0.135 - Math.abs(i) * 0.016; fan.push(at(lathe([[0, 0], [0.012, l * 0.3], [0.019, l * 0.66], [0.013, l * 0.9], [0, l]], 8, 180).scale(1, 1, 0.6), Math.sin(-a) * -0.02, H / 2 + 0.028, 0, 0, 0, -a)); }
    fan.push(at(rivet(0.034), 0, H / 2 + 0.03, 0.012));
    this.crest = mesh(merge(fan), M.gold, P);
    mesh(merge([at(lathe([[0, -0.0], [0.03, 0], [0.034, 0.02], [0.022, 0.05], [0.05, 0.085], [0.05, 0.1], [0, 0.1]], 18), 0, -H / 2 - 0.125, -0.005), at(rivet(0.02), 0, -H / 2 - 0.015, 0.03)]), M.gold, P);
    // 伸缩杆
    this.tele = [0.03, 0.022, 0.016].map((r) => mesh(at(lathe([[0, 0], [r, 0], [r, 0.29], [r * 1.25, 0.294], [r * 1.25, 0.306], [r, 0.31], [0, 0.31]], 14), 0, 0, 0), M.gold, this.g, true));
    mc.width = 0;
  }
  unroll(e) { // e: 展开比例
    const W = this.pw, hw = (W / 2) * e, bow = 0.075;
    for (const s of this.sheets) {
      const p = s.g.attributes.position.array, n = s.g.attributes.normal.array, u = s.g.attributes.uv.array, m = s.sec.length; let k = 0, q = 0;
      for (let i = 0; i <= this.nx; i++) { const x = (i / this.nx * 2 - 1) * hw, t = (x / W) * 2, z = bow * (1 - t * t), dz = (-bow * 4 * t) / W, l = Math.hypot(1, dz);
        for (let j = 0; j < m; j++) { const c = s.sec[j]; p[k] = x - (dz / l) * c[1]; p[k + 1] = c[0]; p[k + 2] = z + c[1] / l; n[k] = (-dz / l) * c[3]; n[k + 1] = c[2]; n[k + 2] = c[3] / l; k += 3; const uv = s.uvOf(x, c[0]); u[q++] = uv[0]; u[q++] = uv[1]; } }
      for (const a of ['position', 'normal', 'uv']) s.g.attributes[a].needsUpdate = true;
    }
    this.rods.forEach((r, i) => { const s = i ? -1 : 1; r.position.set(s * (hw + 0.02), 0, bow * (1 - e * e) - 0.005); r.rotation.y = s * e * 7; });
  }

  /** rise 0~1 升起；bt: 绽放时间（秒，自第一层起）；core: 花蕊 0~1；pr: 铭牌升起 0~1（可略过冲）；un: 展开 0~1；glow */
  update(rise, bt, core, pr, un, glow, sway) {
    const Y = lerp(HINGE_CLOSED, HINGE_OPEN, rise), o = this.o; this.hy = Y; this.stem.position.y = Y; let h = 0; o.scale.set(1, 1, 1);
    const vis = rise > 0.001;
    for (const l of this.layers) {
      l.mat.emissiveIntensity = glow * (l.t === 0 ? 0.02 : 0.085);
      for (let i = 0; i < l.n; i++) {
        const a = ((i + l.off) / l.n) * TAU, order = 0.5 - 0.5 * Math.cos(a), p = spring(bt - l.t - order * 0.3, 3.0, 0.62), sh = smooth(p, 0.0, 0.8);
        const th = deg(lerp(0, l.open + ((i * 7) % 5 - 2) * 0.9, p)) + sway * 0.012 * Math.sin(a * 2 + i);
        o.position.set(Math.sin(a) * l.r0, Y + l.y, Math.cos(a) * l.r0); o.rotation.set(0, a, 0); o.updateMatrix(); this.hinges.setMatrixAt(h++, o.matrix);
        o.rotateX(th); l.m.geometry.attributes.bud.setX(i, 1 - sh); o.rotateY(0.06 * clamp(p)); o.updateMatrix(); l.m.setMatrixAt(i, o.matrix);
      }
      l.m.instanceMatrix.needsUpdate = l.m.geometry.attributes.bud.needsUpdate = true;
    }
    this.hinges.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.stN; i++) { const [a1, a2] = this.stR[i], a = (i / this.stN) * TAU + a1 * 0.2, k = spring(core - a2 * 0.5, 3.4, 0.6); o.position.set(Math.sin(a) * (0.075 + 0.02 * (i % 2)), Y + 0.11, Math.cos(a) * (0.075 + 0.02 * (i % 2))); o.rotation.set(0, a, 0); o.rotateX(lerp(-0.25, -0.14 + a1 * 0.2, k)); o.scale.setScalar(lerp(0.45, 0.92 + a2 * 0.2, k)); o.updateMatrix(); this.fil.setMatrixAt(i, o.matrix); this.bead.setMatrixAt(i, o.matrix); }
    this.fil.instanceMatrix.needsUpdate = this.bead.instanceMatrix.needsUpdate = true;
    const show = pr > 0.002, base = Y + 0.12, py = base + lerp(0.0, 0.98 + (this.plH - 0.52) * 0.72, pr); this.pl.visible = show; for (const t of this.tele) t.visible = show;
    this.py = py; if (!show) return;
    this.pl.position.set(0, py, 0.02); this.pl.rotation.y = (1 - pr) * 2.6; this.unroll(lerp(0.035, 1, un)); this.crest.scale.setScalar(clamp(un * 1.2, 0.01, 1));
    const len = py - this.plH / 2 - 0.11 - base; this.tele.forEach((t, i) => { t.position.set(0, base + Math.max(-0.28, (len * (i + 1)) / 3 - 0.27), 0.015); });
  }
}
const rteardrop = (c, x, y, len, wid, ang) => { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wid * 1.1, len * 0.72, -wid * 0.75, len, 0); c.bezierCurveTo(len * 0.72, wid * 0.75, len * 0.25, wid * 1.1, 0, 0); c.fill(); c.restore(); };
import { Color } from 'three';
function lin(hex) { const c = new Color(hex); return new Vector3(c.r, c.g, c.b); }
