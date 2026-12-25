import { WebGLRenderer, Scene, PerspectiveCamera, NoToneMapping, PCFShadowMap, Vector3, ShaderChunk } from 'three';
import { loadConfig, UI } from './config.js';
import { loadFonts } from './text.js';
import { bakeAll } from './textures.js';
import { makeMaterials } from './materials.js';
import { Stage, makeEnvironment } from './stage.js';
import { Casing } from './casing.js';
import { Mechanism } from './mechanism.js';
import { Flower } from './flower.js';
import { Tape } from './tape.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { camera, pose, cues, setPlaque, CUE, LABELS } from './director.js';
import { PITCHES, MUSIC_END } from './music.js';
import { D } from './dims.js';
import { clamp, lerp, TAU, smooth } from './util.js';

const TURNS = 2, TEETH = 24, STEP = TAU / TEETH, FULL = TURNS * TAU;
const q0 = new URLSearchParams(location.search);
const TIERS = {
  high: { name: 'high', dpr: 2, ss: q0.has('test') ? 0 : 1.6, px: 3.4e6, shadow: 2048, msaa: 4, ao: 10, aoScale: 0.5, dof: 56, dofMax: 0.0120, dofLod: 1.7, bloom: 6, tex: 1, dust: 70, sh: 14 },
  mid: { name: 'mid', dpr: 1.75, px: 1.7e6, shadow: 1536, msaa: 4, ao: 6, aoScale: 0.5, dof: 28, dofMax: 0.0100, dofLod: 2.2, bloom: 5, tex: 0.75, dust: 50, sh: 9 },
  low: { name: 'low', dpr: 1.25, px: 0.8e6, shadow: 1024, msaa: 2, ao: 0, aoScale: 0.5, dof: 0, dofMax: 0.008, dofLod: 0, bloom: 4, tex: 0.5, dust: 26, sh: 5 },
};
const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);

function pickTier(r) {
  if (TIERS[q.get('q')]) return TIERS[q.get('q')];
  const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const coarse = matchMedia('(pointer:coarse)').matches, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  if (/swiftshader|llvmpipe|software/i.test(n) || mem <= 2 || cores <= 2 || /Mali-4|Mali-T|Adreno \(TM\) [345]\d\d\b|PowerVR/i.test(n)) return TIERS.low;
  if (coarse || /Intel\(R\) (U?HD|HD)/i.test(n) || mem <= 4) return TIERS.mid;
  return TIERS.high;
}

