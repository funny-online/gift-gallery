// 核对齿轮：中心距=节圆半径之和、转速比=齿数反比、任意时刻齿对准齿槽、配合件不重叠。用法：node tools/check-gears.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 320, height: 200 } }); await p.goto('http://localhost:8123/gift-gallery/gifts/brass-music-box/?freeze=1&q=low'); await p.waitForFunction(() => window.__gift);
const G = []; for (const t of [6, 6.05, 9.3, 17, 26.7]) G.push(await p.evaluate((t) => { window.__gift.seek(t); return window.__gift.gears(); }, t)); for (const l of ['poster', 'bloom', 'end']) { const m = await p.evaluate((l) => { window.__gift.seek(l); return window.__gift.measure(); }, l); console.log('主通道', l, m.calls, '次绘制', m.tris, '三角形'); } await b.close();
const pairs = [['main', 'r1'], ['r1', 'r2'], ['main', 'l1'], ['l1', 'l2'], ['l2b', 'l3'], ['d_b2', 'd_side'], ['d_side', 'd_ring'], ['d_ring', 'd_lw'], ['d_lw2', 'd_fan']], TAU = Math.PI * 2; let bad = 0;
for (const [x, y] of pairs) {
  const A = G[0][x], B = G[0][y], d = Math.hypot(A.x - B.x, A.y - B.y), want = ((A.z + B.z) * A.m) / 2, ratio = (G[1][y].a - G[0][y].a) / (G[1][x].a - G[0][x].a); let worst = 0;
  for (const g of G) { const a = g[x], c = g[y], be = Math.atan2(c.y - a.y, c.x - a.x), pa = ((be - a.a) * a.z) / TAU, pb = ((be + Math.PI - c.a) * c.z) / TAU, e = pa + pb + 0.5; worst = Math.max(worst, Math.abs(e - Math.round(e))); }
  const good = A.m === B.m && Math.abs(d - want) < 1e-6 && Math.abs(ratio + A.z / B.z) < 1e-6 && worst < 1e-6; if (!good) bad++;
  console.log(good ? '通过' : '失败', `${x}(${A.z}齿) → ${y}(${B.z}齿)`, `转速比 ${ratio.toFixed(3)}（应为 ${(-A.z / B.z).toFixed(3)}）`, `中心距误差 ${(d - want).toExponential(1)}`, `齿槽错位 ${(worst * 100).toFixed(3)}%`);
}
process.exit(bad ? 1 : 0);
