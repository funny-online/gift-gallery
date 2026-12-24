// 盒中的圣诞小镇：雪地、房屋、教堂、小松树、路灯；中央是掐丝珐琅圣诞树，逐层撑开，灯随雪橇点亮
import {
  Group, Mesh, InstancedMesh, Object3D, Matrix4, Vector3, Color, Shape, Path, BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, PlaneGeometry, SphereGeometry,
  CatmullRomCurve3, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, Points, PointLight, CustomBlending, OneFactor, OneMinusSrcColorFactor, DoubleSide, ClampToEdgeWrapping, Vector2, DynamicDrawUsage, toCreasedNormals,
} from 'three';
import { at, merge, lathe, plate, rrShape, tube, patch, clean } from '../../../gifts/brass-music-box/js/geo.js';
import { canvas } from '../../../gifts/brass-music-box/js/textures.js';
import { TAU, clamp, lerp, smooth, smoother, spring, rng, deg } from '../../../gifts/brass-music-box/js/util.js';
import { CUE } from './cues.js';

/** 滤色叠加：多层光晕相叠也不会冲破上限 */
export const SCREEN = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor };
export const mesh = (g, m, parent, cast = true, recv = true) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; parent.add(o); return o; };
const lin = (h) => { const c = new Color(h); return new Vector3(c.r, c.g, c.b); };
const gs = (x, z, s) => Math.exp(-(x * x + z * z) / (s * s));
export const TREE = { x: 0, z: -0.42 };
/** 雪地高度 */
export function ground(x, z) {
  let h = 1.6 + 0.20 * gs(x + 1.12, z + 0.98, 0.42) + 0.17 * gs(x - 1.1, z + 0.95, 0.45) + 0.10 * gs(x + 0.35, z + 1.1, 0.35) + 0.05 * gs(x, z - TREE.z, 0.2);
  h += 0.012 * Math.sin(x * 9 + z * 5) + 0.008 * Math.sin(x * 17 - z * 13);
  return h;
}

/* ---------- 发光点：灯泡、窗、光晕 ---------- */
/** 软光晕，始终朝向镜头；on 为逐实例亮度 */
export function halos(list, size) {
  const n = list.length, g = new BufferGeometry(), p = [], c = [], k = [];
  for (const l of list) { p.push(...l.p); c.push(l.c.r, l.c.g, l.c.b); k.push(l.s ?? 1); }
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('c', new Float32BufferAttribute(c, 3)); g.setAttribute('k', new Float32BufferAttribute(k, 1)); g.setAttribute('on', new Float32BufferAttribute(new Float32Array(n), 1));
  const m = new ShaderMaterial({
    ...SCREEN, uniforms: { px: { value: 1000 }, size: { value: size }, g: { value: 1 } },
    vertexShader: 'attribute vec3 c; attribute float k,on; varying vec3 vc; uniform float px,size; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); m.z+=.02; gl_Position=projectionMatrix*m; gl_PointSize=min(px*projectionMatrix[1][1]*.5*size*k/-m.z,900.); vc=c*on; if(on<.004) gl_PointSize=0.; }',
    fragmentShader: 'varying vec3 vc; uniform float g; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.6)+.35*pow(max(0.,1.-d),7.); gl_FragColor=vec4(min(vc*a*g,vec3(.86)),1.); }',
  });
  const o = new Points(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
}

/* ---------- 珐琅圣诞树 ---------- */
const LOBES = 6;
function boughGeo() { // 单枝：带锯齿叶缘的厚片，铰链在原点，向 +z 伸出并微微下垂、末端上翘
  const nu = 7, nv = 48, th = 0.017, pos = [], uv = [], idx = [], ring = nu * 2 + 2;
  const w = (v) => { const f = (v * LOBES + 0.35) % 1, saw = 0.62 + 0.38 * smooth(f, 0, 0.78) * (1 - smooth(f, 0.80, 0.99)); return (0.5 * Math.pow(v + 0.01, 0.42) * Math.pow(1 - v, 0.62) * 1.55) * lerp(saw, 1, smooth(v, 0.94, 1)) + 0.012; };
  const f = (u, v) => { const s = u * 2 - 1, W = w(v); return [s * W, 0.13 * Math.sin(Math.PI * v * 0.9) - 0.50 * Math.pow(v, 1.5) + 0.17 * Math.pow(smooth(v, 0.62, 1), 1.5) - 0.16 * Math.pow(Math.abs(s), 1.6) * W + 0.012 * Math.exp(-s * s * 60), v]; };
  for (let j = 0; j <= nv; j++) { const v = j / nv * 0.999;
    for (let k = 0; k < ring; k++) { const front = k <= nu, u = front ? k / nu : 1 - (k - nu - 1) / nu, p = f(u, v); pos.push(p[0], p[1] + (front ? 1 : -1) * th * 0.5 * (1 - 0.7 * Math.pow(Math.abs(u * 2 - 1), 6)), p[2]); uv.push(u, v); } }
  for (let j = 0; j < nv; j++) for (let k = 0; k < ring; k++) { const a = j * ring + k, b = j * ring + ((k + 1) % ring), c = a + ring, d = b + ring; idx.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function boughArt(w, h) { // R 掐丝，G 机刻细线
  const [cv, c] = canvas(w, h); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  c.strokeStyle = 'rgb(0,110,0)'; c.lineWidth = 1.3; for (let i = 0; i < 70; i++) for (const s of [1, -1]) { const y = h * (1 - i / 70); c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w / 2 + s * w * 0.5, y - h * 0.10); c.stroke(); }
  c.strokeStyle = c.fillStyle = 'rgb(255,0,0)'; c.lineWidth = w * 0.085; c.strokeRect(0, -h * 0.004, w, h * 1.1); c.lineWidth = w * 0.042; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, h * 0.03); c.stroke();
  c.lineWidth = w * 0.024;
  for (const s of [1, -1]) for (let i = 0; i < LOBES * 2; i++) { const v = (i + 0.35) / (LOBES * 2), y = h * (1 - v), L = i % 2 ? 0.44 : 0.30; c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + s * w * L * 0.55, y - h * 0.022, w / 2 + s * w * L, y - h * 0.072); c.stroke(); c.beginPath(); c.arc(w / 2 + s * w * L, y - h * 0.072, w * 0.02, 0, TAU); c.fill(); }
  return cv;
}
export const TIERS = 13;
const tier = (i) => { const t = i / (TIERS - 1); return { y: lerp(2.30, 3.93, Math.pow(t, 0.90)), L: lerp(0.80, 0.15, Math.pow(t, 0.92)), n: Math.round(lerp(16, 7, t)), r: lerp(0.050, 0.014, t), t }; };
const BULB = [0xffc267, 0xffc267, 0xff5a3c, 0xffd591, 0x6fb0ff, 0xffc267, 0x7dffa0].map((c) => new Color(c));

