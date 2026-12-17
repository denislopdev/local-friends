import { getGame, useGame } from './core/store';
import { simBus } from './sim/bus';

/**
 * Procedural sound (Web Audio synthesis, no audio files). Stays completely silent
 * until the visitor turns sound on - browsers require a user gesture anyway.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let lastStep = 0;
let ambientTimer: number | undefined;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = getGame().volume * 0.6;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

function on(): boolean {
  return !!ctx && !!master && getGame().soundOn && ctx.state === 'running';
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, when = 0, slideTo?: number) {
  if (!on() || !ctx || !master) return;
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur: number, vol = 0.15, filterHz = 1200, when = 0, q = 0.8, type: BiquadFilterType = 'bandpass') {
  if (!on() || !ctx || !master || !noiseBuf) return;
  const t0 = ctx.currentTime + when;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = filterHz;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t0);
  s.stop(t0 + dur + 0.05);
}

const SOUNDS = {
  footstep: () => {
    const n = performance.now();
    if (n - lastStep < 170) return;
    lastStep = n;
    noise(0.05, 0.05, 260 + Math.random() * 120, 0, 1.2, 'lowpass');
  },
  door: () => {
    tone(150, 0.22, 'sawtooth', 0.05, 0, 95);
    noise(0.1, 0.05, 500);
  },
  click: () => tone(720, 0.05, 'square', 0.05),
  broke: () => {
    noise(0.25, 0.18, 700);
    tone(220, 0.35, 'sawtooth', 0.1, 0, 60);
    tone(880, 0.14, 'square', 0.07, 0.25);
    tone(660, 0.14, 'square', 0.07, 0.4);
  },
  fixed: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.13, i * 0.1)),
  cheer: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, i * 0.08)),
  van: () => {
    noise(1.2, 0.07, 140, 0, 0.5, 'lowpass');
    tone(70, 1.0, 'sawtooth', 0.05, 0, 55);
  },
  tool: () => {
    tone(1500, 0.05, 'square', 0.05);
    tone(1100, 0.05, 'square', 0.05, 0.09);
    noise(0.12, 0.04, 3000, 0.04);
  },
  bark: () => {
    tone(420, 0.12, 'sawtooth', 0.13, 0, 230);
    tone(380, 0.12, 'sawtooth', 0.13, 0.2, 210);
  },
  meow: () => tone(620, 0.4, 'triangle', 0.09, 0, 900),
  splash: () => noise(0.4, 0.09, 1800, 0, 0.6),
  disaster: () => {
    for (let i = 0; i < 4; i++) {
      tone(700, 0.22, 'square', 0.07, i * 0.42, 500);
      tone(500, 0.2, 'square', 0.07, i * 0.42 + 0.21, 700);
    }
  },
};

function ambient() {
  if (!on()) return;
  const h = (getGame().minutes / 60) % 24;
  if (h > 6 && h < 19.5) {
    if (Math.random() < 0.5) {
      const base = 2200 + Math.random() * 900;
      [0, 0.09, 0.18].forEach((d) => tone(base + d * 3000, 0.07, 'sine', 0.022, d));
    }
  } else if (Math.random() < 0.7) {
    [0, 0.07, 0.14].forEach((d) => tone(4300, 0.04, 'sine', 0.012, d));
  }
}

let wired = false;
function wire() {
  if (wired) return;
  wired = true;
  simBus.on((e) => {
    switch (e.type) {
      case 'footstep': return SOUNDS.footstep();
      case 'door': return SOUNDS.door();
      case 'broke': return SOUNDS.broke();
      case 'fixed': return SOUNDS.fixed();
      case 'van': return SOUNDS.van();
      case 'tool': return SOUNDS.tool();
      case 'cheer': return SOUNDS.cheer();
      case 'bark': return SOUNDS.bark();
      case 'meow': return SOUNDS.meow();
      case 'splash': return SOUNDS.splash();
      case 'disaster': return SOUNDS.disaster();
      case 'click': return SOUNDS.click();
      default:
    }
  });
}

export function uiClick() {
  SOUNDS.click();
}

/** Call once at startup; reacts to the sound toggle and volume slider. */
export function initAudio() {
  wire();
  useGame.subscribe((s, prev) => {
    if (s.soundOn && !prev.soundOn) {
      const c = ensure();
      c?.resume().then(() => {
        if (master) master.gain.value = getGame().volume * 0.6;
        SOUNDS.click();
        if (ambientTimer === undefined) ambientTimer = window.setInterval(ambient, 3800);
      });
    }
    if (s.volume !== prev.volume && master) master.gain.value = s.volume * 0.6;
    if (!s.soundOn && prev.soundOn && ctx) ctx.suspend().catch(() => undefined);
  });
}
