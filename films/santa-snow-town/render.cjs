// 分段出片：node render.cjs 输出目录 起帧 止帧 [宽=540] [画质=draft] [子帧=2] [间隔=1]。每帧存成 JPEG，已有的跳过，可随时中断再续
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [dir, a, b, w = 540, q = 'draft', n = 2, st = 1] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true }); const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 300, height: 540 } }); let err = 0; p.on('pageerror', (e) => { err++; console.log('ERR', e.message); });
  const base = process.env.FILM_URL || 'http://localhost:8123/gift-gallery/films/santa-snow-town/'; await p.goto(`${base}?w=${w}&q=${q}&hold=1`); await p.waitForFunction(() => window.READY || window.FAIL, null, { timeout: 240000 }); const t0 = Date.now(); let k = 0;
  for (let i = +a; i < +b; i += +st) { const f = path.join(dir, `${String(i).padStart(5, '0')}.jpg`); if (fs.existsSync(f)) continue; const u = await p.evaluate(([t, n]) => { window.seek(t, n); return document.querySelector('#out').toDataURL('image/jpeg', 0.95); }, [i / 30, +n]); fs.writeFileSync(f + '.tmp', Buffer.from(u.split(',')[1], 'base64')); fs.renameSync(f + '.tmp', f); k++; }
  console.log(`${a}-${b} ${k} 帧 ${((Date.now() - t0) / 1000).toFixed(0)}s 错误 ${err}`); await br.close(); process.exit(err ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
