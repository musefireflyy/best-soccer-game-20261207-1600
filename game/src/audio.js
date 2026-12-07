// Sound, synthesised live with WebAudio — no audio files, no network.
// A kick thump, a pass tick, the referee's whistle, a goal horn and the crowd's roar.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    crowdGain: null,
  };

  /** Call from a user gesture: browsers only let sound start after one. */
  audio.unlock = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    audio.startCrowdBed();
  };

  audio.now = () => (audio.ctx ? audio.ctx.currentTime : 0);

  /** A low looping murmur under the match — the crowd, always there, never loud. */
  audio.startCrowdBed = () => {
    const ctx = audio.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    audio.crowdGain = ctx.createGain();
    audio.crowdGain.gain.value = 0.015;
    noise.connect(filter).connect(audio.crowdGain).connect(audio.master);
    noise.start();
  };

  /** A short thump: a sine that falls from 160 Hz to 60 Hz. */
  audio.kick = () => {
    if (!audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    const t = audio.now();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(audio.master);
    osc.start(t);
    osc.stop(t + 0.15);
  };

  /** A lighter tick for a pass. */
  audio.pass = () => {
    if (!audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    const t = audio.now();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.06);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(audio.master);
    osc.start(t);
    osc.stop(t + 0.09);
  };

  /** The referee's whistle: two sharp blasts of a bright square wave. */
  audio.whistle = (blasts = 2) => {
    if (!audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    for (let i = 0; i < blasts; i++) {
      const t = audio.now() + i * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.setValueAtTime(0.16, t + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain).connect(audio.master);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  };

  /** A goal horn: three rising notes, then the crowd swells. */
  audio.goalHorn = () => {
    if (!audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    const notes = [392, 494, 587];
    notes.forEach((freq, i) => {
      const t = audio.now() + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(audio.master);
      osc.start(t);
      osc.stop(t + 0.55);
    });
    audio.cheer();
  };

  /** The crowd roars: the bed swells loud for a couple of seconds, then settles. */
  audio.cheer = () => {
    if (!audio.ctx || audio.muted || !audio.crowdGain) return;
    const t = audio.now();
    audio.crowdGain.gain.cancelScheduledValues(t);
    audio.crowdGain.gain.setValueAtTime(audio.crowdGain.gain.value, t);
    audio.crowdGain.gain.linearRampToValueAtTime(0.16, t + 0.15);
    audio.crowdGain.gain.linearRampToValueAtTime(0.015, t + 2.4);
  };

  return audio;
}