async function boot() {
  const cfg = await loadConfig(), ui = UI[cfg.lang];
  document.documentElement.lang = cfg.lang === 'zh' ? 'zh-CN' : 'en'; document.title = ui.title(cfg.to);
  $('#load span').textContent = ui.loading; $('#poster').textContent = ui.poster; $('#replay span').textContent = ui.replay;
  if (q.has('test')) document.body.classList.add('test');
  const cv = $('#c'); let R;
  try { R = new WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('test') }); } catch (e) { document.body.classList.add('fail'); $('#load span').textContent = ui.fail; throw e; }
  const tier = { ...pickTier(R) };
  // three 自带 5 点软阴影在大半影下噪点明显，换成更多采样
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, `shadow=0.; for(int i=0;i<${tier.sh};i++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,${tier.sh},phi)*radius,shadowCoord.z)); shadow/=${tier.sh}.;`);
  R.toneMapping = NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = PCFShadowMap; R.info.autoReset = false; R.setClearColor(0x050302, 1);

  await loadFonts(cfg); await tick();
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 1, 60), T = bakeAll(R, tier.tex); await tick();
  scene.environment = makeEnvironment(R);
  // 每个采样点先做可逆压缩再参与多重采样解析，消除高光边缘的锯齿；后期第一步会还原
  ShaderChunk.tonemapping_fragment += '\n gl_FragColor.rgb=max(gl_FragColor.rgb,0.); gl_FragColor.rgb/=1.+max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));\n';
  // 多重采样时边缘像素的法线会外插到三角形之外，产生成串亮点：改用质心插值，并把背向镜头的法线拉回轮廓上
  for (const k of ['normal_pars_vertex', 'normal_pars_fragment']) ShaderChunk[k] = ShaderChunk[k].replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;');
  ShaderChunk.normal_fragment_maps += '\n { vec3 vd=normalize(vViewPosition); float nv=dot(normal,vd); if(nv<.06) normal=normalize(normal+vd*(.06-nv)); }\n';
  const M = makeMaterials(T, tier), stage = new Stage(scene, M, tier); await tick();
  const box = new Casing(scene, M), mech = new Mechanism(scene, M); await tick();
  const flower = new Flower(scene, M, T, cfg), tape = new Tape(scene, T, cfg, tier.tex), post = new Post(R, tier), snd = new Sound(); snd.build(cues()); setPlaque(flower.pw, flower.plH);

  // ---------- 状态 ----------
  const S = { wind: 0, lock: 0, target: 0, vel: 0, T: -1, time: 0, intro: 0, engage: 0, par: { x: 0, y: 0 }, parT: { x: 0, y: 0 }, drag: false, key: false, paused: q.has('freeze'), ended: false };
  const vib = new Float32Array(PITCHES.length).fill(-9); const pi = new Map(PITCHES.map((m, i) => [m, i])); const queue = [];
  let W = 0, H = 0, dpr = 1, scale = +q.get('scale') || 1;
  const resize = () => { W = innerWidth; H = innerHeight; dpr = Math.max(Math.min(devicePixelRatio || 1, tier.dpr), tier.ss || 0) * scale; const k = Math.sqrt(Math.min(1, tier.px / (W * H * dpr * dpr))); R.setPixelRatio(dpr * k); R.setSize(W, H, false); post.setSize(cv.width, cv.height); stage.layout(W / H); };
  addEventListener('resize', () => { resize(); if (S.paused) frame(); }); resize();

  let foot = 0; const proj = new Vector3(), center = { x: 0, y: 0, r: 60 };
  const project = (x, y, z) => { proj.set(x, y, z).project(cam); return [(proj.x * 0.5 + 0.5) * W, (0.5 - proj.y * 0.5) * H]; };

  // 音片：销钉先顶弯，再弹开衰减
  const vibF = (i) => { const d = S.T - vib[i]; if (d < -0.12 || d > 0.9) return 0; if (d < 0) return -0.075 * smooth(d, -0.12, 0); return 0.05 * Math.exp(-d * 6) * Math.cos(d * 95); };

  function frame() {
    const p = pose(S.T), wa = S.wind;
    while (queue.length && queue[0].t < S.T + 0.12) vib[pi.get(queue[0].m)] = queue.shift().t;
    mech.update(p.th, wa, p.iris, S.T > 0 ? vibF : null, p.slide); box.update(p.lid, mech.keyAngle, p.hasp);
    flower.update(p.rise, p.bt, p.core, p.pr, p.un, p.glow, Math.sin(S.time * 0.9) * p.bloom); tape.update(p.tape, S.time);
    const f = camera(cam, S, W / H, S.par); stage.update(S, p.open, p.bloom, cv.height);
    const key = project(0, D.KEY.y, D.KEY.z), k2 = project(0.62, D.KEY.y, D.KEY.z); foot = project(-1.2, 0, 1.55)[1]; if (W < H * 0.9 && S.engage < 1) foot = lerp(Math.max(foot, project(-2.5, 0, 2.95)[1]), foot, S.engage); center.x = key[0]; center.y = key[1]; center.r = Math.hypot(k2[0] - key[0], k2[1] - key[1]);
    R.info.reset();
    post.render(scene, cam, { ...f, bloom: 0.036, exposure: lerp(0.98, 1.06, p.bloom) + (W < H * 0.9 ? 0.14 * S.engage * (1 - smooth(S.T, 0, 2.5)) : 0), time: S.paused ? 0 : S.time, fade: smooth(S.intro, 0, 0.35) }); hud();
  }

  // ---------- 界面 ----------
  const hint = $('#hint'), ring = $('#ring'), prog = $('#prog'), head = $('#head'), body = document.body; let hintTxt = '', idle = 0;
  const say = (t) => { if (t !== hintTxt) { hintTxt = t; $('#hintText').textContent = t; } };
  function hud() {
    const r = clamp(center.r, 74, 230), w = S.wind / FULL; ring.style.transform = `translate(${center.x}px,${center.y}px)`; ring.style.setProperty('--r', r + 'px'); ring.style.setProperty('--u', String(100 / r));
    prog.style.strokeDashoffset = String(1 - clamp(w)); head.style.transform = `rotate(${clamp(w) * 360}deg)`; hint.style.transform = `translate(${W / 2}px,${Math.min(Math.max(center.y + r * 1.24 + 14, foot + 14), H - 70)}px) translateX(-50%)`;
    const pre = S.T < 0 && S.intro > 0.85; body.classList.toggle('pre', pre); body.classList.toggle('winding', S.drag || S.key); body.classList.toggle('touched', S.wind > 0.3); body.classList.toggle('playing', S.T >= 0); body.classList.toggle('ended', S.T > CUE.end);
    say(w > 0.995 ? ui.done : S.wind > 0.3 ? ui.more : ui.hint); ring.setAttribute('aria-valuenow', String(Math.round(w * 100)));
  }
  ring.setAttribute('aria-label', ui.key); $('#desc').textContent = '';
  const muteB = $('#mute'); const setMute = (m) => { snd.mute(m); muteB.setAttribute('aria-pressed', String(m)); muteB.setAttribute('aria-label', m ? ui.unmute : ui.mute); try { localStorage.setItem('gift-mute', m ? '1' : ''); } catch { /* 无存储权限 */ } };
  let m0 = false; try { m0 = !!localStorage.getItem('gift-mute'); } catch { /* 同上 */ } setMute(m0); muteB.onclick = () => { setMute(!snd.muted); };

  // ---------- 上弦：指针绕发条转动，带弹性滞后、棘齿锁止与越来越大的阻力 ----------
  let last = null; const ang = (e) => Math.atan2(e.clientY - center.y, e.clientX - center.x);
  addEventListener('pointerdown', (e) => { if (e.target.closest('button') || S.T >= 0 || S.intro < 0.6) return; snd.unlock(); S.drag = true; last = { clientX: e.clientX, clientY: e.clientY }; S.target = S.wind; S.id = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ } });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || !S.drag) { S.parT.x = (e.clientX / W - 0.5) * 2; S.parT.y = (e.clientY / H - 0.5) * 2; }
    if (!S.drag || e.pointerId !== S.id) return;
    // 前后两点都相对「当前」中心求角，镜头推近不会凭空产生转角
    let d = ang(e) - ang(last); d -= Math.round(d / TAU) * TAU; last = { clientX: e.clientX, clientY: e.clientY }; const dist = Math.hypot(e.clientX - center.x, e.clientY - center.y); if (dist < center.r * 0.16) return;
    S.target = clamp(S.target + d, S.lock - STEP * 0.5, S.wind + 1.5);
  });
  const release = (e) => { if (e && e.pointerId !== undefined && e.pointerId !== S.id) return; S.drag = false; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', () => { S.drag = S.key = false; });
  addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'ArrowRight') && S.T < 0 && !e.target.closest?.('button')) { e.preventDefault(); snd.unlock(); S.key = true; } if (e.code === 'KeyM') setMute(!snd.muted); });
  addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowRight') S.key = false; });

  function windStep(dt) {
    if (S.T >= 0) return; const w = clamp(S.wind / FULL);
    if (S.key) S.target = Math.min(S.wind + 0.6, S.target + dt * lerp(4.6, 3.0, w));
    const active = S.drag || S.key, before = Math.floor(S.wind / STEP + 1e-4);
    if (active) { // 弹簧拉着发条走：越紧越滞后，过齿时先顶住再滑落
      const f = (S.wind / STEP) % 1, tooth = 1 - 0.55 * Math.sin(Math.min(1, f * 1.25) * Math.PI), k = lerp(17, 6.5, w) * tooth; S.wind += (S.target - S.wind) * (1 - Math.exp(-k * dt)); S.vel = 0; if (S.wind < S.lock) S.wind = S.lock;
    } else { S.vel += ((S.lock - S.wind) * 900 - S.vel * 38) * dt; S.wind += S.vel * dt; if (S.wind < S.lock) { S.wind = S.lock; S.vel *= -0.25; } S.target = S.wind; }
    const now = Math.floor(S.wind / STEP + 1e-4);
    if (now > before) { S.lock = now * STEP; const n = Math.min(3, now - before); for (let i = 0; i < n; i++) setTimeout(() => snd.click(w), i * 18); if (now % 5 === 0) snd.creak(w); navigator.vibrate?.(w > 0.7 ? 9 : 5); }
    if (S.wind >= FULL - 1e-3) { S.wind = S.lock = FULL; start(); }
  }
  function start() { S.drag = S.key = false; S.T = 0; queue.length = 0; snd.reset(); navigator.vibrate?.([14, 40, 22]); $('#desc').textContent = ui.scene(cfg); }
  function reset() { if (S.T < 0) return; snd.silence(); body.classList.add('blink'); setTimeout(() => { Object.assign(S, { wind: 0, lock: 0, target: 0, vel: 0, T: -1, intro: 0.36, engage: 0 }); queue.length = 0; vib.fill(-9); snd.reset(); $('#desc').textContent = ''; body.classList.remove('blink'); }, 480); }
  $('#replay').onclick = () => { snd.unlock(); reset(); };

  // ---------- 主循环与自动降级 ----------
  let prev = 0, acc = 0, cnt = 0, hidden = false, calm = 0; const slow = matchMedia('(prefers-reduced-motion:reduce)').matches;
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; snd.pause(hidden); prev = 0; });
  function loop(ts) {
    requestAnimationFrame(loop); if (S.paused || hidden) { prev = 0; return; }
    const raw = prev ? (ts - prev) / 1000 : 1 / 60; prev = ts; const dt = Math.min(raw, 0.25);
    S.time += dt; S.intro = Math.min(1, S.intro + dt / 2.8); let left = dt; while (left > 0) { const h = Math.min(left, 1 / 90); windStep(h); left -= h; }
    const eng = S.T >= 0 || S.drag || S.key || S.wind > 0.3 ? 1 : 0; S.engage += (eng - S.engage) * (1 - Math.exp(-dt * 1.9));
    if (S.T >= 0) { S.T += dt; snd.run(S.T, (n) => queue.push(n)); }
    const pk = slow || S.drag ? 0 : 1; S.par.x += (S.parT.x * pk - S.par.x) * (1 - Math.exp(-dt * 2.2)); S.par.y += (S.parT.y * pk - S.par.y) * (1 - Math.exp(-dt * 2.2));
    frame(); adapt(raw);
  }
  let level = 0;
  function adapt(raw) { // 连续低于约 40 帧就先降分辨率，再关采样最重的后期
    if (q.get('q') || raw > 0.5) return; acc += raw; if (++cnt < 40) return; const avg = acc / cnt; acc = cnt = 0;
    if (avg < 0.0245) { calm++; return; } calm = 0; if (level >= 5) return; level++;
    if (level === 1) scale = 0.82; else if (level === 2) { tier.ao = 0; } else if (level === 3) { tier.dof = 0; scale = 0.72; } else if (level === 4) { stage.key.shadow.autoUpdate = true; tier.msaa = 0; scale = 0.62; } else scale = 0.5;
    resize();
  }

  // ---------- 测试接口 ----------
  const api = {
    config: cfg, labels: LABELS, cues: CUE, tier: tier.name, state: S,
    /** 跳到标签（poster/wind/open/bud/bloom/plaque/message/end）或释放后的秒数，并停住时间 */
    seek(t, { wind = 0.55, time = 4 } = {}) {
      S.paused = true; S.intro = 1; S.time = time; S.par.x = S.par.y = 0; vib.fill(-9); queue.length = 0;
      if (t === 'poster') Object.assign(S, { T: -1, wind: 0, lock: 0, engage: 0 }); else if (t === 'wind') Object.assign(S, { T: -1, wind: FULL * wind, lock: Math.floor((FULL * wind) / STEP) * STEP, engage: 1 }); else Object.assign(S, { T: typeof t === 'number' ? t : LABELS[t], wind: FULL, lock: FULL, engage: 1 });
      frame(); return api.stats();
    },
    /** 渲染单帧；dt 秒内推进环境时间 */
    renderFrame(dt = 0) { S.time += dt; if (S.T >= 0) S.T += dt; frame(); return api.stats(); },
    resume() { S.paused = false; }, pause() { S.paused = true; },
    stats: () => ({ T: S.T, wind: S.wind / FULL, ...post.info, geometries: R.info.memory.geometries, textures: R.info.memory.textures, w: cv.width, h: cv.height, key: { ...center }, name: flower.nameFit, note: tape.fitInfo }),
    setScale(s) { scale = s; resize(); if (S.paused) frame(); },
    /** 只统计主渲染通道（不含阴影与后期） */
    measure() { const a = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; frame(); const r = { ...post.info }; R.shadowMap.autoUpdate = a; return r; },
    gears: () => mech.report(), cam, scene, sound: snd, keyCenter: center,
  };
  window.__gift = api;
  const at0 = q.get('t'); if (at0) api.seek(at0 in LABELS || at0 === 'wind' ? at0 : parseFloat(at0)); else if (S.paused) api.seek('poster'); else frame();
  body.classList.add('ready'); requestAnimationFrame(loop);
  window.dispatchEvent(new Event('gift-ready'));
}
const tick = () => new Promise((r) => setTimeout(r, 0));
boot().catch((e) => { console.error(e); document.body.classList.add('fail'); });
