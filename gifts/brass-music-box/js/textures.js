// 程序化贴图：矢量雕花（Canvas 2D）+ 启动时在 GPU 上一次性烘焙 albedo / ORM / normal。
import {
  WebGLRenderTarget, ShaderMaterial, Mesh, PlaneGeometry, OrthographicCamera, CanvasTexture, SRGBColorSpace, NoColorSpace,
  RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, GLSL3, Vector2, Vector4, HalfFloatType, UnsignedByteType,
} from 'three';
import { TAU, rng, lerp } from './util.js';

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

const NOISE = /* glsl */ `
precision highp float;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p, vec2 per){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=mod(i,per),b=mod(i+1.,per); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fbm(vec2 p, vec2 per){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p,per); p=p*2.+vec2(17.,31.); per*=2.; a*=.5; } return s/.97; }
`;

export class Baker {
  constructor(renderer, scale = 1) {
    this.r = renderer; this.scale = scale;
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new Mesh(new PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.targets = [];
  }
  target(w, h, srgb = false, half = false, mip = true, wrap = RepeatWrapping) {
    const t = new WebGLRenderTarget(w, h, { type: half ? HalfFloatType : UnsignedByteType, depthBuffer: false, generateMipmaps: mip, minFilter: mip ? LinearMipmapLinearFilter : LinearFilter, magFilter: LinearFilter, wrapS: wrap, wrapT: wrap, colorSpace: srgb ? SRGBColorSpace : NoColorSpace, anisotropy: mip ? this.aniso : 1 });
    this.targets.push(t);
    return t;
  }
  pass(rt, frag, uniforms) {
    const m = new ShaderMaterial({ glslVersion: GLSL3, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])),
      vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `${NOISE}\nin vec2 vUv; layout(location=0) out vec4 o;\n${frag}` });
    this.quad.material = m;
    const old = this.r.getRenderTarget();
    this.r.setRenderTarget(rt); this.r.render(this.quad, this.cam); this.r.setRenderTarget(old);
    m.dispose();
    return rt.texture;
  }
  tex(c, { srgb = false, wrap = RepeatWrapping, flip = true } = {}) {
    const t = new CanvasTexture(c); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = this.aniso; t.flipY = flip; return t;
  }
  /** body 需定义 void surf(vec2 uv, out vec3 alb, out vec3 orm, out float h)，h 单位近似「像素高」 */
  bake(w, h, body, uniforms = {}, { bump = 1, wrap = RepeatWrapping } = {}) {
    w = Math.round(w * this.scale); h = Math.round(h * this.scale);
    const mk = (mode) => `${body}\nuniform vec2 uPx; uniform float uBump;\nvoid main(){ vec3 a,r; float h; vec2 uv=vUv;\n${
      mode === 2
        ? 'float hx0,hx1,hy0,hy1; surf(uv-vec2(uPx.x,0.),a,r,hx0); surf(uv+vec2(uPx.x,0.),a,r,hx1); surf(uv-vec2(0.,uPx.y),a,r,hy0); surf(uv+vec2(0.,uPx.y),a,r,hy1); vec3 n=normalize(vec3((hx0-hx1)*uBump,(hy0-hy1)*uBump,1.)); o=vec4(n*.5+.5,1.);'
        : `surf(uv,a,r,h); o=vec4(${mode === 0 ? 'a' : 'r'},1.);`} }`;
    const u = { ...uniforms, uPx: new Vector2(1 / w, 1 / h), uBump: bump * this.scale };
    return {
      map: this.pass(this.target(w, h, true, false, true, wrap), mk(0), u),
      orm: this.pass(this.target(w, h, false, false, true, wrap), mk(1), u),
      normal: this.pass(this.target(w, h, false, false, true, wrap), mk(2), u),
    };
  }
  /** 遮罩 → (窄模糊, 宽模糊)，供浮雕剖面使用 */
  relief(mask, w, h, r1, r2) {
    w = Math.round(w * this.scale); h = Math.round(h * this.scale); r1 *= this.scale; r2 *= this.scale;
    const src = this.tex(mask, { wrap: ClampToEdgeWrapping });
    const a = this.target(w, h, false, true, false, ClampToEdgeWrapping), b = this.target(w, h, false, true, false, ClampToEdgeWrapping);
    const f = (sw) => `uniform sampler2D t; uniform vec2 d; uniform vec2 r; void main(){ vec2 s=vec2(0.); vec2 wt=vec2(0.); for(int i=-12;i<=12;i++){ float x=float(i)/12.; float g=exp(-x*x*3.5); vec2 c1=texture(t,vUv+d*x*r.x*2.).${sw}; vec2 c2=texture(t,vUv+d*x*r.y*2.).${sw}; s+=g*vec2(c1.x,c2.y); wt+=g; } o=vec4(s/wt,0.,1.); }`;
    this.pass(a, f('rr'), { t: src, d: new Vector2(1 / w, 0), r: new Vector2(r1, r2) });
    this.pass(b, f('rg'), { t: a.texture, d: new Vector2(0, 1 / h), r: new Vector2(r1, r2) });
    src.dispose();
    return b.texture;
  }
}

