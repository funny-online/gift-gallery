"""《雪夜来客》配乐与音效。旋律取自公有领域的 The First Noel，自行编曲；时间点全部来自 js/beats.js。
用法：python3 -I audio/score.py 输出目录  → music.wav、sfx.wav、mix.wav（母带由 ffmpeg 完成，见 make.sh）"""
import sys, os, json, subprocess, wave
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from synth import *
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
B = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import * as B from '{HERE}/../js/beats.js'; console.log(JSON.stringify({{T:B.T,DUR:B.DUR,BEAT:B.BEAT,BAR:B.BAR,C:B.CUES}}))"]))
T, DUR, BEAT, BAR, C = B['T'], B['DUR'], B['BEAT'], B['BAR'], B['C']; at = lambda b, k=0: b * BAR + k * BEAT
M, X = Bus(DUR), Bus(DUR); hum = lambda s=0.006: R.normal(0, s)
D4, E4, Fs4, G4, A4, Bn4, Cs5, D5 = 62, 64, 66, 67, 69, 71, 73, 74

# ── 旋律：(小节, 拍, 时值, 音)
verse = [[(0, 1.5, D4), (1.5, .5, E4), (2, .5, Fs4), (2.5, .5, G4)], [(0, 2, A4), (2, .5, Bn4), (2.5, .5, Cs5)], [(0, 1, D5), (1, 1, Cs5), (2, 1, Bn4)], [(0, 2, A4), (2, .5, Bn4), (2.5, .5, Cs5)], [(0, 1, D5), (1, 1, Cs5), (2, 1, Bn4)], [(0, 1, A4), (1, 1, Bn4), (2, 1, Cs5)], [(0, 1, D5), (1, 1, A4), (2, 1, G4)], [(0, 2, Fs4)]]
pick = [(2, .5, Fs4), (2.5, .5, E4)]
refr = [[(0, 1.5, D4), (1.5, .5, E4), (2, .5, Fs4), (2.5, .5, G4)], [(0, .9, A4), (2, .5, D5), (2.5, .5, Cs5)], [(0, 2, Bn4), (2, 1, Bn4)], [(0, 3, A4)], [(0, 1, D5), (1, 1, Cs5), (2, 1, Bn4)], [(0, 1, A4), (1, 1, Bn4), (2, 1, Cs5)], [(0, 1, D5), (1, 1, A4), (2, 1, G4)], [(0, 2.6, Fs4)]]
lay = lambda bars, b0: [(b0 + i, k, d, m) for i, br in enumerate(bars) for k, d, m in br]
V1 = [(0, *p) for p in pick] + lay(verse, 1); V2 = [(8, *p) for p in pick] + lay(verse, 9); RF = [(16, *p) for p in pick] + lay(refr, 17)

# ── 和声：每小节 [(起拍, 拍数, 低音, 和弦音)]
Dm, A_, G_, Bm, Fm, Em = [62, 66, 69], [61, 64, 69], [62, 67, 71], [62, 66, 71], [61, 66, 69], [64, 67, 71]
H = {0: [(0, 3, 38, Dm)], 1: [(0, 3, 38, Dm)], 2: [(0, 2, 42, Fm), (2, 1, 45, A_)], 3: [(0, 3, 43, G_)], 4: [(0, 2, 42, Dm), (2, 1, 45, A_)], 5: [(0, 2, 47, Bm), (2, 1, 43, G_)], 6: [(0, 1, 42, Dm), (1, 1, 43, G_), (2, 1, 45, A_)], 7: [(0, 1, 47, Bm), (1, 1, 42, Dm), (2, 1, 45, [61, 64, 67])], 8: [(0, 3, 38, Dm)]}
for i in range(8): H[9 + i] = H[1 + i]
H[11] = [(0, 2, 43, G_), (2, 1, 40, Em)]; H[13] = [(0, 2, 43, G_), (2, 1, 40, Em)]; H[16] = [(0, 2, 38, Dm), (2, 1, 45, A_)]
H.update({17: [(0, 3, 38, Dm)], 18: [(0, 1, 45, A_), (2, 1, 45, A_)], 19: [(0, 3, 43, G_)], 20: [(0, 2, 38, Dm), (2, 1, 45, A_)], 21: [(0, 2, 47, Bm), (2, 1, 43, G_)], 22: [(0, 1, 42, Dm), (1, 1, 43, G_), (2, 1, 45, A_)], 23: [(0, 1, 47, Bm), (1, 1, 42, Dm), (2, 1, 45, [61, 64, 67])], 24: [(0, 3, 38, Dm)], 25: [(0, 3, 43, G_)], 26: [(0, 2, 38, Dm), (2, 1, 45, A_)], 27: [(0, 3, 38, Dm)]})

