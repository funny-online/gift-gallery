// 《雪夜来客》剪影纸雕：九个镜头接成整片。时间都以秒计；帧名 k1..k9 是各镜头的关键画面
import { Group } from 'three';
import { SHOTS } from './shots.js';
import { T, DUR, KEY } from './beats.js';
import { smooth, clamp } from './util.js';

const CAPS = [['今夜，他路过这座小镇', 1.75, 4.15, 0.205], ['每扇窗里，都亮着灯', T[4] + 0.25, T[4] + 2.15, 0.205]]; // 文字, 起, 止, 画面高度
const time = (t) => (KEY[t] ? T[+t[1] - 1] + KEY[t] : clamp(+t || 0, 0, DUR - 1e-3));
export async function make(St) {
  await Promise.all([document.fonts.load('600 64px "Gift Song"', '圣诞快乐玩具铺'), document.fonts.load('400 48px "Gift Kai"', '愿你也被这个夜晚温柔以待' + CAPS.map((c) => c[0]).join(''))]);
  const L = {}, build = (k) => { const G = new Group(); St.scene.add(G); L[k] = { G, pose: SHOTS[k](G, St) }; };
  return { DUR, time, pose(x, t0) {
    let i = 0; while (i < 8 && time(t0) >= T[i + 1] - 1e-6) i++; const k = i === 2 ? 'k2' : `k${i + 1}`, t = x - T[i === 2 ? 1 : i], c = St.cam; if (!L[k]) build(k); for (const q in L) L[q].G.visible = q === k;
    c.fov = 40; c.up.set(0, 1, 0); c.position.set(0, 8, 24); c.lookAt(0, 8, 0); const g = { focus: 24, aperture: 0.0026, bloom: 0.14, vg: 0.30, ex: 1.0, shC: [0, 8, -8], shS: 15, ...L[k].pose(Math.max(0, t), c) };
    L[k].G.traverse((m) => { const u = m.material?.uniforms; if (u?.uPx) u.uPx.value = St.H; if (u?.uFo) { u.uFo.value = g.focus; u.uAp.value = 0.012; } }); return g; },
  over(ctx, t0, W, H) { // 字幕：楷体，一个字一个字浮出来
    const t = time(t0); for (const [s, a, b, y] of CAPS) { if (t < a || t > b + 0.4) continue; const z = W * 0.0535, sp = z * 1.12, n = s.length, out = 1 - smooth(t, b, b + 0.4); ctx.save(); ctx.font = `400 ${z}px "Gift Kai"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; [...s].forEach((ch, i) => { const u = smooth(t, a + i * 0.055, a + i * 0.055 + 0.42); ctx.globalAlpha = u * out; const x = W / 2 + (i - (n - 1) / 2) * sp, yy = H * y + (1 - u) * z * 0.35; ctx.shadowColor = 'rgba(40,12,50,.75)'; ctx.shadowBlur = z * 0.5; ctx.fillStyle = '#fff0da'; ctx.fillText(ch, x, yy); ctx.shadowColor = 'rgba(255,176,90,.65)'; ctx.shadowBlur = z * 0.30; ctx.fillText(ch, x, yy); }); ctx.restore(); } } };
}
