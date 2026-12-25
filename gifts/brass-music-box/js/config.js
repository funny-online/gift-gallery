// 读取 gift.json，再用网址参数覆盖：?to=名字&message=祝福语&from=落款&lang=zh|en
const FALLBACK = { to: '小满', message: '愿你被时光温柔地上弦，\n每一次转动，都有花开。', from: '阿舟', lang: 'zh' };
export const UI = {
  zh: { title: (n) => `给${n}的八音盒`, poster: '有一支曲子，等你上弦', hint: '按住发条，顺时针转动', more: '继续，再紧一点', done: '松手，听', mute: '关闭声音', unmute: '打开声音', replay: '再听一遍', loading: '正在擦亮黄铜', key: '发条，按住空格键可以上弦', fail: '这台设备暂时无法显示三维画面', scene: (c) => `一只黄铜八音盒，盛开的机械花托着铭牌「${c.to}」。纸带上写着：${c.message}${c.from ? ' —— ' + c.from : ''}` },
  en: { title: (n) => `A music box for ${n}`, poster: 'A melody waits to be wound', hint: 'Hold the key and turn it clockwise', more: 'Keep going, a little tighter', done: 'Let go, and listen', mute: 'Mute', unmute: 'Unmute', replay: 'Play it again', loading: 'Polishing the brass', key: 'Winding key. Hold the space bar to wind', fail: 'This device cannot show the 3D scene', scene: (c) => `A brass music box. A mechanical flower holds a nameplate for ${c.to}. The paper strip reads: ${c.message}${c.from ? ' — ' + c.from : ''}` },
};
export async function loadConfig() {
  let c = { ...FALLBACK };
  try { const r = await fetch(new URL('../gift.json', import.meta.url), { cache: 'no-cache' }); if (r.ok) c = { ...c, ...(await r.json()) }; } catch { /* 用内置默认值 */ }
  const q = new URLSearchParams(location.search);
  for (const k of ['to', 'message', 'from', 'lang']) if (q.has(k)) c[k] = q.get(k);
  c.to = String(c.to ?? '').replace(/\s+/g, ' ').trim().slice(0, 48) || FALLBACK.to;
  c.message = String(c.message ?? '').replace(/\r/g, '').replace(/\\n/g, '\n').trim().slice(0, 400) || FALLBACK.message;
  c.from = String(c.from ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!UI[c.lang]) c.lang = 'zh';
  return c;
}