def line(notes, f, b0, b1, g, **k):
    for b, q, d, m in notes:
        if b0 <= b + q / 3 < b1: f(at(b, q), d * BEAT, m, g)
# 八音盒：第一遍前半，和全片尾声
box = lambda g, pan=-0.12, wet=0.42: (lambda t, d, m, v: M.add(t + abs(hum(0.004)), musicbox(m + 12, v), g, pan, wet))
line(V1, box(0.135), 0, 6, 1.0); line(V1, box(0.085), 6, 9, 1.0)
for i, m in enumerate([74, 78, 81, 86]): M.add(at(0, i * 0.5), musicbox(m, 0.8), 0.10, 0.2 - 0.1 * i, 0.5)
for b in range(1, 4):
    for q, L, bs, ch in H[b]:
        for k in range(int(L * 2)): M.add(at(b, q + k / 2), musicbox([ch[0], ch[1], ch[2], ch[1]][k % 4] + 12, 0.55 + 0.15 * (k % 2 == 0)), 0.085, 0.25, 0.45)
# 竖琴：第 4 小节起分解和弦
def harps(b0, b1, g, up=0, dens=2):
    for b in range(b0, b1):
        for q, L, bs, ch in H[b]:
            seq = [bs + 12] + [c for c in ch] + [ch[0] + 12, ch[1] + 12]
            for k in range(int(L * dens)): i = k + int(q * dens); M.add(at(b, q + k / dens) + abs(hum(0.005)), harp(seq[k % 6 if L > 1 else (0, 2, 3, 4)[k % 4]] + up, 0.85 + 0.25 * (k == 0)), g, 0.35 - 0.12 * (k % 6), 0.38)
harps(3, 6, 0.10); harps(6, 9, 0.15, 0, 2); harps(13, 17, 0.12); harps(19, 24, 0.13, 0, 4)
gliss = lambda t1, g, n=15, lo=57, d=0.7: [M.add(t1 - d + d * (i / n) ** 0.85, harp(m, 0.8), g, -0.5 + i / n, 0.45) for i, m in enumerate([m for m in range(lo, 96) if m % 12 in (2, 4, 6, 7, 9, 11, 1)][:n])]
gliss(at(6), 0.09); gliss(at(8), 0.09, 18); gliss(at(17), 0.09, 18); gliss(at(19), 0.12, 22, 55, 0.55)
# 弦乐铺底与旋律
def pads(b0, b1, f, g, oct=0, **k):
    for b in range(b0, b1):
        for q, L, bs, ch in H[b]:
            for m in ch: M.add(at(b, q) - 0.06, f(m + oct, L * BEAT * 1.02, **k), g, 0, 0.35)
def basses(b0, b1, g, long=True):
    for b in range(b0, b1):
        for q, L, bs, ch in H[b]: M.add(at(b, q) - 0.03, strings(bs, L * BEAT * (1.0 if long else 0.7), a=0.10, r=0.35, br=0.6), g, 0.15, 0.2)
