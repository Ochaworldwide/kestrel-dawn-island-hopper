// Kestrel Dawn: Island Hopper — synthesized sound, no audio files.
// An engine hum whose pitch and volume follow the throttle, a two-note chime
// for each ring gate, and filtered-noise thuds for touchdown and crashes.
// Everything is created lazily on the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineSub = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineSub = ctx.createOscillator();
    engineSub.type = 'sine';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    engineSub.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineSub.start();
    return true;
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function thud(vol = 0.4, freq = 120) {
    if (!ctx || muted) return;
    const dur = 0.35;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  return {
    /** Call from a click or key handler. */
    unlock() {
      ensure();
    },
    /** Keep the engine hum matched to the plane, once a frame. */
    engine(throttle, speed, running) {
      if (!ctx || !engineGain) return;
      const t = ctx.currentTime;
      const target = muted || !running ? 0 : 0.03 + throttle * 0.075;
      engineGain.gain.setTargetAtTime(target, t, 0.12);
      engineOsc.frequency.setTargetAtTime(46 + throttle * 68 + speed * 0.22, t, 0.1);
      engineSub.frequency.setTargetAtTime(23 + throttle * 34, t, 0.1);
    },
    chime() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(880, t, 0.35, 'sine', 0.16);
      tone(1318, t + 0.09, 0.45, 'sine', 0.14);
    },
    fanfare() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(523, t, 0.3, 'triangle', 0.18);
      tone(659, t + 0.14, 0.3, 'triangle', 0.18);
      tone(784, t + 0.28, 0.55, 'triangle', 0.2);
    },
    touchdown() {
      thud(0.3, 160);
    },
    crash() {
      thud(0.6, 90);
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
