// 《雪夜来客》剪影纸雕：九个镜头接成整片。时间都以秒计；帧名 k1..k9 是各镜头的关键画面
import { Group } from 'three';
import { SHOTS } from './shots.js';
import { SEG, DUR, KEY, CAPS } from './beats.js';
import { smooth, clamp } from './util.js';

const Y = 0.205, time = (t) => KEY[t] ?? clamp(+t || 0, 0, DUR - 1e-3); // Y：字幕在画面里的高度
const KICK = { k4: 0.10, k5: 0.10, k6: 0.09, k7: 0.09 }; // 硬切之后镜头略微后弹，切得更有力
export async function make(St) {
  await Promise.all([document.fonts.load('600 64px "Gift Song"', '圣诞快乐玩具铺'), document.fonts.load('400 48px "Gift Kai"', '愿你也被这个夜晚温柔以待' + CAPS.map((c) => c[0]).join(''))]);
  const L = {}, build = (k) => { const G = new Group(); St.scene.add(G); L[k] = { G, pose: SHOTS[k](G, St) }; };
  return { DUR, time, pose(x, t0) {
    let i = 0; while (i < SEG.length - 1 && time(t0) >= SEG[i + 1].t0 - 1e-6) i++; const { k, warp, t0: a } = SEG[i], q = Math.max(0, x - a), t = warp(q), c = St.cam; if (!L[k]) build(k); for (const n in L) L[n].G.visible = n === k;
    c.fov = 40; c.up.set(0, 1, 0); c.position.set(0, 8, 24); c.lookAt(0, 8, 0); const g = { focus: 24, aperture: 0.0026, bloom: 0.14, vg: 0.30, ex: 1.0, shC: [0, 8, -8], shS: 15, ...L[k].pose(Math.max(0, t), c) }; if (KICK[k]) { c.fov *= 1 - KICK[k] * Math.exp(-q * 5.5); c.updateProjectionMatrix(); }
    L[k].G.traverse((m) => { const u = m.material?.uniforms; if (u?.uPx) u.uPx.value = St.H; if (u?.uFo) { u.uFo.value = g.focus; u.uAp.value = 0.012; } }); return g; },
  over(ctx, t0, W, H) { // 字幕：楷体，一个字一个字浮出来
    const t = time(t0); for (const [s, a, b] of CAPS) { if (t < a || t > b + 0.4) continue; const z = W * 0.0535, sp = z * 1.12, n = s.length, out = 1 - smooth(t, b, b + 0.4); ctx.save(); ctx.font = `400 ${z}px "Gift Kai"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; [...s].forEach((ch, i) => { const u = smooth(t, a + i * 0.04, a + i * 0.04 + 0.30); ctx.globalAlpha = u * out; const x = W / 2 + (i - (n - 1) / 2) * sp, yy = H * Y + (1 - u) * z * 0.35; ctx.fillStyle = '#fff0da'; for (const [c, q] of [['rgba(34,8,44,.85)', 1.1], ['rgba(34,8,44,.95)', 0.55], ['rgba(34,8,44,1)', 0.22]]) { ctx.shadowColor = c; ctx.shadowBlur = z * q; ctx.fillText(ch, x, yy); } ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.fillText(ch, x, yy); }); ctx.restore(); } } };
}