pads(4, 6, strings, 0.030, 0, br=0.7, a=0.6); pads(6, 9, strings, 0.045); basses(5, 9, 0.055)
sing = lambda f, g, up=0, pan=0.0, wet=0.35, **k: (lambda t, d, m, v: M.add(t - 0.035, f(m + up, d * 0.98, **k), g * v, pan, wet))
line(V1, sing(strings, 0.085, 12, a=0.10, r=0.25, br=1.2), 6, 9, 1.0); line(V1, sing(horn, 0.050, 0, 0.3, 0.5), 6.6, 9, 1.0)
# 橱窗：钢片琴独奏，几乎没有伴奏；小熊来到脚边时弦乐轻轻托住
line(V2, lambda t, d, m, v: M.add(t + abs(hum(0.006)), celesta(m + 12, v), 0.155, -0.05, 0.42), 8.6, 13, 1.0)
for b in range(9, 13):
    for q, L, bs, ch in H[b]: M.add(at(b, q), celesta(bs + 24, 0.7), 0.085, 0.2, 0.4); M.add(at(b, q + min(1, L / 2)), celesta(ch[1] + 12, 0.5), 0.065, 0.25, 0.4)
pads(12, 13, strings, 0.026, 0, br=0.6, a=0.5)
# 三层人家：温暖弦乐唱旋律，长笛应和，合唱轻声哼
line(V2, sing(strings, 0.080, 0, -0.1, a=0.12, r=0.3, br=0.9), 13, 17, 1.0); line(V2, sing(flute, 0.050, 12, 0.35, 0.45), 14, 17, 1.0); pads(13, 17, strings, 0.036, 0, br=0.7); pads(15, 17, choir, 0.034, 0, oo=1.0); basses(13, 17, 0.055)
# 广场：合唱进来，管钟；“嘘”时全体停一拍
def tutti(b0, b1, k):
    line(RF, sing(choir, 0.120 * k, 0, 0, 0.42, a=0.08, r=0.28), b0, b1, 1.0); line(RF, sing(choir, 0.075 * k, 12, 0, 0.42, a=0.08, r=0.28), b0, b1, 1.0); line(RF, sing(strings, 0.095 * k, 12, -0.15, a=0.06, r=0.25, br=1.5), b0, b1, 1.0)
tutti(16.6, 19, 0.80); pads(17, 19, choir, 0.034); pads(17, 19, strings, 0.036); basses(17, 19, 0.06, False)
tutti(19, 24, 1.0); line(RF, sing(brass, 0.085, 0, 0.2, 0.32), 18.6, 24, 1.0); pads(19, 21, choir, 0.046); pads(19, 24, strings, 0.042, 0, br=1.2); pads(19, 21, horn, 0.036, -12, a=0.05); pads(21, 24, choir, 0.030, 0, oo=0.5); pads(21, 24, horn, 0.022, -12, a=0.10); basses(19, 24, 0.075)
line(RF, lambda t, d, m, v: M.add(t, glock(m + 24, v), 0.045, 0.3, 0.45), 18.6, 24, 1.0)
for b, k, m, g in [(17, 0, 62, .10), (17, 2, 69, .07), (18, 0, 74, .17), (19, 0, 67, .15), (20, 0, 69, .10), (21, 0, 71, .09), (23, 0, 62, .08), (24, 0, 62, .10)]: M.add(at(b, k), tubular(m, 1), g, -0.35, 0.5)
for b, k, m, g in [(17, 0, 38, .12), (18, 0, 45, .15), (18, 2, 45, .10), (18, 2.5, 45, .13), (19, 0, 43, .30), (19, 1.5, 43, .12), (19, 2, 43, .16), (20, 0, 38, .22), (20, 2, 45, .14), (20, 2.5, 45, .16), (21, 0, 47, .16), (22, 2, 45, .10), (23, 2, 45, .13), (24, 0, 38, .16)]: M.add(at(b, k), timp(m), g, 0.1, 0.3)
M.add(at(19) - 1.05 * BEAT, cymbal(1.05 * BEAT), 0.07, 0, 0.3); M.add(at(19), cymbal(2.6, up=False), 0.085, 0.1, 0.35); M.add(at(18) - BEAT, cymbal(BEAT), 0.035, 0, 0.3); M.add(at(18), cymbal(0.5, up=False), 0.04, 0, 0.4)
# 渐收：弦乐与合唱收束，八音盒把最后一句说完
line(RF, sing(strings, 0.075, 12, a=0.1, r=0.8, br=0.9), 24, 25, 1.0); line(RF, sing(choir, 0.070, 0, oo=0.8, r=0.9), 24, 25, 1.0); pads(24, 25, strings, 0.040, r=0.8); pads(25, 26, strings, 0.026, 0, br=0.6, r=0.8); pads(25, 27, choir, 0.016, 0, oo=1.0, r=0.8); basses(24, 26, 0.045); harps(24, 26, 0.09)
for k, m in [(0, 74), (.5, 78), (1, 81), (1.5, 86), (2, 83), (2.5, 85)]: M.add(at(25, k), musicbox(m, 1), 0.17, -0.1, 0.5); M.add(at(25, k), glock(m, 1), 0.030, 0.2, 0.5)
for k, m in [(0, 86), (1, 81), (2, 79), (2.5, 76)]: M.add(at(26, k) + 0.012 * k, musicbox(m, 1), 0.16, -0.1, 0.5)
for k, m in [(0, 62), (.5, 69), (1.5, 73)]: M.add(at(26, k), musicbox(m, 1), 0.07, 0.2, 0.5)
for i, m in enumerate([62, 69, 74, 78]): M.add(at(27) + 0.045 * i, musicbox(m, 1), 0.13, -0.2 + 0.12 * i, 0.55)

