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
# 20 小节：0 冲击；1–8 主歌（8 在人家镜头里收住）；9–10 句尾回声；11–18 副歌（12 第 2 拍“嘘”，13 起飞）；19 收
V1 = [(0, *p) for p in pick] + lay(verse, 1); EC = lay(verse[6:8], 9) ; RF = [(10, *p) for p in pick] + lay(refr, 11)

# ── 和声：每小节 [(起拍, 拍数, 低音, 和弦音)]
Dm, A_, G_, Bm, Fm, Em, A7 = [62, 66, 69], [61, 64, 69], [62, 67, 71], [62, 66, 71], [61, 66, 69], [64, 67, 71], [61, 64, 67]
H = {0: [(0, 3, 38, Dm)], 1: [(0, 3, 38, Dm)], 2: [(0, 2, 42, Fm), (2, 1, 45, A_)], 3: [(0, 3, 43, G_)], 4: [(0, 2, 42, Dm), (2, 1, 45, A_)], 5: [(0, 2, 47, Bm), (2, 1, 43, G_)], 6: [(0, 1, 42, Dm), (1, 1, 43, G_), (2, 1, 45, A_)], 7: [(0, 1, 47, Bm), (1, 1, 42, Dm), (2, 1, 45, A7)], 8: [(0, 3, 38, Dm)], 9: [(0, 1, 47, Bm), (1, 1, 43, G_), (2, 1, 45, A7)], 10: [(0, 2, 38, Dm), (2, 1, 45, A_)],
     11: [(0, 3, 38, Dm)], 12: [(0, 1, 45, A_), (2, 1, 45, A_)], 13: [(0, 3, 43, G_)], 14: [(0, 2, 38, Dm), (2, 1, 45, A_)], 15: [(0, 2, 47, Bm), (2, 1, 43, G_)], 16: [(0, 1, 42, Dm), (1, 1, 43, G_), (2, 1, 45, A_)], 17: [(0, 1, 47, Bm), (1, 1, 42, Dm), (2, 1, 45, A7)], 18: [(0, 2, 38, Dm), (2, 1, 45, A_)], 19: [(0, 3, 38, Dm)]}

def line(notes, f, b0, b1, g, **k):
    for b, q, d, m in notes:
        if b0 <= b + q / 3 < b1: f(at(b, q), d * BEAT, m, g)
sing = lambda f, g, up=0, pan=0.0, wet=0.32, **k: (lambda t, d, m, v: M.add(max(0, t - 0.03), f(m + up, d * 0.98, **k), g * v, pan, wet))
def pads(b0, b1, f, g, oct=0, **k):
    for b in range(b0, b1):
        for q, L, bs, ch in H[b]:
            for m in ch: M.add(max(0, at(b, q) - 0.05), f(m + oct, L * BEAT * 1.02, **k), g, 0, 0.33)
def basses(b0, b1, g, long=True):
    for b in range(b0, b1):
        for q, L, bs, ch in H[b]: M.add(max(0, at(b, q) - 0.02), strings(bs, L * BEAT * (1.0 if long else 0.6), a=0.06, r=0.28, br=0.7), g, 0.15, 0.2)
# 圆舞曲的“嘣—嚓—嚓”：低音拨弦在第 1 拍，和弦拨弦在第 2、3 拍，一直把人往前带
def pizz(m, v): y = harp(m, v, 0.55); n = y.shape[-1]; return y * np.exp(-np.arange(n) / SR * 5.0) * np.minimum(1, (n - np.arange(n)) / 400)
def waltz(b0, b1, g, skip=()):
    for b in range(b0, b1):
        for k in range(3):
            if (b, k) in skip: continue
            q, L, bs, ch = [h for h in H[b] if h[0] <= k][-1]
            if k == 0: M.add(at(b), pizz(bs, 1.0), g * 1.7, 0.1, 0.18); M.add(at(b), pizz(bs + 12, 0.8), g, 0.1, 0.18)
            else: [M.add(at(b, k) + 0.006 * i + abs(hum(0.003)), pizz(m, 0.85), g * (0.75 if k == 1 else 0.62), -0.25 + 0.2 * i, 0.22) for i, m in enumerate(ch)]
