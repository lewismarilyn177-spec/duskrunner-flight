// audio.js — procedural WebAudio engine hum, chime and wind. No audio files needed.
export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.running = false;
  }
  start() {
    if (this.running) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    // Engine: sawtooth pair through a lowpass, pitch tied to throttle via setThrottle.
    this.osc = ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.osc.frequency.value = 70;
    this.osc2 = ctx.createOscillator();
    this.osc2.type = 'square';
    this.osc2.frequency.value = 47;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 420;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.0;
    this.osc.connect(this.filter);
    this.osc2.connect(this.filter);
    this.filter.connect(this.gain);
    this.gain.connect(ctx.destination);
    this.osc.start();
    this.osc2.start();
    this.gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 1.2);
    // Wind: filtered noise bed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = buf;
    this.wind.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 900;
    const wg = ctx.createGain();
    wg.gain.value = 0.05;
    this.wind.connect(wf); wf.connect(wg); wg.connect(ctx.destination);
    this.wind.start();
    this.running = true;
  }
  setThrottle(t) {
    if (!this.running) return;
    const f = 55 + t * 60;
    this.osc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.2);
    this.osc2.frequency.setTargetAtTime(f * 0.68, this.ctx.currentTime, 0.2);
    this.filter.frequency.setTargetAtTime(320 + t * 500, this.ctx.currentTime, 0.3);
  }
  blip(freq) {
    if (!this.running) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.55);
  }
  stop() {
    if (!this.running) return;
    const ctx = this.ctx;
    this.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    setTimeout(() => { ctx.close(); }, 800);
    this.running = false;
  }
}
