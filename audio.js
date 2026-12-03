/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · audio.js
   Every sound is made live with Tone.js (no audio files):
     meow   a sawtooth voice whose pitch and "mouth" (a filter) rise then fall
     purr   brown noise, low-passed, pulsed ~25 times a second, breathing in and out
     bell   two soft sine chimes for the door
     pop    a tiny click when dialogue advances
   Browsers only allow sound after a click, so story.js calls
   CafeAudio.start() from the "Flip the sign" button.
   Volumes are kept low, and at most 2 meows play at once.
   ────────────────────────────────────────────────────────────── */

const CafeAudio = (() => {
  const T = () => window.Tone;
  let ready = false;
  let muted = false;
  let bus, bell, popSynth, purrVoice;
  let ambientTimer = null;
  let calm = false;          // fewer ambient sounds while a visitor is talking
  let liveMeows = 0;

  try { muted = localStorage.getItem('catcafe-muted') === '1'; } catch (e) { /* storage blocked: fine */ }

  const rand = (a, b) => a + Math.random() * (b - a);

  async function start() {
    if (ready || !T()) return;
    try { await T().start(); } catch (e) { return; }
    const Tone = T();
    Tone.getDestination().volume.value = -8;
    Tone.getDestination().mute = muted;
    bus = new Tone.Gain(0.9).toDestination();

    bell = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 1.4, sustain: 0, release: 1 },
      volume: -16
    }).connect(bus);

    popSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.03 },
      volume: -30
    }).connect(bus);

    purrVoice = makePurr();
    ready = true;
    scheduleAmbient(2500);
  }

  // A purr: rumbling noise, chopped ~25 times a second, swelling in and out with each breath.
  function makePurr() {
    const Tone = T();
    const pan = new Tone.Panner(0.3).connect(bus);
    const breath = new Tone.Gain(0).connect(pan);
    const flutter = new Tone.Gain(0).connect(breath);
    const lp = new Tone.Filter({ type: 'lowpass', frequency: 280, Q: 0.7 }).connect(flutter);
    const noise = new Tone.Noise('brown').connect(lp).start();
    const lfo = new Tone.LFO({ frequency: 25, min: 0.05, max: 1, type: 'sine' }).connect(flutter.gain).start();
    return { pan, breath, lfo, noise };
  }

  function purr(seconds = rand(5, 8), level = 0.5) {
    if (!ready) return;
    const Tone = T();
    const t = Tone.now();
    const g = purrVoice.breath.gain;
    purrVoice.pan.pan.rampTo(rand(-0.6, 0.6), 0.1);
    purrVoice.lfo.frequency.rampTo(rand(22, 28), 0.1);
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    // each breath: in (louder, a little higher) then out (softer)
    const cycle = 1.5;
    const n = Math.max(2, Math.round(seconds / cycle));
    for (let i = 0; i < n; i++) {
      const t0 = t + i * cycle;
      g.linearRampToValueAtTime(level, t0 + 0.6);
      g.linearRampToValueAtTime(level * 0.35, t0 + cycle);
    }
    g.linearRampToValueAtTime(0, t + n * cycle + 0.6);
  }

  // A meow: "mi-aa-ow". Pitch climbs then falls; the filter opens then closes like a mouth.
  function meow({ pitch = rand(470, 700), len = rand(0.55, 0.95), pan = rand(-0.8, 0.8), vol = 0.16, delay = 0 } = {}) {
    if (!ready || liveMeows >= 2) return;
    const Tone = T();
    liveMeows++;
    const t = Tone.now() + 0.03 + delay;
    const out = new Tone.Panner(pan).connect(bus);
    const amp = new Tone.Gain(0).connect(out);
    const mouth = new Tone.Filter({ type: 'bandpass', frequency: 700, Q: 1.6 }).connect(amp);
    const osc = new Tone.Oscillator({ type: 'sawtooth', frequency: pitch * 0.85 }).connect(mouth);
    const vib = new Tone.LFO({ frequency: 6, min: -12, max: 12 }).connect(osc.detune);

    osc.frequency.setValueAtTime(pitch * 0.85, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, t + len * 0.35);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.7, t + len);
    mouth.frequency.setValueAtTime(650, t);
    mouth.frequency.exponentialRampToValueAtTime(1700, t + len * 0.4);
    mouth.frequency.exponentialRampToValueAtTime(600, t + len);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vol, t + 0.07);
    amp.gain.setValueAtTime(vol, t + len * 0.6);
    amp.gain.linearRampToValueAtTime(0, t + len);

    osc.start(t).stop(t + len + 0.05);
    vib.start(t).stop(t + len + 0.05);
    setTimeout(() => {
      liveMeows--;
      [osc, vib, mouth, amp, out].forEach(n => n.dispose());
    }, (delay + len + 0.4) * 1000);
  }

  function doorBell() {
    if (!ready) return;
    const t = T().now() + 0.02;
    bell.triggerAttackRelease(['E6', 'G#6'], 0.5, t, 0.6);
    bell.triggerAttackRelease(['B6'], 0.5, t + 0.16, 0.45);
  }

  function pop() {
    if (!ready) return;
    popSynth.triggerAttackRelease('A5', 0.03, undefined, 0.5);
  }

  // Ambient life from the back room: a meow (sometimes two) or a purr every so often.
  function scheduleAmbient(wait) {
    clearTimeout(ambientTimer);
    ambientTimer = setTimeout(() => {
      if (!muted) {
        const r = Math.random();
        if (r < 0.45) meow();
        else if (r < 0.65) { const p = rand(520, 680); meow({ pitch: p }); meow({ pitch: p * 1.1, delay: 0.9, len: 0.5 }); }
        else purr(rand(5, 8), calm ? 0.35 : 0.5);
      }
      scheduleAmbient(calm ? rand(14000, 24000) : rand(7000, 13000));
    }, wait);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('catcafe-muted', m ? '1' : '0'); } catch (e) { /* fine */ }
    if (T()) T().getDestination().mute = m;
  }

  return {
    start,
    meow, purr, bell: doorBell, pop,
    // the "you hear meows and purrs" moment in the opening narration
    meowPurr() { meow({ pan: -0.5 }); purr(6, 0.55); },
    setCalm(v) { calm = v; },
    setMuted, isMuted: () => muted
  };
})();