def harps(b0, b1, g, up=0, dens=2):
    for b in range(b0, b1):
        for q, L, bs, ch in H[b]:
            seq = [bs + 12] + [c for c in ch] + [ch[0] + 12, ch[1] + 12]
            for k in range(int(L * dens)): i = k + int(q * dens); M.add(at(b, q + k / dens) + abs(hum(0.004)), harp(seq[k % 6 if L > 1 else (0, 2, 3, 4)[k % 4]] + up, 0.85 + 0.25 * (k == 0)), g, 0.35 - 0.12 * (k % 6), 0.36)
gliss = lambda t1, g, n=15, lo=57, d=0.55: [M.add(max(0, t1 - d + d * (i / n) ** 0.85), harp(m, 0.8), g, -0.5 + i / n, 0.42) for i, m in enumerate([m for m in range(lo, 96) if m % 12 in (2, 4, 6, 7, 9, 11, 1)][:n])]
box = lambda g, pan=-0.12, wet=0.40: (lambda t, d, m, v: M.add(t + abs(hum(0.003)), musicbox(m + 12, v), g, pan, wet))

# 0 开门见山：第一帧就是全奏和弦与雪橇铃
for m, g in [(38, .10), (50, .085), (57, .07), (62, .065), (66, .06), (69, .06), (74, .055)]: M.add(0, strings(m, 2.1 * BEAT, a=0.012, r=0.45, br=1.4), g, 0.1 * ((m % 3) - 1), 0.32); M.add(0, brass(m, 1.6 * BEAT, a=0.012, r=0.35), g * 0.55, 0.2, 0.3)
for m in (62, 66, 69): M.add(0, choir(m, 2.2 * BEAT, a=0.03, r=0.5), 0.055, 0, 0.4)
M.add(0, timp(38), 0.30, 0.1, 0.3); M.add(0, cymbal(1.6, up=False), 0.07, 0.1, 0.35); M.add(0, tubular(74, 1), 0.10, -0.3, 0.5); [M.add(0.03 * i, glock(m, 1), 0.05, 0.3, 0.5) for i, m in enumerate([86, 90, 93, 98])]
line(V1, sing(strings, 0.085, 12, a=0.05, r=0.2, br=1.3), 0, 1, 1.0); M.add(at(1) - 0.9 * BEAT, cymbal(0.9 * BEAT), 0.05, 0, 0.3)
# 1–2 小镇立起：八音盒唱主题，拨弦律动进来
line(V1, box(0.165), 0.5, 3, 1.0); line(V1, lambda t, d, m, v: M.add(t, celesta(m + 12, v), 0.075, 0.1, 0.4), 1, 3, 1.0); waltz(1, 6, 0.115); pads(1, 3, strings, 0.026, 0, br=0.8, a=0.15); M.add(at(1), timp(38), 0.22, 0.1, 0.3); gliss(at(2) - 0.05, 0.075)
# 3–5 走进长街：弦乐接过旋律，灯亮时铺开
line(V1, sing(strings, 0.085, 0, -0.1, a=0.08, r=0.22, br=1.0), 3, 5, 1.0); line(V1, sing(flute, 0.050, 12, 0.3, 0.4), 3, 6, 1.0); harps(3, 5, 0.085); harps(5, 6, 0.12, 0, 4); pads(3, 6, strings, 0.034, 0, br=0.9, a=0.15); basses(3, 6, 0.05); gliss(C['wave'] + 0.1, 0.11, 20)
line(V1, sing(strings, 0.105, 12, a=0.06, r=0.22, br=1.4), 5, 6, 1.0); line(V1, sing(horn, 0.060, 0, 0.3, 0.45), 5, 6, 1.0); pads(5, 6, choir, 0.026, 0, oo=0.4, a=0.12); M.add(at(5), timp(47), 0.15, 0.1, 0.3)
# 6–7 橱窗：收成钢片琴，律动轻轻继续
line(V1, lambda t, d, m, v: M.add(t + abs(hum(0.004)), celesta(m + 12, v), 0.185, -0.05, 0.42), 6, 8, 1.0); waltz(6, 8, 0.065); harps(6, 8, 0.055); pads(7, 8, strings, 0.024, 0, br=0.6, a=0.25)
# 8–10 三层人家：温暖弦乐收句，长笛与合唱应和
line(V1, sing(strings, 0.095, 0, -0.1, a=0.09, r=0.3, br=0.9), 8, 9, 1.0); line(EC, sing(strings, 0.085, 0, -0.1, a=0.09, r=0.28, br=0.9), 9, 11, 1.0); line(EC, sing(flute, 0.055, 12, 0.35, 0.42), 9, 11, 1.0)
for k, m in [(1, 74), (1.5, 78), (2, 81), (2.5, 83)]: M.add(at(8, k), celesta(m, 1), 0.10, 0.2, 0.4)
waltz(8, 11, 0.075); pads(8, 11, strings, 0.036, 0, br=0.7, a=0.2); pads(9, 11, choir, 0.034, 0, oo=1.0, a=0.2); basses(8, 11, 0.05); gliss(at(11), 0.10, 20)
# 11–18 副歌：合唱、管钟；“嘘”全体停一拍，随即起飞
def tutti(b0, b1, k):
    line(RF, sing(choir, 0.120 * k, 0, 0, 0.40, a=0.06, r=0.24), b0, b1, 1.0); line(RF, sing(choir, 0.075 * k, 12, 0, 0.40, a=0.06, r=0.24), b0, b1, 1.0); line(RF, sing(strings, 0.095 * k, 12, -0.15, a=0.05, r=0.22, br=1.5), b0, b1, 1.0)
