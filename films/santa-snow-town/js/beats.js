// 节拍与分镜时间：画面和声音都从这里取时间，保证对得上
export const BEAT = 60 / 104, BAR = BEAT * 3, FPS = 30;
export const BARS = [0, 3, 6, 9, 13, 17, 19, 21, 23, 28], T = BARS.map((b) => b * BAR), DUR = 28 * BAR;
/** 第 b 小节第 k 拍（都从 0 起）的秒数 */
export const at = (b, k = 0) => b * BAR + k * BEAT;
/** 关键画面在各镜头内的秒数 */
export const KEY = { k1: 3.45, k2: 5.1, k3: 4.7, k4: 2.3, k5: 6.88, k6: 2.55, k7: 1.9, k8: 1.75, k9: 6.6 };
/** 圣诞老人走路：每一步一拍半。返回到 t 为止走了几步（可为小数），起步收步都有缓冲 */
export const STEP = BEAT * 1.5;
/** 画面里的动作时间点（整片秒数），给音效用 */
export const CUES = {
  flip: 0, pops: [0.42, 0.52, 0.95, 1.05, 1.18, 1.35, 1.48, 1.58, 1.70, 1.78, 1.86, 1.94, 2.02], townOn: at(1), santaPop: 2.02, dust1: 2.25,
  steps: [...Array(6)].map((_, i) => T[1] + (i + 1) * STEP).concat([T[2] + STEP]), windows2: [0.9, 1.7, 2.5, 3.2, 4.0, 4.7].map((x) => T[1] + x),
  raise: T[2] + 0.95, wave: at(7), tree3: at(8), steps4: [T[3] + STEP * 0.98, T[3] + STEP * 1.98], dust4: T[3] + 1.9, vanish: at(11), appear: at(12), hop: at(12, 1),
  chimney: T[4] + 1.45, attic: T[4] + 1.9, hearth: T[4] + 3.3, table: T[4] + 4.7, star: at(18), hush: at(18, 1), takeoff: T[6], cloud: T[7] - 0.35, part: T[8] - 0.35, title: [0, 0.5, 1, 1.5].map((k) => at(25, k)), sub: at(26), last: at(27),
};
