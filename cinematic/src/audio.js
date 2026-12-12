/* The room's sound, synthesised live with WebAudio. Nothing is downloaded.
   Room tone, the curtain's sweep, applause, the clapperboard, the practice clock and soft UI ticks.
   Off until the visitor turns it on. */

let ctx = null, master = null, bed = null, noiseBuf = null, on = false;
const listeners = new Set();
const KEY = "tbr-sound";

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  // one shared buffer of white noise
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
function noise(loop = false) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf; s.loop = loop;
  s.loopStart = Math.random(); s.loopEnd = 2;
  return s;
}

/* a large room breathing: low, filtered noise with a slow swell */
function startBed() {
  if (bed || !ctx) return;
  const src = noise(true);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220; lp.Q.value = 0.4;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.018;
  lfo.connect(lfoG).connect(g.gain);
  // a faint warm hum from the lamps
  const hum = ctx.createOscillator(); hum.type = "sine"; hum.frequency.value = 50;
  const humG = ctx.createGain(); humG.gain.value = 0.006;
  src.connect(lp).connect(g).connect(master);
  hum.connect(humG).connect(master);
  src.start(); lfo.start(); hum.start();
  bed = { src, lfo, hum };
}

export const sound = {
  get on() { return on; },
  get chosen() { try { return localStorage.getItem(KEY); } catch { return null; } },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
    if (on) {
      if (!ensure()) { on = false; return; }
      ctx.resume();
      startBed();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4);
    } else if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    }
    listeners.forEach((f) => f(on));
  },
  toggle() { this.set(!on); },

  /* a short UI tick */
  tick(freq = 1400, vol = 0.035) {
    if (!on) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06);
    o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + 0.07);
  },

  /* the clapperboard: a sharp wooden snap */
  clap() {
    if (!on) return;
    const t = ctx.currentTime;
    const n = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 0.9;
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    n.connect(bp).connect(g).connect(master); n.start(t); n.stop(t + 0.1);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    og.gain.setValueAtTime(0.35, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(og).connect(master); o.start(t); o.stop(t + 0.15);
  },

  /* heavy velvet drawn along a track */
  sweep(dur = 2.2) {
    if (!on) return;
    const t = ctx.currentTime;
    const n = noise(true), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = "bandpass"; bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1300, t + dur * 0.5); bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp).connect(g).connect(master); n.start(t); n.stop(t + dur + 0.05);
  },

  /* a low swell for big moments */
  swell() {
    if (!on) return;
    const t = ctx.currentTime;
    [55, 82.5, 110].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i ? "triangle" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07 / (i + 1), t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      o.connect(g).connect(master); o.start(t); o.stop(t + 3.3);
    });
  },

  /* the practice clock */
  beep(final = false) {
    if (!on) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = final ? 660 : 990;
    g.gain.setValueAtTime(final ? 0.18 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (final ? 1.6 : 0.12));
    o.connect(g).connect(master); o.start(t); o.stop(t + (final ? 1.7 : 0.15));
  },

  /* applause: many single claps over a crowd bed; level 0..1 */
  applause: (() => {
    let level = 0, timer = null, crowd = null;
    function oneClap() {
      const t = ctx.currentTime + Math.random() * 0.02;
      const n = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      bp.type = "bandpass"; bp.frequency.value = 900 + Math.random() * 1800; bp.Q.value = 1.4;
      g.gain.setValueAtTime(0.05 + Math.random() * 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04 + Math.random() * 0.03);
      n.connect(bp).connect(g);
      if (pan) { pan.pan.value = Math.random() * 2 - 1; g.connect(pan).connect(master); } else g.connect(master);
      n.start(t); n.stop(t + 0.09);
    }
    function loop() {
      if (!on || level <= 0.01) { timer = null; return; }
      const claps = Math.round(2 + level * 9);
      for (let i = 0; i < claps; i++) oneClap();
      timer = setTimeout(loop, 45);
    }
    return (v) => {
      level = Math.max(0, Math.min(1, v));
      if (!on || !ctx) return;
      if (!crowd) {
        const n = noise(true), bp = ctx.createBiquadFilter(), g = ctx.createGain();
        bp.type = "bandpass"; bp.frequency.value = 1500; bp.Q.value = 0.5; g.gain.value = 0;
        n.connect(bp).connect(g).connect(master); n.start();
        crowd = g;
      }
      crowd.gain.setTargetAtTime(level * 0.12, ctx.currentTime, level > 0 ? 0.08 : 0.5);
      if (level > 0.01 && !timer) loop();
    };
  })(),
};