tutti(10.6, 13, 0.85); pads(11, 13, choir, 0.034, a=0.1); pads(11, 13, strings, 0.038, a=0.1); basses(11, 13, 0.06, False); waltz(11, 18, 0.095, skip={(12, 1)})
tutti(13, 18, 1.0); line(RF, sing(brass, 0.085, 0, 0.2, 0.30), 12.6, 18, 1.0); harps(13, 18, 0.12, 0, 4); pads(13, 15, choir, 0.046, a=0.08); pads(13, 18, strings, 0.042, 0, br=1.2, a=0.1); pads(13, 15, horn, 0.036, -12, a=0.04); pads(15, 18, choir, 0.030, 0, oo=0.5, a=0.12); pads(15, 18, horn, 0.022, -12, a=0.08); basses(13, 18, 0.075); gliss(at(13), 0.12, 22, 55, 0.42)
line(RF, lambda t, d, m, v: M.add(t, glock(m + 24, v), 0.045, 0.3, 0.42), 12.6, 18, 1.0)
for b, k, m, g in [(11, 0, 62, .11), (11, 2, 69, .07), (12, 0, 74, .17), (13, 0, 67, .15), (14, 0, 69, .10), (15, 0, 71, .10), (17, 0, 71, .11), (18, 0, 62, .10)]: M.add(at(b, k), tubular(m, 1), g, -0.35, 0.48)
for b, k, m, g in [(11, 0, 38, .16), (12, 0, 45, .16), (12, 2, 45, .10), (12, 2.5, 45, .14), (13, 0, 43, .32), (13, 1.5, 43, .12), (13, 2, 43, .16), (14, 0, 38, .22), (14, 2, 45, .14), (14, 2.5, 45, .16), (15, 0, 47, .18), (16, 2, 45, .10), (17, 0, 47, .16), (17, 2, 45, .14), (18, 0, 38, .20)]: M.add(at(b, k), timp(m), g, 0.1, 0.3)
M.add(at(13) - 0.95 * BEAT, cymbal(0.95 * BEAT), 0.075, 0, 0.3); M.add(at(13), cymbal(2.2, up=False), 0.09, 0.1, 0.35); M.add(at(12) - BEAT, cymbal(BEAT), 0.04, 0, 0.3); M.add(at(12), cymbal(0.4, up=False), 0.04, 0, 0.4); M.add(at(17) - BEAT, cymbal(BEAT), 0.04, 0, 0.3); M.add(at(17), cymbal(1.8, up=False), 0.05, 0.1, 0.35)
# 18–19 八音盒说完最后一句，铃声一响就回到开头
line(RF, sing(strings, 0.080, 12, a=0.06, r=0.6, br=1.0), 18, 19, 1.0); line(RF, sing(choir, 0.075, 0, oo=0.8, r=0.7, a=0.08), 18, 19, 1.0); pads(18, 20, strings, 0.032, a=0.1, r=0.5, br=0.8); basses(18, 20, 0.045); waltz(18, 19, 0.075)
for b, k, m in [(18, 0, 78), (18, .5, 81), (18, 1, 86), (18, 1.5, 90), (18, 2, 88), (18, 2.5, 85)]: M.add(at(b, k), musicbox(m, 1), 0.16, -0.1, 0.45); M.add(at(b, k), glock(m, 1), 0.026, 0.2, 0.45)
for i, m in enumerate([62, 69, 74, 78, 86]): M.add(at(19) + 0.04 * i, musicbox(m, 1), 0.13, -0.2 + 0.1 * i, 0.5)

