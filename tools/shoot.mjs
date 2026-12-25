// 用测试接口逐个时间点截图。用法：node tools/shoot.mjs 输出目录 [desktop,phone] [标签,...] [额外网址参数] [像素比]
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'shots', vps = 'desktop,phone', labels = 'poster,wind,open,bloom,plaque,end', extra = '', ratio = '1'] = process.argv.slice(2);
const VP = { desktop: [1440, 900], phone: [390, 844], tablet: [820, 1180], short: [844, 390], wide: [1920, 800] };
fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(); let bad = 0;
for (const v of vps.split(',')) {
  const [width, height] = VP[v], p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: +ratio, hasTouch: v === 'phone', isMobile: v === 'phone' });
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) { console.log(`[${m.type()}]`, m.text().slice(0, 900)); bad++; } }); p.on('pageerror', (e) => { console.log('[pageerror]', e.stack); bad++; });
  p.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) { console.log('[外部请求]', r.url()); bad++; } });
  const t0 = Date.now(); await p.goto(`http://localhost:8123/gift-gallery/gifts/brass-music-box/?${extra}&freeze=1&test=1&q=high`);
  await p.waitForFunction(() => window.__gift || document.body.classList.contains('fail'), null, { timeout: 240000 }); console.log(v, '加载', Date.now() - t0, 'ms');
  for (const l of labels.split(',')) {
    const s = await p.evaluate((l) => window.__gift.seek(isNaN(+l) ? l : +l), l); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${v}-${l}.png`, timeout: 120000 }); if (l === labels.split(',')[0]) console.log(JSON.stringify(s)); else console.log(l, s.calls, s.tris);
  }
  await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
