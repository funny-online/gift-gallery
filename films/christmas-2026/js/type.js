// 字幕：逐字自虚而实浮现，落在抖音界面遮挡之外的安全区（上 11%～下 24%、右侧留 130px）
import { clamp, smooth, lerp, spring } from '../../../gifts/brass-music-box/js/util.js';
import { bar, CUE } from './cues.js';
const SONG = '"Gift Song"', KAI = '"Gift Kai"';
export const LINES = [
  { a: 0.15, b: 4.9, y: 0.185, s: 58, f: SONG, w: 600, sp: 8, text: ['今年的圣诞礼物', '送给屏幕前的每一个你'], lh: 1.62 },
  { a: bar(9) + 0.25, b: bar(12) + 0.5, y: 0.185, s: 62, f: SONG, w: 600, sp: 10, text: ['每一扇亮起的窗', '都是一个你'], lh: 1.6 },
  { a: bar(13) + 0.35, b: bar(16) - 0.35, y: 0.185, s: 62, f: SONG, w: 600, sp: 10, text: ['是你们，一盏一盏', '点亮了我的这一年'], lh: 1.6 },
  { a: CUE.title, b: 99, y: 0.128, s: 172, f: SONG, w: 600, sp: 26, text: ['圣诞快乐'], lh: 1, gold: 1, step: 0.20 },
  { a: CUE.title + 1.7, b: 99, y: 0.203, s: 50, f: SONG, w: 600, sp: 9, text: ['愿每个夜晚，都有灯为你亮着'], lh: 1.5, step: 0.06 },
];
export async function loadType() { const all = LINES.map((l) => l.text.join('')).join('') + '谢谢你们，陪我走过这一年。—…'; await Promise.all([document.fonts.load(`600 80px ${SONG}`, all), document.fonts.load(`500 60px ${KAI}`, all), document.fonts.load('500 60px "Gift Latin"', 'A—')]); }
let tmp;
export function drawText(c, t, W, H, vis = 1) {
  const k = W / 1080; tmp ||= document.createElement('canvas');
  for (const l of LINES) { if (t < l.a - 0.05 || t > l.b + 0.8) continue; const out = vis * (1 - smooth(t, l.b, l.b + 0.65)), size = l.s * k, step = l.step ?? 0.085; let n = 0;
    c.save(); c.font = `${l.w} ${size}px ${l.f}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    // 字后极淡的暗雾，保证在亮处也读得清
    const total = [...l.text.join('')].length * step, fog = smooth(t, l.a, l.a + 1.2) * out, cy = l.y * H + (l.text.length - 1) * size * l.lh / 2, g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(6,7,14,${0.56 * fog})`); g.addColorStop(0.5, `rgba(6,7,14,${0.32 * fog})`); g.addColorStop(1, 'rgba(6,7,14,0)'); c.save(); c.translate(W / 2, cy); c.scale(W * 0.62, size * (l.text.length * l.lh * 0.9 + 1.1)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    l.text.forEach((s, li) => { const ch = [...s], ws = ch.map((x) => c.measureText(x).width + l.sp * k), punct = (x) => '，。'.includes(x), tw = ws.reduce((a, b, i) => a + b * (punct(ch[i]) ? 0.62 : 1), 0) - l.sp * k; let x = W / 2 - tw / 2; const y = l.y * H + li * size * l.lh;
      ch.forEach((q, i) => { const w = ws[i] * (punct(q) ? 0.62 : 1), p = t - l.a - n * step; n++; const a = smooth(p, 0, l.gold ? 1.1 : 0.7) * out, cx = x + (ws[i] - l.sp * k) / 2; x += w; if (a <= 0.002) return; const rise = (1 - smooth(p, 0, 1.0)) * size * 0.22, bl = (1 - smooth(p, 0, 0.75)) * size * 0.16 + (1 - out) * size * 0.10;
        c.save(); c.globalAlpha = a; c.filter = bl > 0.4 ? `blur(${bl.toFixed(2)}px)` : 'none'; c.shadowColor = l.gold ? 'rgba(255,150,50,.55)' : 'rgba(255,170,90,.38)'; c.shadowBlur = size * (l.gold ? 0.20 : 0.30);
        if (l.gold) { const gr = c.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5); gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.42, '#ffdf9a'); gr.addColorStop(0.56, '#e9b35a'); gr.addColorStop(1, '#ffe9bd'); c.fillStyle = gr; } else c.fillStyle = '#fff3df';
        if (!l.gold) { c.save(); c.shadowColor = 'rgba(8,5,8,.85)'; c.shadowBlur = size * 0.34; c.fillText(q, cx, y + rise); c.fillText(q, cx, y + rise); c.restore(); }
        c.fillText(q, cx, y + rise); c.restore();
        if (l.gold) { const sw = ((t - l.a - 1.7) / 1.5) * W * 1.5 - W * 0.2, dd = Math.abs(cx - sw) / (W * 0.10); if (dd < 1) { c.save(); c.globalAlpha = a * Math.pow(1 - dd, 2) * 0.9; c.fillStyle = '#fff'; c.shadowColor = '#ffe2a8'; c.shadowBlur = size * 0.28; c.fillText(q, cx, y); c.restore(); } } }); });
    c.restore(); }
}
