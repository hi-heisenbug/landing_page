// Soothing sound for the loop, synthesised with the Web Audio API (no files):
//  - a bed: a warm, low C add9 chord through a soft low-pass, breathing once per 14 s loop, very quiet;
//  - three soft mallet notes on the story's beats: the catch (E5), the handoff (G5), the bug landing (C5), so each
//    loop sings a little rising-then-resolving phrase;
//  - a small generated room (convolution reverb) so everything sits in one space.
// Off until the visitor turns it on (browsers allow audio only after a click or key press); fades in and out.

const NOTES = { catch: 659.25, handoff: 783.99, land: 523.25 };
const BED = [130.81, 196.0, 293.66, 329.63];   // C3 G3 D4 E4

export class SoftSound {
  constructor({ loop = 14, volume = 0.9 } = {}) { this.loop = loop; this.volume = volume; this.ctx = null; this.on = false; }

  unlock() {
    if (!this.ctx) this.build();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = (this.ctx = new AC({ latencyHint: 'playback' }));
    const now = ctx.currentTime;

    // master -> gentle compressor -> out; a reverb send
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.4;
    this.master.connect(comp).connect(ctx.destination);
    this.verb = ctx.createConvolver(); this.verb.buffer = this.room(2.8);
    const wet = ctx.createGain(); wet.gain.value = 0.42;
    this.verb.connect(wet).connect(this.master);

    // the bed: each note a sine and a softly detuned triangle, under one breathing low-pass
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.4;
    const bed = ctx.createGain(); bed.gain.value = 0.0;
    lp.connect(bed); bed.connect(this.master); bed.connect(this.verb);
    for (const [i, f] of BED.entries()) {
      for (const [type, cents, g] of [['sine', 0, 0.05], ['triangle', 4 + i, 0.018]]) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents;
        const a = ctx.createGain(); a.gain.value = g * (i === 0 ? 1.1 : 0.8);
        o.connect(a).connect(lp); o.start(now);
      }
    }
    // breathing: the filter and the level swell once per loop, so the bed moves with the story and never repeats a seam
    const lfo = ctx.createOscillator(); lfo.frequency.value = 1 / this.loop;
    const lfoF = ctx.createGain(); lfoF.gain.value = 260; lfo.connect(lfoF).connect(lp.frequency);
    const lfoA = ctx.createGain(); lfoA.gain.value = 0.18; lfo.connect(lfoA).connect(bed.gain);
    lfo.start(now);
    bed.gain.setValueAtTime(0, now); bed.gain.linearRampToValueAtTime(0.55, now + 4);
    this.bed = bed;

    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else if (this.on) this.ctx.resume(); });
  }

  // a stereo room: decaying noise, darker as it fades
  room(seconds) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * t); d[i] = lp * Math.pow(1 - t, 2.6); }
    }
    return buf;
  }

  setOn(on) {
    this.on = on;
    if (!this.ctx) { if (!on) return; this.unlock(); }
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? this.volume : 0, t, on ? 0.6 : 0.25);   // fade in over ~2 s, out over ~1 s
  }

  // a soft mallet: sine fundamental + a quiet bell partial, slow bloom, long decay, panned to where it happens
  cue(name, pan = 0) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return false;
    const ctx = this.ctx, t = ctx.currentTime + 0.01, f = NOTES[name] || 523.25;
    const out = ctx.createGain(); out.gain.value = 0;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.11, t + 0.025); out.gain.exponentialRampToValueAtTime(0.0008, t + 2.6);
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)) * 0.45;
    out.connect(p); p.connect(this.master); p.connect(this.verb);
    for (const [mult, g, decay] of [[1, 1, 2.6], [2.0, 0.12, 1.2], [3.01, 0.05, 0.7]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mult;
      const a = ctx.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(a).connect(out); o.start(t); o.stop(t + 2.8);
    }
    return true;
  }
}
