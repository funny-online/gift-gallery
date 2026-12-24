import { Stage } from './stage.js';
import { U, C3 } from './mat.js';
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1080), H = Math.round(W * 16 / 9);
async function boot() {
  const gl = document.querySelector('#gl'), out = document.querySelector('#out'); out.width = W; out.height = H; const ctx = out.getContext('2d'), S = new Stage(gl, W, H, q.get('q') || 'high');
  const M = await import(q.get('m') === 'studio' ? './studio.js' : './show.js'), show = await M.make(S, q);
  window.seek = (t, n = 1) => { const T0 = performance.now(), r = S.frame(show.time ? show.time(t) : t, (x) => show.pose(x, t), n, show.shutter?.(t) ?? 1 / 60); ctx.drawImage(gl, 0, 0, W, H); show.over?.(ctx, t, W, H); return { ...r, ms: Math.round(performance.now() - T0) }; };
  window.S = S; if (!q.has('hold')) { const t0 = performance.now(), loop = () => { window.seek(((performance.now() - t0) / 1000) % show.DUR); requestAnimationFrame(loop); }; loop(); } window.READY = true;
}
boot().catch((e) => { console.error(e.stack || e); window.FAIL = String(e); });
