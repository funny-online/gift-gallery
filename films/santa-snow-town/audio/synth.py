"""合成器：乐器、噪声整形、混响、母线。全部用 numpy 现算，不用任何采样"""
import numpy as np
SR = 48000
R = np.random.default_rng(20261224)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR

def adsr(n, a, r, hold=None, p=1.0):
    """起音 a 秒、收音 r 秒的包络；n 为总样本数"""
    e = np.ones(n); A = min(n, max(1, int(a * SR))); Q = min(n, max(1, int(r * SR)))
    e[:A] *= np.sin(np.linspace(0, np.pi / 2, A)) ** 2; e[-Q:] *= np.cos(np.linspace(0, np.pi / 2, Q)) ** 2
    return e ** p

def struck(f, d, parts, click=0.0):
    """敲击类：parts = [(频率比, 音量, 衰减秒)]"""
    t = tt(d); y = np.zeros(t.size)
    for q, a, k in parts:
        if f * q < 19000: y += a * np.sin(2 * np.pi * f * q * t + R.uniform(0, 0.4)) * np.exp(-t / k)
    A = int(0.0012 * SR); y[:A] *= np.linspace(0, 1, A)
    if click: c = R.standard_normal(int(0.006 * SR)); c = np.diff(c, prepend=0) * np.exp(-np.arange(c.size) / (0.0012 * SR)); y[:c.size] += click * c[:t.size]
    F = min(int(0.05 * SR), t.size // 2); y[-F:] *= np.linspace(1, 0, F); return y

def musicbox(m, v=1.0): f = hz(m); k = (440 / f) ** 0.35; return v * struck(f, 2.8, [(1, 1, 1.05 * k), (1.003, 0.35, 0.8 * k), (2.0, 0.24, 0.42 * k), (3.01, 0.07, 0.22), (6.27, 0.13, 0.07), (9.4, 0.04, 0.03)], 0.05)
def celesta(m, v=1.0): f = hz(m); k = (440 / f) ** 0.3; return v * struck(f, 2.8, [(1, 1, 1.0 * k), (2, 0.10, 0.5), (3.98, 0.24, 0.32 * k), (8.1, 0.03, 0.06)], 0.02)
def glock(m, v=1.0): f = hz(m); return v * struck(f, 3.0, [(1, 1, 1.1), (2.756, 0.30, 0.38), (5.404, 0.12, 0.13)], 0.02)
def tubular(m, v=1.0): f = hz(m); return v * struck(f, 5.5, [(0.5, 0.30, 2.6), (1, 0.8, 2.4), (1.19, 0.30, 1.5), (1.5, 0.35, 1.5), (2.0, 0.65, 1.5), (2.51, 0.25, 0.9), (2.66, 0.18, 0.7), (3.01, 0.25, 0.7), (4.16, 0.14, 0.4), (5.43, 0.08, 0.22)], 0.03)
def handbell(f, v=1.0, k=1.0): return v * struck(f, 1.6 * k, [(1, 1, 0.55 * k), (2.4, 0.5, 0.3 * k), (3.0, 0.4, 0.22 * k), (4.5, 0.2, 0.1 * k)], 0.04)
def harp(m, v=1.0, d=3.0):
    f = hz(m); t = tt(d); y = np.zeros(t.size); p = 0.22; k0 = 1.5 * (220 / f) ** 0.45
    for n in range(1, 26):
        if f * n > 15000: break
        y += np.sin(np.pi * n * p) / n ** 1.15 * np.sin(2 * np.pi * f * n * (1 + 0.00006 * n * n) * t) * np.exp(-t / (k0 / (1 + 0.28 * n)))
    A = int(0.002 * SR); y[:A] *= np.linspace(0, 1, A); y[-2000:] *= np.linspace(1, 0, 2000); return v * y * 1.1

TB = 2048
def table(f, amp):
    """限带波表：amp(频率, 谐波号) 给出每个谐波的音量"""
    N = max(1, min(int(16000 / f), 90)); n = np.arange(1, N + 1); a = amp(f * n, n); ph = R.uniform(0, 2 * np.pi, N); x = np.arange(TB) / TB; w = (a[:, None] * np.sin(2 * np.pi * n[:, None] * x + ph[:, None])).sum(0); w /= np.sqrt((w ** 2).mean()) + 1e-9; return np.append(w, w[0])
def read(w, ph): x = (ph % 1.0) * TB; i = x.astype(int); f = x - i; return w[i] * (1 - f) + w[i + 1] * f
def ensemble(m, d, amps, voices, det, vib, a, r, swell=0.0, dark=None):
    """一群人一起奏一个长音，返回立体声。dark 给定时按力度在暗、亮两种音色之间变化"""
    f = hz(m); n = int((d + r) * SR); t = np.arange(n) / SR; out = np.zeros((2, n)); e = adsr(n, a, r)
    if swell: e *= 1 - swell + swell * np.sin(np.pi * np.clip(t / (d + r), 0, 1)) ** 0.8
    W = table(f, amps); D = table(f, dark) if dark else None
    for q in range(voices):
        rate = R.uniform(4.7, 5.9); c = det * R.normal(0, 1); dv = vib * np.clip((t - 0.15) / 0.5, 0, 1) * np.sin(2 * np.pi * rate * t + R.uniform(0, 6.3)); drift = 0.0009 * np.sin(2 * np.pi * R.uniform(0.2, 0.7) * t + R.uniform(0, 6.3)); ph = np.cumsum(f * (1 + c + dv + drift)) / SR + R.uniform(); y = read(W, ph)
        if D is not None: b = np.clip(e, 0, 1) ** 1.6; y = y * b + read(D, ph) * (1 - b)
        p = R.uniform(-0.8, 0.8) if voices > 1 else 0; out[0] += y * np.sqrt((1 - p) / 2); out[1] += y * np.sqrt((1 + p) / 2)
    return out * e / np.sqrt(voices)
form = lambda F: (lambda x: sum(g * np.exp(-0.5 * ((x - c) / b) ** 2) for c, b, g in F))
def strings(m, d, v=1.0, a=0.35, r=0.55, swell=0.25, br=1.0): cut = 1500 * br + 1.2 * hz(m); return v * ensemble(m, d, lambda x, n: n ** -1.05 / (1 + (x / cut) ** 2.2) * (1 + 0.6 * np.exp(-0.5 * ((x - 480) / 160) ** 2)), 7, 0.0022, 0.0030, a, r, swell)
AH, OO = form([(620, 130, 1.0), (1050, 160, 0.55), (2600, 300, 0.14), (3400, 350, 0.08)]), form([(330, 110, 1.0), (720, 130, 0.40), (2300, 300, 0.05)])
def choir(m, d, v=1.0, a=0.30, r=0.6, oo=0.0): return v * ensemble(m, d, lambda x, n: (n ** -0.6) * ((1 - oo) * AH(x) + oo * OO(x) + 0.02), 9, 0.0034, 0.0055, a, r, 0.2)
def horn(m, d, v=1.0, a=0.07, r=0.30): return v * ensemble(m, d, lambda x, n: 1 / (1 + (x / 1300) ** 2.6), 3, 0.0012, 0.0014, a, r, 0.15, lambda x, n: 1 / (1 + (x / 420) ** 2.8))
def brass(m, d, v=1.0, a=0.05, r=0.22): return v * ensemble(m, d, lambda x, n: 1 / (1 + (x / 2500) ** 2.4), 3, 0.0011, 0.0018, a, r, 0.1, lambda x, n: 1 / (1 + (x / 800) ** 2.6))
def flute(m, d, v=1.0): y = ensemble(m, d, lambda x, n: np.where(n == 1, 1, np.where(n == 2, 0.28, np.where(n == 3, 0.10, 0.02 / n))), 1, 0, 0.0035, 0.07, 0.18, 0.15); b = shape(y.shape[1] / SR, lambda t: hz(m) * 2, 0.6) * adsr(y.shape[1], 0.05, 0.2); return v * (y + 0.05 * b)

def shape(d, fc, bw, lv=None):
    """时变带通噪声：fc(t 0..1) 中心频率，bw 八度带宽，lv(t) 音量。风、呼啸、翻纸、“嘘”都用它"""
    n = int(d * SR); N, H = 1024, 256; M = n // H + 5; x = R.standard_normal(M * H + N); w = np.hanning(N); fr = np.fft.rfftfreq(N, 1 / SR); fr[0] = 1; y = np.zeros(x.size); lf = np.log2(fr)
    for i in range(M): u = min(1, i * H / max(1, n)); g = np.exp(-0.5 * ((lf - np.log2(fc(u))) / bw) ** 2) * (1000 / np.maximum(fr, 60)) ** 0.25; y[i * H:i * H + N] += np.fft.irfft(np.fft.rfft(x[i * H:i * H + N] * w) * g) * w
    y = y[N // 2:N // 2 + n]; y /= np.sqrt((y ** 2).mean()) + 1e-9
    if lv is not None: y = y * lv(np.arange(n) / n)
    return y
def timp(m, v=1.0): t = tt(1.6); f = hz(m); y = sum(a * np.sin(2 * np.pi * (f * q * t + 0.6 * (1 - np.exp(-t * 18)) * f / 100)) * np.exp(-t / k) for q, a, k in [(1, 1, 0.55), (1.5, 0.5, 0.35), (1.99, 0.32, 0.25), (2.44, 0.18, 0.15)]); c = shape(0.05, lambda u: 500, 1.0) * np.exp(-tt(0.05) * 90); y[:c.size] += 0.25 * c; y[-2000:] *= np.linspace(1, 0, 2000); return v * y
def cymbal(d, v=1.0, up=True): e = (lambda u: u ** 2.4) if up else (lambda u: np.exp(-u * 4.5)); return v * shape(d, lambda u: 6500, 0.9, e)
def jingle(v=1.0):
    """一把雪橇铃摇一下"""
    t = tt(0.32); y = np.zeros(t.size)
    for _ in range(16): f = R.uniform(3600, 9200); s = int(R.uniform(0, 0.028) * SR); q = t[:t.size - s]; y[s:] += R.uniform(0.3, 1) * np.sin(2 * np.pi * f * q) * np.exp(-q / R.uniform(0.025, 0.09))
    return v * y / 5 * np.minimum(1, t / 0.002) * np.linspace(1, 0, t.size) ** 0.5

class Bus:
    def __init__(s, dur): s.n = int(dur * SR); s.d = np.zeros((2, s.n)); s.w = np.zeros((2, s.n))
    def add(s, t, y, g=1.0, pan=0.0, wet=0.3):
        """pan 可以是数，也可以是与 y 等长的曲线（声像移动）"""
        if y.ndim == 1: p = np.clip(pan, -1, 1); y = np.stack([y * np.cos((p + 1) * np.pi / 4), y * np.sin((p + 1) * np.pi / 4)]) * 1.0
        elif np.ndim(pan) == 0 and pan: y = y * np.array([[min(1, 1 - pan)], [min(1, 1 + pan)]])
        i = int(round(t * SR)); a = max(0, -i); m = min(y.shape[1] - a, s.n - i - a)
        if m > 0: s.d[:, i + a:i + a + m] += g * y[:, a:a + m]; s.w[:, i + a:i + a + m] += g * wet * y[:, a:a + m]
def reverb(x, sec=2.8, pre=0.022, seed=3):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; F = np.fft.rfftfreq(n, 1 / SR); ir = np.zeros((2, n))
    for lo, hi, k in [(120, 500, 0.95), (500, 2000, 1.0), (2000, 5000, 0.72), (5000, 11000, 0.40)]:
        for c in (0, 1): z = np.fft.rfft(r.standard_normal(n)); z *= 1 / (1 + (lo / np.maximum(F, 1)) ** 6) / (1 + (F / hi) ** 6); ir[c] += np.fft.irfft(z, n) * np.exp(-6.9 * t / (sec * k))
    ir *= np.minimum(1, t / 0.012); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); p = int(pre * SR); N = 1 << int(np.ceil(np.log2(x.shape[1] + n + p))); y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N); return np.pad(y, ((0, 0), (p, 0)))[:, :x.shape[1]]
