// Synthesized sound: no audio files, every cue is an oscillator the game tunes itself.
// A slow minor arpeggio under water-drip echoes; pickups chime, the flood rumbles.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.stepIndex = 0;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.echo = this.ctx.createDelay(1);
    this.echo.delayTime.value = 0.28;
    const feedback = this.ctx.createGain(); feedback.gain.value = 0.32;
    const wet = this.ctx.createGain(); wet.gain.value = 0.25;
    this.echo.connect(feedback); feedback.connect(this.echo);
    this.echo.connect(wet); wet.connect(this.master);
  }

  tone(freq, seconds, type, volume, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain); gain.connect(this.master); gain.connect(this.echo);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }

  noise(seconds, volume, lowpass) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = this.ctx.createBufferSource(); source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const gain = this.ctx.createGain(); gain.gain.value = volume;
    source.connect(filter); filter.connect(gain); gain.connect(this.master);
    source.start(t);
  }

  step() { this.noise(0.05, 0.05, 700); }
  bump() { this.tone(90, 0.08, 'sine', 0.10, 60); }
  gem() { this.tone(1320, 0.16, 'sine', 0.12); this.tone(1980, 0.22, 'sine', 0.07); }
  key() { [880, 1174, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.14), i * 70)); }
  oil() { this.tone(520, 0.25, 'sine', 0.12, 780); }
  heart() { this.tone(660, 0.2, 'triangle', 0.14); this.tone(990, 0.3, 'triangle', 0.10); }
  hurt() { this.tone(220, 0.3, 'sawtooth', 0.12, 110); this.noise(0.2, 0.10, 900); }
  splash() { this.noise(0.45, 0.16, 1200); }
  bomb() { this.noise(0.6, 0.30, 400); this.tone(70, 0.5, 'sine', 0.25, 38); }
  chalk() { this.noise(0.09, 0.08, 3000); }
  rope() { this.tone(440, 0.35, 'sine', 0.12, 1320); }
  compass() { this.tone(1046, 0.5, 'sine', 0.10); this.tone(1568, 0.6, 'sine', 0.06); }
  gateLocked() { this.tone(160, 0.18, 'square', 0.06); setTimeout(() => this.tone(140, 0.22, 'square', 0.06), 130); }
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.14), i * 110)); }
  floorClear() { [659, 784, 988, 1318, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.55, 'triangle', 0.13), i * 120)); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.7, 'triangle', 0.13), i * 240)); }
  sentrySpot() { this.tone(1480, 0.14, 'square', 0.05, 1180); }

  updateMusic(dt, danger) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    // D minor lantern-song: slow plucked notes, faster and higher as the flood closes in.
    const scale = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
    const note = scale[pattern[this.stepIndex % pattern.length]];
    this.tone(note, 1.1, 'triangle', 0.055);
    if (this.stepIndex % 4 === 0) this.tone(note / 2, 1.8, 'sine', 0.07);
    if (danger > 0.6 && this.stepIndex % 2 === 0) this.tone(73.42, 0.5, 'sine', 0.10);
    this.stepIndex++;
    this.musicTimer = danger > 0.6 ? 0.34 : 0.52;
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }
}
