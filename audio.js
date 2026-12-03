/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · audio.js
   The only sound is a cat purring from the back room, made live with
   Tone.js (no audio files): brown noise, low-passed, pulsed ~25 times a
   second, swelling in and out with each breath.
   Browsers only allow sound after a click, so story.js calls
   CafeAudio.start() from the "Flip the sign" button.
   ────────────────────────────────────────────────────────────── */

const CafeAudio = (() => {
  const T = () => window.Tone;
  let ready = false;
  let muted = false;
  let bus, purrVoice;
  let ambientTimer = null;
  let calm = false;          // quieter, rarer purrs while a visitor is talking

  try { muted = localStorage.getItem('catcafe-muted') === '1'; } catch (e) { /* storage blocked: fine */ }

  const rand = (a, b) => a + Math.random() * (b - a);

  async function start() {
    if (ready || !T()) return;
    try { await T().start(); } catch (e) { return; }
    const Tone = T();
    Tone.getDestination().volume.value = -8;
    Tone.getDestination().mute = muted;
    bus = new Tone.Gain(0.9).toDestination();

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

  // Ambient life from the back room: a purr every so often.
  function scheduleAmbient(wait) {
    clearTimeout(ambientTimer);
    ambientTimer = setTimeout(() => {
      if (!muted) purr(rand(5, 8), calm ? 0.35 : 0.5);
      scheduleAmbient(calm ? rand(16000, 26000) : rand(9000, 15000));
    }, wait);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('catcafe-muted', m ? '1' : '0'); } catch (e) { /* fine */ }
    if (T()) T().getDestination().mute = m;
  }

  return {
    start,
    purr,
    setCalm(v) { calm = v; },
    setMuted, isMuted: () => muted
  };
})();
