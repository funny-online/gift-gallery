// 中英文混排：分词、避头尾、自动选字号
export const FONT_NAME = (px) => `600 ${px}px "Gift Latin","Gift Song",serif`;
export const FONT_NAME_CJK = (px) => `600 ${px}px "Gift Song","Gift Latin",serif`; // 中文名里的间隔号要用中文字体，才会居中
export const FONT_NOTE = (px) => `500 ${px}px "Gift Latin","Gift Kai","Gift Song",serif`;
const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef\u{20000}-\u{3ffff}]/u;
const NO_START = /^[，。、；：！？）》」』】”’…—·,.;:!?)\]}%]/, NO_END = /[（《「『【“‘(\[{]$/;

export function tokens(s) {
  const out = []; let w = '';
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment) : Array.from(s);
  for (const ch of seg) {
    if (/\s/.test(ch)) { if (w) out.push(w); w = ''; out.push(' '); } else if (CJK.test(ch)) { if (w) out.push(w); w = ''; out.push(ch); } else w += ch;
  }
  if (w) out.push(w);
  // 禁则：句读不落行首，开括号不落行尾
  const r = [];
  for (const t of out) { if (r.length && t !== ' ' && r[r.length - 1] !== ' ' && (NO_START.test(t) || NO_END.test(r[r.length - 1]))) r[r.length - 1] += t; else r.push(t); }
  return r;
}
const SOFT = /^[为把被让向从和与在给对跟及而或很最更不是将又也都就才再会能要想你我他她它这那总一每有恰好]$/; // 这些字与后文连得紧，尽量不留在行尾
const inWord = (text) => { // 词中间的位置
  const s = new Set(); if (typeof Intl === 'undefined' || !Intl.Segmenter) return s;
  for (const { segment, index } of new Intl.Segmenter('zh', { granularity: 'word' }).segment(text)) for (let i = 1; i < segment.length; i++) s.add(index + i); return s;
};
const PUNCT = /[，。、；：！？,.;:!?…—·]$/;
/** 断行：动态规划，行长尽量均衡，优先断在标点后；明确的换行符始终保留 */
export function wrap(c, text, maxW) {
  const lines = []; lines.cost = 0;
  for (const para of String(text).split(/\n/)) {
    const tk = [];
    for (const t of tokens(para)) { // 超长单词硬断
      let r = t; while (t !== ' ' && c.measureText(r).width > maxW && r.length > 1) { let n = r.length - 1; while (n > 1 && c.measureText(r.slice(0, n)).width > maxW) n--; tk.push(r.slice(0, n)); r = r.slice(n); }
      tk.push(r);
    }
    const n = tk.length; if (!n) { lines.push(''); continue; }
    const mid = inWord(para); let off = 0; const glue = tk.map((t, i) => { off = para.indexOf(t === ' ' ? tk[i - 1] ?? '' : t, off) + (t === ' ' ? 0 : t.length); const b = tk[i - 1] === ' ' ? tk[i - 2] : tk[i - 1]; return (mid.has(off) ? 0.35 : 0) + (SOFT.test(t) || /^[里上下的了着过中外前后时们起来去地得]/.test(tk[i + 1] || '') ? 0.22 : 0) + (b && /[.!?。！？]$/.test(b) && !PUNCT.test(t) ? 0.3 : 0); });
    const w = tk.map((t) => c.measureText(t).width), best = Array(n + 1).fill(Infinity), from = Array(n + 1).fill(0); best[0] = 0;
    for (let i = 0; i < n; i++) {
      if (best[i] === Infinity) continue; let s = i, sum = 0; while (s < n && tk[s] === ' ') s++;
      for (let j = s; j < n; j++) {
        sum += w[j]; if (sum > maxW * 1.0005 && j > s) break; if (tk[j] === ' ' && j < n - 1) continue;
        const end = j === n - 1, slack = Math.max(0, 1 - sum / maxW), cost = 0.35 + slack * slack * (end ? 0.6 : 1) + (end || PUNCT.test(tk[j]) ? 0 : 0.26 + glue[j]) + (end && j - s < 2 && s > 0 ? 0.6 : 0);
        if (best[i] + cost < best[j + 1]) { best[j + 1] = best[i] + cost; from[j + 1] = i; }
      }
    }
    lines.cost += best[n]; const cut = []; let k = n; while (k > 0) { cut.push([from[k], k]); k = from[k]; }
    for (const [i, j] of cut.reverse()) lines.push(tk.slice(i, j).join('').trim());
  }
  return lines;
}
/** 选出能放进 (maxW,maxH) 的字号；宁可小一点，也不把作者写好的一行拆开 */
export function fit(c, text, font, maxW, maxH, max, min, lh, maxLines = 99) {
  const paras = String(text).split('\n').length, tryAt = (s) => { c.font = font(s); const lines = wrap(c, text, maxW); return lines.length * s * lh <= maxH && lines.length <= maxLines ? lines : null; };
  if (paras > 1 || maxLines > 1) for (let s = max; s >= Math.max(min, max * 0.62); s *= 0.97) { const l = tryAt(s); if (l && l.length === paras) return { size: s, lines: l }; }
  for (let s = max; s > min; s *= 0.97) {
    let l = tryAt(s); if (!l) continue; if (maxLines === 1) return { size: s, lines: l };
    // 放得下之后，再看略小一点的字号能不能换来更自然的断行
    let best = { size: s, lines: l }, sc = l.cost; for (let t = s * 0.98; t > Math.max(min, s * 0.8); t *= 0.98) { l = tryAt(t); if (l && l.cost + (1 - t / s) * 2.2 < sc) { sc = l.cost + (1 - t / s) * 2.2; best = { size: t, lines: l }; } }
    return best;
  }
  c.font = font(min); const lines = wrap(c, text, maxW), cap = Math.max(1, Math.min(maxLines, Math.floor(maxH / (min * lh))));
  if (lines.length > cap) { lines.length = cap; lines[cap - 1] = lines[cap - 1].replace(/.{1,2}$/u, '') + '…'; }
  return { size: min, lines };
}
export async function loadFonts(cfg) {
  if (!document.fonts) return;
  const jobs = [[FONT_NAME(80), cfg.to + '…'], [FONT_NAME_CJK(80), cfg.to + '…'], [FONT_NOTE(60), cfg.message + cfg.from + '…—'], ['600 60px "Gift Song"', cfg.message + cfg.from]];
  await Promise.race([Promise.allSettled(jobs.map(([f, t]) => document.fonts.load(f, t))), new Promise((r) => setTimeout(r, 9000))]);
}