# ══ 音效
def sparkle(t0, t1, n, g, lo=84, hi=104, pan=(-0.6, 0.6), rise=0.0):
    S = [m for m in range(lo, hi) if m % 12 in (2, 4, 6, 9, 11)]
    for i in range(n): u = (i + R.uniform()) / n; j = int(np.clip((rise * u + (1 - rise) * R.uniform()) * len(S), 0, len(S) - 1)); X.add(t0 + u * (t1 - t0), glock(S[j], R.uniform(0.3, 1)), g, pan[0] + (pan[1] - pan[0]) * u + R.uniform(-.2, .2), 0.6)
def whoosh(t0, d, f0, f1, g, p0=0.0, p1=0.0, peak=0.6, bw=0.7, wet=0.3): y = shape(d, lambda u: f0 * (f1 / f0) ** u, bw, lambda u: np.where(u < peak, (u / peak) ** 1.8, ((1 - u) / (1 - peak)) ** 1.4)); X.add(t0, y, g, np.linspace(p0, p1, y.size), wet)
# 1 翻书、纸片立起
whoosh(0.0, 0.95, 900, 2600, 0.050, 0.6, -0.6, 0.45, 0.9)
for _ in range(70): t = R.uniform(0.02, 0.9); y = shape(0.012, lambda u: 4200, 0.8) * np.exp(-tt(0.012) * 350); X.add(t, y, 0.05 * R.uniform(0.2, 1), 0.6 - 1.2 * t, 0.2)
X.add(0.90, shape(0.10, lambda u: 700, 0.9) * np.exp(-tt(0.10) * 45), 0.09, -0.5, 0.25)
for i, t in enumerate(C['pops']): y = shape(0.16, lambda u: 1500 + 1500 * u, 0.8, lambda u: u ** 1.5 * (1 - u)); p = R.uniform(-0.6, 0.6); X.add(t - 0.02, y, 0.10, p, 0.25); X.add(t + 0.13, np.sin(2 * np.pi * np.cumsum(190 * np.exp(-tt(0.14) * 6) + 60) / SR) * np.exp(-tt(0.14) * 38), 0.10, p, 0.25); X.add(t + 0.13, shape(0.03, lambda u: 2600, 0.6) * np.exp(-tt(0.03) * 160), 0.07, p, 0.25)
sparkle(C['townOn'], C['townOn'] + 0.9, 20, 0.022, rise=0.8); sparkle(C['dust1'], 3.8, 22, 0.016, 88, 108); whoosh(T[1] - 0.75, 1.0, 700, 3200, 0.035, -0.3, 0.3, 0.75)
# 2、3 踩雪、灯笼、亮灯
def step(t, g=1.0, pan=0.0):
    for dt, d, k in [(0, 0.15, 1.0), (0.13, 0.17, 0.75)]:
        n = int(d * SR); y = shape(d, lambda u: 1700 - 500 * u, 0.85); gr = np.zeros(n)
        for _ in range(46): i = int(R.beta(1.4, 2.4) * n); L = min(n - i, int(R.uniform(0.002, 0.007) * SR)); gr[i:i + L] += R.uniform(0.3, 1) * np.exp(-np.linspace(0, 5, L))
        X.add(t + dt - 0.03, y * gr, 0.115 * g * k, pan, 0.10)
    y = np.sin(2 * np.pi * 82 * tt(0.12)) * np.exp(-tt(0.12) * 40); X.add(t - 0.02, y, 0.11 * g, pan, 0.05)
