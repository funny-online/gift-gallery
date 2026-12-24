// 圣诞八音盒 · 致每一个你。竖屏短片：每一帧都是时间的纯函数，window.seek(t) 画出第 t 秒
import { WebGLRenderer, Scene, PerspectiveCamera, NoToneMapping, PCFShadowMap, Vector3, ShaderChunk, Color } from 'three';
import { bakeAll } from '../../../gifts/brass-music-box/js/textures.js';
import { makeMaterials } from '../../../gifts/brass-music-box/js/materials.js';
import { Casing } from '../../../gifts/brass-music-box/js/casing.js';
import { Mechanism } from '../../../gifts/brass-music-box/js/mechanism.js';
import { Tape, TAPE_LEN } from '../../../gifts/brass-music-box/js/tape.js';
import { Post } from '../../../gifts/brass-music-box/js/post.js';
import { PITCHES } from '../../../gifts/brass-music-box/js/music.js';
import { clamp, lerp, smooth, smoother, spring, deg, TAU } from '../../../gifts/brass-music-box/js/util.js';
import { makeEnv, XmasStage } from './set.js';
import { World } from './world.js';
import { drawText, loadType } from './type.js';
import { camera } from './camera.js';
import { CUE, DUR, MUSIC0 } from './cues.js';
import { MELODY } from './score.js';

const q = new URLSearchParams(location.search), W = +(q.get('w') || 1080), H = Math.round(W * 16 / 9);
const TIER = { high: { shadow: 2048, msaa: 4, ao: 8, aoScale: 0.5, dof: 44, dofMax: 0.0125, dofLod: 2, bloom: 6, tex: 1, dust: 1, sh: 10 }, draft: { shadow: 1024, msaa: 0, ao: 4, aoScale: 0.5, dof: 18, dofMax: 0.0125, dofLod: 2.4, bloom: 5, tex: 0.5, dust: 1, sh: 5 } }[q.get('q') || 'high'];

async function boot() {
  const gl = document.querySelector('#gl'), out = document.querySelector('#out'), R = new WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); out.width = W; out.height = H; const ctx = out.getContext('2d');
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, `shadow=0.; for(int i=0;i<${TIER.sh};i++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,${TIER.sh},phi)*radius,shadowCoord.z)); shadow/=${TIER.sh}.;`);
  R.toneMapping = NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = PCFShadowMap; R.setClearColor(0x050302, 1); R.setPixelRatio(1); R.setSize(W, H, false);
  await loadType(); const scene = new Scene(), cam = new PerspectiveCamera(26, W / H, 0.1, 60), T = bakeAll(R, TIER.tex); scene.environment = makeEnv(R);
  ShaderChunk.tonemapping_fragment += '\n gl_FragColor.rgb=max(gl_FragColor.rgb,0.); gl_FragColor.rgb/=1.+max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));\n';
  for (const k of ['normal_pars_vertex', 'normal_pars_fragment']) ShaderChunk[k] = ShaderChunk[k].replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;');
  ShaderChunk.normal_fragment_maps += '\n { vec3 vd=normalize(vViewPosition); float nv=dot(normal,vd); if(nv<.06) normal=normalize(normal+vd*(.06-nv)); }\n';
  const M = makeMaterials(T, TIER); M.velvet.color = new Color(0x930b08); M.velvetWall.color = new Color(0x7c0a08); // 盒内换成圣诞红丝绒
  const stage = new XmasStage(scene, M, TIER); stage.layout(0.5); stage.decor(M);
  const box = new Casing(scene, M), mech = new Mechanism(scene, M), world = new World(scene, M, T), tape = new Tape(scene, T, { message: '谢谢你们，\n陪我走过这一年。', from: '' }, TIER.tex), post = new Post(R, TIER); post.setSize(W, H);
  const pi = MELODY.map((n) => ({ t: MUSIC0 + n.t, i: PITCHES.reduce((b, m, i) => (Math.abs(m - n.m - 12) < Math.abs(PITCHES[b] - n.m - 12) ? i : b), 0) }));
  const vib = (T) => (i) => { let s = 0; for (const n of pi) if (n.i === i) { const d = T - n.t; if (d > -0.12 && d < 0) s = -0.075 * smooth(d, -0.12, 0); else if (d >= 0 && d < 0.9) s = 0.05 * Math.exp(-d * 6) * Math.cos(d * 95); } return s; };
  const S = { time: 0 };

  window.seek = (t) => {
    t = clamp(t, 0, DUR); S.time = t;
    // 发条先被拧紧（一格一格），再缓缓放开
    const windT = clamp(t / 2.5) * 13, wi = Math.floor(windT), wound = (wi + smooth(windT - wi, 0.0, 0.55)) * (TAU / 24) * 1.35, th = Math.max(0, t - 2.65) * 0.34 * smooth(t, 2.65, 3.6);
    const lid = deg(6) * spring(t - CUE.crack, 7, 0.75) + deg(100) * spring(t - CUE.lid, 2.05, 0.82), open = smooth(lid, 0.03, 1.2);
    mech.update(th, 0.35 + wound, 0, t > MUSIC0 ? vib(t) : null, 0); mech.irisM.visible = false; box.update(lid, mech.keyAngle, spring(t - CUE.hasp, 8, 0.7));
    world.update(t, H); const f = (() => { const x = smoother(t - CUE.tape, 0, 3.6), n = 22, k = x * n, i = Math.floor(k); return (i + smooth(k - i, 0.05, 0.75)) / n; })(); tape.update(TAPE_LEN * 0.94 * f, t);
    const c = camera(cam, t, W / H); const star = smooth(t, CUE.star, CUE.star + 1.2); stage.look(t, open, star, world.lit, H, cam, c); cam.updateMatrixWorld();
    const flash = t > CUE.star ? Math.exp(-(t - CUE.star) * 2.6) : 0; R.info.reset();
    const end = smooth(t, DUR - 0.55, DUR - 0.03);
    post.render(scene, cam, { ...c, bloom: 0.050 + 0.012 * flash + 0.012 * star, exposure: 1.04 + 0.05 * star + 0.07 * flash, time: t, fade: (1 - end) });
    ctx.drawImage(gl, 0, 0, W, H); drawText(ctx, t, W, H, 1 - end); return { t, ...post.info, focus: c.focus };
  };
  window.scene3 = { scene, cam, world, stage, R }; window.FILM = { DUR, CUE }; if (!q.has('hold')) { const t0 = performance.now(); const loop = () => { window.seek(((performance.now() - t0) / 1000) % DUR); requestAnimationFrame(loop); }; loop(); } else window.seek(+q.get('hold') || 0); window.READY = true;
}
boot().catch((e) => { console.error(e.stack || e); window.FAIL = String(e); });
