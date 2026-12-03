// WORDLOOM audio — tiny WebAudio synth, no files, no network.
// The context is created on the first user gesture (autoplay policy).
export class AudioFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type, vol, when = 0) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  select() { this.tone(660, 0.06, "triangle", 0.08); }
  swap() { this.tone(440, 0.07, "triangle", 0.1); this.tone(560, 0.07, "triangle", 0.08, 0.05); }
  invalid() { this.tone(140, 0.16, "sawtooth", 0.07); }
  // Clear: a rising pop, pitch climbs with the combo.
  clear(combo) {
    const base = 520 + Math.min(combo, 8) * 40;
    this.tone(base, 0.09, "sine", 0.14);
    this.tone(base * 1.25, 0.1, "sine", 0.12, 0.06);
    this.tone(base * 1.5, 0.12, "sine", 0.1, 0.12);
  }
  mega() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.12, i * 0.07));
  }
  tick() { this.tone(880, 0.05, "square", 0.05); }
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.12, i * 0.1));
  }
  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
