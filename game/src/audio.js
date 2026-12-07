'use strict';

/* audio.js — all sound is synthesized with the Web Audio API.
   No audio files, no network: a kick thump, a pass tick, a referee
   whistle and a goal cheer are built from oscillators and noise. */

function createSoundEngine() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freqStart, freqEnd, seconds, type, volume, when) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noiseBurst(seconds, volume, when) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensureContext(); },
    setMuted(value) { muted = !!value; },
    isMuted() { return muted; },

    /* Short low thump when a foot meets the ball. */
    playKick(power) {
      if (!ensureContext()) return;
      tone(150, 55, 0.12, 'sine', 0.5 * (power || 1));
      noiseBurst(0.05, 0.12);
    },

    /* Soft tick for a pass. */
    playPass() {
      if (!ensureContext()) return;
      tone(520, 320, 0.07, 'triangle', 0.25);
    },

    /* Two-blast referee whistle: kickoff and full time. */
    playWhistle(long) {
      if (!ensureContext()) return;
      const blasts = long ? [0, 0.45, 0.9] : [0];
      for (const delay of blasts) {
        tone(2350, 2250, 0.38, 'square', 0.12, delay);
        tone(2480, 2380, 0.38, 'square', 0.07, delay);
      }
    },

    /* Rising cheer: crowd noise plus a little goal jingle. */
    playGoalCheer() {
      if (!ensureContext()) return;
      noiseBurst(1.4, 0.5);
      tone(523, 523, 0.16, 'triangle', 0.22, 0.05);
      tone(659, 659, 0.16, 'triangle', 0.22, 0.22);
      tone(784, 784, 0.3, 'triangle', 0.25, 0.39);
    },

    /* Bounce tick when the ball hits a post or the boards. */
    playBounce() {
      if (!ensureContext()) return;
      tone(220, 140, 0.06, 'sine', 0.18);
    },
  };
}