# ══ 音效
def sparkle(t0, t1, n, g, lo=84, hi=104, pan=(-0.6, 0.6), rise=0.0):
    S = [m for m in range(lo, hi) if m % 12 in (2, 4, 6, 9, 11)]
    for i in range(n): u = (i + R.uniform()) / n; j = int(np.clip((rise * u + (1 - rise) * R.uniform()) * len(S), 0, len(S) - 1)); X.add(t0 + u * (t1 - t0), glock(S[j], R.uniform(0.3, 1)), g, pan[0] + (pan[1] - pan[0]) * u + R.uniform(-.2, .2), 0.6)
def whoosh(t0, d, f0, f1, g, p0=0.0, p1=0.0, peak=0.6, bw=0.7, wet=0.3): y = shape(d, lambda u: f0 * (f1 / f0) ** u, bw, lambda u: np.where(u < peak, (u / peak) ** 1.8, ((1 - u) / (1 - peak)) ** 1.4)); X.add(t0, y, g, np.linspace(p0, p1, y.size), wet)
# 0 雪橇掠过镜头，俯冲进书页
whoosh(0.0, 0.75, 500, 1500, 0.075, -0.9, 0.5, 0.35, 0.9); whoosh(0.55, T[1] - 0.45, 420, 3000, 0.150, 0.1, 0.0, 0.88, 1.0); X.add(T[1] - 0.02, shape(0.35, lambda u: 160, 1.0) * np.exp(-tt(0.35) * 12), 0.30, 0, 0.3); sparkle(0.05, 1.3, 22, 0.022, 86, 108, rise=0.7)
# 1 纸片立起：纸声是一簇簇细碎的噪声颗粒，不带音高；配方参考 papercraft（MIT，见 LICENSES/papercraft.txt）sound.md 第 2、3 节，按本片重写
def band(y, fc, q): F = np.fft.rfft(y); f = np.fft.rfftfreq(y.size, 1 / SR) + 1e-9; return np.fft.irfft(F / (1 + (q * (f / fc - fc / f)) ** 2) ** 0.5, y.size)
def paper(size=0.4, v=1.0):
    d = 0.10 + 0.15 * size; n = int(d * SR); fs = R.uniform(0.62, 0.95) * (1 - 0.3 * size); t = np.arange(n) / SR
    gate = np.interp(t, np.arange(0, d + .001, 0.0004), 0.35 + 3.25 * np.clip(R.uniform(-1, 1, int((d + .001) / 0.0004) + 1), 0, 1) ** 4); bed = R.standard_normal(n) * np.exp(-t * 26) * gate; gr = np.zeros(n)
    for c in [0.0] * 3 + list(d * R.beta(1.1, 2.4, 9)) + [d * 0.72] * 2:
        for _ in range(R.integers(2, 6)): i = int((c + R.uniform(0, 0.005)) * SR); L = min(n - i, R.integers(20, 120)); gr[i:i + max(L, 0)] += R.uniform(0.4, 1.4) * R.standard_normal(max(L, 0)) * np.exp(-np.linspace(0, 5, max(L, 0)))
    y = 0.45 * band(bed, 1750 * fs, 0.4) + 0.9 * band(gr, 1350 * fs, 1.5) + 0.5 * band(gr, 2750 * fs, 1.8) + 0.5 * band(np.r_[gr[:200], np.zeros(n - 200)], 230 / (0.8 + 0.4 * size), 1.1) * (size > 0.4) * 4
    y = y * np.minimum(1, t / 0.002) * np.minimum(1, (d - t) / 0.02); return v * y / (np.abs(y).max() + 1e-9)
