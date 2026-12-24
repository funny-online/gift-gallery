// 各镜头内部的动作时间（编排动作时用的原始节奏，♩=104）。成片时间在 beats.js，由它把这里的时间压缩、变速
export const BEAT = 60 / 104, BAR = BEAT * 3, SRC = 1;
export const BARS = [0, 3, 6, 9, 13, 17, 19, 21, 23, 28], T = BARS.map((b) => b * BAR), DUR = 28 * BAR;
/** 第 b 小节第 k 拍（都从 0 起）的秒数 */
export const at = (b, k = 0) => b * BAR + k * BEAT;
/** 圣诞老人走路：每一步一拍半。返回到 t 为止走了几步（可为小数），起步收步都有缓冲 */
export const STEP = BEAT * 1.5;
/** 画面里的动作时间点（整片秒数），给音效用 */
export const CUES = {
  flip: 0, pops: [0.42, 0.52, 0.95, 1.05, 1.18, 1.35, 1.48, 1.58, 1.70, 1.78, 1.86, 1.94, 2.02], townOn: 1.15, santaPop: 2.02, dust1: 2.25,
  steps: [...Array(6)].map((_, i) => T[1] + (i + 1) * STEP).concat([T[2] + STEP]), windows2: [0.9, 1.7, 2.5, 3.2, 4.0, 4.7].map((x) => T[1] + x),
  raise: T[2] + 0.95, wave: at(7), tree3: at(8), steps4: [T[3] + STEP * 0.98, T[3] + STEP * 1.98], dust4: T[3] + 1.9, vanish: at(11), appear: at(12), hop: at(12, 1),
  chimney: T[4] + 1.45, attic: T[4] + 1.9, hearth: T[4] + 3.3, table: T[4] + 4.7, star: at(18), hush: at(18, 1), takeoff: T[6], cloud: T[7] - 0.35, part: T[8] - 0.35, title: [0, 0.5, 1, 1.5].map((k) => at(25, k)), sub: at(26), last: T[8] + 7.6 ,
};
