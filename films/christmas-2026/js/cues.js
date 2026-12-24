// 全片时间表（秒）。配乐：3/4 拍，一小节 1.4 秒，两小节引子后进旋律，旋律共 24 小节
export const BAR = 1.4, BEAT = BAR / 3, MUSIC0 = 2.8, DUR = 38.4;
export const bar = (n) => MUSIC0 + (n - 1) * BAR; // 第 n 小节起点（从 1 数）
export const CUE = { beat: BEAT, hasp: bar(2) + 0.7, crack: bar(3), lid: bar(4) - 0.1, rise: bar(5) - 0.25, unfold: bar(6) - 0.25, town: bar(9), sleigh: bar(12) + BEAT, star: bar(17), tape: bar(19) + 0.3, title: bar(19), encore: bar(21) + 0.5, encoreEnd: bar(24) + 0.3 };