def creak(t, g=1.0, pan=0.2): d = 0.26; q = tt(d); f = 980 + 240 * np.sin(np.pi * q / d) + 25 * np.sin(2 * np.pi * 31 * q); X.add(t, np.sin(2 * np.pi * np.cumsum(f) / SR + 1.6 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR)) * np.sin(np.pi * q / d) ** 2, 0.010 * g, pan, 0.3)
for i, t in enumerate(C['steps']): step(t, 1.0, -0.35 + 0.07 * i); creak(t + 0.30, 1.0 if i % 2 == 0 else 0.6)
for i, t in enumerate(C['windows2']): m = [78, 81, 86, 83, 90, 93][i]; X.add(t, glock(m, 1), 0.045, -0.6 + 0.12 * i, 0.55); X.add(t, struck(2400, 0.05, [(1, 1, 0.006), (1.7, 0.6, 0.004)]), 0.05, -0.5, 0.2)
creak(C['raise'], 1.6); whoosh(C['raise'], 1.1, 900, 2600, 0.022, 0.1, -0.3); sparkle(C['raise'] + 0.3, C['wave'] + 0.4, 16, 0.016); sparkle(C['wave'] - 0.1, C['tree3'] + 0.3, 44, 0.024, 82, 110, (-0.8, 0.8), 0.75); X.add(C['tree3'], glock(98, 1), 0.06, 0.1, 0.7)
# 4 店门铃、发条玩具、小熊
for dt, f, g in [(0, 2350, 1), (0.11, 2790, .8), (0.24, 2350, .6), (0.40, 2790, .4), (0.6, 2350, .22)]: X.add(T[3] + 0.18 + dt, handbell(f, 1, 1.1), 0.055 * g, 0.55, 0.4)
for t in C['steps4']: step(t, 0.75, -0.5)
for i in range(26): t = T[3] + 0.75 + i * 0.094; X.add(t, struck([3100, 2650][i % 2], 0.03, [(1, 1, 0.004), (2.3, 0.5, 0.002)]) , 0.035 * (1 - i / 34), 0.35, 0.25)
sparkle(C['dust4'], C['vanish'], 18, 0.015, 90, 110); whoosh(C['vanish'] - 0.10, 0.42, 1200, 5200, 0.040, 0.3, 0.3, 0.3)
for i, m in enumerate([86, 90, 93, 98]): X.add(C['vanish'] + 0.055 * i, glock(m, 1), 0.035, 0.3, 0.6)
whoosh(C['vanish'] + 0.2, C['appear'] - C['vanish'] - 0.2, 2600, 900, 0.018, 0.6, 0.4, 0.8); sparkle(C['vanish'] + 0.2, C['appear'], 16, 0.013, 90, 110, (0.3, 0.6)); X.add(C['appear'] - 0.02, shape(0.20, lambda u: 420, 0.9) * np.exp(-tt(0.20) * 22), 0.12, 0.35, 0.25)
for i, m in enumerate([81, 86, 90]): X.add(C['appear'] + 0.05 * i, glock(m, 1), 0.045, 0.35, 0.6)
for dt in (0.28, 0.80): step(C['hop'] + dt, 0.38, 0.1)
# 5 烟囱、猫、炉火、餐桌
sparkle(T[4] + 0.4, C['chimney'], 14, 0.014, 90, 110); whoosh(C['chimney'] - 0.15, 0.75, 1800, 260, 0.075, 0.45, 0.2, 0.3)
def zone(t0, t1, y, g, pan, wet=0.15, a=0.35): X.add(t0, y * adsr(y.size, a, a), g, pan, wet)
q = tt(1.75); zone(C['attic'], 0, shape(1.75, lambda u: 170, 0.8) * (0.25 + np.clip(np.sin(2 * np.pi * 25 * q), 0, 1) ** 1.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.05 * q)), 0.125, 0.2)
d = 2.2; n = int(d * SR); y = 0.30 * shape(d, lambda u: 150, 0.9)
for _ in range(95): i = R.integers(0, n - 900); L = R.integers(60, 700); y[i:i + L] += R.uniform(0.3, 1.6) ** 2 * R.standard_normal(L) * np.exp(-np.linspace(0, 6, L))
zone(C['hearth'] - 0.35, 0, np.tanh(y * 0.9), 0.145, -0.45)
d = 2.3; bab = np.zeros(int(d * SR))
for v in range(7):  # 餐桌边含混的说笑声
    t = 0.0; f0 = R.choice([118, 135, 205, 225, 260, 290])
    while t < d - 0.3: L = R.uniform(0.10, 0.22); F = R.uniform(320, 760); G = R.uniform(900, 2100); w = table(f0, lambda x, n: n ** -0.7 * (np.exp(-0.5 * ((x - F) / 110) ** 2) + 0.4 * np.exp(-0.5 * ((x - G) / 180) ** 2) + 0.01)); k = int(L * SR); g = f0 * (1 + 0.12 * np.sin(np.linspace(0, np.pi, k)) + R.uniform(-.08, .08)); s = read(w, np.cumsum(g) / SR) * np.hanning(k); i = int(t * SR); e = min(k, bab.size - i); bab[i:i + e] += s[:e]; t += L * R.uniform(0.8, 1.5)
