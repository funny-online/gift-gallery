// 后期：半分辨率环境遮蔽 → 景深 → 克制的辉光 → 色调映射与调色
import { WebGLRenderTarget, HalfFloatType, UnsignedByteType, DepthTexture, UnsignedIntType, ShaderMaterial, GLSL3, Mesh, PlaneGeometry, OrthographicCamera, Vector2, LinearFilter, LinearMipmapLinearFilter, NearestFilter, Matrix4, FloatType, RedFormat } from 'three';

const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = 'precision highp float; in vec2 vUv; layout(location=0) out vec4 o;\n';
const DEPTH = 'uniform highp sampler2D tD; uniform vec2 nf; float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }\n';

export class Post {
  constructor(renderer, tier) {
    this.r = renderer; this.tier = tier; this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new Mesh(new PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    const mk = (fs, u) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VS, fragmentShader: HEAD + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false });
    this.ao = mk(`${DEPTH} uniform mat4 iP; uniform vec2 px; uniform float asp,fy;
      vec3 pos(vec2 u){ float z=lin(texture(tD,u).r); vec2 n=u*2.-1.; return vec3(n*vec2(asp,1.)*fy*z,-z); }
      void main(){ vec3 p=pos(vUv); if(-p.z>18.){ o=vec4(1.); return; }
        vec3 r1=pos(vUv+vec2(px.x,0.))-p,l1=p-pos(vUv-vec2(px.x,0.)),u1=pos(vUv+vec2(0.,px.y))-p,d1=p-pos(vUv-vec2(0.,px.y));
        vec3 dx=abs(r1.z)<abs(l1.z)?r1:l1, dy=abs(u1.z)<abs(d1.z)?u1:d1; vec3 n=normalize(cross(dx,dy));
        float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; float occ=0.;
        const int N=${tier.ao}; for(int k=0;k<2;k++){ float R=k==0?.34:.075; for(int i=0;i<N;i++){ float f=(float(i)+.5)/float(N); float a=ph+float(i)*2.3999632; float rr=R*sqrt(f)/(-p.z*fy)*.5; vec2 q=vUv+vec2(cos(a)/asp,sin(a))*rr;
          vec3 v=pos(q)-p; float d2=dot(v,v); float c=max(0.,dot(v,n)-.006+p.z*.0006)/sqrt(d2+1e-5); occ+=c*(1.-smoothstep(0.,R*R*2.2,d2))*(k==0?1.:.8); } }
        o=vec4(clamp(1.-occ/float(N)*.78,0.,1.),0.,0.,1.); }`, { tD: null, nf: new Vector2(), iP: new Matrix4(), px: new Vector2(), asp: 1, fy: 1 });
    this.blurAO = mk(`${DEPTH} uniform sampler2D t; uniform vec2 d; void main(){ float z=lin(texture(tD,vUv).r); float s=0.,w=0.; for(int i=-4;i<=4;i++){ vec2 q=vUv+d*float(i); float zz=lin(texture(tD,q).r); float k=exp(-float(i*i)*.09)*max(0.,1.-abs(zz-z)*9.); s+=texture(t,q).r*k; w+=k; } o=vec4(s/max(w,1e-4),0.,0.,1.); }`, { tD: null, nf: new Vector2(), t: null, d: new Vector2() });
    // 预合成：颜色×AO，alpha 存弥散圆半径（像素/高度）
    this.pre = mk(`${DEPTH} uniform sampler2D tC,tA; uniform float focus,ap,mx,useAO; void main(){ vec3 c=max(texture(tC,vUv).rgb,0.); c/=max(1.-max(c.r,max(c.g,c.b)),.05); float d0=texture(tD,vUv).r; vec2 e=1./vec2(textureSize(tD,0)); d0=min(d0,min(min(texture(tD,vUv+vec2(e.x,0.)).r,texture(tD,vUv-vec2(e.x,0.)).r),min(texture(tD,vUv+vec2(0.,e.y)).r,texture(tD,vUv-vec2(0.,e.y)).r))); float z=lin(d0); float a=useAO>.5?texture(tA,vUv).r:1.; float lum=dot(c,vec3(.3,.6,.1)); a=mix(a,1.,smoothstep(1.2,4.,lum)*.7); c*=mix(vec3(a),vec3(1.),vec3(.10,.03,.0)*(1.-a));
      float coc=clamp(ap*(z-focus)/z,-mx,mx); o=vec4(c,coc); }`, { tC: null, tA: null, tD: null, nf: new Vector2(), focus: 10, ap: 0, mx: 0.012, useAO: 1 });
    this.dof = mk(`uniform sampler2D t; uniform float asp,h; void main(){ vec4 c0=texture(t,vUv); float R=${tier.dofMax.toFixed(4)}; vec3 s=c0.rgb; float w=1.; float r0=abs(c0.a);
        float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;
        const int N=${tier.dof}; for(int i=0;i<N;i++){ float rr=sqrt((float(i)+.5)/float(N))*R; float a=float(i)*2.3999632+ph*.35; vec4 c=textureLod(t,vUv+vec2(cos(a)/asp,sin(a))*rr,min(${tier.dofLod.toFixed(1)},log2(1.+rr*h*.30))); float cr=abs(c.a); if(c.a>c0.a) cr=min(cr,r0*1.15+.0004); float k=smoothstep(rr-1.1/h,rr+1.1/h,cr); k/=(cr*cr*9e3+.35); s+=c.rgb*k; w+=k; }
        o=vec4(s/w,r0*h); }`, { t: null, asp: 1, h: 900 });
    this.down = mk(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 d){ return texture(t,vUv+d*px).rgb; }
      void main(){ vec3 c=s(vec2(0.))*.125+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625+(s(vec2(-2.,-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.,2.)))*.03125;
        if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,2.6,l); c=min(c,vec3(7.)); } o=vec4(c,1.); }`, { t: null, px: new Vector2(), first: 0 });
    this.up = mk(`uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; c+=texture(t,vUv+vec2(x,y)*px).rgb*w; } o=vec4(texture(b,vUv).rgb+c*k,1.); }`, { t: null, b: null, px: new Vector2(), k: 1 });
    this.out = mk(`uniform sampler2D t,b; uniform float bloom,expo,asp,time,fade,vig,sm; uniform vec2 px; 
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 q=vUv-.5; vec4 c4=texture(t,vUv); vec3 c=c4.rgb; if(sm>0.){ float k=clamp(c4.a*.45,0.,1.8); if(k>.12){ vec3 s=c*2.; for(int i=0;i<8;i++){ float a=float(i)*.7853982+.39; s+=texture(t,vUv+vec2(cos(a),sin(a))*px*k).rgb; } c=s/10.; } } vec3 bl=texture(b,vUv).rgb; c+=bl*bloom*vec3(1.,.86,.70);
        vec2 e=q*vec2(mix(1.,asp,.55),1.); c*=mix(1.,1.-smoothstep(.22,1.05,length(e)),vig); c=aces(c*expo);
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,c*c*(3.-2.*c),.12); c+=vec3(.010,.006,.006)*(1.-smoothstep(0.,.25,l)); c=mix(vec3(l),c,.96);
        c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); c*=fade; o=vec4(c,dot(c,vec3(.299,.587,.114))); }`, { t: null, b: null, bloom: 0.05, expo: 1, asp: 1, time: 0, fade: 1, vig: 0.8, sm: 1, px: new Vector2() });
    // 最后一步：沿边缘方向搜索的形态学抗锯齿（FXAA 思路），再叠一层极细的胶片颗粒以消除色带
    this.aa = mk(`uniform sampler2D t; uniform vec2 px; uniform float time; float L(vec2 u){ return textureLod(t,u,0.).a; }
      float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 aa(){ vec2 u=vUv; float m=L(u),n=L(u+vec2(0.,px.y)),s=L(u-vec2(0.,px.y)),e=L(u+vec2(px.x,0.)),w=L(u-vec2(px.x,0.)); float hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),rg=hi-lo; if(rg<max(.028,hi*.09)) return texture(t,u).rgb;
        float ne=L(u+px),nw=L(u+vec2(-px.x,px.y)),se=L(u+vec2(px.x,-px.y)),sw=L(u-px);
        float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e), ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s); bool hz=eh>=ev;
        float l1=hz?s:w,l2=hz?n:e,g1=abs(l1-m),g2=abs(l2-m),g=.25*max(g1,g2),st=hz?px.y:px.x,la; if(g1>=g2){ st=-st; la=.5*(l1+m); } else la=.5*(l2+m);
        vec2 c=u; if(hz) c.y+=st*.5; else c.x+=st*.5; vec2 of=hz?vec2(px.x,0.):vec2(0.,px.y),a=c-of,b=c+of; float ea=0.,eb=0.; bool da=false,db=false;
        for(int i=0;i<10;i++){ if(!da){ ea=L(a)-la; da=abs(ea)>=g; } if(!db){ eb=L(b)-la; db=abs(eb)>=g; } if(da&&db) break; float q=i<4?1.:i<7?2.:4.; if(!da) a-=of*q; if(!db) b+=of*q; }
        float d1=hz?u.x-a.x:u.y-a.y,d2=hz?b.x-u.x:b.y-u.y,d=min(d1,d2),po=.5-d/(d1+d2); bool ok=((d1<d2?ea:eb)<0.)!=(m<la); float f=ok?po:0.;
        float av=(2.*(n+s+e+w)+ne+nw+se+sw)/12.,sb=smoothstep(0.,1.,clamp(abs(av-m)/rg,0.,1.)); f=max(f,sb*sb*.55); if(hz) u.y+=f*st; else u.x+=f*st; return texture(t,u).rgb; }
      void main(){ vec3 c=aa(); c+=(h1(gl_FragCoord.xy+fract(time)*61.)-.5)*(.012+1./255.); o=vec4(c,1.); }`, { t: null, px: new Vector2(), time: 0 });
    this.ts = [];
  }
  setSize(w, h) {
    this.w = w; this.h = h; for (const t of this.ts) { t.depthTexture?.dispose(); t.dispose(); }
    const T = (w, h, o = {}) => { const t = new WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...o }); this.ts.push(t); return t; }; this.ts = [];
    this.scene = T(w, h, { depthBuffer: true, samples: this.tier.msaa }); this.scene.depthTexture = new DepthTexture(w, h, UnsignedIntType); this.scene.depthTexture.minFilter = this.scene.depthTexture.magFilter = NearestFilter;
    const k = this.tier.aoScale; this.a1 = T(w * k, h * k, { type: UnsignedByteType }); this.a2 = T(w * k, h * k, { type: UnsignedByteType });
    this.ldr = T(w, h, { type: UnsignedByteType }); this.p1 = T(w, h, this.tier.dof ? { generateMipmaps: true, minFilter: LinearMipmapLinearFilter } : {}); this.p2 = T(w, h); this.mips = []; let mw = w / 2, mh = h / 2; for (let i = 0; i < this.tier.bloom && mh > 8; i++) { this.mips.push([T(mw, mh), T(mw, mh)]); mw /= 2; mh /= 2; }
  }
  draw(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.quad, this.cam); }
  render(scene, camera, P) {
    const R = this.r, asp = this.w / this.h; R.setRenderTarget(this.scene); R.render(scene, camera); this.info = { calls: R.info.render.calls, tris: R.info.render.triangles };
    const D = this.scene.depthTexture, set = (m, o) => { for (const k in o) { const u = m.uniforms[k]; if (u.value && u.value.isVector2) u.value.set(o[k][0], o[k][1]); else u.value = o[k]; } }, nf = [camera.near, camera.far];
    const useAO = this.tier.ao > 0;
    if (useAO) {
      const w = this.a1.width, h = this.a1.height;
      set(this.ao, { tD: D, nf, px: [1 / w, 1 / h], asp, fy: Math.tan((camera.fov * Math.PI) / 360) }); this.draw(this.ao, this.a1);
      set(this.blurAO, { tD: D, nf, t: this.a1.texture, d: [1 / w, 0] }); this.draw(this.blurAO, this.a2); set(this.blurAO, { t: this.a2.texture, d: [0, 1 / h] }); this.draw(this.blurAO, this.a1);
    }
    set(this.pre, { tC: this.scene.texture, tA: this.a1.texture, tD: D, nf, focus: P.focus, ap: P.aperture, mx: this.tier.dofMax, useAO: useAO ? 1 : 0 }); this.draw(this.pre, this.p1);
    let src = this.p1; if (this.tier.dof) { set(this.dof, { t: this.p1.texture, asp, h: this.h }); this.draw(this.dof, this.p2); src = this.p2; }
    let s = src; this.mips.forEach(([a], i) => { set(this.down, { t: s.texture, px: [1 / s.width, 1 / s.height], first: i ? 0 : 1 }); this.draw(this.down, a); s = a; });
    for (let i = this.mips.length - 2; i >= 0; i--) { const [a, b] = this.mips[i]; set(this.up, { t: s.texture, b: a.texture, px: [1 / s.width, 1 / s.height], k: 0.9 }); this.draw(this.up, b); s = b; }
    set(this.out, { t: src.texture, b: s.texture, bloom: P.bloom, expo: P.exposure, asp, time: P.time, fade: P.fade, sm: this.tier.dof ? 1 : 0, px: [1 / this.w, 1 / this.h] }); this.draw(this.out, this.ldr); set(this.aa, { t: this.ldr.texture, px: [1 / this.w, 1 / this.h], time: P.time }); this.draw(this.aa, null);
  }
}
