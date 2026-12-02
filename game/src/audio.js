// All sound is synthesised with the Web Audio API: short oscillator notes and a
// filtered noise burst for water. No audio files, no network, nothing to load.
// The first user gesture creates the context (browsers require one).

export function createSound() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.4);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function waterNoise() {
    const ac = ensure();
    if (!ac || muted) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.8;
    const gain = ac.createGain();
    const t0 = ac.currentTime;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + 0.4);
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(520, 0.09, 'sine', 0.12);
      tone(780, 0.12, 'sine', 0.08, 0.06);
    },
    till() {
      tone(180, 0.08, 'triangle', 0.14);
      tone(120, 0.1, 'triangle', 0.1, 0.05);
    },
    water() {
      waterNoise();
      tone(880, 0.1, 'sine', 0.04, 0.1);
    },
    harvest() {
      tone(660, 0.1, 'sine', 0.12);
      tone(990, 0.16, 'sine', 0.12, 0.08);
    },
    coin() {
      tone(1320, 0.12, 'sine', 0.1);
      tone(1760, 0.18, 'sine', 0.08, 0.07);
    },
    weed() {
      tone(140, 0.12, 'sawtooth', 0.08);
    },
    error() {
      tone(160, 0.14, 'square', 0.06);
    },
    dayEnd() {
      tone(523, 0.12, 'sine', 0.1);
      tone(659, 0.12, 'sine', 0.1, 0.1);
      tone(784, 0.2, 'sine', 0.1, 0.2);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'sine', 0.12, i * 0.12));
    },
  };
}
