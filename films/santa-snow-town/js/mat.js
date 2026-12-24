// 材质：自写的一套统一着色器。暖光来自烘焙好的三维光场（见 light.js），冷光来自月光与天空，外加几盏可动的点光（灯笼、补光）
import { ShaderMaterial, Color, Vector3, Vector2, Matrix4, Data3DTexture, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, FrontSide, DoubleSide, CustomBlending, OneFactor, OneMinusSrcColorFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor } from 'three';
import { rng, lerp } from './util.js';

/* ---------- 可平铺的三维噪声：R 低频 fbm，G 中频 fbm，B 胞状，A 白噪声 ---------- */
export function noiseTex(N = 64) {
  const r = rng(77), out = new Uint8Array(N * N * N * 4), lat = (c) => { const a = new Float32Array(c * c * c); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const oct = (c) => { const L = lat(c), s = c / N, f = (t) => t * t * (3 - 2 * t); return (x, y, z) => { const X = x * s, Y = y * s, Z = z * s, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = f(X - i), v = f(Y - j), w = f(Z - k), g = (a, b, d) => L[((k + d) % c) * c * c + ((j + b) % c) * c + ((i + a) % c)]; return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v), lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
  const o4 = oct(4), o8 = oct(8), o16 = oct(16), o32 = oct(32), c = 8, pt = Array.from({ length: c * c * c }, () => [r(), r(), r()]);
  for (let z = 0, q = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, q += 4) {
    const a = o4(x, y, z), b = o8(x, y, z), d = o16(x, y, z), e = o32(x, y, z); out[q] = 255 * (a * 0.5 + b * 0.27 + d * 0.15 + e * 0.08); out[q + 1] = 255 * (d * 0.6 + e * 0.4);
    const X = x / N * c, Y = y / N * c, Z = z / N * c, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let m = 9; for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const p = pt[((k + dz + c) % c) * c * c + ((j + dy + c) % c) * c + ((i + dx + c) % c)], t = (i + dx + p[0] - X) ** 2 + (j + dy + p[1] - Y) ** 2 + (k + dz + p[2] - Z) ** 2; if (t < m) m = t; }
    out[q + 2] = 255 * Math.min(1, Math.sqrt(m)); out[q + 3] = 255 * r();
  }
  const t = new Data3DTexture(out, N, N, N); t.format = RGBAFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const NPT = 4, C3 = (h, k = 1) => { const c = new Color(h); return new Vector3(c.r * k, c.g * k, c.b * k); };
/** 所有材质共享的场景状态 */
export const U = {
  uTime: { value: 0 }, tN3: { value: null }, uMoonDir: { value: new Vector3(-0.4, 0.6, -0.7).normalize() }, uMoonCol: { value: C3(0x86a8ff, 0.42) }, uSkyUp: { value: C3(0x2c4da6, 0.34) }, uSkyHo: { value: C3(0x3f62b4, 0.24) }, uGnd: { value: C3(0x4a62a8, 0.12) },
  uFogC: { value: C3(0x142650) }, uFogM: { value: C3(0x2c4a88) }, uFogD: { value: new Vector3(0.009, 0.06, 0) }, tSh: { value: null }, uShM: { value: new Matrix4() }, uShK: { value: new Vector2(1, 0.03) },
  tF0: { value: null }, tF1: { value: null }, uF0: { value: new Vector3() }, uF1: { value: new Vector3(1, 1, 1) }, tG0: { value: null }, tG1: { value: null }, uG0: { value: new Vector3() }, uG1: { value: new Vector3(1, 1, 1) }, uLf: { value: 0.36 },
  uPt: { value: Array.from({ length: NPT }, () => new Vector3()) }, uPc: { value: Array.from({ length: NPT }, () => new Vector3()) }, uPr: { value: new Array(NPT).fill(1) }, uSnowGl: { value: 1 },
};
export const NOISE = `uniform highp sampler3D tN3; vec4 n3(vec3 p){ return texture(tN3,p); } float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }\n`;
export const LF = `uniform highp sampler3D tF0,tF1,tG0,tG1; uniform vec3 uF0,uF1,uG0,uG1; uniform float uLf;
void lf(vec3 p, out vec3 E, out vec3 D){ vec3 q=(p-uF0)/uF1, e=min(q,1.-q); float k=clamp(min(e.x,min(e.y,e.z))*24.,0.,1.); vec4 a=vec4(0.),b=vec4(0.); if(k>0.){ a=texture(tF0,q); b=texture(tF1,q); } if(k<1.){ vec3 r=(p-uG0)/uG1; vec3 f=min(r,1.-r); if(min(f.x,min(f.y,f.z))>0.){ a=mix(texture(tG0,r),a,k); b=mix(texture(tG1,r),b,k); } } E=max(a.rgb,0.)*uLf; float l=dot(a.rgb,vec3(.4,.4,.2)); D=b.xyz/max(l,1e-4); }\n`;
export const FOG = `uniform vec3 uFogC,uFogM,uFogD,uMoonDir; vec3 fogCol(vec3 v){ float m=max(dot(v,uMoonDir),0.); return mix(uFogC,uFogM,pow(m,5.)*.8+.35*smoothstep(.35,-.05,v.y)*0.); }
float fogAmt(vec3 p,vec3 c){ vec3 d=p-c; float L=length(d),b=uFogD.y,dy=d.y; float h=exp(-max(c.y,0.)*b); float I=abs(dy)>.01?(1.-exp(-clamp(dy*b,-30.,30.)))/(dy*b):1.; return 1.-exp(-L*uFogD.x*h*clamp(I,0.,20.)); }\n`;

const VERT = `varying vec3 vP,vN,vC; varying vec2 vU; uniform float uTime;
#ifdef SHELLS
attribute float shell; varying float vS; uniform float uLen; uniform vec3 uComb;
#endif
#ifdef SWAY
uniform vec4 uSway;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vU=uv; vC=vec3(1.);
#ifdef USE_COLOR
 vC=color;
#endif
#ifdef SHELLS
 vS=shell; p.xyz+=n*uLen*shell+uComb*uLen*shell*shell;
#endif
#ifdef SWAY
 float sw=clamp((uSway.w-p.y)*uSway.z,0.,1.5); p.x+=uSway.x*sw*sw; p.z+=uSway.y*sw*sw;
#endif
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
#endif
 p=modelMatrix*p; vP=p.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*p; }`;

const FRAG = `precision highp sampler2DShadow; varying vec3 vP,vN,vC; varying vec2 vU; uniform float uTime;
uniform vec3 uCol,uMoonCol,uSkyUp,uSkyHo,uGnd,uEm; uniform float uRough,uMetal,uSpec,uSheen,uSss,uBump,uSnow,uSnowGl,uAO; uniform vec4 uPat;
uniform vec3 uPt[${NPT}],uPc[${NPT}]; uniform float uPr[${NPT}]; uniform sampler2DShadow tSh; uniform mat4 uShM; uniform vec2 uShK;
#ifdef MAP
uniform sampler2D tMap;
#endif
#ifdef SHELLS
varying float vS; uniform vec2 uDen; uniform float uTaper;
#endif
#ifdef ROOM
uniform vec3 uRoomP,uRoomC,uRoomA,uRoomB;
#endif
${NOISE}${LF}${FOG}
float shadow(vec3 p,vec3 n){ vec4 s=uShM*vec4(p+n*uShK.y,1.); vec3 q=s.xyz*.5+.5; if(q.x<.001||q.y<.001||q.x>.999||q.y>.999||q.z>.999) return 1.; float a=h1(vec3(gl_FragCoord.xy,uTime*60.))*6.283; float r=0.; for(int i=0;i<6;i++){ float f=sqrt((float(i)+.5)/6.); a+=2.39996; r+=texture(tSh,vec3(q.xy+vec2(cos(a),sin(a))*f*uShK.x,q.z)); } return r/6.; }
float ggx(vec3 N,vec3 V,vec3 L,float r){ vec3 H=normalize(V+L); float a=r*r,a2=a*a,nh=max(dot(N,H),0.),nl=max(dot(N,L),0.),nv=max(dot(N,V),.05),d=nh*nh*(a2-1.)+1.; float k=a*.5; return min(a2/(3.1416*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)),40.); }
vec3 bump(vec3 P,vec3 N,float h){ vec3 a=dFdx(P),b=dFdy(P); vec3 r1=cross(b,N),r2=cross(N,a); float d=dot(a,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*N-g); }
float dif(float nl,float w){ return max(0.,(nl+w)/((1.+w)*(1.+w))); }
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vP); if(dot(N,V)<0.&&!gl_FrontFacing) N=-N; float dist=length(cameraPosition-vP);
 vec3 alb=uCol*vC; float rough=uRough,metal=uMetal,h=0.,ao=1.,sss=uSss,sheen=uSheen; float fw=clamp(1.-dist*uPat.w,0.,1.);
#ifdef MAP
 vec4 mp=texture2D(tMap,vU); alb=mix(alb,mp.rgb,mp.a); 
#ifdef GOLDMAP
 metal=mix(metal,1.,mp.a); rough=mix(rough,.38,mp.a); h+=mp.a*.004;
#endif
#endif
#if PAT==1
 { vec4 a=n3(vP*.21),b=n3(vP*.9); float g=vU.y; alb*=.74+.52*a.r; alb*=.9+.2*b.g; h+=b.r*.012+b.g*.004; }
#elif PAT==2
 { vec4 g=n3(vec3(vU.x*.22,vU.y*3.1,vC.r*3.+uPat.x)); vec4 k=n3(vec3(vU.x*1.1,vU.y*12.,.3)); float q=g.g*.65+k.g*.35; alb*=.42+1.15*q; h+=q*.006*uBump; rough+=.12*(q-.5); }
#elif PAT==3
 { vec2 s=vec2(.26,.085)*uPat.x,u=vU/s; float r=floor(u.y); u.x+=mod(r,2.)*.5; vec2 c=floor(u),f=fract(u); vec2 e=min(f,1.-f)*s; float m=smoothstep(.004,.013,min(e.x,e.y)); float t=h1(vec3(c,3.)); vec4 k=n3(vP*1.3); alb*=mix(vec3(.62,.60,.58)/max(uCol*vC,.08)*.5,vec3(.62+.66*t),m); alb*=.75+.5*k.r; h+=m*.010+k.g*.004; }
#elif PAT==5
 { vec2 u=vU*uPat.xy; float r=fract(u.x); float s=abs(r-.5)*2.; float v=fract(u.y+s*.55); float st=smoothstep(.0,.35,v)*smoothstep(1.,.62,v)*smoothstep(1.,.72,s)*smoothstep(-.05,.18,s); float fk=clamp(1.6-fwidth(u.x)*3.2,0.,1.); st=mix(.62,st,fk); alb*=.66+.46*st; h+=st*.0045*uBump; ao*=.82+.18*st; }
#elif PAT==6
 { vec4 a=n3(vP*0.+vec3(vU*uPat.xy,.2)); vec4 b=n3(vec3(vU*uPat.xy*7.,.6)); alb*=.80+.36*a.r; h+=(b.g*.7+b.a*.3)*.0016*uBump; }
#elif PAT==7
 { vec4 a=n3(vP*.17),b=n3(vP*.71),c=n3(vP*3.3); h+=(a.r*.05+b.r*.018+c.g*.0022*fw); alb*=.93+.12*b.r; }
#elif PAT==8
 { vec4 b=n3(vP*0.+vec3(vU*3.,vN.z)*2.); h+=b.g*.0006; }
#elif PAT==9
 { vec2 u=vU*uPat.xy; float a=sin(u.x*6.283),b=sin(u.y*6.283),w=max(a*sign(sin(u.y*3.1416)),b*sign(sin(u.x*3.1416))); vec4 k=n3(vec3(vU*2.1,.4)); alb*=(.68+.3*w)*(.7+.6*k.r); h+=w*.0022*uBump*fw; }
#elif PAT==10
 { vec2 u=vU/vec2(.24,.17); float r=floor(u.y); u.x+=mod(r,2.)*.5; vec2 c=floor(u),f=fract(u); float d=length(vec2((f.x-.5)*1.05,max(0.,.62-f.y))); float t=h1(vec3(c,1.)); alb*=(.6+.7*t)*(.45+.55*smoothstep(.62,.45,d)); h+=(1.-f.y)*.02; }
#elif PAT==11
 { vec2 s=vec2(.62,.31)*uPat.x,u=vU/s; float r=floor(u.y); u.x+=h1(vec3(r,2.,5.))*.8+mod(r,2.)*.5; vec2 c=floor(u),f=fract(u),e=min(f,1.-f)*s; vec4 k=n3(vP*.8); float m=smoothstep(.006,.03,min(e.x,e.y)+k.g*.008); alb*=mix(.42,.72+.5*h1(vec3(c,7.)),m)*(.7+.6*k.r); h+=m*.018+k.r*.02; }
#elif PAT==12
 { vec4 a=n3(vP*4.+vec3(vU,0.)),b=n3(vec3(vU*1.3,.1)); h+=a.b*.0012*uBump; alb*=.8+.4*b.r; rough+=.15*(b.g-.5); }
#elif PAT==13
 { float s=.5+.5*sin(vU.x*uPat.x+3.*n3(vec3(vU*vec2(1.,2.),.5)).r); vec4 a=n3(vec3(vU.x*uPat.x*.11,vU.y*.4,.2)); alb*=.72+.34*a.g+.14*s; h+=(a.g*.8+s*.4)*.0016*uBump; }
#endif
#ifdef SHELLS
 { vec2 u=vU*uDen; vec2 jit=vec2(n3(vec3(vU*uDen*.021,.1)).r-.5,n3(vec3(vU*uDen*.021,.6)).r-.5)*5.; u+=jit*vS*1.2; vec2 c=floor(u),f=fract(u)-.5; float r1=h1(vec3(c,1.)),r2=h1(vec3(c,5.)); f-=(vec2(r1,r2)-.5)*.55; float L=.45+.55*h1(vec3(c,9.)); float w=(1.-vS/L)*uTaper; if(vS>.01&&(vS>L||length(f)>w)) discard; ao*=.34+.66*pow(vS,.6); sss=.9; sheen=.5; }
#endif
 float cover=0.;
 if(uSnow>0.){ vec4 a=n3(vP*1.7); cover=smoothstep(.42,.62,N.y+(a.r-.5)*.9-(1.-uSnow)); alb=mix(alb,vec3(.80,.86,.95),cover); rough=mix(rough,.8,cover); metal*=1.-cover; sss=mix(sss,.55,cover); h+=cover*.01; }
#if PAT!=0
 N=bump(vP,N,h*max(uBump,.001));
#endif
 float nv=max(dot(N,V),0.); vec3 F0=mix(vec3(.04)*uSpec,alb,metal), D=alb*(1.-metal); vec3 col=vec3(0.),sp=vec3(0.); float fres=pow(1.-nv,4.);
#ifdef ROOM
 { vec3 l=uRoomP-vP; float d2=dot(l,l); l/=sqrt(d2); vec3 e=uRoomC/(d2+.35); col+=e*dif(dot(N,l),sss*.6+.15)+mix(uRoomB,uRoomA,N.y*.5+.5); sp+=e*ggx(N,V,l,max(rough,.12))*3.; vec3 R=reflect(-V,N); sp+=uRoomA*(.6+1.5*smoothstep(.2,.9,R.y))*(1.-rough*.7); }
#else
 vec3 amb=mix(uGnd,mix(uSkyHo,uSkyUp,smoothstep(-.1,1.,N.y)),smoothstep(-1.,.35,N.y)); col+=amb; 
 float sh=shadow(vP,normalize(vN)); float nl=dot(N,uMoonDir); col+=uMoonCol*dif(nl,sss*.7)*mix(sh,1.,sss*.12); sp+=uMoonCol*sh*ggx(N,V,uMoonDir,max(rough,.1))*3.;
 vec3 E,Dv; lf(vP+normalize(vN)*.22,E,Dv); float k=clamp(length(Dv),0.,1.); vec3 Ld=Dv/max(length(Dv),1e-3); col+=E*mix(.8,1.7*dif(dot(N,Ld),.35+sss*.6),k); sp+=E*k*ggx(N,V,normalize(Ld+vec3(1e-4)),max(rough,.28))*1.6;
 vec3 R=reflect(-V,N); vec3 env=mix(uGnd*.6,mix(uSkyHo*1.4,uSkyUp,smoothstep(0.,.8,R.y)),smoothstep(-.25,.1,R.y))+E*mix(.5,.25+1.8*pow(max(dot(R,Ld),0.),mix(14.,2.,rough)),k); sp+=env*(1.-rough*.75);
#endif
 for(int i=0;i<${NPT};i++){ vec3 l=uPt[i]-vP; float d2=dot(l,l),w=max(0.,1.-d2/(uPr[i]*uPr[i])); if(w>0.){ l/=sqrt(d2); vec3 e=uPc[i]*w*w/(d2+.04); col+=e*dif(dot(N,l),sss*.7+.08); sp+=e*ggx(N,V,l,max(rough,.16))*3.; } }
 vec3 fz=sheen*pow(1.-nv,2.6)*(col*.9)*mix(alb,vec3(1.),.25); 
 vec3 o=(D*col*(1.+0.*fres)+sp*mix(F0,vec3(1.),fres*(1.-rough)*.8*(1.-metal)*uSpec)+fz)*mix(1.,ao,.95)*uAO+uEm*vC;
#ifdef SPARK
 { float s=0.; vec3 q=vP*70.; vec3 c=floor(q); float r=h1(c); if(r>.93){ vec3 m=normalize(vec3(h1(c+3.),h1(c+7.),h1(c+11.))-.5); float g=pow(abs(dot(m,V)),60.); vec3 f=fract(q)-.5; s=g*smoothstep(.45,.1,length(f)); } float fd=smoothstep(14.,3.,dist); o+=s*fd*uSnowGl*(col*5.+.15); }
#endif
 float f=fogAmt(vP,cameraPosition); o=mix(o,fogCol(-V),f);
 gl_FragColor=vec4(max(o,0.),1.); }`;

let seed = 0;
export const PAT = { none: 0, plaster: 1, wood: 2, brick: 3, knit: 5, cloth: 6, snow: 7, skin: 8, burlap: 9, tile: 10, stone: 11, leather: 12, hair: 13 };
/** room: {p,c,a,b} 室内专用灯光（不受月光与光场影响） */
export function uber(o = {}) {
  const u = { ...U, uCol: { value: C3(o.color ?? 0xffffff) }, uRough: { value: o.rough ?? 0.8 }, uMetal: { value: o.metal ?? 0 }, uSpec: { value: o.spec ?? 1 }, uSheen: { value: o.sheen ?? 0 }, uSss: { value: o.sss ?? 0 }, uBump: { value: o.bump ?? 1 }, uSnow: { value: o.snow ?? 0 }, uAO: { value: 1 }, uEm: { value: o.em ? C3(o.em, o.emk ?? 1) : new Vector3() }, uPat: { value: { x: o.pat4?.[0] ?? 1, y: o.pat4?.[1] ?? 1, z: 0, w: o.pat4?.[3] ?? 0.05 } } };
  u.uPat.value = [o.pat4?.[0] ?? 1, o.pat4?.[1] ?? 1, 0, o.pat4?.[3] ?? 0.05];
  const d = { PAT: PAT[o.pat ?? 'none'] }; if (o.map) { d.MAP = 1; u.tMap = { value: o.map }; if (o.gold) d.GOLDMAP = 1; } if (o.spark) d.SPARK = 1;
  if (o.shells) { d.SHELLS = 1; u.uLen = { value: o.len }; u.uDen = { value: new Vector2(...o.den) }; u.uTaper = { value: o.taper ?? 0.5 }; u.uComb = { value: new Vector3(...(o.comb ?? [0, -0.4, 0])) }; }
  if (o.sway) { d.SWAY = 1; u.uSway = { value: [0, 0, o.sway[0], o.sway[1]] }; }
  if (o.room) { d.ROOM = 1; Object.assign(u, o.room); }
  const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: d, vertexColors: !!o.vc, side: o.side ?? FrontSide }); m.name = o.name || 'uber' + seed++; return m;
}
export const room = (p, c = 0xffb066, k = 9, a = 0.30, b = 0.16) => ({ uRoomP: { value: new Vector3(...p) }, uRoomC: { value: C3(c, k) }, uRoomA: { value: C3(0xffc080, a) }, uRoomB: { value: C3(0xc06a38, b) } });

/** 自发光：灯泡、火焰、灯罩。顶点色 × k，可闪烁 */
export const glow = (k = 4, twinkle = 0, o = {}) => new ShaderMaterial({ uniforms: { ...U, uK: { value: k }, uTw: { value: twinkle } }, vertexColors: true, side: o.side ?? FrontSide, vertexShader: `varying vec3 vC,vP,vN; uniform float uTime,uTw; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);
#ifdef USE_COLOR
 vC=color;
#endif
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
#endif
 vec3 c=(modelMatrix*p).xyz; vec3 q=floor(c*4.); float r=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5); vC*=1.-uTw*(.5+.5*sin(uTime*(1.2+2.*r)+r*40.)); vP=c; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*vec4(c,1.); }`,
  fragmentShader: `varying vec3 vC,vP,vN; uniform float uK; ${FOG} void main(){ vec3 V=normalize(cameraPosition-vP); float f=abs(dot(normalize(vN),V)); vec3 c=vC*uK*(.55+.45*f); gl_FragColor=vec4(mix(c,fogCol(-V),fogAmt(vP,cameraPosition)*.7),1.); }` });
export const ADD = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor };
export const ALPHA = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor };
