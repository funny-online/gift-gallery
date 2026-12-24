#!/usr/bin/env python3
"""配乐与音效，全部由代码合成（仅依赖 numpy）。
旋律：《平安夜》（F. X. Gruber，1818，公有领域），编曲为本片新写：八音盒独奏 → 弦乐与钟琴 → 合唱与铃鼓 → 星亮处全奏 → 回到八音盒。
输出 music+sfx 混音 wav，48 kHz 立体声。时间表与 js/cues.js、js/score.js 一致。"""
import re, sys, wave
from pathlib import Path
import numpy as np
SR = 48000; HERE = Path(__file__).resolve().parent
BAR = 1.4; BT = BAR / 3; M0 = 2.8; DUR = 38.4; N = int((DUR + 0.2) * SR); rng = np.random.default_rng(7)
bar = lambda n: M0 + (n - 1) * BAR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
class Bus:
    def __init__(s): s.L = np.zeros(N + SR * 8); s.R = np.zeros(N + SR * 8)
    def add(s, x, t, g=1.0, pan=0.0):
        i = int(round(t * SR)); 
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), len(s.L) - i); 
        if n <= 0: return
        a = (pan + 1) * np.pi / 4; s.L[i:i + n] += x[:n] * g * np.cos(a) * 1.414; s.R[i:i + n] += x[:n] * g * np.sin(a) * 1.414
T = lambda d: np.arange(int(d * SR)) / SR
def fade(x, a=.002, r=.01):
    n, m = int(a * SR), int(r * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def fft_filter(x, f):  # f(freq)->gain
    n = len(x); return np.fft.irfft(np.fft.rfft(x) * f(np.fft.rfftfreq(n, 1 / SR)), n)
def band(x, lo, hi): return fft_filter(x, lambda f: 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4))
def noise(d): return rng.standard_normal(int(d * SR))

def box(m, v=1):  # 八音盒钢片
    f = hz(m); d = 3.0 * .5 ** ((m - 74) / 24); t = T(d + .1); x = 0
    for k, a, q in ((1, 1, 1), (2.003, .17, .55), (3.01, .07, .35), (6.27, .10, .09), (10.9, .035, .045)):
        if f * k < 17000: x = x + a * np.sin(2 * np.pi * f * k * (1 + rng.uniform(-.0006, .0006)) * t) * np.exp(-t / (d * q) * 6.2)
    x[:int(.012 * SR)] += band(noise(.012), 3500, 9000) * .05; return fade(x * v, .0015, .05)
def glock(m, v=1):
    f = hz(m); t = T(2.6); x = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * q) for k, a, q in ((1, 1, 2.0), (2.756, .35, 5), (5.404, .16, 11)) if f * k < 18000); return fade(x * v, .001, .1)
def strings(m, d, v=1, bright=1.0, att=.45, rel=.7):
    t = T(d + rel); x = 0
    for c in (-7, -3, 2.5, 6.5):
        f = hz(m) * 2 ** (c / 1200); vib = .0028 * np.minimum(t / .8, 1) * np.sin(2 * np.pi * rng.uniform(4.9, 5.7) * t + rng.uniform(0, 6)); ph = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR + rng.uniform(0, 6)
        for k in range(1, 15):
            if f * k < 9000: x = x + np.sin(ph * k) / k ** 1.25 * np.exp(-(f * k / (2300 * bright)) ** 1.3)
    e = np.minimum(t / att, 1) ** 1.4 * np.where(t > d, np.clip(1 - (t - d) / rel, 0, 1) ** 1.6, 1); return x * e * v * .22
def choir(m, d, v=1, att=.5, rel=.8):  # “啊”声合唱：谐波加共振峰
    t = T(d + rel); x = 0; F = ((720, 90, 1), (1180, 110, .55), (2700, 170, .20), (3400, 220, .10))
    for c in (-11, -4, 5, 12):
        f = hz(m) * 2 ** (c / 1200); ph = 2 * np.pi * np.cumsum(f * (1 + .0045 * np.minimum(t, 1) * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6)))) / SR + rng.uniform(0, 6)
        for k in range(1, 22):
            h = f * k
            if h < 5200: x = x + np.sin(ph * k + k) * (sum(a * np.exp(-((h - F0) / (2.2 * w)) ** 2) for F0, w, a in F) + .10 / k)
    e = np.minimum(t / att, 1) ** 1.5 * np.where(t > d, np.clip(1 - (t - d) / rel, 0, 1) ** 1.5, 1); return x * e * v * .16
def harp(m, v=1):
    f = hz(m); t = T(2.2); x = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.5 * np.exp(-t * (1.6 + .9 * k)) for k in range(1, 9) if f * k < 12000); return fade(x * v, .003, .1)
def bass(m, d, v=1):
    f = hz(m); t = T(d + .4); return (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t)) * np.minimum(t / .06, 1) * np.where(t > d, np.clip(1 - (t - d) / .4, 0, 1), 1) * v
def sleigh(v=1):  # 一把小铃
    d = .34; t = T(d); x = 0
    for _ in range(16): f = rng.uniform(5200, 11500); s = rng.uniform(0, .022); x = x + np.where(t > s, np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-(t - s) * rng.uniform(14, 30)), 0)
    return fade((x * .10 + band(noise(d), 6000, 14000) * np.exp(-t * 26) * .10) * v, .001, .05)
def timp(m, v=1):
    f = hz(m); t = T(2.0); return fade((np.sin(2 * np.pi * f * (1 + .05 * np.exp(-t * 40)) * t) * np.exp(-t * 2.6) + .4 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 4) + .25 * np.sin(2 * np.pi * f * 1.99 * t) * np.exp(-t * 5) + band(noise(2.0), 80, 900) * np.exp(-t * 45) * .5) * v, .001, .2)
def cymbal(d, v=1, rise=False):
    t = T(d); x = band(noise(d), 3200, 12000) * .6 + band(noise(d), 7000, 16000) * .5; e = (t / d) ** 2.6 if rise else np.exp(-t * 1.5) * np.minimum(t / .004, 1); return fade(x * e * v, .001, .01 if rise else .3)
def chime(f, d=1.6): t = T(d); return fade(sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * q) for k, a, q in ((1, 1, 3), (2.71, .4, 6), (5.2, .15, 12)) if f * k < 19000), .001, .05)

KEY = 10  # 移到降 B 大调：八音盒落在最清亮的音区，合唱也不会太高
src = (HERE.parent / 'js/score.js').read_text(); env = dict(G=67, A=69, B=71, C=72, D=74, E=76, F=77, e=64, f=65, d=62, c=60)
bars = eval(re.search(r'const bars = (.*?);\n', src, re.S)[1], {}, env); mel = [(i * 3 + sum(q[1] for q in b[:j]), m, l) for i, b in enumerate(bars) for j, (m, l) in enumerate(b)][:-1]
CH = 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(); TRI = dict(C=(48, 55, 60, 64), F=(53, 57, 60, 65), G=(43, 55, 59, 62)); SEV = {5: 65, 6: 65, 17: 65, 18: 65, 22: 65}
dry, hall, fx, fxr = Bus(), Bus(), Bus(), Bus(); at = lambda b: M0 + b * BT
def both(x, t, g, p=0, wet=.5): dry.add(x, t, g, p); hall.add(x, t, g * wet, p * .6)

# 旋律
for b, m, l in mel:
    n = b // 3 + 1; t = at(b); quiet = n >= 21; hum = rng.uniform(-.006, .008); v = (.80 if b % 3 == 0 else .66) * (1.0 if n < 17 or quiet else .8)
    both(box(m + KEY + 12, v), t + hum, .30, .05, .55)
    if n >= 5 and not quiet: both(box(m + KEY, v * .6), t + hum + .004, .16, -.1, .5)
    if 9 <= n < 21: both(glock(m + KEY + 12, v), t, .055 if n < 17 else .085, .3, .8)
    if 13 <= n < 21: hall.add(strings(m + KEY + (12 if n >= 17 else 0), l * BT * .97, 1, 1.15 if n >= 17 else .9, .16, .5), t - .03, .20 if n >= 17 else .13, -.15); dry.add(strings(m + KEY, l * BT * .97, 1, 1, .16, .5), t - .03, .10, -.25)
    if 17 <= n < 21: hall.add(choir(m + KEY, l * BT * .98, 1, .14, .6), t - .03, .30, .1)
