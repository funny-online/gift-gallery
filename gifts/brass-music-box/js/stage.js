// 舞台：环境反射、灯光、桌面、背景虚光、烛台、尘埃
import {
  Scene, Mesh, Group, MeshBasicMaterial, PlaneGeometry, SphereGeometry, PMREMGenerator, Color, BackSide, DoubleSide, SpotLight, PointLight,
  ShaderMaterial, AdditiveBlending, InstancedMesh, Object3D, InstancedBufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, Points, BufferGeometry, Float32BufferAttribute, Vector3, Vector2,
} from 'three';
import { D } from './dims.js';
import { rng, TAU, smooth, lerp, clamp } from './util.js';
import { lathe, at, sweep, rectPlan, merge, tube } from './geo.js';

/** 摄影棚式环境：柔光箱 + 轮廓灯条 + 一圈小灯泡，烘焙成 PMREM */
export function makeEnvironment(renderer) {
  const s = new Scene(), pl = new PlaneGeometry(1, 1), v = new Vector3();
  const card = (x, y, z, w, h, col, k, grad = 0.0) => {
    const m = new Mesh(pl, new ShaderMaterial({
      side: DoubleSide, uniforms: { c: { value: new Color(col).multiplyScalar(k) }, g: { value: grad } },
      vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float g; void main(){ vec2 e=smoothstep(vec2(0.),vec2(.18+g),u)*smoothstep(vec2(0.),vec2(.18+g),1.-u); gl_FragColor=vec4(c*e.x*e.y,1.); }',
      transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    m.position.set(x, y, z); m.scale.set(w, h, 1); m.lookAt(v.set(0, 1.4, 0)); s.add(m);
  };
  const dome = new Mesh(new SphereGeometry(20, 32, 16), new ShaderMaterial({
    side: BackSide, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p; void main(){ float y=p.y; vec3 c=mix(vec3(.055,.028,.014),vec3(.030,.020,.018),smoothstep(-.1,.5,y)); c=mix(c,vec3(.10,.050,.022),smoothstep(.0,-.35,y));
      c+=vec3(.16,.085,.035)*exp(-pow((y-.08)*5.,2.))*(.5+.5*p.z); gl_FragColor=vec4(c,1.); }`,
  }));
  s.add(dome);
  card(-6, 6.5, 5.5, 5, 5, 0xffe8cc, 8.5);
  card(-2.2, 9, -1, 6.5, 4, 0xffdcb4, 2.4, 0.2);
  card(5.5, 2.4, 8, 5.5, 4.5, 0xffcfa0, 1.9, 0.3);
  card(-4.5, 1.6, 9, 2.0, 5, 0xffe2c2, 1.7, 0.2);
  card(7, 3.4, -4.5, 1.1, 6.5, 0xffd2c0, 10);
  card(-7.5, 3, -3.5, 0.8, 6, 0xffd6a6, 6);
  card(1.5, 4.2, -9, 9, 2.0, 0xb87ad0, 0.35, 0.3);
  const r = rng(5), bulb = new SphereGeometry(0.16, 8, 6);
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, m = new Mesh(bulb, new MeshBasicMaterial({ color: new Color(0xffb463).multiplyScalar(16 + r() * 16) }));
    m.position.set(Math.cos(a) * (7 + r() * 3), 0.8 + r() * 6, Math.sin(a) * (7 + r() * 3)); s.add(m);
  }
  const p = new PMREMGenerator(renderer), rt = p.fromScene(s, 0.012, 0.1, 40);
  p.dispose();
  return rt.texture;
}

export class Stage {
  constructor(scene, M, tier) {
    this.g = new Group(); scene.add(this.g); this.scene = scene;
    // 主光：左前上方暖光；轮廓光：右后方；盒内暖光；烛光
    const key = (this.key = new SpotLight(0xffe0bc, 0, 26, 0.36, 0.85, 1.6));
    key.position.set(-5.2, 7.6, 5.6); key.target.position.set(0, 1.1, 0.1);
    key.castShadow = true; key.shadow.mapSize.set(tier.shadow, tier.shadow); key.shadow.camera.near = 4; key.shadow.camera.far = 17; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = tier.shadow / 2048 * 9;
    const rim = (this.rim = new SpotLight(0xffcdb0, 0, 24, 0.5, 0.9, 1.6)); rim.position.set(5.4, 4.6, -5.4); rim.target.position.set(0, 1.6, 0);
    const back = (this.back = new SpotLight(0xffc98f, 0, 24, 0.5, 0.9, 1.6)); back.position.set(-5.6, 3.8, -4.6); back.target.position.set(0, 1.4, 0);
    const inner = (this.inner = new PointLight(0xffcb8c, 0, 2.05, 1.4)); inner.position.set(0, 2.12, 0.18);
    const candle = (this.candleL = new PointLight(0xff9a50, 0, 7, 1.8)); candle.position.set(-2.95, 0.74, -1.73);
    const win = (this.win = new PointLight(0xffc27a, 0, 1.7, 1.2)); win.position.set(0, 1.42, 1.2);
    this.g.add(win, key, key.target, rim, rim.target, back, back.target, inner, candle);

    this.table(M); this.backdrop(); this.contact(); this.candle(M); this.dust(tier);
  }

  table(M) {
    // 实木厚板，边缘带倒圆；纹理每 6 单位重复一次
    const top = sweep(rectPlan(9, 7.6, 0.35, 8), [[-0.09, 0], [-0.05, -0.006], [-0.02, -0.03], [0, -0.075], [0, -0.42], [-0.05, -0.5]], 50);
    const face = new PlaneGeometry(17.82, 15.02, 1, 1).rotateX(-Math.PI / 2);
    const u = face.attributes.uv, p = face.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 6 + 0.31, p.getZ(i) / 6 + 0.535);
    const u2 = top.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) / 6, u2.getY(i) / 6);
    const m = new Mesh(merge([top, face]), M.wood); m.receiveShadow = true; m.position.z = 3.5; this.g.add(m);
  }

  backdrop() {
    const m = new Mesh(new PlaneGeometry(60, 34), (this.bg = new ShaderMaterial({
      depthWrite: false, uniforms: { k: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u; uniform float k; void main(){ vec2 p=(u-.5)*vec2(60.,34.); float d=length((p-vec2(-3.5,1.5))*vec2(.72,1.)); float e=length((p-vec2(9.,3.))*vec2(.8,1.));
        vec3 c=vec3(.0100,.0068,.0056)+vec3(.115,.060,.028)*exp(-d*d*.016)+vec3(.066,.034,.021)*exp(-e*e*.026); gl_FragColor=vec4(c*k,1.); }`,
    })));
    m.position.set(0, 2, -13); this.g.add(m);
    // 远处小灯串的虚焦光斑
    const N = 26, r = rng(23), g = new PlaneGeometry(1, 1), o = new Object3D();
    this.bokehM = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { k: { value: 1 }, t: { value: 0 } },
      vertexShader: 'attribute vec4 c; varying vec4 vc; varying vec2 u; void main(){u=uv*2.-1.; vc=c; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec4 vc; varying vec2 u; uniform float k,t; void main(){ float d=length(u); float a=(1.-smoothstep(mix(.60,.86,vc.a),1.,d))*(.78+.22*smoothstep(.3,.85,d)); float tw=.82+.18*sin(t*(.4+vc.a)+vc.a*40.); gl_FragColor=vec4(vc.rgb*a*k*tw,1.); }`,
    });
    const im = new InstancedMesh(g, this.bokehM, N), c = new Float32Array(N * 4), col = new Color();
    for (let i = 0; i < N; i++) {
      // 两串从画外垂下来的小灯，近大远小、由亮到暗，读得出是同一条线
      const row = i < 15 ? 0 : 1, n = row ? 11 : 15, t = (row ? i - 15 : i) / (n - 1), x = row ? lerp(12.5, 1.5, t) : lerp(-11.5, 4.5, t);
      const y = row ? 5.4 - 3.0 * Math.sin(t * Math.PI * 0.82) + t * 0.9 : 5.2 - 3.0 * Math.sin(Math.PI * Math.pow(t, 0.85)) + (r() - 0.5) * 0.35, near = row ? 1 - t : Math.abs(t - 0.35) * 1.2;
      o.position.set(x, y, -11 + r()); o.scale.setScalar(0.26 + 0.62 * Math.pow(near, 1.3) + r() * 0.16); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      col.set([0xff9a42, 0xffb561, 0xff7d3a, 0xffd094][(r() * 4) | 0]).multiplyScalar(0.10 + 0.34 * clamp(1 - near) * (0.3 + 0.7 * r()));
      c.set([col.r, col.g, col.b, r()], i * 4);
    }
    g.setAttribute('c', new InstancedBufferAttribute(c, 4)); im.frustumCulled = false; this.g.add(im);
  }

  /** 解析式接触阴影：环境光在盒底的遮蔽 */
  contact() {
    const m = new Mesh(new PlaneGeometry(9, 8).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      vertexShader: 'varying vec2 p; void main(){p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p; float b(vec2 q,vec2 h,float r){ vec2 d=abs(q)-h+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
        void main(){ float d=b(p,vec2(${(D.W / 2 + 0.1).toFixed(3)},${(D.D / 2 + 0.1).toFixed(3)}),.3); float a=.58*exp(-max(d,0.)*2.1)+.30*exp(-max(d,0.)*9.); a*=1.-smoothstep(1.2,2.6,max(d,0.)); gl_FragColor=vec4(.012,.005,.002,clamp(a,0.,.9)); }`,
    }));
    m.position.y = 0.004; m.renderOrder = 1; this.g.add(m);
  }

  candle(M) {
    const g = new Group(); g.position.set(-2.95, 0, -1.75);
    const holder = lathe([[0, 0], [0.5, 0], [0.52, 0.02], [0.52, 0.05], [0.47, 0.075], [0.4, 0.08], [0.38, 0.1], [0.38, 0.13], [0.35, 0.15], [0, 0.15]], 40);
    const h = new Mesh(holder, M.brass); h.castShadow = h.receiveShadow = true;
    const wax = new Mesh(lathe([[0, 0.15], [0.27, 0.15], [0.275, 0.2], [0.27, 0.66], [0.255, 0.69], [0.225, 0.685], [0.12, 0.655], [0, 0.65]], 36, 50), new MeshPhysicalMaterial({ color: 0xe9cda6, roughness: 0.55, emissive: 0xff7a2a, emissiveIntensity: 0.32 }));
    wax.material.onBeforeCompile = (s) => { // 烛芯附近透光更强
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vH; void main() { vH=position.y;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vH; void main() {').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=.25+1.5*smoothstep(.25,.72,vH)*smoothstep(.25,.72,vH);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse=reflectedLight.directDiffuse/(1.+reflectedLight.directDiffuse*1.1); // 火苗贴着蜡面，压住近距离过曝'); };
    this.wax = wax.material;
    const wick = new Mesh(tube([[0, 0.64, 0], [0.003, 0.7, 0], [0.014, 0.76, 0]], 0.012, 6), M.dark);
    const glass = new Mesh(lathe([[0.33, 0.15], [0.345, 0.2], [0.362, 0.6], [0.372, 1.1], [0.378, 1.13], [0.368, 1.155], [0.352, 1.15], [0.345, 1.1], [0.336, 0.6], [0.32, 0.2]], 56, 60), M.cup); glass.renderOrder = 6;
    const gd = new Mesh(glass.geometry, new MeshBasicMaterial({ colorWrite: false, transparent: true })); gd.renderOrder = 7; // 只补深度：让整只玻璃按自身远近虚化
    this.flameM = new ShaderMaterial({
      transparent: true, depthWrite: true, blending: AdditiveBlending, side: DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 }, s: { value: 1 } },
      vertexShader: `varying vec2 u; uniform float s; void main(){u=uv; vec4 c=modelViewMatrix*vec4(0.,.93,0.,1.); c.xy+=position.xy*s; gl_Position=projectionMatrix*c;}`,
      fragmentShader: `varying vec2 u; uniform float t,k; void main(){ vec2 p=(u-vec2(.5,.36))*vec2(2.,2.); p.x+=sin(t*5.3+u.y*6.)*.035*u.y; float w=max(.004,.15*sqrt(max(0.,1.-abs(p.y*1.35-.02)))*(1.-smoothstep(-.1,.8,p.y)*.8)); float a=(1.-smoothstep(w*.35,w,abs(p.x)))*(1.-smoothstep(.36,.66,p.y))*smoothstep(-.52,-.30,p.y);
        float in1=1.-smoothstep(0.,w*.9,abs(p.x)); vec3 c=mix(vec3(1.,.27,.04),vec3(1.,.70,.30),in1*smoothstep(-.42,-.05,p.y)); c=mix(c,vec3(.25,.22,.55),(1.-smoothstep(-.46,-.30,p.y))*.7); if(a<.03) discard; float g=exp(-dot(p,p)*7.)*(1.-smoothstep(.45,.95,length(p))); gl_FragColor=vec4((c*a*(.75+1.25*in1*in1)+vec3(1.,.42,.13)*g*.16)*k*(.93+.07*sin(t*7.)*sin(t*3.1)),1.); }`,
    });
    const flame = new Mesh(new PlaneGeometry(0.7, 0.7), this.flameM); flame.frustumCulled = false;
    g.add(h, wax, wick, flame, glass, gd); this.g.add(g); this.candleG = g;
  }

  /** 竖屏放不下左侧的烛台，把它挪到盒子左前方的空桌面上 */
  layout(aspect) {
    const q = clamp((1.2 - aspect) / 0.5), x = lerp(-2.95, -2.6, q), z = lerp(-1.75, 2.45, q), k = lerp(1, 0.8, q);
    this.candleG.position.set(x, 0, z); this.candleG.scale.setScalar(k); this.candleL.position.set(x, 0.74 * k, z + 0.02); this.flameM.uniforms.s.value = k;
  }

  dust(tier) {
    const N = tier.dust, r = rng(9), p = [], s = [];
    for (let i = 0; i < N; i++) { p.push((r() - 0.5) * 7, 0.2 + r() * 4.4, (r() - 0.5) * 5 + 0.4); s.push(r()); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('s', new Float32BufferAttribute(s, 1));
    this.dustM = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 }, px: { value: 900 } },
      vertexShader: `attribute float s; varying float a; uniform float t,px; void main(){ vec3 p=position; p.x+=sin(t*.11+s*30.)*.35; p.y+=sin(t*.09+s*50.)*.3; p.z+=cos(t*.1+s*70.)*.35; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(1.5,px*(.010+.012*s)/-m.z); a=(.35+.65*s)*(.6+.4*sin(t*.7+s*90.)); }`,
      fragmentShader: `varying float a; uniform float k; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.70,.40)*a*k*pow(max(0.,1.-d),1.6),1.); }`,
    });
    const m = new Points(g, this.dustM); m.frustumCulled = false; this.g.add(m);
  }

  /** open: 盒内亮起程度 0→1，bloom: 盛放程度 0→1 */
  update(S, open, bloom, pxH) {
    const fl = 0.93 + 0.05 * Math.sin(S.time * 7.1) * Math.sin(S.time * 2.3) + 0.03 * Math.sin(S.time * 11.7);
    this.key.intensity = lerp(235, 330, Math.max(open * 0.6, bloom));
    this.rim.intensity = lerp(60, 118, open);
    this.back.intensity = lerp(120, 150, open);
    this.inner.intensity = 3.6 * open * (1 + 0.15 * bloom);
    this.candleL.intensity = 7 * fl; this.win.intensity = 1.1 + 2.0 * S.engage * (1 - open * 0.6);
    this.scene.environmentIntensity = lerp(0.62, 0.86, Math.max(open * 0.5, bloom));
    this.flameM.uniforms.t.value = this.dustM.uniforms.t.value = this.bokehM.uniforms.t.value = S.time;
    this.dustM.uniforms.k.value = lerp(0.35, 0.75, open); this.dustM.uniforms.px.value = pxH * 2;
    this.bokehM.uniforms.k.value = lerp(1, 0.85, open);
  }
}
