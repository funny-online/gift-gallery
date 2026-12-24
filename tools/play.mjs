// 真实操作测试：用鼠标 / 触摸绕发条拖动，验证棘齿、静音、播放、重玩。用法：node tools/play.mjs 输出目录 desktop|phone wind|finish|end（wind 拍高画质截图，其余用低画质跑得快）
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'shots', v = 'desktop', part = 'wind', extra = ''] = process.argv.slice(2), phone = v === 'phone'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }), c = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone }), p = await c.newPage(), bad = [], ok = (n, x) => { console.log(x ? '通过' : '失败', n); if (!x) bad.push(n); };
p.on('pageerror', (e) => bad.push('报错 ' + e.message)); p.on('console', (m) => m.type() === 'error' && bad.push('控制台 ' + m.text())); p.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) bad.push('外部请求 ' + r.url()); });
await p.goto(`http://localhost:8123/gift-gallery/gifts/brass-music-box/?q=${part === 'wind' ? 'high' : 'low'}&scale=0.14&${extra}`); await p.waitForFunction(() => window.__gift?.state.intro >= 0.9, null, { timeout: 60000 });
const st = () => p.evaluate(() => { const g = window.__gift; return { wind: g.state.wind / (Math.PI * 4), T: g.state.T, lock: g.state.lock / (Math.PI * 4), k: { ...g.keyCenter }, audio: g.sound.ctx?.state || null }; });
let s = await st(); ok('首次操作前没有音频上下文', s.audio === null);
const cdp = phone ? await c.newCDPSession(p) : null, send = async (t, x, y) => { if (!phone) return t === 'down' ? (await p.mouse.move(x, y), p.mouse.down()) : t === 'move' ? p.mouse.move(x, y) : p.mouse.up(); await cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[t], touchPoints: t === 'up' ? [] : [{ x, y }] }); };
let a = -Math.PI / 2;
const turn = async (goal, max = 90) => { for (let i = 0; i < max; i++) { s = await st(); if (s.wind >= goal || s.T >= 0) break; a += 0.3; await send('move', ...pt()); await p.waitForTimeout(30); } };
const pt = () => [s.k.x + Math.cos(a) * s.k.r * 0.9, s.k.y + Math.sin(a) * s.k.r * 0.9];
if (part === 'wind') {
await send('down', ...pt()); for (let i = 0; i < 12; i++) { s = await st(); a -= 0.2; await send('move', ...pt()); await p.waitForTimeout(25); } s = await st(); ok('逆时针被棘爪挡住', s.wind < 0.01);
await turn(0.45); await p.waitForTimeout(400); await p.evaluate(() => { const g = window.__gift; g.pause(); g.setScale(1); }); await p.screenshot({ path: `${out}/${v}-drag.png` }); await p.evaluate(() => { const g = window.__gift; g.setScale(0.14); g.resume(); }); s = await st(); ok('顺时针拖动可以上弦 ' + s.wind.toFixed(2), s.wind > 0.4); ok('操作后音频已启动', s.audio === 'running');
await send('up'); await p.waitForTimeout(700); s = await st(); ok('松手后停在棘齿上', Math.abs(s.wind - s.lock) < 0.004 && s.wind > 0.35);
}
if (part === 'finish') {
await send('down', ...pt()); await turn(0.5); await send('up'); await p.waitForTimeout(500); s = await st(); ok('分两次上弦，进度保留 ' + s.wind.toFixed(2), s.wind > 0.4); a = 0.4; await send('down', ...pt()); await turn(1, 160); await send('up'); s = await st(); ok('上满弦后自动开始', s.T >= 0);
}
if (part === 'end') {
await p.mouse.click(5, 5); await p.evaluate(() => { window.__gift.state.T = window.__gift.cues.end - 0.8; }); await p.waitForFunction(() => document.body.classList.contains('ended'), null, { timeout: 60000 }); ok('自然播放到结尾', true);
await p.click('#mute'); ok('静音生效', await p.evaluate(() => window.__gift.sound.muted)); await p.waitForTimeout(500); ok('主音量归零', (await p.evaluate(() => window.__gift.sound.master.gain.value)) < 0.01); await p.click('#mute');
await p.click('#replay'); await p.waitForFunction(() => window.__gift.state.T < 0 && window.__gift.state.intro > 0.9, null, { timeout: 30000 }); s = await st(); ok('重玩后回到未上弦', s.wind === 0);
s = await st(); a = -1; await send('down', ...pt()); await turn(0.3, 60); await send('up'); s = await st(); ok('重玩后可以再次上弦', s.wind > 0.25);
await p.keyboard.down('Space'); await p.waitForFunction(() => window.__gift.state.T >= 0, null, { timeout: 30000 }); await p.keyboard.up('Space'); ok('键盘可以完成上弦', true);
}
await b.close(); console.log(bad.length ? bad : '全部通过'); process.exit(bad.length ? 1 : 0);