# 引子：只有八音盒的分解和弦
for k, m in enumerate((60, 67, 72, 76, 72, 67)): both(box(m + KEY + 12, .42), k * BT + .02, .22, (k - 2.5) * .1, .7)
# 和声
for i, c in enumerate(CH):
    n = i + 1; t = bar(n); tri = list(TRI[c]); 
    if n in SEV: tri.append(SEV[n])
    last = n >= 23
    for k, off in enumerate((0, 1, 2)):  # 八音盒/竖琴伴奏
        ns = (tri[1 if c != 'F' else 1], tri[2], tri[3])[k] + KEY; both(box(ns + 12, .30 if not last else .22), t + off * BT + rng.uniform(-.005, .008), .17, (-.35, .1, .35)[k], .5)
        if 9 <= n < 23:
            both(harp(ns, .5), t + off * BT, .12, (-.4, 0, .4)[k], .5)
            if n >= 13: both(harp(ns + 12, .4), t + off * BT + BT / 2, .09, (.3, -.2, .2)[k], .5)
    if n >= 3:
        lev = np.interp(n, (3, 5, 9, 13, 16, 17, 20, 21, 24), (.10, .20, .27, .34, .42, .56, .56, .34, .20)); d = BAR * (1.02 if n < 24 else 2.6)
        for k, m in enumerate(tri[1:]): hall.add(strings(m + KEY, d, 1, .62 + lev, .5, .9), t - .10, lev * .16, (-.5, .1, .5, .3)[k]); dry.add(strings(m + KEY, d, 1, .62 + lev, .5, .9), t - .10, lev * .06, (-.6, .2, .6, -.3)[k])
    if 5 <= n: dry.add(bass((tri[0] if tri[0] > 45 else tri[0] + 0) + KEY - 12, BAR * (.98 if n < 24 else 2.4), 1), t, np.interp(n, (5, 13, 17, 21, 24), (.042, .066, .095, .055, .034)))
    if 9 <= n <= 22:
        g = np.interp(n, (9, 13, 17, 20, 22), (.07, .11, .17, .17, .06))
        for k, m in enumerate(tri[1:]): hall.add(choir(m + KEY + (12 if k == 0 and n >= 17 else 0), BAR * 1.0, 1, .4, .8), t - .08, g, (-.5, .4, 0, .2)[k])
    if 9 <= n <= 22:  # 雪橇铃：先远后近
        g = np.interp(n, (9, 12, 13, 17, 21, 22), (.05, .10, .19, .26, .12, .05))
        for k, a in enumerate((1, .45, .6, .4, .6, .45)): dry.add(sleigh(a), t + k * BT / 2 + rng.uniform(-.004, .004), g * 1.1, .35 + rng.uniform(-.1, .1)); hall.add(sleigh(a), t + k * BT / 2, g * .3, .2)
for n, m, g in ((17, 36, .34), (18, 43, .20), (19, 36, .26), (20, 36, .20), (23, 36, .12)): dry.add(timp(m + KEY, 1), bar(n), g, 0); hall.add(timp(m + KEY, 1), bar(n), g * .4)
for k in range(12): dry.add(timp(36 + KEY, .10 + .05 * k), bar(16) + BAR * (k / 12), .16)  # 定音鼓滚奏推向星亮
hall.add(cymbal(2.4, 1, True), bar(17) - 2.4, .10); dry.add(cymbal(2.4, 1, True), bar(17) - 2.4, .05); dry.add(cymbal(4.0, 1), bar(17), .13, .1); hall.add(cymbal(4.0, 1), bar(17), .12)

