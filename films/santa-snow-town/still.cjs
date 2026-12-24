// 抽帧看图：node still.cjs 输出目录 "t1,t2,..." [宽=540] [画质=mid] [子帧=1] [附加网址参数]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [dir, list, w = 540, q = 'mid', n = 1, extra = ''] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true }); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 300, height: 540 } }); let bad = 0;
  p.on('pageerror', (e) => { bad = 1; console.log('ERR', e.stack); }); p.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('>')) console.log(m.text().slice(0, 1800)); });
  const base = process.env.FILM_URL || 'http://localhost:8123/gift-gallery/films/santa-snow-town/'; await p.goto(`${base}?w=${w}&q=${q}&hold=1&${extra}`); await p.waitForFunction(() => window.READY || window.FAIL, null, { timeout: 240000 }); if (await p.evaluate(() => window.FAIL)) { console.log('启动失败'); process.exit(1); }
  for (const s of list.split(',')) { const t0 = Date.now(), r = await p.evaluate(([t, n]) => { const i = window.seek(t, n); return [document.querySelector('#out').toDataURL('image/png'), i]; }, [isNaN(+s) ? s : +s, +n]); const f = path.join(dir, `${s}.png`); fs.writeFileSync(f, Buffer.from(r[0].split(',')[1], 'base64')); console.log(f, JSON.stringify(r[1]), ((Date.now() - t0) / 1000).toFixed(1) + 's'); }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
