// Generated rink audio — no files, no network. Granite clack, ice rumble,
// broom swish, and a small crowd that approves of a good shot.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  /** Browsers require a gesture first; call from any key or click. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.noise = this.makeNoiseBuffer();
    this.slideGain = this.loopNoise(420, 0);   // stone rumble, lowpassed
    this.sweepGain = this.loopNoise(2600, 0);  // broom swish, bandpassed-ish
  }

  makeNoiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {           // pinkish noise
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  loopNoise(freq, gain) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = freq > 1000 ? 'bandpass' : 'lowpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    return g;
  }

  /** Continuous levels, called each frame: rumble follows stone speed. */
  setLevels(slideLevel, sweepLevel) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.slideGain.gain.setTargetAtTime(Math.min(0.5, slideLevel), t, 0.08);
    this.sweepGain.gain.setTargetAtTime(Math.min(0.34, sweepLevel), t, 0.05);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, amp] of [[2100, 0.5], [3400, 0.28], [980, 0.2]]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq * (0.94 + Math.random() * 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(amp * strength, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 0.18);
    }
  }

  cheer(big) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(big ? 0.42 : 0.2, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 2.2 : 1.1));
    src.connect(filter).connect(g).connect(this.master);
    src.start(t); src.stop(t + 2.4);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }
}