# —— 音效 ——
w = noise(DUR); t = T(DUR); lfo = .55 + .45 * np.sin(2 * np.pi * .11 * t + 1) * np.sin(2 * np.pi * .043 * t); env_w = np.interp(t, (0, 1.5, 7, 9, 13, 18, 26, 33, 38.4), (.9, 1, .7, .4, .5, .4, .2, .6, .3)); fx.add(band(w, 260, 620) * lfo * env_w, 0, .030, -.3); fx.add(band(noise(DUR), 700, 1500) * (1 - lfo * .7) * env_w, 0, .010, .4)  # 窗外风雪
for k in range(13):  # 上弦：与画面里发条的 13 格同步
    tt = k * 2.5 / 13 + .10; x = band(noise(.05), 2200, 6500) * np.exp(-T(.05) * 120) + .5 * band(noise(.05), 500, 1500) * np.exp(-T(.05) * 90) + .25 * np.sin(2 * np.pi * (1500 + 45 * k) * T(.05)) * np.exp(-T(.05) * 110); fx.add(x, tt, .15 + .006 * k, .05); fxr.add(x, tt, .06)
def knock(f, d, v): q = T(d); return fade((np.sin(2 * np.pi * f * q) * np.exp(-q * 14) + band(noise(d), 300, 2200) * np.exp(-q * 60) * .5) * v, .001, .02)
fx.add(knock(950, .15, .5), bar(2) + .7, .25); fx.add(knock(150, .4, 1), bar(3), .22); fxr.add(knock(150, .4, 1), bar(3), .15)
sw = band(noise(1.9), 180, 900); fx.add(sw * np.sin(np.pi * np.clip(T(1.9) / 1.9, 0, 1)) ** 2, bar(4) - .1, .07); fx.add(knock(110, .5, 1), bar(4) + 1.45, .14)
def gliss(t0, d, n, f0, f1, g, bus=fxr):  # 风铃滑奏
    for k in range(n): q = k / (n - 1); f = f0 * (f1 / f0) ** q * rng.uniform(.985, 1.015); bus.add(chime(f), t0 + d * q + rng.uniform(-.012, .012), g * rng.uniform(.6, 1), q * 1.2 - .6); 
gliss(bar(4) + .1, 1.1, 20, 1700, 6200, .020); gliss(bar(5) - .2, 1.6, 22, 1500, 5600, .020)
for i in range(13):  # 树枝逐层撑开
    tt = bar(6) - .25 + i * BT * .42; x = band(noise(.09), 1800 + 150 * i, 5200 + 200 * i) * np.exp(-T(.09) * 55); fx.add(x, tt + .03, .055, (-1) ** i * .3); fxr.add(chime(hz([70, 72, 74, 77, 79, 82, 84, 86, 89, 91, 94, 96, 98][i] + 0), 1.2), tt + .12, .026, (-1) ** i * .35)
for i in range(10):  # 每户亮灯：一声轻轻的钟
    m = [82, 86, 89, 94, 91, 89, 86, 89, 94, 98][i]; tt = bar(9) + i * BT; x = chime(hz(m), 1.5); fx.add(x, tt, .022, (i % 5 - 2) * .25); fxr.add(x, tt, .045, (i % 5 - 2) * .25)