/* ---------- 雕花绘制 ---------- */
export function teardrop(c, x, y, len, wid, ang, bend = 0, vein = true) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -wid * 1.1 + bend * 0.2, len * 0.72, -wid * 0.75 + bend * 0.8, len, bend);
  c.bezierCurveTo(len * 0.72, wid * 0.75 + bend * 0.5, len * 0.25, wid * 1.1, 0, 0);
  c.fillStyle = '#fff'; c.fill();
  if (vein) { c.strokeStyle = '#000'; c.lineWidth = Math.max(1, wid * 0.17); c.beginPath(); c.moveTo(len * 0.14, 0); c.quadraticCurveTo(len * 0.55, bend * 0.15, len * 0.82, bend * 0.75); c.stroke(); }
  c.restore();
}
export function dot(c, x, y, r) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
/** 收分卷草：从外缘卷入，末端结珠，外侧生叶 */
export function scroll(c, x, y, R, a0, dir, w, { turns = 1.55, leaves = 7, leafL = 0.42 } = {}) {
  const N = 90, pt = (t) => { const a = a0 + dir * t * turns * TAU, r = R * Math.pow(1 - t, 0.82) + R * 0.1; return [x + Math.cos(a) * r, y + Math.sin(a) * r, a, r]; };
  c.fillStyle = '#fff';
  for (let i = 0; i < N; i++) { const [px, py] = pt(i / N); c.beginPath(); c.arc(px, py, (w * (1 - 0.55 * (i / N))) / 2, 0, TAU); c.fill(); }
  const e = pt(1); dot(c, e[0], e[1], w * 0.95);
  for (let i = 0; i < leaves; i++) {
    const t = 0.02 + (i / leaves) * 0.52, [px, py, a] = pt(t), l = R * leafL * (1 - 0.6 * t);
    teardrop(c, px, py, l, l * 0.26, a + dir * 0.95, dir * l * 0.3);
  }
  for (let i = 0; i < 3; i++) { const t = 0.5 + i * 0.1, [px, py, a] = pt(t), l = R * 0.2; teardrop(c, px, py, l, l * 0.24, a + Math.PI + dir * -0.8, 0, false); }
}
function stem(c, p, w0, w1) {
  c.fillStyle = '#fff'; const [a, b, d, e] = p;
  for (let i = 0; i <= 80; i++) { const t = i / 80, u = 1 - t, q = [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * d[k] + t * t * t * e[k]); c.beginPath(); c.arc(q[0], q[1], lerp(w0, w1, t) / 2, 0, TAU); c.fill(); }
}
function beadRow(c, x0, y0, x1, y1, r, gap) {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / gap);
  for (let i = 0; i <= n; i++) dot(c, lerp(x0, x1, i / n), lerp(y0, y1, i / n), r);
}
function rrStroke(c, x, y, w, h, r, lw) { c.strokeStyle = '#fff'; c.lineWidth = lw; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.stroke(); }
export function rosette(c, x, y, R, n = 12) {
  c.save(); c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, R * 1.12, 0, TAU); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = R * 0.05; c.beginPath(); c.arc(x, y, R * 1.06, 0, TAU); c.stroke();
  for (let i = 0; i < n; i++) teardrop(c, x + Math.cos((i / n) * TAU) * R * 0.34, y + Math.sin((i / n) * TAU) * R * 0.34, R * 0.6, R * 0.16, (i / n) * TAU);
  for (let i = 0; i < n; i++) dot(c, x + Math.cos(((i + 0.5) / n) * TAU) * R * 0.9, y + Math.sin(((i + 0.5) / n) * TAU) * R * 0.9, R * 0.045);
  c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, R * 0.42, 0, TAU); c.fill();
  for (let i = 0; i < 8; i++) teardrop(c, x, y, R * 0.36, R * 0.1, ((i + 0.5) / 8) * TAU, 0, false);
  dot(c, x, y, R * 0.12); c.restore();
}

