// All sound is synthesised with Web Audio, so there are no audio files.

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

// Original loop in A minor pentatonic: four bars of eighth notes.
const LEAD = [
  69, null, 72, 74, 76, null, 74, 72,
  69, null, 72, 69, 67, null, 64, null,
  67, 69, 72, null, 76, 74, 72, 74,
  76, null, 79, 76, 74, null, 72, null,
];
const BASS_ROOTS = [45, 41, 48, 43];

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = false;
    this.timer = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slide = null, delay = 0, dest = null } = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, { vol = 0.2, freq = 1000, type = 'lowpass', delay = 0, dest = null } = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  coin() {
    this.coinStep = ((this.coinStep || 0) + 1) % 5;
    const base = 1046 * 2 ** (this.coinStep / 24);
    this.tone(base, 0.07, { type: 'square', vol: 0.05 });
    this.tone(base * 1.5, 0.12, { type: 'square', vol: 0.045, delay: 0.05 });
  }
  jump() { this.tone(320, 0.16, { type: 'square', vol: 0.07, slide: 640 }); }
  roll() { this.noise(0.22, { vol: 0.18, freq: 700, type: 'bandpass' }); }
  swoosh() { this.noise(0.09, { vol: 0.08, freq: 2400, type: 'highpass' }); }
  land() { this.noise(0.08, { vol: 0.1, freq: 400 }); }
  stumble() {
    this.tone(240, 0.18, { type: 'square', vol: 0.09, slide: 110 });
    this.noise(0.15, { vol: 0.2, freq: 500 });
  }
  crash() {
    this.noise(0.6, { vol: 0.5, freq: 650 });
    this.tone(140, 0.5, { type: 'sawtooth', vol: 0.18, slide: 40 });
  }
  smash() {
    this.noise(0.35, { vol: 0.4, freq: 1800, type: 'bandpass' });
    this.tone(500, 0.25, { type: 'square', vol: 0.08, slide: 120 });
  }
  powerup() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, { type: 'triangle', vol: 0.12, delay: i * 0.06 }));
  }
  powerdown() { this.tone(660, 0.25, { type: 'triangle', vol: 0.1, slide: 330 }); }
  scooter() {
    this.tone(220, 0.3, { type: 'sawtooth', vol: 0.06, slide: 880 });
    this.noise(0.25, { vol: 0.1, freq: 3000, type: 'highpass' });
  }
  mission() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.14, delay: i * 0.09 }));
  }
  charm() {
    [1318, 1760, 2093].forEach((f, i) => this.tone(f, 0.25, { type: 'sine', vol: 0.1, delay: i * 0.05 }));
  }
  alarm() {
    this.tone(880, 0.18, { type: 'square', vol: 0.06 });
    this.tone(660, 0.18, { type: 'square', vol: 0.06, delay: 0.18 });
  }
  tick() { this.tone(880, 0.1, { type: 'sine', vol: 0.12 }); }
  go() { this.tone(1320, 0.2, { type: 'sine', vol: 0.14 }); }
  click() { this.tone(1200, 0.04, { type: 'sine', vol: 0.06 }); }
  buy() {
    this.tone(660, 0.1, { type: 'triangle', vol: 0.12 });
    this.tone(990, 0.18, { type: 'triangle', vol: 0.12, delay: 0.08 });
  }
  denied() { this.tone(200, 0.18, { type: 'square', vol: 0.07 }); }

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    const stepDur = 60 / 108 / 2; // eighth notes at 108 bpm
    this.timer = setInterval(() => {
      while (this.nextTime < this.ctx.currentTime + 0.15) {
        this.playStep(this.step, this.nextTime - this.ctx.currentTime, stepDur);
        this.step = (this.step + 1) % 32;
        this.nextTime += stepDur;
      }
    }, 30);
  }

  playStep(i, delay, dur) {
    const dest = this.musicGain;
    const note = LEAD[i];
    if (note) this.tone(midi(note), dur * 0.9, { type: 'triangle', vol: 0.09, delay, dest });
    const root = BASS_ROOTS[Math.floor(i / 8)];
    if (i % 2 === 0) this.tone(midi(i % 4 === 0 ? root : root + 12), dur * 1.6, { type: 'triangle', vol: 0.16, delay, dest });
    if (i % 4 === 0) this.tone(120, 0.12, { type: 'sine', vol: 0.35, slide: 45, delay, dest });
    if (i % 2 === 1) this.noise(0.04, { vol: 0.06, freq: 7000, type: 'highpass', delay, dest });
    if (i % 8 === 4) this.noise(0.12, { vol: 0.12, freq: 1800, type: 'bandpass', delay, dest });
  }

  stopMusic() {
    this.musicOn = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
