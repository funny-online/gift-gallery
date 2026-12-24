// Web Audio 合成：音梳音色、棘轮、锁扣、合页、花瓣、纸带。首次操作后才创建 AudioContext。
import { NOTES } from './music.js';
import { rng } from './util.js';

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.next = 0; this.r = rng(77); }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = (this.ctx = new A()); c.resume?.();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.18; this.master.connect(comp).connect(c.destination);
    this.dry = c.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.master);
    // 小木屋般的短混响 + 盒体共鸣
    const n = (c.sampleRate * 2.6) | 0, ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * t); d[i] = lp * Math.pow(1 - t, 3.2) * (i < 300 ? i / 300 : 1); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.34; this.rev.connect(rg).connect(this.master);
    const body = c.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 820; body.Q.value = 0.8; body.gain.value = 3.5; body.connect(this.dry); body.connect(this.rev); this.body = body;
    const len = c.sampleRate; this.noise = c.createBuffer(1, len, len); const nd = this.noise.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
  }
  mute(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.04); }
  pause(p) { if (!this.ctx) return; p ? this.ctx.suspend() : this.ctx.resume(); }

  pluck(t, midi, v) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), g = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null, dec = 2.6 * Math.pow(0.5, (midi - 74) / 22);
    // 钢片悬臂梁：基频 + 弱二、三次谐波 + 高频非谐分音
    for (const [k, a, d] of [[1, 1, 1], [2.003, 0.16, 0.55], [3.01, 0.07, 0.35], [6.27, 0.085, 0.10], [10.9, 0.03, 0.05]]) {
      if (f * k > 15000) continue; const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * k * (1 + (this.r() - 0.5) * 0.0012); o.connect(e).connect(g);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * v * 0.23, t + 0.0025); e.gain.exponentialRampToValueAtTime(0.00008, t + dec * d + 0.03); o.start(t); o.stop(t + dec * d + 0.05);
    }
    this.burst(t, 0.012, 5200, 1.2, 0.028 * v, g); if (pan) { pan.pan.value = (midi - 81) / 40; g.connect(pan).connect(this.body); } else g.connect(this.body);
  }
  burst(t, dur, freq, q, vol, out = this.dry, type = 'bandpass', to = 0) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.002 + dur * 0.12, dur * 0.4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, this.r() * 0.9); s.stop(t + dur + 0.02);
  }
  ping(t, freq, dur, vol, out = this.dry) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(freq * 1.02, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.02); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02); }
  /** 棘轮一声：越紧音调越高、越沉实 */
  click(p) { if (!this.ctx) return; const t = this.ctx.currentTime, k = 1 + p * 0.35; this.burst(t, 0.022, 3300 * k, 2.4, 0.34); this.burst(t + 0.006, 0.045, 900 * k, 1.4, 0.22); this.ping(t, 1750 * k * (1 + (this.r() - 0.5) * 0.05), 0.05, 0.05); this.ping(t, 240 + 40 * p, 0.06, 0.10); }
  creak(p) { if (!this.ctx) return; const t = this.ctx.currentTime; this.burst(t, 0.16, 420 + 260 * p, 7, 0.05 + 0.05 * p, this.dry, 'bandpass', 620 + 300 * p); }

  /** 时间线上的机械声：[时刻, 函数] */
  build(cues) { this.cues = cues; this.reset(); }
  reset() { this.ni = 0; this.ci = 0; }
  /** 每帧调用，提前 0.14 秒把音符排进音频时钟 */
  run(T, onNote) {
    const look = 0.14, now = this.ctx ? this.ctx.currentTime : 0;
    while (this.ni < NOTES.length && NOTES[this.ni].t < T + look) { const n = NOTES[this.ni++]; onNote?.(n); if (this.ctx && n.t > T - 0.1) this.pluck(Math.max(now, now + n.t - T) + 0.004, n.m, n.v * (0.94 + this.r() * 0.12)); }
    while (this.ci < this.cues.length && this.cues[this.ci][0] < T + look) { const [t, f] = this.cues[this.ci++]; if (this.ctx && t > T - 0.15) f(this, Math.max(now, now + t - T)); }
  }
  silence() { if (!this.ctx) return; const g = this.master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.06); clearTimeout(this._s); this._s = setTimeout(() => this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05), 420); }
}
