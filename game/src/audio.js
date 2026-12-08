// Golden Hour Soccer — all sounds, synthesised live with WebAudio.
// No audio files ship with the game; every whistle, kick and cheer is built
// from oscillators and filtered noise, so the game stays fully offline.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.cheerNodes = null;
  }

  // Browsers only let audio start after a gesture; call from the first
  // click or key press and every later sound just works.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone({ frequency, endFrequency = null, duration, type = 'sine', volume = 0.3, when = 0 }) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (endFrequency !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  noise({ duration, volume = 0.3, filterFrequency = 1200, when = 0 }) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime + when;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.6;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.stop(now + duration);
  }

  click() {
    this.tone({ frequency: 880, endFrequency: 660, duration: 0.07, type: 'triangle', volume: 0.18 });
  }

  kick(power = 0.5) {
    this.tone({ frequency: 150, endFrequency: 55, duration: 0.12, type: 'sine', volume: 0.25 + power * 0.35 });
    this.noise({ duration: 0.06, volume: 0.12 + power * 0.12, filterFrequency: 900 });
  }

  bounce() {
    this.tone({ frequency: 220, endFrequency: 140, duration: 0.06, type: 'sine', volume: 0.12 });
  }

  whistle(kind = 'short') {
    // A pea whistle is two close high tones beating against each other.
    const blasts = kind === 'long' ? [0, 0.45, 0.9] : kind === 'double' ? [0, 0.28] : [0];
    const length = kind === 'long' ? 0.4 : 0.22;
    for (const start of blasts) {
      this.tone({ frequency: 2350, duration: length, type: 'square', volume: 0.07, when: start });
      this.tone({ frequency: 2480, duration: length, type: 'square', volume: 0.07, when: start });
    }
  }

  goalHorn() {
    // Low brass swell under the crowd, like a stadium horn.
    this.tone({ frequency: 196, duration: 1.1, type: 'sawtooth', volume: 0.12 });
    this.tone({ frequency: 262, duration: 1.1, type: 'sawtooth', volume: 0.1 });
    this.tone({ frequency: 330, duration: 1.0, type: 'sawtooth', volume: 0.08, when: 0.05 });
  }

  cheer() {
    // A crowd roar: wide noise that swells, peaks and falls away.
    this.noise({ duration: 2.4, volume: 0.5, filterFrequency: 1000 });
    this.noise({ duration: 1.8, volume: 0.3, filterFrequency: 2600, when: 0.1 });
    this.tone({ frequency: 523, endFrequency: 784, duration: 0.5, type: 'triangle', volume: 0.06, when: 0.05 });
  }

  groan() {
    this.noise({ duration: 1.1, volume: 0.22, filterFrequency: 700 });
  }

  save() {
    this.tone({ frequency: 660, endFrequency: 880, duration: 0.18, type: 'triangle', volume: 0.2 });
    this.noise({ duration: 0.5, volume: 0.18, filterFrequency: 1800 });
  }
}