for i, t in enumerate(C['pops']): p = R.uniform(-0.6, 0.6); big = i in (0, 3); X.add(t, paper(0.75 if big else 0.4), 0.11 if big else 0.085, p, 0.2); whoosh(t, 0.22, 700, 1300, 0.022, p, p, 0.3)
sparkle(C['townOn'], C['townOn'] + 0.9, 20, 0.022, rise=0.8); sparkle(C['dust1'], T[2] - 0.2, 20, 0.018, 88, 108); whoosh(T[2] - 0.75, 0.95, 700, 3200, 0.060, -0.3, 0.3, 0.78)
# 2、3 踩雪、灯笼、亮灯
def step(t, g=1.0, pan=0.0):
    for dt, d, k in [(0, 0.15, 1.0), (0.13, 0.17, 0.75)]:
        n = int(d * SR); y = shape(d, lambda u: 1700 - 500 * u, 0.85); gr = np.zeros(n)
        for _ in range(46): i = int(R.beta(1.4, 2.4) * n); L = min(n - i, int(R.uniform(0.002, 0.007) * SR)); gr[i:i + L] += R.uniform(0.3, 1) * np.exp(-np.linspace(0, 5, L))
        X.add(t + dt - 0.03, y * gr, 0.115 * g * k, pan, 0.10)
    y = np.sin(2 * np.pi * 82 * tt(0.12)) * np.exp(-tt(0.12) * 40); X.add(t - 0.02, y, 0.11 * g, pan, 0.05)
def creak(t, g=1.0, pan=0.2): d = 0.26; q = tt(d); f = 980 + 240 * np.sin(np.pi * q / d) + 25 * np.sin(2 * np.pi * 31 * q); X.add(t, np.sin(2 * np.pi * np.cumsum(f) / SR + 1.6 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR)) * np.sin(np.pi * q / d) ** 2, 0.010 * g, pan, 0.3)
for i, t in enumerate(C['steps']): step(t, 1.0, -0.35 + 0.07 * i); creak(t + 0.24, 1.0 if i % 2 == 0 else 0.6)
for i, t in enumerate(C['windows2']): m = [81, 86, 90, 93, 95, 98][i]; X.add(t, glock(m, 1), 0.045, -0.6 + 0.12 * i, 0.55); X.add(t, struck(2400, 0.05, [(1, 1, 0.006), (1.7, 0.6, 0.004)]), 0.05, -0.5, 0.2)
creak(C['raise'], 1.6); whoosh(C['raise'], 0.6, 900, 2600, 0.022, 0.1, -0.3); sparkle(C['raise'], C['wave'] + 0.1, 10, 0.016); sparkle(C['wave'] - 0.1, C['tree3'] + 0.3, 44, 0.024, 82, 110, (-0.8, 0.8), 0.75); X.add(C['tree3'], glock(98, 1), 0.06, 0.1, 0.7)
# 4 店门铃、发条玩具、小熊
for dt, f, g in [(0, 2350, 1), (0.11, 2790, .8), (0.24, 2350, .6), (0.40, 2790, .4), (0.6, 2350, .22)]: X.add(T[3] + 0.18 + dt, handbell(f, 1, 1.1), 0.055 * g, 0.55, 0.4)
for t in C['steps4']: step(t, 0.75, -0.5)
for i in range(26): t = T[3] + 0.45 + i * 0.045; X.add(t, struck([3100, 2650][i % 2], 0.03, [(1, 1, 0.004), (2.3, 0.5, 0.002)]) , 0.035 * (1 - i / 34), 0.35, 0.25)
sparkle(C['dust4'], C['vanish'], 18, 0.015, 90, 110); whoosh(C['vanish'] - 0.10, 0.42, 1200, 5200, 0.040, 0.3, 0.3, 0.3)
for i, m in enumerate([86, 90, 93, 98]): X.add(C['vanish'] + 0.055 * i, glock(m, 1), 0.035, 0.3, 0.6)
whoosh(C['vanish'] + 0.15, C['appear'] - C['vanish'] - 0.15, 2600, 900, 0.018, 0.6, 0.4, 0.8); sparkle(C['vanish'] + 0.2, C['appear'], 16, 0.013, 90, 110, (0.3, 0.6)); X.add(C['appear'], paper(0.55), 0.11, 0.35, 0.2)
for i, m in enumerate([81, 86, 90]): X.add(C['appear'] + 0.05 * i, glock(m, 1), 0.045, 0.35, 0.6)
for dt in (0.20, 0.52): step(C['hop'] + dt, 0.38, 0.1)
# 5 烟囱、猫、炉火、餐桌
sparkle(T[4] - 0.05, C['chimney'], 10, 0.014, 90, 110); whoosh(C['chimney'] - 0.15, 0.75, 1800, 260, 0.075, 0.45, 0.2, 0.3)
def zone(t0, t1, y, g, pan, wet=0.15, a=0.35): X.add(t0, y * adsr(y.size, a, a), g, pan, wet)
q = tt(1.35); zone(C['attic'], 0, shape(1.35, lambda u: 170, 0.8) * (0.25 + np.clip(np.sin(2 * np.pi * 25 * q), 0, 1) ** 1.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.05 * q)), 0.125, 0.2)
d = 1.75; n = int(d * SR); y = 0.30 * shape(d, lambda u: 150, 0.9)
for _ in range(78): i = R.integers(0, n - 900); L = R.integers(60, 700); y[i:i + L] += R.uniform(0.3, 1.6) ** 2 * R.standard_normal(L) * np.exp(-np.linspace(0, 6, L))
zone(C['hearth'] - 0.35, 0, np.tanh(y * 0.9), 0.145, -0.45)
d = 1.95; bab = np.zeros(int(d * SR))
for v in range(7):  # 餐桌边含混的说笑声
    t = 0.0; f0 = R.choice([118, 135, 205, 225, 260, 290])
    while t < d - 0.3: L = R.uniform(0.10, 0.22); F = R.uniform(320, 760); G = R.uniform(900, 2100); w = table(f0, lambda x, n: n ** -0.7 * (np.exp(-0.5 * ((x - F) / 110) ** 2) + 0.4 * np.exp(-0.5 * ((x - G) / 180) ** 2) + 0.01)); k = int(L * SR); g = f0 * (1 + 0.12 * np.sin(np.linspace(0, np.pi, k)) + R.uniform(-.08, .08)); s = read(w, np.cumsum(g) / SR) * np.hanning(k); i = int(t * SR); e = min(k, bab.size - i); bab[i:i + e] += s[:e]; t += L * R.uniform(0.8, 1.5)
