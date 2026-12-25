// sound.js — Lantern Vale's voice, all procedural WebAudio: birdsong by
// day, crickets after dark, a soft wind bed, cart rumble that follows
// the wheels, and little chimes for stars, talk and lit lanterns.
// No audio files, no network. Starts on the first key or click (the
// browser's rule), toggles with N, and stays silent where WebAudio
// does not exist so headless renders never break.

export class ValeAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.nextBird = 0;
    this.nextCricket = 0;
    this.rumbleGain = null;
  }

  // Create the graph once, from a user gesture.
  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.5 : 0;
    this.master.connect(this.ctx.destination);
    this.startWindBed();
    this.startCartRumble();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) {
      this.master.gain.linearRampToValueAtTime(
        this.enabled ? 0.5 : 0, this.ctx.currentTime + 0.15,
      );
    }
    return this.enabled;
  }

  // Filtered noise, breathing slowly — the vale's air.
  startWindBed() {
    const ctx = this.ctx;
    const seconds = 3;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; // brown-ish
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    lfo.start();
  }

  // A low rolling loop whose loudness tracks cart speed on the road.
  startCartRumble() {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 130;
    filter.Q.value = 0.7;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    source.connect(filter);
    filter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.master);
    source.start();
  }

  tone(freq, at, length, gainValue, type = 'sine') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(gainValue, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  // Pentatonic chimes: star = rising sparkle, quest = warm triad,
  // talk = one soft note, discovery = a small two-note call.
  chime(kind) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (kind === 'star') {
      [1318, 1760, 2637].forEach((f, i) => this.tone(f, now + i * 0.07, 0.5, 0.08));
    } else if (kind === 'quest') {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, now + i * 0.11, 0.9, 0.1, 'triangle'));
    } else if (kind === 'discover') {
      [784, 1175].forEach((f, i) => this.tone(f, now + i * 0.13, 0.7, 0.09, 'triangle'));
    } else {
      this.tone(880, now, 0.18, 0.05, 'triangle');
    }
  }

  birdsong(now) {
    const base = 2400 + Math.random() * 1400;
    const notes = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const at = now + i * 0.13;
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, at);
      osc.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), at + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, at + 0.11);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.028, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(at);
      osc.stop(at + 0.16);
    }
  }

  // Called every frame; schedules ambience by light and weather.
  update(state) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const rain = state.weather ? state.weather.rain : 0;
    if (state.darkness < 0.35 && rain < 0.4 && now >= this.nextBird) {
      this.birdsong(now);
      this.nextBird = now + 2.5 + Math.random() * 6;
    }
    if (state.darkness > 0.45 && now >= this.nextCricket) {
      this.tone(4200 + Math.random() * 500, now, 0.09, 0.012);
      this.tone(4200, now + 0.14, 0.09, 0.01);
      this.nextCricket = now + 0.7 + Math.random() * 1.6;
    }
    if (this.rumbleGain) {
      const speed = state.cart.riding
        ? Math.hypot(state.cart.vx, state.cart.vy) : 0;
      const target = Math.min(0.14, speed / 545 * 0.14) * (state.onRoadNow ? 1 : 0.55);
      this.rumbleGain.gain.setTargetAtTime(target, now, 0.12);
    }
  }
}
