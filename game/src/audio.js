// Every sound synthesised in WebAudio — no audio files, nothing fetched.
// Soft stone footsteps, moonstone chimes, a brass-key clink, the gate's
// unlocking chord, a wisp's cold brush, the lantern flare's whoosh and a
// small win arpeggio, over a barely-there night drone. M mutes everything.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let droneNodes = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    startDrone();
    return true;
  }

  function startDrone() {
    // Two detuned low sines through a slow-breathing filter: night air.
    const gain = context.createGain();
    gain.gain.value = 0.016;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const a = context.createOscillator();
    a.type = 'sine';
    a.frequency.value = 110;
    const b = context.createOscillator();
    b.type = 'sine';
    b.frequency.value = 164.8;
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    a.start();
    b.start();
    lfo.start();
    droneNodes = { a, b, lfo };
  }

  function tone(freq, { type = 'sine', seconds = 0.18, gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + seconds);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(env);
    env.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noise({ seconds = 0.25, gain = 0.12, from = 400, to = 2400, delay = 0 } = {}) {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    const env = context.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter);
    filter.connect(env);
    env.connect(master);
    source.start(start);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    footstep(sprinting) {
      noise({ seconds: 0.07, gain: sprinting ? 0.05 : 0.032, from: 300, to: 180 });
    },
    gem(combo = 0) {
      const base = 880 * (1 + Math.min(combo, 8) * 0.06);
      tone(base, { type: 'sine', seconds: 0.22, gain: 0.13 });
      tone(base * 1.5, { type: 'sine', seconds: 0.3, gain: 0.07, delay: 0.05 });
    },
    key() {
      tone(1560, { type: 'triangle', seconds: 0.12, gain: 0.12 });
      tone(2090, { type: 'triangle', seconds: 0.2, gain: 0.1, delay: 0.07 });
      noise({ seconds: 0.08, gain: 0.05, from: 3200, to: 5200 });
    },
    unlocked() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        tone(freq, { type: 'triangle', seconds: 0.5, gain: 0.12, delay: i * 0.09 });
      });
    },
    locked() {
      tone(196, { type: 'square', seconds: 0.14, gain: 0.05 });
      tone(185, { type: 'square', seconds: 0.18, gain: 0.05, delay: 0.11 });
    },
    wispHit() {
      tone(740, { type: 'sine', seconds: 0.4, gain: 0.14, slide: -520 });
      noise({ seconds: 0.3, gain: 0.07, from: 1800, to: 500 });
    },
    flare() {
      noise({ seconds: 0.45, gain: 0.14, from: 500, to: 3400 });
      tone(1180, { type: 'sine', seconds: 0.35, gain: 0.05, slide: 700 });
    },
    win() {
      [659.25, 783.99, 987.77, 1318.5, 1568].forEach((freq, i) => {
        tone(freq, { type: 'triangle', seconds: 0.65, gain: 0.13, delay: i * 0.12 });
      });
      noise({ seconds: 0.7, gain: 0.04, from: 2400, to: 5200, delay: 0.2 });
    },
    click() {
      tone(660, { type: 'triangle', seconds: 0.09, gain: 0.08 });
    },
  };
}