zone(C['table'] - 0.30, 0, bab, 0.020, 0.1, 0.5)
for dt, f, p in [(0.10, 3300, -.3), (0.42, 2750, .3), (0.47, 3900, .35), (0.95, 3050, 0), (1.15, 2500, -.2), (1.19, 3600, -.1)]: X.add(C['table'] + dt, handbell(f, 1, 0.55), 0.045, p, 0.35)
# 6 人群依次立起、点灯、“嘘”
for i in range(6): X.add(T[5] + 0.06 + 0.085 * i, paper(0.35), 0.050, -0.1 + 0.12 * i, 0.2)
sparkle(T[5] + 0.3, C['star'], 32, 0.022, 80, 108, (-0.5, 0.5), 0.85); X.add(C['star'], glock(98, 1), 0.08, 0.05, 0.7); sparkle(C['star'], C['star'] + 0.5, 14, 0.022, 92, 110)
sh = shape(0.40, lambda u: 3600 - 500 * u, 0.42, lambda u: np.minimum(1, u / 0.18) * (1 - u) ** 0.7); X.add(C['hush'] + 0.02, sh, 0.085, -0.3, 0.12)
# 7、8、9 雪橇
def bells(t0, t1, g, pan):
    k = int(np.ceil(t0 / (BEAT / 2)));
    while k * BEAT / 2 < t1: t = k * BEAT / 2; X.add(t + hum(0.004), jingle(1), g(t) * (1.0 if k % 2 == 0 else 0.6), pan(t), 0.25); k += 1
