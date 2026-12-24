// 逐帧渲染到磁盘（已有的帧跳过，可随时中断续渲）
// node render.cjs 帧目录 [fps=30] [宽=1080] [画质=high] [进程数=2] [起秒=0] [止秒=38.4]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [dir, fps = 30, w = 1080, q = 'high', jobs = 2, from = 0, to = 38.4] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
  const url = process.env.FILM_URL || 'http://localhost:8123/gift-gallery/films/christmas-2026/', name = (i) => path.join(dir, String(i).padStart(5, '0') + '.jpg');
  const todo = []; for (let i = Math.round(from * fps); i < Math.round(to * fps); i++) if (!fs.existsSync(name(i))) todo.push(i); const all = todo.length, t0 = Date.now(); let done = 0; console.log('待渲染', all, '帧');
  const work = async () => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 700 } }); p.on('pageerror', (e) => console.log('ERR', e.stack)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 800)));
    await p.goto(`${url}?w=${w}&q=${q}&hold=0`); await p.waitForFunction(() => window.READY || window.FAIL, null, { timeout: 180000 }); if (await p.evaluate(() => window.FAIL)) throw new Error('页面启动失败');
    while (todo.length) { const i = todo.shift(), d = await p.evaluate((t) => { window.seek(t); return document.querySelector('#out').toDataURL('image/jpeg', 0.97); }, i / fps); fs.writeFileSync(name(i) + '.tmp', Buffer.from(d.split(',')[1], 'base64')); fs.renameSync(name(i) + '.tmp', name(i)); if (++done % 30 === 0) console.log(done, '/', all, ((Date.now() - t0) / done / 1000).toFixed(2), '秒/帧'); }
    await b.close();
  };
  await Promise.all(Array.from({ length: +jobs }, work)); console.log('完成', done, '帧', ((Date.now() - t0) / 1000).toFixed(0), '秒');
})().catch((e) => { console.error(e); process.exit(1); });