d = bar(17) - (bar(12) + BT); t = T(d); x = band(noise(d), 2600, 8000); pan = .75 * np.sin(np.deg2rad(-118) + t / d * 2 * np.pi * 2.35); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** .6 * (.55 + .45 * np.cos(np.deg2rad(-118) + t / d * 2 * np.pi * 2.35)); a = (pan + 1) * np.pi / 4; i0 = int((bar(12) + BT) * SR); fx.L[i0:i0 + len(x)] += x * e * np.cos(a) * .030; fx.R[i0:i0 + len(x)] += x * e * np.sin(a) * .030  # 雪橇掠过
for k in range(90): q = rng.uniform(0, 1); fxr.add(chime(rng.uniform(3200, 8200), .7), bar(12) + BT + d * q, .008, rng.uniform(-.7, .7))
gliss(bar(17) - .95, .95, 26, 1300, 7600, .030); gliss(bar(17) + .02, 2.8, 46, 8200, 1900, .020)
for m, g in ((70, .05), (77, .04), (82, .05), (86, .04), (94, .03)): fxr.add(chime(hz(m), 3.5), bar(17), g * 1.5)
d = bar(24) + .3 - bar(21) - .5; t = T(d); q = t / d; x = band(noise(d), 2400, 7500) * np.sin(np.pi * q) ** .8 * (.35 + .65 * np.exp(-((q - .38) / .22) ** 2)); a = (np.interp(q, (0, .35, .6, 1), (-.8, 0, .8, -.4)) + 1) * np.pi / 4; i0 = int((bar(21) + .5) * SR); fx.L[i0:i0 + len(x)] += x * np.cos(a) * .026; fx.R[i0:i0 + len(x)] += x * np.sin(a) * .026  # 返场的雪橇
for k in range(60): u = k / 60; fxr.add(chime(rng.uniform(3000, 7600), .7), bar(21) + .5 + d * u, .009 * (1 - .5 * u), float(np.interp(u, (0, .35, .6, 1), (-.7, 0, .7, -.3))))
for k in range(16): dry.add(sleigh(.7), bar(21) + .5 + k * BT / 2, .10 * np.exp(-((k - 5) / 5) ** 2), float(np.interp(k, (0, 6, 12), (-.6, 0, .6))))
gliss(bar(19), .9, 16, 2000, 6400, .014)
for k in range(22): tt = bar(19) + .3 + 3.6 * (np.arccos(1 - 2 * (k + .3) / 22) / np.pi); fx.add(band(noise(.05), 1800, 4800) * np.exp(-T(.05) * 80), tt, .018)  # 纸带

# —— 空间与母带 ——
def reverb(b, d, pre, lo, hi, seed):
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR; out = []
    for x in (b.L, b.R):
        ir = r.standard_normal(n) * np.exp(-t * 6.9 / d) * np.minimum(t / .012, 1); ir = np.fft.irfft(np.fft.rfft(ir) * (lambda f: 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 2) / np.sqrt(1 + (f / hi) ** 2))(np.fft.rfftfreq(n, 1 / SR)), n); ir /= np.sqrt((ir ** 2).sum()); L = 1 << int(np.ceil(np.log2(len(x) + n))); y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)[:len(x)]; out.append(np.concatenate([np.zeros(int(pre * SR)), y])[:len(x)])
    return np.array(out)
mix = np.array([dry.L, dry.R]) + .95 * np.array([hall.L, hall.R]) * .35 + .85 * reverb(hall, 2.9, .022, 170, 5200, 3) + np.array([fx.L, fx.R]) + .35 * np.array([fxr.L, fxr.R]) + .9 * reverb(fxr, 2.4, .012, 300, 9000, 5)
mix = mix[:, :int(DUR * SR)]; mix = np.array([fft_filter(band(c, 32, 17500), lambda f: 1 + .55 / (1 + (3800 / np.maximum(f, 1)) ** 2)) for c in mix])  # 高频略提，添一点空气感
n = int(1.6 * SR); mix[:, -n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 1.5; mix[:, :200] *= np.linspace(0, 1, 200)
mix /= np.abs(mix).max(); mix = np.tanh(mix * 1.5) / np.tanh(1.5) * .84
out = Path(sys.argv[1] if len(sys.argv) > 1 else 'mix.wav'); f = wave.open(str(out), 'wb'); f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(mix.T, -1, 1) * 32767).astype('<i2').tobytes()); f.close()
rms = [20 * np.log10(np.sqrt((mix[:, int(a * SR):int((a + BAR) * SR)] ** 2).mean()) + 1e-9) for a in np.arange(0, DUR - BAR, BAR)]; print('每小节响度 dB:', ' '.join(f'{x:.0f}' for x in rms))