ip = lambda *P: (lambda t: float(np.interp(t, *zip(*P))))
bells(0, T[1] + 0.1, ip((0, .13), (0.9, .16), (T[1], .05), (T[1] + .1, 0)), ip((0, -.6), (T[1], .5)))
bells(T[6], C['last'], ip((T[6], .06), (T[6] + .8, .15), (T[7] - .2, .10), (T[7] + .6, .15), (T[8] - .2, .09), (T[8] + 2, .06), (C['last'], .02), (C['last'] + 0.3, .0)), ip((T[6], -.8), (T[6] + 1.7, .2), (T[7] + .3, -.8), (T[7] + 1.4, .5), (T[8] + .3, -.6), (T[8] + 2.6, .1)))
whoosh(T[6] + 0.10, 1.9, 380, 1500, 0.095, -0.9, 0.5, 0.45, 0.9); whoosh(C['cloud'] - 0.25, 1.15, 500, 1100, 0.070, 0, 0, 0.55, 1.0); whoosh(C['part'] - 0.25, 1.15, 520, 1000, 0.055, 0.7, -0.7, 0.55, 1.0)
y = shape(T[8] - T[7] + 1.6, lambda u: 420 + 160 * np.sin(u * 9), 0.7, lambda u: np.sin(np.pi * u) ** 0.8 * (0.8 + 0.2 * np.sin(u * 23))); X.add(T[7] - 0.4, y, 0.030, 0.4 * np.sin(np.linspace(0, 7, y.size)), 0.2)
whoosh(T[7] + 0.35, 1.2, 420, 1500, 0.085, -0.8, 0.7, 0.4, 0.9); [X.add(t, paper(0.3), 0.055, -0.3 + 0.2 * i, 0.25) for i, t in enumerate(C['title'])]; [X.add(t + 0.1, glock(m, 1), 0.05, -0.3 + 0.2 * i, 0.55) for i, (t, m) in enumerate(zip(C['title'], (86, 90, 93, 98)))]; sparkle(T[6] + 0.8, T[7], 18, 0.012, 92, 110); sparkle(C['sub'], C['sub'] + 1.0, 10, 0.012, 92, 110)
X.add(C['last'], glock(102, 1), 0.045, 0.05, 0.8); X.add(C['last'], cymbal(1.3, up=False), 0.045, 0, 0.5); whoosh(C['last'] - 0.5, 1.3, 700, 2600, 0.055, 0, 0, 0.38, 0.9, 0.5); sparkle(C['last'], DUR - 0.12, 44, 0.030, 84, 110, (-0.7, 0.7), 0.0); X.add(C['last'], tubular(74, 1), 0.085, 0, 0.6); X.add(C['last'], handbell(1174.7 * 2, 1, 1.6), 0.04, 0.05, 0.7)
wind = shape(T[4] - T[2], lambda u: 360, 0.8, lambda u: 0.6 + 0.4 * np.sin(u * 31) * np.sin(u * 13)); X.add(T[2], wind * adsr(wind.size, 1.0, 1.2), 0.008, 0.2 * np.sin(np.linspace(0, 20, wind.size)), 0.1)

# ══ 混音
n = M.n; t = np.arange(n) / SR; duck = 1 - 0.80 * (np.clip((t - at(12, 1) + 0.05) / 0.05, 0, 1) - np.clip((t - at(12, 2) + 0.10) / 0.08, 0, 1)); home = 1 - 0.20 * np.interp(t, [T[4] + 0.5, T[4] + 1.0, T[5] - 0.8, T[5] - 0.1], [0, 1, 1, 0]); duck = duck * home; mr = reverb(M.w); music = (M.d * duck + 0.95 * mr * (0.45 + 0.55 * duck)); sfx = X.d + 0.8 * reverb(X.w, 2.2, 0.015, 9); end = np.clip((DUR - t) / 0.30, 0, 1)
sg = 2.3  # 音效整体比例
def save(name, y): y = np.clip(y, -1, 1); w = wave.open(os.path.join(out, name), 'wb'); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); z = (y.T.reshape(-1) * 8388607).astype('<i4'); w.writeframes(z.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()); w.close()
mix = (music + sg * sfx) * end; pk = np.abs(mix).max(); k = 1.0 / pk * 0.98
rms = lambda y, a, b: 20 * np.log10(np.sqrt((y[:, int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
for i in range(9): print(f'镜{i}  音乐 {rms(music*k, T[i], T[i+1]):6.1f} dB   音效 {rms(sg*sfx*k, T[i], T[i+1]):6.1f} dB')
print('静拍', round(rms(music * k, at(12, 1) + 0.05, at(12, 2) - 0.1), 1), '峰值', round(float(pk), 3)); save('music.wav', music * k * end); save('sfx.wav', sg * sfx * k * end); save('mix.wav', mix * k)