zone(C['table'] - 0.30, 0, bab, 0.020, 0.1, 0.5)
for dt, f, p in [(0.10, 3300, -.3), (0.42, 2750, .3), (0.47, 3900, .35), (0.95, 3050, 0), (1.30, 2500, -.2), (1.34, 3600, -.1)]: X.add(C['table'] + dt, handbell(f, 1, 0.55), 0.045, p, 0.35)
# 6 点灯、“嘘”
sparkle(T[5], C['star'], 40, 0.022, 80, 108, (-0.5, 0.5), 0.85); X.add(C['star'], glock(98, 1), 0.08, 0.05, 0.7); sparkle(C['star'], C['star'] + 0.5, 14, 0.022, 92, 110)
sh = shape(0.52, lambda u: 3600 - 500 * u, 0.42, lambda u: np.minimum(1, u / 0.18) * (1 - u) ** 0.7); X.add(C['hush'] + 0.02, sh, 0.085, -0.3, 0.12)
# 7、8、9 雪橇
def bells(t0, t1, g, pan):
    k = int(np.ceil(t0 / (BEAT / 2)));
    while k * BEAT / 2 < t1: t = k * BEAT / 2; X.add(t + hum(0.004), jingle(1), g(t) * (1.0 if k % 2 == 0 else 0.6), pan(t), 0.25); k += 1
