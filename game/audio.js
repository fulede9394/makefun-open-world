// Embervale sound: everything is synthesised with WebAudio, no audio files.
// A soft plucked-string loop for the vale, chimes for pickups, a little
// fanfare for finished quests and a puttering engine while driving.
'use strict';

const ValeAudio = (() => {
  let ctx = null, master = null, engine = null, engineGain = null, nextNote = 0, step = 0;
  // A gentle original melody in D major pentatonic, plucked over warm pads.
  const MELODY = [293.7, 0, 369.9, 440, 0, 369.9, 293.7, 0, 246.9, 293.7, 0, 369.9, 493.9, 440, 0, 0,
                  293.7, 0, 369.9, 440, 587.3, 0, 493.9, 440, 369.9, 0, 293.7, 246.9, 220, 0, 0, 0];
  const PADS = [[146.8, 220, 293.7], [123.5, 185, 246.9], [98, 146.8, 196], [110, 164.8, 220]];

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    nextNote = ctx.currentTime + 0.1;
    return true;
  }

  function pluck(freq, when, vol) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), filt = ctx.createBiquadFilter();
    osc.type = 'triangle'; osc.frequency.value = freq;
    filt.type = 'lowpass'; filt.frequency.value = 2400;
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.15);
    osc.connect(filt).connect(gain).connect(master);
    osc.start(when); osc.stop(when + 1.2);
  }

  function pad(chord, when) {
    for (const freq of chord) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.045, when + 1.4);
      gain.gain.linearRampToValueAtTime(0.0001, when + 5.6);
      osc.connect(gain).connect(master);
      osc.start(when); osc.stop(when + 5.7);
    }
  }

  function tickMusic() {
    if (!ctx) return;
    while (nextNote < ctx.currentTime + 0.35) {
      const note = MELODY[step % MELODY.length];
      if (note) pluck(note, nextNote, 0.16);
      if (step % 16 === 0) pad(PADS[Math.floor(step / 16) % PADS.length], nextNote);
      if (step % 8 === 4) pluck(MELODY[(step + 5) % MELODY.length] / 2 || 146.8, nextNote, 0.07);
      nextNote += 0.34;
      step++;
    }
  }

  function blip(freqs, gap, vol, type) {
    if (!ensure()) return;
    freqs.forEach((f, i) => {
      const when = ctx.currentTime + i * gap;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type || 'sine'; osc.frequency.value = f;
      gain.gain.setValueAtTime(vol, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.5);
      osc.connect(gain).connect(master);
      osc.start(when); osc.stop(when + 0.55);
    });
  }

  function setEngine(on, speedRatio) {
    if (!ctx) return;
    if (on && !engine) {
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.05;
      engine.connect(filt).connect(engineGain).connect(master);
      engine.start();
    }
    if (engine) {
      engine.frequency.value = 52 + Math.abs(speedRatio) * 95;
      engineGain.gain.value = on ? 0.035 + Math.abs(speedRatio) * 0.05 : 0;
      if (!on) { const e = engine; engine = null; setTimeout(() => { try { e.stop(); } catch (_) {} }, 120); }
    }
  }

  return {
    unlock: ensure,
    tick: tickMusic,
    pickup: () => blip([880, 1318.5], 0.09, 0.16),
    petal: () => blip([659.3, 880, 1108.7], 0.1, 0.15),
    questDone: () => blip([587.3, 739.9, 880, 1174.7], 0.13, 0.18, 'triangle'),
    talk: () => blip([440, 554.4], 0.08, 0.1),
    door: () => blip([196, 147], 0.09, 0.14, 'square'),
    win: () => blip([587.3, 739.9, 880, 1174.7, 1479.9, 1760], 0.16, 0.2, 'triangle'),
    setEngine,
  };
})();
