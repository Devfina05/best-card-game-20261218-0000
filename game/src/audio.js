// Emberfall Duels — tiny synthesized sound, no audio files. A soft pluck
// for playing a card, a thud for combat, a chime for healing, a little
// fanfare / dirge at the end. Starts only after a user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export const isMuted = () => muted;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.16, gain = 0.14, delay = 0, freq = 900 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { tone(660, { type: 'triangle', dur: 0.09, gain: 0.05 }); },
  play() {
    tone(392, { type: 'triangle', dur: 0.16, gain: 0.11 });
    tone(587, { type: 'triangle', dur: 0.2, gain: 0.09, delay: 0.06 });
    noiseBurst({ dur: 0.08, gain: 0.05, freq: 2400 });
  },
  spell() {
    tone(880, { type: 'sine', dur: 0.3, gain: 0.1, slide: 520 });
    tone(1318, { type: 'sine', dur: 0.34, gain: 0.07, delay: 0.08 });
  },
  attack() { noiseBurst({ dur: 0.14, gain: 0.16, freq: 700 }); tone(140, { type: 'square', dur: 0.14, gain: 0.07, slide: -60 }); },
  hurt() { tone(220, { type: 'sawtooth', dur: 0.2, gain: 0.08, slide: -90 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'sine', dur: 0.24, gain: 0.08, delay: i * 0.09 })); },
  die() { noiseBurst({ dur: 0.3, gain: 0.12, freq: 420 }); tone(180, { type: 'triangle', dur: 0.32, gain: 0.09, slide: -110 }); },
  ward() { tone(1568, { type: 'sine', dur: 0.22, gain: 0.09 }); tone(2093, { type: 'sine', dur: 0.3, gain: 0.06, delay: 0.05 }); },
  turn() { tone(494, { type: 'triangle', dur: 0.14, gain: 0.07 }); },
  select() { tone(740, { type: 'triangle', dur: 0.07, gain: 0.05 }); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.42, gain: 0.12, delay: i * 0.14 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.5, gain: 0.11, delay: i * 0.2 })); },
};