/** 雪橇路线：自街道上空盘旋上升，直到树尖 */
export function flight(u) { const a = deg(-118) + u * TAU * 2.35, e = smooth(u, 0.0, 1), y = 1.98 + 2.22 * Math.pow(u, 1.12), r = lerp(1.0, 0.27, Math.pow(e, 1.05)) + 0.05 * Math.sin(u * 19); return new Vector3(TREE.x + Math.sin(a) * r * 1.12, y + 0.03 * Math.sin(u * 26), TREE.z + Math.cos(a) * r); }
// 返场：结尾处雪橇绕着整只八音盒飞一圈，越过盒盖，飞进窗外的夜空
const ENC = new CatmullRomCurve3([[-5.6, 0.9, 1.2], [-3.3, 1.55, 3.1], [-0.3, 2.75, 3.3], [2.3, 3.85, 1.8], [3.1, 4.75, -1.2], [1.7, 5.35, -3.6], [-0.9, 5.9, -5.2], [-3.6, 6.7, -7.2]].map((p) => new Vector3(...p)), false, 'centripetal');
const encore = (u) => ENC.getPointAt(clamp(u)), encU = (t) => { const x = (t - CUE.encore) / (CUE.encoreEnd - CUE.encore); return x * (0.9 + 0.1 * x); };
export const flightU = (t) => { const x = clamp((t - CUE.sleigh) / (CUE.star - CUE.sleigh)); return x < 1 ? 0.55 * x + 0.45 * x * x * (1.4 - 0.4 * x) : 1; };

