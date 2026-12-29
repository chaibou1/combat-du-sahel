// Sons synthétisés WebAudio déclenchés par événements de combat (audit §4/§9).
export class AudioEngine {
  constructor(){ this.ctx = null; }
  unlock(){ if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); }
  tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null){
    if (!this.ctx) return;
    const t = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination); osc.start(t); osc.stop(t + dur);
  }
  noise(dur, gain = 0.2, freq = 900){
    if (!this.ctx) return;
    const t = this.ctx.currentTime, len = this.ctx.sampleRate * dur;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination); src.start(t);
  }
  hit(counter){ this.noise(0.12, 0.3, 500); this.tone(counter ? 140 : 110, 0.16, 'sine', 0.3, 55); }
  block(){ this.noise(0.07, 0.16, 1600); this.tone(320, 0.07, 'triangle', 0.1, 210); }
  whiff(){ this.noise(0.14, 0.07, 2400); }
  special(){ this.tone(220, 0.5, 'sawtooth', 0.1, 880); this.noise(0.4, 0.1, 700); }
  ko(){ this.tone(392, 0.7, 'triangle', 0.22); setTimeout(() => this.tone(523, 0.9, 'triangle', 0.22), 160); this.noise(0.5, 0.25, 300); }
  bell(){ this.tone(880, 0.6, 'sine', 0.16); this.tone(1320, 0.4, 'sine', 0.07); }
}
