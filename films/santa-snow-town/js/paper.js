// 纸：纤维纹理、切边、透光。光有三种：主光（带柔影）、层与层之间的小灯、最后面的大背光
import { ShaderMaterial, Color, Vector3, Vector2, Vector4, Matrix4, Data3DTexture, CanvasTexture, MirroredRepeatWrapping, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, DoubleSide, CustomBlending, OneFactor, Mesh, PlaneGeometry, Points, BufferGeometry, Float32BufferAttribute, SrcAlphaFactor, OneMinusSrcAlphaFactor } from 'three';
import { rng, lerp } from './util.js';
import { cut } from './cut.js';

export function noiseTex(N = 64) { // R 低频 G 中频 B 细 A 白噪声，可平铺
  const r = rng(77), out = new Uint8Array(N * N * N * 4), lat = (c) => { const a = new Float32Array(c * c * c); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const oct = (c) => { const L = lat(c), s = c / N, f = (t) => t * t * (3 - 2 * t); return (x, y, z) => { const X = x * s, Y = y * s, Z = z * s, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = f(X - i), v = f(Y - j), w = f(Z - k), g = (a, b, d) => L[((k + d) % c) * c * c + ((j + b) % c) * c + ((i + a) % c)]; return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v), lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
  const o4 = oct(4), o8 = oct(8), o16 = oct(16), o32 = oct(32);
  for (let z = 0, q = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, q += 4) { const d = o16(x, y, z), e = o32(x, y, z); out[q] = 255 * (o4(x, y, z) * 0.5 + o8(x, y, z) * 0.27 + d * 0.15 + e * 0.08); out[q + 1] = 255 * (d * 0.6 + e * 0.4); out[q + 2] = 255 * e; out[q + 3] = 255 * r(); }
  const t = new Data3DTexture(out, N, N, N); t.format = RGBAFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** 纸面高度：水彩纸的细粒 + 散落的纤维。R 高度 */
export function paperTex(N = 1024) {
  const r = rng(4242), mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, white = mk(), wg = white.getContext('2d'), im = wg.createImageData(N, N); for (let i = 0; i < N * N; i++) { const v = r() * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } wg.putImageData(im, 0, 0);
  const acc = new Float32Array(N * N), oct = (b, k) => { const c = mk(), g = c.getContext('2d', { willReadFrequently: true }); g.filter = `blur(${b}px)`; g.drawImage(white, -40, -40, N + 80, N + 80); const D = g.getImageData(0, 0, N, N).data; let m = 0, q = 0; for (let i = 0; i < N * N; i++) { m += D[i * 4]; q += D[i * 4] ** 2; } m /= N * N; const sd = Math.sqrt(q / N / N - m * m) || 1; for (let i = 0; i < N * N; i++) acc[i] += (D[i * 4] - m) / sd * k; };
  oct(0.8, 0.30); oct(1.8, 0.42); oct(4.5, 0.36); oct(14, 0.20);
  const f = mk(), g = f.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round'; for (let i = 0; i < 3400; i++) { let x = r() * N, y = r() * N, a = r() * 6.283; const l = 10 + 46 * r() * r(), k = (r() - 0.5) * 0.16; g.strokeStyle = r() < 0.62 ? `rgba(255,255,255,${0.10 + 0.30 * r()})` : `rgba(0,0,0,${0.08 + 0.20 * r()})`; g.lineWidth = 0.8 + 1.3 * r(); g.beginPath(); g.moveTo(x, y); for (let s = 0; s < l; s += 4) { a += k + (r() - 0.5) * 0.2; x += Math.cos(a) * 4; y += Math.sin(a) * 4; g.lineTo(x, y); } g.stroke(); }
  const F = g.getImageData(0, 0, N, N), D = F.data; for (let i = 0; i < N * N; i++) { const v = 128 + acc[i] * 30 + (D[i * 4] - 128) * 0.55; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v < 0 ? 0 : v > 255 ? 255 : v; D[i * 4 + 3] = 255; } g.putImageData(F, 0, 0);
  const t = new CanvasTexture(f); t.wrapS = t.wrapT = MirroredRepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t;
}
export const C3 = (h, k = 1) => { const c = new Color(h); return new Vector3(c.r * k, c.g * k, c.b * k); };
export const NL = 14;
/** 全场景共享 */
export const U = {
  uTime: { value: 0 }, tN3: { value: null }, tP: { value: null }, uKey: { value: new Vector3(-0.42, 0.62, 0.66).normalize() }, uKeyC: { value: C3(0xcfe0ff, 0.55) }, uUp: { value: C3(0x6f93d8, 0.42) }, uDn: { value: C3(0x3a4f8c, 0.22) },
  tSh: { value: null }, uShM: { value: new Matrix4() }, uShK: { value: new Vector3(1, 0.01, 30) }, uGp: { value: new Vector3(0, 8, -20) }, uGc: { value: C3(0xbfd8ff, 1) }, uGr: { value: 9 }, uFogC: { value: C3(0x3e66ac) }, uFog: { value: new Vector2(22, 0.012) }, uWa: { value: new Vector4(1e3, 1, 1, 0) }, uWb: { value: new Vector4(0, 0, -1, 1e3) }, uWs: { value: 1 }, uNl: { value: NL },
  uL: { value: Array.from({ length: NL }, () => new Vector4(0, 0, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new Vector3()) },
};
/** 摆灯：list = [[x,y,z,半径,颜色,强度], ...] */
export function lights(list) { U.uNl.value = Math.min(NL, list.length); for (let i = 0; i < NL; i++) { const l = list[i]; if (l) { U.uL.value[i].set(l[0], l[1], l[2], l[3]); U.uLc.value[i].copy(C3(l[4], l[5])); } else { U.uL.value[i].set(0, 0, 0, 0.001); U.uLc.value[i].set(0, 0, 0); } } }

/** 灯亮了没有：uWa = (画面横向的界线, 过渡宽, 熄灭时的亮度)，uWb = (方向 xyz, 界线)，两者有一个到了就亮 */
const LIT = `uniform vec4 uWa,uWb; uniform float uWs; float litAt(vec3 p,vec3 cp){ float x=cp.x+(p.x-cp.x)*cp.z/max(.1,cp.z-p.z); return mix(uWa.z,1.,max(1.-smoothstep(uWa.x-uWa.y,uWa.x,x),1.-smoothstep(uWb.w-uWs,uWb.w,dot(p,uWb.xyz)))); }`;
const VERT = `invariant gl_Position; attribute float edge; varying vec3 vP,vN; varying vec2 vL; varying float vE; void main(){ vec4 p=vec4(position,1.); vL=position.xy; vE=edge; p=modelMatrix*p; vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`;
const FRAG = `precision highp sampler3D; uniform sampler3D tN3; uniform sampler2D tSh,tMask,tP; varying vec3 vP,vN; varying vec2 vL; varying float vE;
uniform vec3 uCol,uCol2,uEm,uKey,uKeyC,uUp,uDn,uGp,uGc,uFogC,uShK; uniform vec2 uGy,uFog; uniform vec4 uMb,uL[${NL}]; uniform vec3 uLc[${NL}]; uniform mat4 uShM; uniform int uNl; ${LIT} uniform float uWn,uGr,uTime,uTrans,uFoil,uSeed,uWrap,uRough,uEmR,uTx;
float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float shadow(vec3 p){ vec4 s=uShM*vec4(p,1.); vec3 q=s.xyz*.5+.5; if(q.x<.001||q.y<.001||q.x>.999||q.y>.999) return 1.; float a=h1(vec3(gl_FragCoord.xy,uTime*613.7))*6.283,z=q.z-uShK.y; float b=0.,n=0.;
 for(int i=0;i<8;i++){ float f=sqrt((float(i)+.5)/8.); a+=2.39996; float d=texture2D(tSh,q.xy+vec2(cos(a),sin(a))*f*uShK.x*1.5).r; if(d<z){ b+=d; n+=1.; } } if(n<.5) return 1.; float w=clamp((z-b/n)*uShK.z,.10,1.9)*uShK.x; float r=0.; for(int i=0;i<12;i++){ float f=sqrt((float(i)+.5)/12.); a+=2.39996; r+=step(z,texture2D(tSh,q.xy+vec2(cos(a),sin(a))*f*w).r); } return r/12.; }
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(!gl_FrontFacing) N=-N; vec3 q=vec3(vL,uSeed);
 float m1=texture(tN3,q*.06).r; vec2 pu=vL*uTx+vec2(uSeed*7.3,uSeed*3.1); float ph=texture2D(tP,pu).r,ph2=texture2D(tP,pu*.37+.31).r;
 vec3 alb=mix(uCol,uCol2,smoothstep(uGy.x,uGy.y,vL.y)); alb*=.93+.14*m1; alb*=1.+uRough*((ph-.5)*.30+(ph2-.5)*.16);
 if(vE<.5){ float e=.0045; vec2 g=vec2(texture2D(tP,pu+vec2(e,0.)).r-texture2D(tP,pu-vec2(e,0.)).r,texture2D(tP,pu+vec2(0.,e)).r-texture2D(tP,pu-vec2(0.,e)).r)*uRough; N=normalize(N-vec3(g*.95,0.)); } else alb=mix(alb,vec3(dot(alb,vec3(.33)))+.30,.45);
 vec3 L=mix(uDn,uUp,N.y*.5+.5)*(vE>.5?.8:1.); float sh=shadow(vP+N*.02); float kd=max(dot(N,uKey),0.); L+=uKeyC*kd*sh; vec3 sp=vec3(0.); vec3 H=normalize(uKey+V); sp+=uKeyC*sh*pow(max(dot(N,H),0.),24.)*2.;
 for(int i=0;i<${NL};i++){ if(i>=uNl) break; vec3 d=uL[i].xyz-vP; float R=uL[i].w,d2=dot(d,d); float w=max(0.,1.-d2/(R*R)); if(w<=0.) continue; w=w*w/(1.+d2*3.2/R); d/=sqrt(d2+1e-4); float c=dot(N,d); vec3 e=uLc[i]*w; L+=e*(max(c*.85+.15,0.)+uTrans*.55*max(-c,0.)); sp+=e*pow(max(dot(N,normalize(d+V)),0.),18.)*1.5; }
 vec2 gd=uGp.xy-vP.xy; float g2=dot(gd,gd)/(uGr*uGr),beh=smoothstep(uGp.z,uGp.z+2.,vP.z); float G=exp(-g2*1.3)*.75+.25/(1.+g2*2.2); float rim=1.;
 #ifdef MASK
 { vec2 mu=(vL-uMb.xy)/uMb.zw; float a=textureLod(tMask,mu,2.6).a*.5+textureLod(tMask,mu,4.2).a*.5; rim=1.-a; }
 #else
 rim=0.;
 #endif
 if(vE<.5) L+=uGc*G*beh*(uTrans*.8+uWrap*rim*rim*3.); else { vec3 dd=normalize(uGp-vP); L+=uGc*G*beh*(.35+1.9*max(dot(N,dd),0.)); }
 vec3 o=alb*L; o=mix(o,alb*alb*L*.55+alb*sp*2.6+alb*uGc*G*.35,uFoil);
 if(uEmR>0.){ float lit=uWn>.5?litAt(vP,cameraPosition):1.; if(uWn>.5) o*=.25+.75*lit; o+=uEm*lit*(.84+.24*m1+.34*(ph-.5)); }
 float f=1.-exp(-max(0.,cameraPosition.z-vP.z-uFog.x)*uFog.y); o=mix(o,uFogC*(.35+.65*G),f*(1.-.8*step(.5,uEmR)));
 gl_FragColor=vec4(max(o,0.),1.); }`;
let sd = 0;
/** o: color, top(渐变上端色), gy:[y0,y1], trans 透光, wrap 边缘透光, foil 烫金, em 自发光色, emk */
export function paperMat(o = {}, c) {
  const u = { ...U, uCol: { value: C3(o.color ?? 0xffffff) }, uCol2: { value: C3(o.top ?? o.color ?? 0xffffff) }, uGy: { value: new Vector2(...(o.gy ?? [0, 1])) }, uEm: { value: C3(o.em ?? 0, o.emk ?? 1) }, uEmR: { value: o.em ? 1 : 0 }, uWn: { value: o.win ? 1 : 0 }, uTrans: { value: o.trans ?? 0.25 }, uWrap: { value: o.wrap ?? 0.35 }, uFoil: { value: o.foil ?? 0 }, uRough: { value: o.rough ?? 1 }, uTx: { value: o.tx ?? 0.30 }, uSeed: { value: (sd = (sd + 0.137) % 1) }, tMask: { value: c?.tex ?? null }, uMb: { value: new Vector4(...(c?.mb ?? [0, 0, 1, 1])) } };
  return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: c?.tex ? { MASK: 1 } : {}, side: DoubleSide });
}
/** 剪一张纸放进场景：sheet(父, [x0,y0,x1,y1], z, 样式, draw) */
export function sheet(par, box, z, o, draw) { const c = cut(box, o.ppm ?? 150, draw, o.th ?? 0.035, 0.28, !!o.noshadow), m = new Mesh(c.geo, paperMat(o, c)); m.position.z = z; m.layers.enable(1); m.layers.enable(3); if (o.noshadow || o.nocast) m.layers.disable(1); par.add(m); return m; }

const ADD = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor };
/** 灯周围的光晕 */
export function halo(par, x, y, z, r, hex, k = 1, win = 0) { const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ ...ADD, uniforms: { c: { value: C3(hex, k) }, uWa: U.uWa, uWb: U.uWb, uWs: U.uWs }, vertexShader: `varying vec2 u; varying float vL; ${LIT} void main(){ vL=${win ? 'litAt((modelMatrix*vec4(0.,0.,0.,1.)).xyz,cameraPosition)' : '1.'}; u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: 'varying vec2 u; varying float vL; uniform vec3 c; void main(){ float d=length(u); float a=max(0.,1.-d); a=a*a*(.30+.70*exp(-d*7.)); gl_FragColor=vec4(c*a*vL,1.); }' })); m.position.set(x, y, z); m.scale.setScalar(r); m.renderOrder = 5; par.add(m); return m; }
/** 自发光小物（灯泡、烛焰） */
export const bulb = (hex, k) => new ShaderMaterial({ uniforms: { c: { value: C3(hex, k) } }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); }', side: DoubleSide });
/** 落雪：打孔机打下来的小圆纸片 */
export function flakes(par, n, box, o = {}) {
  const r = rng(o.seed ?? 5), s = [], k = []; for (let i = 0; i < n; i++) { s.push(lerp(box[0], box[3], r()), lerp(box[1], box[4], r()), lerp(box[2], box[5], r())); k.push(r()); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(s, 3)); g.setAttribute('k', new Float32BufferAttribute(k, 1));
  const u = { ...U, uB0: { value: new Vector3(box[0], box[1], box[2]) }, uB1: { value: new Vector3(box[3], box[4], box[5]) }, uPx: { value: 1920 }, uS: { value: o.size ?? 0.045 }, uFo: { value: 22 }, uAp: { value: 0 } };
  const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: u, vertexShader: `attribute float k; varying vec4 vC; varying float vB; uniform vec3 uB0,uB1,uKeyC,uUp,uGp,uGc; uniform float uTime,uPx,uS,uFo,uAp,uGr; uniform vec4 uL[${NL}]; uniform vec3 uLc[${NL}];
   void main(){ vec3 B=uB1-uB0,p=position; p.y-=uTime*(.55+.5*k); p.x+=.35*sin(uTime*(.5+k*.6)+k*50.)+uTime*.12; p=mod(p-uB0,B)+uB0; vec4 v=viewMatrix*vec4(p,1.); float z=-v.z; gl_Position=projectionMatrix*v; float s=uS*(.45+1.1*k*k)*uPx*projectionMatrix[1][1]*.5/z, c=clamp(abs(1.-uFo/z)*uAp,0.,.03)*uPx*2.; float S=max(s+c,1.2); gl_PointSize=min(S,120.); vec3 e=uUp*1.3+uKeyC*.6; for(int i=0;i<${NL};i++){ vec3 d=uL[i].xyz-p; float w=max(0.,1.-dot(d,d)/(uL[i].w*uL[i].w)); e+=uLc[i]*w*w*.55; } vec2 gd=(uGp.xy-p.xy)/uGr; e+=uGc*.22*exp(-dot(gd,gd)); vC=vec4(e*vec3(.93,.96,1.),clamp(s*s/(S*S)*1.2,.05,1.)); vB=s/S; }`,
    fragmentShader: 'varying vec4 vC; varying float vB; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=mix(smoothstep(1.,.2,d),smoothstep(1.,.80,d),smoothstep(.4,.9,vB)); if(a<.004) discard; gl_FragColor=vec4(vC.rgb*(1.-.12*d),vC.a*a); }' })); m.frustumCulled = false; m.renderOrder = 20; par.add(m); return m;
}
export const dustMat = (hex) => new ShaderMaterial({ ...ADD, uniforms: { uTime: U.uTime, uPx: { value: 1920 }, c: { value: C3(hex) } }, vertexShader: 'attribute vec3 k; varying float vA,vS; uniform float uTime,uPx; void main(){ vec4 v=viewMatrix*modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float s=k.x*uPx*projectionMatrix[1][1]*.5/-v.z; float S=max(s,1.6); gl_PointSize=S; vS=smoothstep(9.,20.,s*1920./uPx); vA=k.z*(.62+.38*sin(uTime*(1.6+k.y)+k.y*40.))*min(1.,s*s/(S*S)); }', fragmentShader: 'varying float vA,vS; uniform vec3 c; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float d=length(p); if(d>1.) discard; float core=exp(-d*d*26.)*2.6+exp(-d*5.)*.34*(1.-d); vec2 q=abs(p); float ray=exp(-q.x*30.)*pow(max(0.,1.-q.y),3.)+exp(-q.y*30.)*pow(max(0.,1.-q.x),3.); float a=core+ray*1.5*vS; gl_FragColor=vec4(mix(c,vec3(1.,.93,.78),clamp(core*.35,0.,.8))*a*vA,1.); }' });
/** 星尘：pts = [[x, y, z, 大小, 相位, 亮度], ...]，小的是光点，大的带十字星芒 */
export function dust(par, pts, hex = 0xffc76a) {
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('k', new Float32BufferAttribute(pts.flatMap((p) => p.slice(3, 6)), 3));
  const m = new Points(g, dustMat(hex)); m.frustumCulled = false; m.renderOrder = 12; par.add(m); return m;
}
/** 一片横着的薄雾 */
export function mist(par, x, y, z, w, h, hex, k, win = 0) { const m = halo(par, x, y, z, 1, hex, k, win); m.scale.set(w, h, 1); return m; }