export class World {
  constructor(scene, M, T) {
    this.g = new Group(); scene.add(this.g); this.M = M; this.r = rng(12); this.o = new Object3D();
    this.mats(M, T); this.land(); this.town(); this.tree(M, T); this.starTop(M); this.sleigh(M); this.trail();
  }
  mats(M, T) {
    const sparkle = (m, k) => { m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 wP;').replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n wP=(modelMatrix*q).xyz; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 wP; float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { vec3 c=floor(wP*${k}.); float a=hh(c); vec3 v=normalize(cameraPosition-wP); float g=fract(a*7.+dot(v,vec3(3.1,5.3,4.7))*3.); totalEmissiveRadiance+=vec3(.9,.95,1.)*smoothstep(.955,1.,a)*smoothstep(.86,1.,g)*1.6; float fr=1.-abs(dot(normalize(vViewPosition),normal)); totalEmissiveRadiance+=vec3(.05,.08,.15)*fr*fr*.55; }`); }; return m; };
    this.snow = sparkle(new MeshStandardMaterial({ color: 0xe6ecf7, roughness: 0.86, metalness: 0, normalMap: T.velvet.normal, normalScale: new Vector2(0.22, 0.22), envMapIntensity: 0.8 }), 150);
    this.pine = new MeshStandardMaterial({ color: 0x12402b, roughness: 0.75, metalness: 0, envMapIntensity: 0.7 });
    this.wood = new MeshStandardMaterial({ color: 0x3a1f12, roughness: 0.7, metalness: 0 });
    this.roof = new MeshStandardMaterial({ color: 0x4a1c16, roughness: 0.6, metalness: 0 });
    this.stone = new MeshStandardMaterial({ color: 0x7a5f50, roughness: 0.85, metalness: 0 });
    this.wall = [0xd9b488, 0xa8402c, 0x2f5f66, 0xc98a3c, 0xcbb9a2].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0, normalMap: T.velvet.normal, normalScale: new Vector2(0.15, 0.15) }));
    this.red = new MeshStandardMaterial({ color: 0xa00f16, roughness: 0.35, metalness: 0, envMapIntensity: 1.2 });
  }

  land() {
    const X0 = -1.545, X1 = 1.545, Z0 = -1.155;
    const g = patch((u, v) => { // 前沿像厚厚的积雪一样圆滚滚地垂下来
      const x = lerp(X0, X1, u), front = 0.25 + 0.035 * Math.sin(x * 5 + 1) + 0.02 * Math.sin(x * 13), q = v * 1.18;
      if (q <= 1) { const z = lerp(Z0, front, q); return [x, ground(x, z) - 0.03 * Math.pow(q, 10), z]; }
      const a = (q - 1) / 0.18 * 1.75, y0 = ground(x, front) - 0.03; return [x, y0 - 0.12 * (1 - Math.cos(Math.min(a, 1.57))) - Math.max(0, a - 1.57) * 0.6, front + 0.085 * Math.sin(Math.min(a, 1.57))];
    }, 120, 84);
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i) * 3); fix(g);
    this.landM = mesh(g, this.snow, this.g);
  }

  /** 一栋小屋。宽 w 深 d 墙高 h 屋脊高 p；返回各材质的零件，局部坐标朝 +z */
  house(o) {
    const { w, d, h, p, col, chimney = 1, tower = 0 } = o, B = { wall: [], wood: [], roof: [], snow: [], stone: [], gold: [], pine: [], red: [] }, win = [], bulbs = [], warm = new Color(0xffb35a);
    const s = new Shape(); s.moveTo(-w / 2, -0.08); s.lineTo(w / 2, -0.08); s.lineTo(w / 2, h); s.lineTo(0, h + p); s.lineTo(-w / 2, h); s.closePath(); B.wall.push(plate(s, d, 0.004, { seg: 1 }));
    const L = Math.hypot(w / 2, p), a = Math.atan2(p, w / 2), ov = 0.045, len = L + ov, D = d + 0.075;
    for (const k of [1, -1]) B.roof.push(at(plate(rrShape(len, 0.018, 0.004), D, 0.003, { seg: 1 }), 0, 0, 0, 0, 0, 0).translate(len / 2, 0.009, 0).applyMatrix4(new Matrix4().makeRotationZ(-a)).applyMatrix4(new Matrix4().makeScale(k, 1, 1)).translate(0, h + p, 0));
    // 屋顶积雪：厚、边缘圆，檐口处略微鼓出
    const t = 0.036, S = new Shape(), ex = Math.cos(a) * (len + 0.004), ey = Math.sin(a) * (len + 0.004); S.moveTo(-ex, -ey + 0.012); S.lineTo(0, 0.02); S.lineTo(ex, -ey + 0.012); S.quadraticCurveTo(ex + 0.016, -ey + 0.03, ex - 0.004, -ey + t + 0.018); S.quadraticCurveTo(ex * 0.5, -ey * 0.5 + t + 0.034, 0.02, t + 0.016); S.quadraticCurveTo(0, t + 0.026, -0.02, t + 0.016); S.quadraticCurveTo(-ex * 0.5, -ey * 0.5 + t + 0.034, -ex + 0.004, -ey + t + 0.018); S.quadraticCurveTo(-ex - 0.016, -ey + 0.03, -ex, -ey + 0.012);
    B.snow.push(plate(S, D + 0.012, 0.013, { seg: 3, curve: 6, crease: 70 }).translate(0, h + p, 0));
    const zf = d / 2, bar = (x, y, bw, bh, z = zf + 0.003, dep = 0.012) => at(plate(rrShape(bw, bh, 0.002), dep, 0.002, { seg: 1 }), x, y, z);
    // 木构架
    for (const x of [-w / 2 + 0.008, w / 2 - 0.008]) B.wood.push(bar(x, h / 2 - 0.02, 0.018, h + 0.03)); B.wood.push(bar(0, h, w, 0.016), bar(0, 0.012, w, 0.02));
    for (const k of [1, -1]) B.wood.push(at(plate(rrShape(L, 0.015, 0.002), 0.012, 0.002, { seg: 1 }), 0, 0, 0, 0, 0, -k * a).translate(k * w / 4, h + p / 2 - 0.004, zf + 0.003));
    const window = (x, y, ww, wh, z = zf, ry = 0) => {
      const f = [], fr = 0.009; const m = new Matrix4().makeRotationY(ry); const P = (g) => g.translate(x, y, z).applyMatrix4(m);
      f.push(at(plate(rrShape(ww + fr * 2, fr, 0.002), 0.014, 0.002, { seg: 1 }), 0, wh / 2 + fr / 2, 0.004), at(plate(rrShape(ww + fr * 3, fr * 1.2, 0.002), 0.022, 0.002, { seg: 1 }), 0, -wh / 2 - fr / 2, 0.006), at(plate(rrShape(fr, wh, 0.002), 0.014, 0.002, { seg: 1 }), -ww / 2 - fr / 2, 0, 0.004), at(plate(rrShape(fr, wh, 0.002), 0.014, 0.002, { seg: 1 }), ww / 2 + fr / 2, 0, 0.004), at(plate(rrShape(0.0045, wh, 0.001), 0.008, 0.001, { seg: 1 }), 0, 0, 0.004), at(plate(rrShape(ww, 0.0045, 0.001), 0.008, 0.001, { seg: 1 }), 0, wh * 0.08, 0.004));
      B.wood.push(...f.map(P)); B.snow.push(P(at(plate(rrShape(ww + 0.03, 0.013, 0.006), 0.024, 0.005, { seg: 2 }), 0, -wh / 2 + 0.0035, 0.009)));
      win.push({ x, y, z: z + 0.0025, ry, w: ww, h: wh });
    };
    if (tower) { // 教堂：前置钟楼与尖顶
      const tw = w * 0.52, th = h + p + 0.16, tz = zf + tw * 0.36;
      B.wall.push(at(plate(rrShape(tw, tw, 0.008), th + 0.08, 0.005), 0, 0, 0, Math.PI / 2).translate(0, th / 2 - 0.04, tz)); B.wood.push(at(plate(rrShape(tw + 0.022, tw + 0.022, 0.006), 0.018, 0.004), 0, th, tz, Math.PI / 2), at(plate(rrShape(tw + 0.014, tw + 0.014, 0.006), 0.012, 0.003), 0, th * 0.62, tz, Math.PI / 2));
      const sp = lathe([[tw * 0.80, th], [tw * 0.74, th + 0.018], [tw * 0.42, th + 0.12], [tw * 0.16, th + 0.27], [0.006, th + 0.40], [0, th + 0.405]], 8, 20).rotateY(Math.PI / 8); B.snow.push(sp.translate(0, 0, tz));
      B.gold.push(at(lathe([[0, 0], [0.011, 0.008], [0.013, 0.02], [0.006, 0.032], [0.003, 0.06], [0, 0.075]], 10), 0, th + 0.4, tz));
      const zz = tz + tw / 2; window(0, th * 0.80, tw * 0.36, tw * 0.62, zz); window(0, th * 0.42, tw * 0.30, tw * 0.5, zz);
      for (const r of [Math.PI / 2, -Math.PI / 2]) for (const x of [-d * 0.26, d * 0.02, d * 0.28]) window(x * Math.sign(r), h * 0.48, 0.034, h * 0.5, w / 2, r);
      B.wood.push(at(plate(rrShape(tw * 0.42, tw * 0.62, tw * 0.2), 0.014, 0.003), 0, tw * 0.28, zz + 0.002)); 
    } else {
      const two = h > 0.2, dx = o.door ?? -w * 0.2, dh = Math.min(0.115, h * 0.72);
      const ds = new Shape(); ds.moveTo(-0.03, 0); ds.lineTo(0.03, 0); ds.lineTo(0.03, dh - 0.03); ds.absarc(0, dh - 0.03, 0.03, 0, Math.PI); ds.closePath(); B.red.push(at(plate(ds, 0.012, 0.002, { seg: 1 }), dx, 0.0, zf + 0.004)); B.stone.push(bar(dx, 0.004, 0.09, 0.012, zf + 0.018, 0.034));
      const wr = Array.from({ length: 19 }, (_, i) => [Math.cos(i / 18 * TAU) * 0.015, Math.sin(i / 18 * TAU) * 0.015, 0]); B.pine.push(at(tube(wr, 0.0055, 6), dx, dh * 0.62, zf + 0.015)); B.red.push(at(lathe([[0, -0.006], [0.006, 0], [0, 0.006]], 8, 80), dx, dh * 0.62 - 0.015, zf + 0.02)); B.gold.push(at(lathe([[0, -0.003], [0.003, 0], [0, 0.003]], 6, 80), dx + 0.019, dh * 0.42, zf + 0.012));
      window(w * 0.21, h * (two ? 0.27 : 0.46), w * 0.24, Math.min(0.085, h * 0.42)); if (two) { window(-w * 0.22, h * 0.76, w * 0.2, 0.07); window(w * 0.21, h * 0.76, w * 0.2, 0.07); } window(0, h + p * 0.34, w * 0.15, p * 0.33);
      for (const r of [Math.PI / 2, -Math.PI / 2]) for (const x of [-d * 0.24, d * 0.24]) window(x, h * (two ? 0.62 : 0.5), 0.05, 0.062, w / 2, r);
      if (chimney) { const cx = w * 0.24, cy = h + p * 0.52; B.stone.push(at(plate(rrShape(0.048, 0.048, 0.004), 0.16, 0.004), cx, cy + 0.06, -d * 0.18, Math.PI / 2)); B.snow.push(at(lathe([[0.034, 0], [0.038, 0.01], [0.03, 0.024], [0.012, 0.03], [0, 0.031]], 14, 80), cx, cy + 0.138, -d * 0.18)); this.smoke0 = [cx, cy + 0.17, -d * 0.18]; }
      // 檐口彩灯
      for (const k of [1, -1]) for (let i = 0; i < 6; i++) { const q = (i + 0.4) / 6, x = k * Math.cos(a) * len * q, y = h + p - Math.sin(a) * len * q - 0.012; bulbs.push([x, y, D / 2 + 0.008]); }
    }
    return { B, win, bulbs };
  }

  town() {
    const G = this.g, acc = { wood: [], roof: [], snow: [], stone: [], gold: [], pine: [], red: [] }, walls = this.wall.map(() => []), wins = [], eave = [];
    const H = [ // x, z, 朝向°, 宽, 深, 墙高, 脊高, 墙色
      [-1.27, -0.10, 34, 0.30, 0.26, 0.24, 0.15, 1], [-0.86, -0.32, 18, 0.27, 0.24, 0.17, 0.14, 0], [-0.50, 0.02, 8, 0.25, 0.20, 0.145, 0.12, 3], [0.47, 0.00, -10, 0.26, 0.20, 0.15, 0.125, 2], [0.88, -0.34, -14, 0.24, 0.32, 0.20, 0.13, 4, 1], [1.27, -0.06, -34, 0.29, 0.25, 0.23, 0.15, 0],
      [-1.22, -0.76, 40, 0.28, 0.24, 0.20, 0.14, 2], [-0.62, -0.92, 14, 0.27, 0.22, 0.20, 0.15, 1], [0.60, -0.92, -14, 0.28, 0.22, 0.21, 0.15, 3], [1.22, -0.74, -38, 0.28, 0.24, 0.19, 0.14, 1],
    ];
    H.forEach(([x, z, a, w, d, h, p, col, tower], i) => {
      const { B, win, bulbs } = this.house({ w, d, h, p, tower, door: i % 2 ? -w * 0.21 : -w * 0.2 }), m = new Matrix4().makeRotationY(deg(a)).setPosition(x, ground(x, z) - 0.004, z);
      for (const k in B) for (const g of B[k]) { g.applyMatrix4(m); (k === 'wall' ? walls[col] : acc[k]).push(clean(g)); }
      win.forEach((q, j) => { const mm = m.clone().multiply(new Matrix4().makeRotationY(q.ry)).multiply(new Matrix4().makeTranslation(q.x, q.y, q.z)); wins.push({ m: mm, w: q.w, h: q.h, house: i, j, front: q.ry === 0 }); });
      for (const b of bulbs) eave.push({ p: new Vector3(...b).applyMatrix4(m), house: i });
    });
    this.H = H;
    // 小松树
    const spots = [[-1.42, 0.12, 0.8], [-1.05, 0.13, 1.0], [-0.74, 0.08, 0.72], [-0.24, 0.13, 0.62], [0.22, 0.14, 0.7], [0.74, 0.09, 0.95], [1.02, 0.12, 0.7], [1.44, 0.14, 0.95], [-1.05, -0.52, 1.1], [1.08, -0.5, 1.15], [-1.42, -0.46, 1.15], [1.43, -0.44, 1.1], [-0.92, -1.03, 1.3], [0.92, -1.03, 1.25], [-0.3, -1.04, 1.15], [0.28, -1.05, 1.1], [-1.42, -1.03, 1.2], [1.42, -1.02, 1.3], [-0.68, -0.5, 0.8], [0.66, -0.52, 0.8]];
    const ruf = (t, y) => 1 + 0.07 * Math.sin(t * 7 + y * 60) + 0.05 * Math.sin(t * 11 + 2), gr = [], sn = [];
    for (let k = 0; k < 4; k++) { const y = 0.035 + k * 0.047, r = 0.075 - k * 0.0165; gr.push(at(lathe([[r * 0.35, -0.004], [r, -0.012], [r * 0.86, 0.006], [r * 0.30, 0.055], [0, 0.066]], 20, 60, ruf), 0, y, 0)); sn.push(at(lathe([[r * 0.98, 0.0005], [r * 0.90, 0.014], [r * 0.55, 0.040], [r * 0.2, 0.066], [0, 0.074]], 20, 80, ruf), 0, y, 0)); }
    gr.push(lathe([[0.010, -0.05], [0.010, 0.05]], 8)); const im = [new InstancedMesh(merge(gr), this.pine, spots.length), new InstancedMesh(merge(sn), this.snow, spots.length)], o = this.o;
    spots.forEach(([x, z, s], i) => { o.position.set(x, ground(x, z), z); o.rotation.set(0, i * 2.1, 0); o.scale.set(s * 1.05, s * 1.25, s * 1.05); o.updateMatrix(); im.forEach((q) => q.setMatrixAt(i, o.matrix)); }); im.forEach((q) => { q.castShadow = q.receiveShadow = true; q.frustumCulled = false; G.add(q); });
    // 路灯
    const lamps = [[-0.98, 0.17], [-0.36, 0.18], [0.33, 0.18], [0.64, 0.17], [1.12, 0.17], [-0.68, -0.14], [0.68, -0.16]], lp = lathe([[0.016, -0.02], [0.016, 0.008], [0.008, 0.014], [0.0055, 0.03], [0.0045, 0.13], [0.009, 0.135], [0.011, 0.142], [0.004, 0.146]], 10), lh = lathe([[0.013, 0.176], [0.017, 0.180], [0.010, 0.190], [0.003, 0.196], [0, 0.202]], 8, 20);
    const li = new InstancedMesh(merge([lp, lh, ...[0, 1, 2, 3].map((k) => at(lathe([[0.0012, 0.142], [0.0012, 0.178]], 4), Math.cos(k * TAU / 4) * 0.0105, 0, Math.sin(k * TAU / 4) * 0.0105))]), this.M.dark, lamps.length); lamps.forEach(([x, z], i) => { o.position.set(x, ground(x, z), z); o.rotation.set(0, 0, 0); o.scale.setScalar(1.05); o.updateMatrix(); li.setMatrixAt(i, o.matrix); }); li.frustumCulled = false; li.castShadow = true; G.add(li);
    for (const k in acc) if (acc[k].length) { const g = merge(acc[k]); mesh(g, { wood: this.wood, roof: this.roof, snow: this.snow, stone: this.stone, gold: this.M.gold, pine: this.pine, red: this.red }[k], G); }
    walls.forEach((l, i) => l.length && mesh(merge(l), this.wall[i], G));

    // 窗：未亮时映着夜色，亮起时是暖黄的屋内，带窗帘与下亮上暗的层次
    const wg = new PlaneGeometry(1, 1), n = wins.length; this.wOn = new InstancedBufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage); wg.setAttribute('on', this.wOn); wg.setAttribute('sd', new InstancedBufferAttribute(new Float32Array(wins.map((_, i) => (i * 0.618) % 1)), 1));
    const wm = new ShaderMaterial({ vertexShader: 'attribute float on,sd; varying float vo,vs; varying vec2 u; void main(){ u=uv; vo=on; vs=sd; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float vo,vs; varying vec2 u; void main(){ float cu=smoothstep(.30,.42,abs(u.x-.5)+.10*(u.y-.5)); vec3 lit=mix(vec3(1.,.50,.15),vec3(1.,.74,.36),smoothstep(1.,.1,u.y))*(2.3+1.2*vs); lit*=.62*mix(1.,.55,cu)*(.8+.2*smoothstep(.0,.3,u.y)); vec3 off=vec3(.012,.020,.040)+vec3(.02,.035,.07)*u.y; gl_FragColor=vec4(mix(off,lit,vo),1.); gl_FragColor.rgb/=1.+max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)); }' });
    const wi = new InstancedMesh(wg, wm, n); wins.forEach((q, i) => { wi.setMatrixAt(i, q.m.clone().scale(new Vector3(q.w, q.h, 1))); }); wi.frustumCulled = false; G.add(wi); this.wins = wins;
    // 亮灯顺序：镜头经过哪里，哪里先亮。每拍一户，前排先，后排随后
    const order = [2, 0, 1, 3, 4, 5, 7, 6, 8, 9]; this.hT = H.map((_, i) => CUE.town + order.indexOf(i) * CUE.beat);
    wins.forEach((q) => { q.t = this.hT[q.house] + q.j * 0.07; });
    // 窗光洒在雪地上 + 窗口光晕
    const hl = []; wins.forEach((q, i) => { if (!q.front) return; const v = new Vector3(0, 0, 0.012).applyMatrix4(q.m); hl.push({ p: v.toArray(), c: new Color(1, 0.55, 0.2).multiplyScalar(0.55), s: 0.8 + q.h * 5, w: i }); }); this.winH = halos(hl, 0.22); this.winL = hl; G.add(this.winH);
    const pg = new PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2), pl = []; H.forEach(([x, z, a, w, d], i) => { const g = pg.clone(), p = g.attributes.position, A = deg(a), dd = d / 2 + 0.10; for (let k = 0; k < p.count; k++) { const lx = p.getX(k) * w * 1.5, lz = p.getZ(k) * 0.26 + dd, X = x + Math.cos(A) * lx + Math.sin(A) * lz, Z = z - Math.sin(A) * lx + Math.cos(A) * lz; p.setXYZ(k, X, ground(X, Math.min(Z, 0.24)) + 0.006, Math.min(Z, 0.26)); } const on = new Float32Array(p.count).fill(i); g.setAttribute('id', new Float32BufferAttribute(on, 1)); pl.push(g); });
    this.pools = pl.map((g) => { const m = new Mesh(g, new ShaderMaterial({ ...SCREEN, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float k; void main(){ float a=exp(-dot(u,u)*2.6)*smoothstep(1.,.6,max(abs(u.x),abs(u.y))); gl_FragColor=vec4(vec3(1.,.50,.18)*a*k*.62,1.); }' })); m.renderOrder = 3; G.add(m); return m; });
    // 路灯与檐灯
    const small = []; lamps.forEach(([x, z], i) => small.push({ p: [x, ground(x, z) + 0.168, z], c: new Color(0xffb04e), s: 1.7, t: CUE.town - 0.5 + i * 0.12, r: 0.0085 })); eave.forEach((e, i) => small.push({ p: e.p.toArray(), c: BULB[i % BULB.length], s: 0.32, t: this.hT[e.house] + 0.25 + (i % 12) * 0.03, r: 0.0042 }));
    this.small = small; this.smallI = this.bulbs(small); this.smallH = halos(small, 0.16); G.add(this.smallH);
  }
  bulbs(list) { const im = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial(), list.length), o = this.o, c = new Color(0.02, 0.02, 0.02); list.forEach((l, i) => { o.position.set(...l.p); o.rotation.set(0, 0, 0); o.scale.setScalar(l.r); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c); }); im.frustumCulled = false; this.g.add(im); return im; }

  tree(M, T) {
    const G = (this.tg = new Group()); G.position.set(TREE.x, 0, TREE.z); this.g.add(G); const B = T.baker, art = B.tex(boughArt(512, 1024), { wrap: ClampToEdgeWrapping });
    const t = B.bake(512, 1024, `uniform sampler2D uA; uniform vec3 ca,cb,cc;
      void surf(vec2 uv,out vec3 a,out vec3 r,out float h){ vec2 q=texture(uA,uv).rg; float w=smoothstep(.25,.75,q.r), n=fbm(uv*vec2(6.,14.),vec2(64.)); float e=abs(uv.x-.5)*2.;
        vec3 en=mix(ca,cb,clamp(uv.y*.75+e*.35+(n-.5)*.4,0.,1.)); en*=.80+.40*q.g+.25*(n-.5); float fr=smoothstep(.62,1.02,uv.y*.70+e*.42+(n-.5)*.22); en=mix(en,cc,fr*.92); float ed=smoothstep(.0,.35,q.r)*(1.-w); en*=1.-.5*ed;
        a=mix(en,vec3(.93,.70,.36),w); r=vec3(1.,mix(mix(.17+.08*n,.42,fr),.32,w),w); h=w*3.2-q.g*.4*(1.-w)+n*(1.-w); }`, { uA: art, ca: lin(0x06301f), cb: lin(0x0f7a4c), cc: lin(0xdfeef2) }, { bump: 0.6, wrap: ClampToEdgeWrapping });
    this.bm = new MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, normalMap: t.normal, roughness: 1, metalness: 1, normalScale: new Vector2(0.6, 0.6), emissiveMap: t.map, emissive: 0xffc98a, emissiveIntensity: 0, envMapIntensity: 1.15 });
    const L = (this.leaves = []), R = this.r; for (let i = 0; i < TIERS; i++) { const q = tier(i); for (let j = 0; j < q.n; j++) L.push({ ...q, i, j, a: (j / q.n) * TAU + i * 1.9, wx: ((TAU * q.L * 0.9) / q.n) * 1.05, d: R() }); }
    const im = (this.lm = new InstancedMesh(boughGeo(), this.bm, L.length)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; G.add(im);
    // 立柱：绞花铜柱，每层一只托环
    const col = [lathe([[0.075, 1.0], [0.072, 1.72], [0.095, 1.74], [0.098, 1.76], [0.07, 1.79], [0.052, 1.86], [0.044, 2.4], [0.018, 3.6], [0.011, 3.95], [0.008, 4.02]], 28, 34, (t, y) => 1 + 0.10 * Math.sin(t * 6 + y * 26))]; for (let i = 0; i < TIERS; i++) { const q = tier(i); col.push(at(lathe([[q.r * 0.8, -0.018], [q.r * 1.25, -0.014], [q.r * 1.35, 0], [q.r * 1.25, 0.014], [q.r * 0.8, 0.018]], 24), 0, q.y, 0)); } mesh(merge(col), M.gold, G);
    // 挂饰：玻璃彩球与金铃
    const ball = merge([new SphereGeometry(1, 22, 16), at(lathe([[0.30, 0.93], [0.31, 1.06], [0.26, 1.12], [0, 1.13]], 12), 0, 0, 0)]); const bl = (this.balls = []); L.forEach((l, k) => { if (l.i < TIERS - 1 && (k * 7) % 5 < 2) bl.push({ l: k, v: 0.80, r: lerp(0.052, 0.026, l.t), c: k % 3 }); });
    this.ballM = new InstancedMesh(ball, new MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.92, envMapIntensity: 1.5 }), bl.length); bl.forEach((b, i) => this.ballM.setColorAt(i, new Color([0xc3121c, 0xe9b04a, 0xb80f2a][b.c]))); this.ballM.castShadow = true; this.ballM.frustumCulled = false; G.add(this.ballM);
    // 灯：枝尖与枝中
    const bs = []; L.forEach((l, k) => { bs.push({ l: k, v: 0.985, dy: 0.02 }); if ((l.j + l.i) % 2 === 0 && l.i < TIERS - 1) bs.push({ l: k, v: 0.55, dy: 0.03 }); });
    bs.forEach((b, i) => { const l = L[b.l]; b.p = [0, 0, 0]; b.c = BULB[(i * 5 + l.i) % BULB.length]; b.r = lerp(0.0125, 0.0085, l.t); b.s = lerp(1.2, 0.9, l.t); }); this.tb = bs;
    this.tbI = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial(), bs.length); bs.forEach((_, i) => this.tbI.setColorAt(i, new Color(0, 0, 0))); this.tbI.frustumCulled = false; G.add(this.tbI); this.tbH = halos(bs, 0.20); G.add(this.tbH);
    // 每盏灯的点亮时刻：雪橇飞过它所在高度与方位的那一刻
    const S = []; for (let k = 0; k <= 700; k++) { const t = lerp(CUE.sleigh, CUE.star, k / 700), p = flight(flightU(t)); S.push([t, p.x - TREE.x, p.y, p.z - TREE.z]); } this.path = S;
  }
  leafM(l, open, grow) { const o = this.o; o.position.set(Math.sin(l.a) * l.r, l.y, Math.cos(l.a) * l.r); o.rotation.set(0, 0, 0); o.rotateY(l.a); o.rotateX(lerp(-1.42, 0, open)); o.scale.set(l.wx * lerp(0.42, 1, clamp(open)), l.L, l.L * lerp(0.72, 1, clamp(open))); o.updateMatrix(); return o.matrix; }

  starTop(M) {
    const G = (this.sg = new Group()); this.tg.add(G); G.position.set(0, 4.15, 0);
    const P = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * TAU / 10, r = i % 2 ? 0.082 : 0.205; P.push([Math.cos(a) * r, Math.sin(a) * r]); } const pos = []; for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const a = P[i], b = P[(i + 1) % 10], t = [[0, 0, s * 0.092], [a[0], a[1], 0], [b[0], b[1], 0]]; if (s < 0) t.reverse(); t.forEach((p) => pos.push(...p)); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('uv', new Float32BufferAttribute(pos.filter((_, i) => i % 3 < 2), 2));
    this.starM = new MeshStandardMaterial({ color: 0xffd084, metalness: 0.72, roughness: 0.26, envMapIntensity: 2.3, emissive: 0xffa83a, emissiveIntensity: 0, flatShading: true }); mesh(g, this.starM, G); mesh(at(lathe([[0.02, -0.26], [0.026, -0.2], [0.018, -0.16], [0.01, -0.09]], 14), 0, 0, 0), M.gold, G);
    this.rayM = new ShaderMaterial({ ...SCREEN, uniforms: { k: { value: 0 }, t: { value: 0 }, s: { value: 1 } }, vertexShader: 'varying vec2 u; uniform float s; void main(){ u=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xyz+=normalize(-c.xyz)*.12; c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }',
      fragmentShader: `varying vec2 u; uniform float k,t; float sp(vec2 p,float w,float l){ return pow(max(0.,1.-abs(p.y)/(w*(1.-min(1.,abs(p.x)/l))+1e-4)),3.2)*step(abs(p.x),l)*pow(max(0.,1.-abs(p.x)/l),2.2); }
        void main(){ float d=length(u); float a=.55*exp(-d*d*26.)+.13*exp(-d*3.6)*smoothstep(1.,.4,d); float w=.93+.07*sin(t*1.7); a+=.70*sp(u,.015,.80*w)+.70*sp(u.yx,.015,.86*w); vec2 q=mat2(.7071,.7071,-.7071,.7071)*u; a+=.28*sp(q,.012,.46)+.28*sp(q.yx,.012,.46); float an=atan(u.y,u.x); a+=.05*exp(-d*3.)*(.5+.5*sin(an*22.+t*.4)*sin(an*13.-t*.3))*smoothstep(1.,.3,d); vec3 c=vec3(1.,.74,.40)*a*k; gl_FragColor=vec4(c/(1.+max(c.r,0.)*.9),1.); }` });
    const r = new Mesh(new PlaneGeometry(2, 2), this.rayM); r.frustumCulled = false; r.renderOrder = 9; G.add(r);
    this.starL = new PointLight(0xffc06a, 0, 6, 1.5); this.starL.position.set(0, 4.2, 0.5); this.tg.add(this.starL);
    this.townL = new PointLight(0xffa24e, 0, 1.7, 1.3); this.townL.position.set(0, 1.98, 0.42); this.g.add(this.townL);
  }

  sleigh(M) {
    // 鎏金小鹿：全身由变径管塑成，跃起的姿态。朝 +x
    const T = (p, r, f, s = 9) => tube(p.map((q) => [q[0], q[1], q[2] || 0]), r, s, f), cur = (P, n = 14) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), f = t - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)]; out.push([0, 1, 2].map((j) => { const [A, B, C, D] = [a, b, c, d].map((q) => q[j] || 0); return 0.5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f * f * f); })); } return out; };
    const deer = []; deer.push(T(cur([[-0.36, 0.05], [-0.26, 0.08], [-0.05, 0.03], [0.16, 0.06], [0.30, 0.14]], 18), 0.105, (t) => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.06)), 0.5) * (1 - 0.10 * Math.sin(t * 7)), 14));
    deer.push(T(cur([[0.20, 0.09], [0.31, 0.22], [0.37, 0.36], [0.42, 0.42]], 12), 0.072, (t) => lerp(1.15, 0.62, t), 12), T(cur([[0.36, 0.43], [0.43, 0.445], [0.52, 0.40], [0.60, 0.355]], 12), 0.052, (t) => (t > 0.97 ? 0.3 : lerp(1, 0.52, t)) * (t < 0.05 ? 0.5 : 1), 12));
    for (const z of [0.045, -0.045]) { deer.push(T(cur([[0.24, 0.02, z], [0.38, -0.02, z], [0.47, -0.10, z], [0.42, -0.20, z]], 12), 0.030, (t) => lerp(1.3, 0.55, t)), T(cur([[-0.28, 0.05, z], [-0.40, -0.04, z], [-0.46, -0.16, z], [-0.62, -0.22, z]], 12), 0.036, (t) => lerp(1.5, 0.45, t))); deer.push(T(cur([[0.38, 0.47, z * 0.6], [0.33, 0.58, z * 1.6], [0.36, 0.70, z * 2.6], [0.45, 0.78, z * 2.9]], 12), 0.0135, (t) => lerp(1, 0.5, t), 7), T(cur([[0.335, 0.60, z * 1.8], [0.42, 0.63, z * 2.2], [0.48, 0.69, z * 2.2]], 6), 0.011, (t) => lerp(1, 0.4, t), 6), T(cur([[0.36, 0.70, z * 2.6], [0.29, 0.78, z * 2.9], [0.30, 0.85, z * 2.9]], 6), 0.010, (t) => lerp(1, 0.4, t), 6), T([[0.36, 0.46, z * 0.7], [0.31, 0.50, z * 1.7]], 0.017, (t) => lerp(1, 0.3, t), 6)); }
    deer.push(T([[-0.36, 0.08], [-0.43, 0.13]], 0.026, (t) => lerp(1, 0.3, t), 6)); const dg = merge(deer);
    // 雪橇：卷头侧板 + 滑橇 + 鼓鼓的红丝绒礼物袋
    const s = new Shape(); s.moveTo(-0.34, 0.30); s.bezierCurveTo(-0.42, 0.10, -0.34, -0.06, -0.18, -0.08); s.lineTo(0.18, -0.08); s.bezierCurveTo(0.34, -0.07, 0.42, 0.04, 0.42, 0.17); s.bezierCurveTo(0.42, 0.27, 0.30, 0.28, 0.29, 0.19); s.bezierCurveTo(0.28, 0.12, 0.20, 0.08, 0.10, 0.08); s.bezierCurveTo(-0.06, 0.09, -0.10, 0.30, -0.24, 0.36); s.bezierCurveTo(-0.28, 0.38, -0.33, 0.35, -0.34, 0.30);
    const sl = [plate(s, 0.03, 0.01).translate(0, 0, 0.15), plate(s, 0.03, 0.01).translate(0, 0, -0.15), at(plate(rrShape(0.46, 0.29, 0.03), 0.03, 0.008), -0.02, -0.06, 0, Math.PI / 2), at(plate(rrShape(0.29, 0.34, 0.03), 0.03, 0.008), -0.31, 0.12, 0, 0, Math.PI / 2, 0)]; for (const z of [0.15, -0.15]) { sl.push(T(cur([[-0.42, -0.19, z], [-0.1, -0.20, z], [0.3, -0.20, z], [0.50, -0.14, z], [0.55, -0.03, z], [0.48, 0.03, z]], 26), 0.016, null, 8)); for (const x of [-0.22, 0.16]) sl.push(T([[x, -0.07, z], [x + 0.02, -0.19, z]], 0.012, null, 6)); }
    const bag = lathe([[0, -0.06], [0.10, -0.055], [0.15, 0.0], [0.155, 0.10], [0.11, 0.22], [0.055, 0.27], [0.075, 0.32], [0.04, 0.335], [0, 0.32]], 22, 60, (t, y) => 1 + 0.05 * Math.sin(t * 5 + y * 9) + 0.03 * Math.sin(t * 9));
    this.team = new Group(); this.g.add(this.team); this.parts = []; const gm = M.gold.clone(); gm.emissive = new Color(0x8a5420); gm.emissiveIntensity = 1.25; this.teamM = gm; gm.roughness = 0.55;
    const add = (g, m, lag, sc) => { const G = new Group(); mesh(g, m, G); G.scale.setScalar(sc); this.team.add(G); this.parts.push({ G, lag }); return G; };
    add(dg, gm, 0, 0.17); add(dg, gm, 0.030, 0.17); const c = add(merge(sl), gm, 0.066, 0.185); mesh(at(bag, -0.10, 0.03, 0), this.red, c);
  }

  trail() { // 雪橇身后的星尘：每粒的诞生时刻与漂落都是闭式的
    const N = 1500, r = rng(5), p = [], a = []; for (let i = 0; i < N; i++) { const t = lerp(CUE.sleigh, CUE.star, Math.pow(i / N, 0.9)) + r() * 0.05, q = flight(Math.max(0, flightU(t) - 0.082)), j = () => (r() + r() - 1); p.push(q.x + j() * 0.045, q.y + j() * 0.04 - 0.01, q.z + j() * 0.045); a.push(t, r(), j(), j()); }
    for (let i = 0; i < 1300; i++) { const t = lerp(CUE.encore, CUE.encoreEnd, i / 1300) + r() * 0.05, q = encore(encU(t) - 0.098), j = () => (r() + r() - 1); p.push(q.x + j() * 0.10, q.y + j() * 0.09 - 0.03, q.z + j() * 0.10); a.push(t, r(), j(), j()); }
    // 星亮时洒向整个画面的金粉
    const n2 = 1100; for (let i = 0; i < n2; i++) { p.push(TREE.x, 4.15, TREE.z); a.push(-(CUE.star + r() * 0.25), r(), r() * TAU, r() * 2 - 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('a', new Float32BufferAttribute(a, 4));
    this.trM = new ShaderMaterial({ ...SCREEN, uniforms: { t: { value: 0 }, px: { value: 1000 } },
      vertexShader: `attribute vec4 a; uniform float t,px; varying float k; void main(){ vec3 p=position; float s; if(a.x>0.){ float q=t-a.x,L=1.6+2.2*a.y; p+=vec3(a.z,-.10-.05*a.y,a.w)*vec3(.10,1.,.10)*(1.-exp(-q*1.1)); p.x+=.02*sin(q*2.+a.y*40.); k=q<0.||q>L?0.:exp(-q*1.15)*(1.-q/L)*(.55+.45*sin(t*(9.+a.y*9.)+a.y*90.))*2.4+(q<.12&&q>=0.?1.2:0.); s=.010+.017*a.y*a.y; if(a.x>30.){ s*=2.5; k=q<0.||q>L+1.?0.:exp(-q*.62)*(1.-q/(L+1.))*(.62+.38*sin(t*(7.+a.y*9.)+a.y*90.))*3.; } }
          else { float q=t+a.x,L=4.5+5.*a.y; float ph=a.z,z=a.w,rr=sqrt(1.-z*z); vec3 d=vec3(cos(ph)*rr,z*.8+.15,sin(ph)*rr); float R=(.5+3.0*fract(a.y*7.3))*(1.-exp(-q*1.5)); p+=d*R; p.y-=.055*q*q*.35+.05*q; p.x+=.05*sin(q+a.y*50.); k=q<0.||q>L?0.:smoothstep(.05,.9,q)*pow(1.-q/L,1.3)*(.45+.55*sin(t*(4.+a.y*7.)+a.y*80.))*1.5; s=.012+.022*fract(a.y*13.7); }
          k=max(k,0.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=k>0.?clamp(px*projectionMatrix[1][1]*.5*s*1.9/-m.z,1.5,64.):0.; }`,
      fragmentShader: 'varying float k; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=length(q); float a=pow(max(0.,1.-d),2.4)*1.3+.5*max(0.,1.-abs(q.x)*9.)*max(0.,1.-abs(q.y))+.5*max(0.,1.-abs(q.y)*9.)*max(0.,1.-abs(q.x)); vec3 c=vec3(1.,.70,.34)*a*k; gl_FragColor=vec4(c/(1.+c.r*.7),1.); }' });
    const m = new Points(g, this.trM); m.frustumCulled = false; m.renderOrder = 8; this.g.add(m);
  }

  update(t, pxH) {
    const o = this.o, M4 = new Matrix4(), v = new Vector3(), col = new Color();
    // 小镇像立体书一样随开盖弹起
    const up = Math.max(0.02, spring(t - CUE.lid - 0.22, 4.6, 0.62)); this.g.scale.y = up; this.g.position.y = 1.5 * (1 - up); this.g.visible = t > CUE.crack - 0.1;
    // 树：先收拢着自雪中升起，再自下而上逐层撑开
    const rise = spring(t - CUE.rise, 2.7, 0.86); this.tg.position.y = lerp(-2.35, 0, rise); this.tg.visible = t > CUE.rise - 0.05; this.tg.rotation.y = 0.35 * (1 - smoother(t, CUE.rise, CUE.town)) + (t - CUE.star) * 0.012;
    const op = this.leaves.map((l) => spring(t - CUE.unfold - l.i * CUE.beat * 0.42 - l.d * 0.13, 5.2, 0.52)), Ms = [];
    this.leaves.forEach((l, i) => { const m = this.leafM(l, op[i]); this.lm.setMatrixAt(i, m); Ms.push(m.clone()); }); this.lm.instanceMatrix.needsUpdate = true;
    const prof = (b) => 0.13 * Math.sin(Math.PI * b * 0.9) - 0.50 * Math.pow(b, 1.5) + 0.17 * Math.pow(smooth(b, 0.62, 1), 1.5), glow = smooth(t, CUE.star, CUE.star + 0.6);
    this.balls.forEach((b, i) => { v.set(0, prof(b.v), b.v).applyMatrix4(Ms[b.l]); const k = b.r * smooth(op[b.l], 0.35, 0.95), sw = 0.12 * Math.sin(t * 2.1 + i) + 0.5 * (1 - clamp(op[b.l])); o.position.set(v.x, v.y - k * 1.35, v.z); o.rotation.set(sw, i, sw * 0.6); o.scale.setScalar(Math.max(k, 1e-4)); o.updateMatrix(); this.ballM.setMatrixAt(i, o.matrix); }); this.ballM.instanceMatrix.needsUpdate = true;
    const hp = this.tbH.geometry.attributes, wave = (y) => CUE.star + (4.15 - y) * 0.16; let lit = 0;
    this.tb.forEach((b, i) => { v.set(0, prof(b.v) + b.dy, b.v).applyMatrix4(Ms[b.l]); hp.position.setXYZ(i, v.x, v.y, v.z);
      if (b.t === undefined) { let best = 1e9; const l = this.leaves[b.l], q = new Vector3(0, prof(b.v) + b.dy, b.v).applyMatrix4(this.leafM(l, 1)); for (const s of this.path) { const d = (s[1] - q.x) ** 2 + 5 * (s[2] - q.y - 0.05) ** 2 + (s[3] - q.z) ** 2; if (d < best) { best = d; b.t = s[0] + 0.05; } } b.y = q.y; }
      const q = t - b.t, w = t - wave(b.y), on = q < 0 ? 0 : (1 - Math.exp(-q * 14)) * (1 + 1.8 * Math.exp(-q * 3.2)) * (0.80 + 0.20 * Math.sin(t * 1.9 + i * 2.4)) + (w > 0 ? 1.7 * Math.exp(-w * 2.6) : 0); lit += on;
      o.position.copy(v); o.rotation.set(0, 0, 0); o.scale.setScalar(b.r * smooth(op[b.l], 0.5, 1) + 1e-5); o.updateMatrix(); this.tbI.setMatrixAt(i, o.matrix); col.copy(b.c).multiplyScalar(0.24 + 2.4 * on); col.r += 0.02; this.tbI.setColorAt(i, bright(col)); hp.on.setX(i, on * 0.40); });
    this.tbI.instanceMatrix.needsUpdate = this.tbI.instanceColor.needsUpdate = hp.position.needsUpdate = hp.on.needsUpdate = true; this.bm.emissiveIntensity = 0.10 * clamp(lit / this.tb.length) + 0.10 * glow;
    // 小镇的灯
    this.wins.forEach((w, i) => { const q = t - w.t; w.on = q < 0 ? 0 : (1 - Math.exp(-q * 9)) * (1 + 0.7 * Math.exp(-q * 2.6)) * (0.95 + 0.05 * Math.sin(t * 5 + i * 3)); this.wOn.setX(i, w.on); }); this.wOn.needsUpdate = true;
    const wo = this.winH.geometry.attributes.on; this.winL.forEach((l, i) => wo.setX(i, this.wins[l.w].on)); wo.needsUpdate = true; this.pools.forEach((p, i) => { const q = t - this.hT[i]; p.material.uniforms.k.value = q < 0 ? 0 : 1 - Math.exp(-q * 5); });
    const so = this.smallH.geometry.attributes.on; this.small.forEach((l, i) => { const q = t - l.t, on = q < 0 ? 0 : (1 - Math.exp(-q * 9)) * (0.85 + 0.15 * Math.sin(t * 2.3 + i * 1.7)); so.setX(i, on * 0.5); this.smallI.setColorAt(i, bright(col.copy(l.c).multiplyScalar(0.24 + 2.6 * on))); }); so.needsUpdate = this.smallI.instanceColor.needsUpdate = true;
    this.townL.intensity = 1.5 * smooth(t, CUE.town - 0.3, CUE.town + 3.5);
    // 雪橇
    const vis = t > CUE.sleigh - 0.05 && t < CUE.star + 0.02, ec = t > CUE.encore && t < CUE.encoreEnd + 0.4; this.team.visible = vis || ec; this.teamM.emissiveIntensity = ec ? 2.0 : 1.25;
    if (ec) for (const p of this.parts) { const u = encU(t) - p.lag * 1.12, uu = clamp(u, 0.0005, 0.99), a = encore(uu), b = encore(uu + 0.006); p.G.position.copy(a); b.sub(a).normalize(); p.G.rotation.set(0, Math.atan2(-b.z, b.x), 0); p.G.rotateZ(clamp(Math.asin(clamp(b.y, -1, 1)), -0.3, 0.42) + 0.09 * Math.sin(t * 8 - p.lag * 130)); p.G.rotateX(-0.16); p.G.scale.setScalar((p.lag > 0.04 ? 0.74 : 0.66) * Math.max(1e-4, smooth(u, 0, 0.03) * (1 - smooth(u, 0.9, 0.99)))); }
    if (vis) for (const p of this.parts) { const u = flightU(t) - p.lag, uu = Math.max(u, 0.0005), a = flight(uu), b = flight(uu + 0.004); p.G.position.copy(a); b.sub(a).normalize(); p.G.rotation.set(0, Math.atan2(-b.z, b.x), 0); p.G.rotateZ(Math.min(0.42, Math.asin(clamp(b.y, -1, 1))) + 0.10 * Math.sin(t * 9 - p.lag * 160)); p.G.rotateX(-0.22); const e = smooth(u, 0.0, 0.03) * (1 - smooth(u, 0.93, 1)); p.G.scale.setScalar((p.lag > 0.04 ? 0.30 : 0.265) * Math.max(e, 1e-4)); }
    this.trM.uniforms.t.value = t; for (const m of [this.trM, this.winH.material, this.smallH.material, this.tbH.material]) m.uniforms.px.value = pxH;
    // 树顶星：燃起时先猛后稳
    const q = t - CUE.star, k = q < 0 ? 0 : (1 - Math.exp(-q * 16)) * (1 + 2.4 * Math.exp(-q * 2.4)), born = smooth(op[op.length - 1], 0.5, 1); this.sg.scale.setScalar(Math.max(1e-4, born * (1 + 0.16 * Math.exp(-Math.max(0, q) * 4) * (q > 0 ? 1 : 0)))); this.sg.rotation.y = 0.5 * Math.sin(t * 0.5) * (1 - glow * 0.6); this.starM.emissiveIntensity = 0.20 + 0.75 * Math.min(k, 1.6); this.rayM.uniforms.k.value = 0.62 * Math.min(k, 1.9); this.rayM.uniforms.t.value = t; this.rayM.uniforms.s.value = 0.85 + 0.55 * Math.min(k, 2.4); this.starL.intensity = 2.4 * Math.min(k, 2); this.lit = clamp(lit / this.tb.length); this.starK = k;
  }
}
/** MeshBasicMaterial 走统一的可逆压缩，这里只需给 HDR 值 */
const bright = (c) => c;
function fix(g) { g.computeVertexNormals(); const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getY(i); if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); } }
