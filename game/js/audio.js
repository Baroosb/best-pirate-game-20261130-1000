// audio.js — synthesized foley: boom, splash, clink, nothing sampled.
// The game ships no audio files. Every sound is built at the moment it
// is needed from oscillators and shaped noise: a broadside is a burst of
// low-passed static with a fast decay, a splash is a sine that falls
// through its own pitch, and gold is two bright triangles a fifth apart.
// The context is created lazily on the first user gesture, which is the
// only moment a browser will allow one to start.

export class Audio {
  constructor() {
    this.ctx = null;
  }

  ensure() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      try {
        this.ctx = new Ctor();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  noiseBuffer(seconds) {
    const frames = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      const fade = Math.pow(1 - i / frames, 2.2);
      data[i] = (Math.random() * 2 - 1) * fade;
    }
    return buffer;
  }

  boom(guns) {
    if (!this.ctx) return;
    const start = this.ctx.currentTime;
    const dur = 0.5 + guns * 0.03;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  fallingTone(fromHz, toHz, seconds, volume) {
    const start = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(toHz, start + seconds * 0.9);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  splash() {
    if (!this.ctx) return;
    this.fallingTone(620, 140, 0.2, 0.08);
  }

  clink() {
    if (!this.ctx) return;
    const start = this.ctx.currentTime;
    for (const freq of [1560, 2090]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    }
  }
}