/** 盒盖主雕花，四向对称 */
export function lidMask(W, H) {
  const [cv, c] = canvas(W, H); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const k = H / 700;
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    c.save(); c.translate(W / 2, H / 2); c.scale(sx * k, sy * k);
    const w = W / 2 / k, h = 350;
    stem(c, [[118, 0], [190, 10], [215, 150], [300, 170]], 25, 19);
    scroll(c, 306, 88, 88, Math.PI / 2, -1, 22, { leaves: 9, leafL: 0.5 });
    stem(c, [[235, 128], [270, 240], [350, 262], [w - 175, 205]], 18, 16);
    scroll(c, w - 138, 196, 72, Math.PI * 1.02, 1, 18, { leaves: 8, leafL: 0.5 });
    stem(c, [[40, 128], [60, 190], [90, 250], [150, 256]], 15, 13);
    scroll(c, 152, 208, 50, Math.PI / 2, -1, 13, { leaves: 7, turns: 1.3, leafL: 0.55 });
    teardrop(c, 212, 78, 78, 17, 1.15, 10); teardrop(c, 226, 196, 66, 15, 2.5, -8); teardrop(c, 330, 246, 74, 16, 0.72, 8); teardrop(c, 262, 262, 60, 14, 1.2, 6); teardrop(c, w - 232, 118, 62, 14, -2.4, 6); teardrop(c, w - 70, 96, 70, 15, -1.75, -8); teardrop(c, w - 66, 60, 58, 13, -2.2, -6);
    for (let i = 0; i < 6; i++) teardrop(c, w - 78, 262, 96 - Math.abs(i - 2.5) * 12, 15, -Math.PI + 0.1 + i * 0.29 - 0.15, 0);
    teardrop(c, 0, 122, 118, 27, Math.PI / 2, 0); teardrop(c, 14, 124, 96, 21, Math.PI / 2 - 0.45, 12); teardrop(c, 0, 246, 58, 20, Math.PI / 2, 0); teardrop(c, 10, 246, 50, 14, Math.PI / 2 - 0.7, 8);
    teardrop(c, 400, 0, 112, 24, 0, 0); teardrop(c, 400, 9, 92, 19, 0.42, 10); teardrop(c, 566, 0, 52, 17, 0, 0);
    dot(c, 530, 0, 9); dot(c, 548, 0, 6);
    dot(c, 236, 236, 7); dot(c, 205, 60, 6);
    c.restore();
  }
  rosette(c, W / 2, H / 2, 104 * k, 16);
  rrStroke(c, 14 * k, 14 * k, W - 28 * k, H - 28 * k, 42 * k, 6 * k);
  rrStroke(c, 42 * k, 42 * k, W - 84 * k, H - 84 * k, 30 * k, 3.5 * k);
  const b = 28 * k; beadRow(c, 66 * k, b, W - 66 * k, b, 5.4 * k, 15 * k); beadRow(c, 66 * k, H - b, W - 66 * k, H - b, 5.4 * k, 15 * k);
  beadRow(c, b, 66 * k, b, H - 66 * k, 5.4 * k, 15 * k); beadRow(c, W - b, 66 * k, W - b, H - 66 * k, 5.4 * k, 15 * k);
  return cv;
}
/** 侧板雕花 */
export function sideMask(W, H) {
  const [cv, c] = canvas(W, H); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const k = H / 400;
  for (const sx of [1, -1]) {
    c.save(); c.translate(W / 2, H / 2); c.scale(sx * k, k);
    const w = W / 2 / k;
    stem(c, [[70, 0], [120, 90], [150, 110], [215, 104]], 13, 12);
    scroll(c, 218, 46, 58, Math.PI / 2, -1, 12, { leaves: 7 });
    stem(c, [[150, 88], [230, 170], [300, 140], [w - 120, 30]], 10, 9);
    scroll(c, w - 104, -18, 56, Math.PI * 0.6, -1, 11, { leaves: 7 });
    stem(c, [[70, -10], [110, -90], [150, -120], [210, -118]], 11, 8);
    scroll(c, 214, -84, 34, -Math.PI / 2, 1, 8, { leaves: 5, turns: 1.3 });
    teardrop(c, w - 66, 128, 90, 15, Math.PI + 0.3, -12); teardrop(c, w - 60, 120, 78, 13, Math.PI + 0.75, -8);
    teardrop(c, w - 66, -128, 80, 14, Math.PI - 0.35, 12); teardrop(c, w - 60, -118, 60, 12, Math.PI - 0.85, 8);
    c.restore();
  }
  rosette(c, W / 2, H / 2, 76 * k, 12);
  for (const s of [1, -1]) { teardrop(c, W / 2, H / 2 + s * 92 * k, 66 * k, 14 * k, (s * Math.PI) / 2, 0); }
  rrStroke(c, 12 * k, 12 * k, W - 24 * k, H - 24 * k, 22 * k, 5 * k);
  rrStroke(c, 26 * k, 26 * k, W - 52 * k, H - 52 * k, 16 * k, 2.5 * k);
  return cv;
}
/** 面板/台座用的连续卷叶带，左右可循环 */
export function bandMask(W, H) {
  const [cv, c] = canvas(W, H); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const n = 4, p = W / n;
  for (let i = -1; i <= n; i++) {
    const x = (i + 0.5) * p, s = i % 2 ? 1 : -1;
    stem(c, [[x - p * 0.62, H / 2 - s * H * 0.26], [x - p * 0.3, H / 2 - s * H * 0.3], [x - p * 0.35, H / 2 + s * H * 0.3], [x, H / 2 + s * H * 0.28]], H * 0.06, H * 0.055);
    scroll(c, x, H / 2 + s * H * 0.03, H * 0.25, (s * Math.PI) / 2, -s, H * 0.055, { leaves: 6, turns: 1.4, leafL: 0.55 });
    teardrop(c, x + p * 0.36, H / 2 - s * H * 0.1, H * 0.3, H * 0.06, s * 1.2, 0); teardrop(c, x + p * 0.3, H / 2 - s * H * 0.12, H * 0.24, H * 0.05, s * 1.75, 0);
  }
  c.fillStyle = '#fff'; c.fillRect(0, H * 0.02, W, H * 0.03); c.fillRect(0, H * 0.95, W, H * 0.03);
  return cv;
}
/** 可循环细划痕：R 细密拉丝与短划，G 少量深划痕 */
function scratchCanvas(S) {
  const [cv, c] = canvas(S, S), r = rng(7); c.fillStyle = '#000'; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'lighter';
  const line = (x, y, l, a, b, st, w) => { c.strokeStyle = st; c.lineWidth = w; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const X = x + ox, Y = y + oy; if (X < -l || Y < -l || X > S + l || Y > S + l) continue; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + (Math.cos(a) * l) / 2 + b, Y + (Math.sin(a) * l) / 2 + b, X + Math.cos(a) * l, Y + Math.sin(a) * l); c.stroke(); } };
  for (let i = 0; i < 900; i++) line(r() * S, r() * S, 20 + r() * 130, (r() - 0.5) * 0.5 + (r() < 0.25 ? 1.3 : 0), (r() - 0.5) * 8, `rgba(${40 + r() * 110 | 0},0,0,1)`, 0.7 + r() * 0.5);
  for (let i = 0; i < 46; i++) line(r() * S, r() * S, 30 + r() * 190, r() * TAU, (r() - 0.5) * 30, `rgba(0,${90 + r() * 165 | 0},0,1)`, 0.8 + r() * 0.8);
  return cv;
}