ip = lambda *P: (lambda t: float(np.interp(t, *zip(*P))))
bells(T[6], T[8] + 5.5, ip((T[6], .05), (T[6] + 1.0, .15), (T[7] - .2, .10), (T[7] + 1, .10), (T[8], .08), (T[8] + 3, .045), (T[8] + 5.5, .0)), ip((T[6], -.8), (T[6] + 1.9, .1), (T[7], .5), (T[7] + .9, -.7), (T[7] + 1.9, .7), (T[7] + 2.8, -.5), (T[8] + 1, -.5), (T[8] + 4, .1)))
whoosh(T[6] + 0.10, 1.9, 380, 1500, 0.095, -0.9, 0.5, 0.45, 0.9); whoosh(C['cloud'] - 0.25, 1.15, 500, 1100, 0.070, 0, 0, 0.55, 1.0); whoosh(C['part'] - 0.25, 1.15, 520, 1000, 0.055, 0.7, -0.7, 0.55, 1.0)
y = shape(T[8] - T[7] + 1.6, lambda u: 420 + 160 * np.sin(u * 9), 0.7, lambda u: np.sin(np.pi * u) ** 0.8 * (0.8 + 0.2 * np.sin(u * 23))); X.add(T[7] - 0.4, y, 0.030, 0.4 * np.sin(np.linspace(0, 7, y.size)), 0.2)
sparkle(T[6] + 0.8, T[7], 18, 0.012, 92, 110); sparkle(C['sub'], C['sub'] + 1.0, 10, 0.012, 92, 110)
X.add(T[8] + 7.6, glock(102, 1), 0.045, 0.05, 0.8); X.add(C['last'], tubular(74, 1), 0.085, 0, 0.6); X.add(C['last'], handbell(1174.7 * 2, 1, 1.6), 0.04, 0.05, 0.7)
wind = shape(T[4], lambda u: 360, 0.8, lambda u: 0.6 + 0.4 * np.sin(u * 31) * np.sin(u * 13)); X.add(0, wind * adsr(wind.size, 1.0, 1.2), 0.008, 0.2 * np.sin(np.linspace(0, 20, wind.size)), 0.1)

# ══ 混音
n = M.n; t = np.arange(n) / SR; duck = 1 - 0.80 * (np.clip((t - at(18, 1) + 0.05) / 0.05, 0, 1) - np.clip((t - at(18, 2) + 0.10) / 0.08, 0, 1)); home = 1 - 0.28 * np.interp(t, [T[4] + 0.8, T[4] + 1.5, T[5] - 1.0, T[5] - 0.2], [0, 1, 1, 0]); duck = duck * home; mr = reverb(M.w); music = (M.d * duck + 0.95 * mr * (0.45 + 0.55 * duck)); sfx = X.d + 0.8 * reverb(X.w, 2.2, 0.015, 9); end = np.clip((DUR - t) / 0.40, 0, 1) ** 1.2
sg = 2.3  # 音效整体比例
def save(name, y): y = np.clip(y, -1, 1); w = wave.open(os.path.join(out, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); z = (y.T.reshape(-1) * 8388607).astype('<i4'); w.writeframes(z.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()); w.close()
mix = (music + sg * sfx) * end; pk = np.abs(mix).max(); k = 1.0 / pk * 0.98
rms = lambda y, a, b: 20 * np.log10(np.sqrt((y[:, int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
for i in range(9): print(f'镜{i+1}  音乐 {rms(music*k, T[i], T[i+1]):6.1f} dB   音效 {rms(sg*sfx*k, T[i], T[i+1]):6.1f} dB')
print('静拍', round(rms(music * k, at(18, 1), at(18, 2) - 0.1), 1), '峰值', round(float(pk), 3)); save('music.wav', music * k * end); save('sfx.wav', sg * sfx * k * end); save('mix.wav', mix * k)
