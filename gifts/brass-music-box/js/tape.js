// 祝福语：从台座出纸口吐出的八音盒打孔纸带
import { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, DoubleSide, ClampToEdgeWrapping, Vector2, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { D } from './dims.js';
import { rng, TAU, clamp, smooth } from './util.js';
import { canvas } from './textures.js';
import { FONT_NOTE, fit } from './text.js';
import { mesh } from './casing.js';
import { NOTES, PITCHES } from './music.js';

export const TAPE_LEN = 2.3;
const N = 72, STRETCH = 1.24; // 纸面斜对镜头，文字沿纸带方向预拉长，补偿透视压缩

export class Tape {
  constructor(scene, T, cfg, scale) {
    const px = Math.round(620 * scale), W = Math.round(D.TAPE.w * px), H = Math.round(TAPE_LEN * px), [cv, c] = canvas(W, H), r = rng(11);
    const [av, a] = canvas(W, H);
    c.fillStyle = '#ecd9b4'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const x = r() * W, y = r() * H, l = (8 + r() * 34) * scale, t = r() * TAU; c.strokeStyle = r() < 0.5 ? 'rgba(120,80,30,.055)' : 'rgba(255,250,232,.09)'; c.lineWidth = 0.6 + r(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(t) * l * 0.5 + r() * 6, y + Math.sin(t) * l * 0.5, x + Math.cos(t) * l, y + Math.sin(t) * l); c.stroke(); }
    for (const x of [0, W]) { const g = c.createLinearGradient(x, 0, Math.abs(x - W * 0.09), 0); g.addColorStop(0, 'rgba(120,70,20,.34)'); g.addColorStop(1, 'rgba(120,70,20,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    // 旋律孔：真实取自曲谱，排在两端，像剪下来的一段纸卷
    a.fillStyle = '#fff'; a.fillRect(0, 0, W, H); a.fillStyle = '#000';
    c.strokeStyle = 'rgba(125,72,34,.28)'; c.lineWidth = Math.max(1, px * 0.002);
    const m = 0.13 * W, iw = W - 2 * m, holes = (y0, h, b0, b1) => {
      for (let i = 0; i < 9; i++) { const x = m + (iw * i) / 8; c.beginPath(); c.moveTo(x, y0 - h * 0.06); c.lineTo(x, y0 + h * 1.06); c.stroke(); }
      for (const n of NOTES) if (n.b >= b0 && n.b < b1) { const x = m + (iw * PITCHES.indexOf(n.m)) / (PITCHES.length - 1), y = y0 + ((n.b - b0) / (b1 - b0)) * h; a.beginPath(); a.ellipse(x, y, px * 0.0165, px * 0.021, 0, 0, TAU); a.fill(); c.strokeStyle = 'rgba(90,50,20,.5)'; c.beginPath(); c.ellipse(x, y, px * 0.0188, px * 0.0235, 0, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(125,72,34,.28)'; }
    };
    holes(H * 0.03, H * 0.125, 0, 15); holes(H * 0.895, H * 0.065, 24, 34);
    // 两侧齿孔
    for (let y = px * 0.05; y < H; y += px * 0.088) for (const x of [W * 0.045, W * 0.955]) { a.beginPath(); a.arc(x, y, px * 0.0135, 0, TAU); a.fill(); }
    // 正文
    const ink = '#2b100b', top = H * 0.175, bot = H * 0.808, tw = W * 0.80, th = (bot - top) / STRETCH, from = String(cfg.from || '').trim();
    c.save(); c.translate(W / 2, top); c.scale(1, STRETCH); c.fillStyle = ink; c.textBaseline = 'alphabetic';
    const fs = from ? 0.2 * th : 0, f = fit(c, cfg.message, FONT_NOTE, tw, th - fs - 0.02 * th, px * 0.19, px * 0.046, 1.42);
    const lh = f.size * 1.42, blk = lh * f.lines.length, y0 = Math.max(0, (th - fs - blk) / 2) + f.size * 1.08;
    c.font = FONT_NOTE(f.size); const long = f.lines.length > 3, wid = Math.max(...f.lines.map((l) => c.measureText(l).width)), x0 = long ? -wid / 2 : 0; c.textAlign = long ? 'left' : 'center'; c.strokeStyle = ink; c.lineWidth = f.size * (long ? 0.038 : 0.026); c.lineJoin = 'round'; f.lines.forEach((l, i) => { c.fillText(l, x0, y0 + i * lh); c.strokeText(l, x0, y0 + i * lh); });
    if (from) { const s = clamp(f.size, px * 0.088, px * 0.15); const g = fit(c, '—— ' + from, FONT_NOTE, tw * 0.8, s * 1.6, s, px * 0.04, 1.2, 1); c.font = FONT_NOTE(g.size); c.textAlign = 'right'; const rx = long ? Math.min(tw / 2, wid / 2) : tw / 2, fy = Math.min(th - 0.075 * th, y0 + blk + fs * 0.34); c.fillText(g.lines[0], rx, fy); c.strokeText(g.lines[0], rx, fy); }
    if (y0 - f.size > px * 0.16) { // 留白够时在正文上方印一枚小花章
      c.fillStyle = '#8a3a26'; const y = (y0 - f.size) * 0.52, q = px * 0.055; for (let i = -2; i <= 2; i++) { c.save(); c.translate(0, y + q * 0.6); c.rotate(i * 0.52); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-q * 0.34, -q * 0.5, -q * 0.2, -q * 1.0, 0, -q * 1.3); c.bezierCurveTo(q * 0.2, -q * 1.0, q * 0.34, -q * 0.5, 0, 0); i ? c.fill() : c.fill(); c.restore(); }
      for (const s of [1, -1]) { c.beginPath(); c.moveTo(s * q * 1.5, y + q * 0.25); c.quadraticCurveTo(s * q * 3, y - q * 0.15, s * q * 4.6, y + q * 0.25); c.quadraticCurveTo(s * q * 3, y + q * 0.02, s * q * 1.5, y + q * 0.25); c.fill(); }
    }
    c.restore();
    this.fitInfo = { size: f.size / px, lines: f.lines };

    const B = T.baker, map = B.tex(cv, { srgb: true, wrap: ClampToEdgeWrapping }), al = B.tex(av, { wrap: ClampToEdgeWrapping });
    const g = (this.geo = new BufferGeometry()), nu = 6; this.nu = nu;
    const uv = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= nu; i++) uv.push(i / nu, j / N);
    for (let j = 0; j < N; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + nu + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); }
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array((N + 1) * (nu + 1) * 3), 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const mat = new MeshStandardMaterial({ map, alphaMap: al, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.88, metalness: 0, side: DoubleSide, normalMap: T.velvet.normal, normalScale: new Vector2(0.12, 0.12), envMapIntensity: 0.9 });
    this.m = mesh(g, mat, scene); this.m.frustumCulled = false; this.m.position.x = D.TAPE.x || 0;

    // 纸与桌面之间一圈窄而软的接触阴影
    this.sh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { z1: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec2 p; uniform float z1; void main(){ vec2 h=vec2(-.02+${(D.TAPE.w / 2).toFixed(3)},(z1-1.5)*.5), d=abs(p-vec2(.02,1.5+h.y+.012))-h; float s=length(max(d,0.)); float a=.46*exp(-s*15.)+.22*exp(-s*5.); a*=1.-smoothstep(.3,.5,s); a*=mix(.55,1.,smoothstep(-.05,.45,z1-p.y)); gl_FragColor=vec4(.010,.004,.002,a*smoothstep(1.5,1.9,p.y)); }` }));
    this.sh.position.set(0, 0.003, 3); this.sh.scale.set(3.4, 1, 3.4); this.sh.renderOrder = 2; scene.add(this.sh);

    // 预计算出纸路径（z, y）：水平出口 → 下垂 → 贴桌
    const P = (this.P = []), a0 = D.TAPE.z, y1 = D.TAPE.y; let z = a0, y = y1, ang = 0; const ds = 0.01;
    for (let s = 0; s < 3.2; s += ds) { P.push([z, y]); const h = y - 0.012, want = h > 0.001 ? -Math.min(0.42, s * 1.5) * smooth(h, 0, 0.13) : 0; ang += (want - ang) * 0.16; z += Math.cos(ang) * ds; y = Math.max(0.012, y + Math.sin(ang) * ds); }
    this.ds = ds;
  }
  at(s) { if (s <= 0) return [D.TAPE.z + s, D.TAPE.y]; const x = Math.min(s / this.ds, this.P.length - 2), i = Math.floor(x), t = x - i, a = this.P[i], b = this.P[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  /** len：已吐出的长度；time 用于极轻微的呼吸 */
  update(len, time = 0) {
    this.m.visible = len > 0.01; const z1 = this.at(Math.max(0, len))[0]; this.sh.visible = z1 > 1.75; this.sh.material.uniforms.z1.value = z1; if (!this.m.visible) return;
    const p = this.geo.attributes.position.array, nu = this.nu, w = D.TAPE.w; let k = 0;
    for (let j = 0; j <= N; j++) {
      const q = (j / N) * TAPE_LEN, s = len - q; let [z, y] = this.at(Math.max(s, -0.25));
      const free = clamp(s / 0.5), c = Math.exp(-q * 5.2) * free, curl = 0.10 * c; y += curl; z -= curl * 0.35; // 纸头自然上卷
      y += 0.012 * Math.sin(q * 5 + 1) * clamp(s * 2) * smooth(q, 0.1, 0.5) + 0.018 * clamp(s * 2);
      for (let i = 0; i <= nu; i++) { const u = i / nu - 0.5; p[k++] = u * w; p[k++] = y + 0.05 * c * Math.abs(u * 2) ** 2 + 0.006 * Math.sin(u * 5 + q * 2 + time * 0.25) * free; p[k++] = z; }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
