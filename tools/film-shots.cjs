// 草稿截图：node shots.cjs 输出目录 "t1,t2,..." [宽] [画质] [列数]
const { chromium } = require('playwright'), fs = require('fs'); (async () => { const [out, ts, w = 540, q = 'draft'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 600, height: 900 } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('ERR', e.stack));
  await p.goto(`http://localhost:8123/gift-gallery/films/christmas-2026/?w=${w}&q=${q}&hold=0`); await p.waitForFunction(() => window.READY || window.FAIL, null, { timeout: 100000 }); if (await p.evaluate(() => window.FAIL)) { await b.close(); process.exit(1); }
  for (const t of ts.split(',')) { const a = Date.now(), [s, d] = await p.evaluate((t) => { const s = window.seek(t); return [s, document.querySelector('#out').toDataURL('image/jpeg', 0.93)]; }, +t); fs.writeFileSync(`${out}/${(+t).toFixed(2).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(t, Date.now() - a, 'ms', s.calls, s.tris); }
  await b.close(); })();