/* ---------- 材质烘焙 ---------- */
const DETAIL = /* glsl */ `
uniform sampler2D uScr;
// 返回 x: 氧化程度  y: 手泽油污  z: 细划痕  w: 深划痕
vec4 detail(vec2 p){ // p：以 1 为周期
  float a=fbm(p*5.,vec2(5.)), b=fbm(p*11.+3.,vec2(11.)), c=fbm(p*37.,vec2(37.));
  float ox=smoothstep(.52,.86,a*.50+b*.38+c*.22);
  float sm=smoothstep(.35,.7,fbm(p*vec2(7.,4.)+9.,vec2(7.,4.)));
  vec2 s=texture(uScr,p).rg; return vec4(ox,sm,s.r,s.g); }
void metal(vec4 d, inout vec3 alb, inout vec3 orm, inout float h){
  alb=mix(vec3(1.),vec3(.66,.54,.44),d.x*.24); alb*=1.-.10*d.y; alb=mix(alb,alb*vec3(1.12,1.1,1.05),d.w*.5);
  orm=vec3(1.,.20+.17*d.y+.11*d.x+.10*d.z+.10*d.w,1.-.10*d.x); h=-d.z*.30-d.w*1.1-d.x*.25; }
`;

export function bakeAll(renderer, scale) {
  const B = new Baker(renderer, scale), T = {};
  const scr = B.tex(scratchCanvas(1024)); scr.generateMipmaps = true; scr.minFilter = LinearMipmapLinearFilter;
  T.brass = B.bake(1024, 1024, `${DETAIL} void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ metal(detail(uv),a,r,h); }`, { uScr: scr }, { bump: 0.55 });

  // 錾花：凸起处抛光，底子打点做旧
  const engrave = (mask, w, h, per, r1 = 2.2, r2 = 9, depth = 1) => {
    const rel = B.relief(mask, w, h, r1, r2);
    const body = `${DETAIL} uniform sampler2D uRel; uniform vec2 uPer; uniform float uDep;
    void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ vec2 b=texture(uRel,uv).rg; vec2 p=uv*uPer; vec4 d=detail(p*.5);
      float m=smoothstep(.22,.78,b.x); float body=m*(.62+.38*smoothstep(.25,.95,b.y)); metal(d,a,r,h);
      vec2 g=p*46.; vec2 gi=floor(g); vec2 j=(h2(gi)-.5)*.5; float punch=1.-smoothstep(.12,.42,length(fract(g)-.5-j)); float ground=1.-m;
      float cav=clamp(smoothstep(.02,.5,b.y)-m,0.,1.);
      a=mix(a,a*vec3(.42,.32,.25),ground*.74); a=mix(a,a*vec3(.38,.29,.24),cav*.75);
      r.g=mix(r.g*.9,.52+.12*d.y,ground); r.r=1.-.45*cav-.12*ground; r.b=1.-.06*ground; h=h*(1.-ground*.6)+body*7.*uDep-punch*1.3*ground; }`;
    const t = B.bake(w, h, body, { uScr: scr, uRel: rel, uPer: per, uDep: depth }, { bump: 0.5, wrap: RepeatWrapping });
    return t;
  };
  T.lid = engrave(lidMask(1400, 1000), 1400, 1000, new Vector2(3.0, 2.14), 2.4, 10);
  T.side = engrave(sideMask(1024, 460), 1024, 460, new Vector2(2, 0.9), 2.2, 8);
  T.band = engrave(bandMask(1024, 256), 1024, 256, new Vector2(1, 0.25), 1.8, 7);

  // 夹板：日内瓦珠点（鱼鳞纹）
  T.perlage = B.bake(1024, 1024, `${DETAIL}
    void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ metal(detail(uv),a,r,h); vec2 g=uv*vec2(14.,16.); float best=0.; float hh=0.; float ring=0.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=floor(g)+vec2(x,y); vec2 q=g-c-.5-vec2(mod(c.y,2.)*.5-.25,0.); q.y*=.92; float l=length(q); float pr=c.y*3.+c.x*.1+100.; if(l<.72&&pr>best){ best=pr; hh=-(.72-l)*(.72-l)*7.; ring=sin(l*70.); } }
      h=h*.6+hh*1.05+ring*.05; r.g=.33+.05*ring+.2*(r.g-.2); a*=.90+.05*ring-.10*smoothstep(-.6,-2.,hh); }`, { uScr: scr }, { bump: 0.6 });

  // 深色胡桃木桌面：拼板 + 生长纹 + 棕眼 + 使用痕迹
  T.wood = B.bake(2048, 2048, `
    void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ float rows=5.; float id=floor(uv.y*rows); float fy=fract(uv.y*rows); vec2 rnd=h2(vec2(id,3.7)); 
      vec2 p=vec2(uv.x*2.+rnd.x*9.,uv.y*rows*1.0+rnd.y*7.); vec2 per=vec2(2.,64.);
      float warp=vn(vec2(uv.x*3.+rnd.x*3.,fy*1.6+id*7.),vec2(3.,997.))*1.6+vn(vec2(uv.x*8.,fy*5.+id*11.),vec2(8.,997.))*.35;
      float d=(fy-.5+(rnd.y-.5)*.9)*5.2+warp*1.7; float ringp=abs(d)*4.6+vn(vec2(uv.x*16.,fy*30.+id*13.),vec2(16.,997.))*.5; float ring=fract(ringp); ring=smoothstep(0.,.75,ring)*(1.-smoothstep(.86,1.,ring));
      float wy=uv.y+(warp-.9)*.0016; float fib=vn(vec2(uv.x*9.,wy*620.),vec2(9.,620.))*.40+vn(vec2(uv.x*17.,wy*1180.),vec2(17.,1180.))*.35+vn(vec2(uv.x*31.,wy*1900.),vec2(31.,1900.))*.25;
      float pore=smoothstep(.72,.95,vn(vec2(uv.x*38.,wy*900.),vec2(38.,900.)))*(.25+.75*ring);
      float mott=fbm(vec2(uv.x*4.,uv.y*7.),vec2(4.,7.));
      vec3 c1=vec3(.215,.115,.050),c2=vec3(.074,.037,.0150); a=mix(c1,c2,clamp(ring*.62+fib*.34+(mott-.5)*.7,0.,1.)); a*=mix(.72,1.22,rnd.x)*mix(vec3(1.),vec3(1.08,.96,.86),rnd.y); a*=1.-.50*pore;
      float seam=min(fy,1.-fy)/rows; float gap=1.-smoothstep(.0007,.0017,seam); float edge=1.-smoothstep(.0015,.0050,seam); a*=1.-.88*gap;
      float wear=fbm(uv*9.,vec2(9.)); r=vec3(1.-.7*gap,.40+.12*fib+.16*pore+.20*(wear-.45)+.3*gap,0.); h=-pore*1.0-gap*9.-edge*2.2-fib*.55+ring*.5; }`, {}, { bump: 0.55 });

  // 丝绒：倒伏绒毛
  T.velvet = B.bake(512, 512, `
    void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ float n=fbm(uv*6.,vec2(6.)); float f=vn(uv*vec2(150.,190.),vec2(150.,190.)); float f2=vn(uv*vec2(256.,256.)+n*3.,vec2(256.)); a=vec3(.8+1.3*(n-.5)+.5*(f-.5)); r=vec3(1.,1.,0.); h=(f*1.7+f2*1.4)+n*5.; }`, {}, { bump: 0.65 });

  scr.dispose();
  T.baker = B;
  return T;
}
export { Vector4 };
