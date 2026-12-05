/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · audio.js
   Every sound is made live with Tone.js (no audio files). Cosy rules:
   soft, low, slow, and never two purrs on top of each other.

     • music    a slow loop: a warm pad holding a chord, with a few
                music-box notes wandering over it. It gets a little
                darker and slower as the day goes from morning to evening.
     • purr     brown noise, low-passed, pulsed ~25 times a second,
                swelling in and out with each breath. One purr voice only,
                so purrs can never pile up.
     • stars    one soft plucked note per star, rising in pitch.
     • aww      a warm swell under a great match.

   No meows, bells or UI clicks (tried, and they didn't fit).
   Browsers only allow sound after a click, so story.js calls
   CafeAudio.start() from the "Flip the sign" button.
   ────────────────────────────────────────────────────────────── */

const CafeAudio = (() => {
  const T = () => window.Tone;
  let ready = false;
  let muted = false;
  let rig = null;            // every Tone node, built once by buildRig()
  let ambientTimer = null;
  let calm = false;          // quieter music, rarer purrs while a visitor is talking
  let lastHoverPurr = 0;

  try { muted = localStorage.getItem('catcafe-muted') === '1'; } catch (e) { /* storage blocked: fine */ }

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];

  /* ───────────── the music ─────────────
     F major, 2 bars per chord, ~64 bpm. The pad holds the chord; the
     music box walks around the F major pentatonic, leaning on chord tones. */
  const CHORDS = [
    { pad: ['F3', 'A3', 'C4', 'E4'], tones: ['F', 'A', 'C', 'E'] },   // Fmaj7
    { pad: ['D3', 'F3', 'A3', 'C4'], tones: ['D', 'F', 'A', 'C'] },   // Dm7
    { pad: ['Bb2', 'D3', 'F3', 'A3'], tones: ['D', 'F', 'A'] },        // Bbmaj7
    { pad: ['C3', 'G3', 'A3', 'D4'], tones: ['C', 'G', 'D'] }          // C6sus
  ];
  const BOX_NOTES = ['F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5', 'A5', 'C6'];
  const MORNING = { bpm: 64, cutoff: 2600 };
  const EVENING = { bpm: 56, cutoff: 1100 };

  // Builds every node. Works in the live context and inside Tone.Offline
  // (handy for rendering a preview to a file).
  function buildRig() {
    const Tone = T();
    const out = new Tone.Gain(0.9).toDestination();
    const reverb = new Tone.Reverb({ decay: 5, preDelay: 0.03, wet: 0.38 }).connect(out);

    // music bus: everything musical goes through one soft low-pass, so the
    // "evening" shift is just this filter closing a little.
    const musicVol = new Tone.Volume(-60).connect(reverb);
    const tone = new Tone.Filter({ type: 'lowpass', frequency: MORNING.cutoff, Q: 0.4, rolloff: -12 }).connect(musicVol);

    const pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsine', count: 3, spread: 14 },
      envelope: { attack: 2.5, decay: 1, sustain: 0.8, release: 4.5 },
      volume: -19
    }).connect(tone);
    pad.maxPolyphony = 12;

    const box = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 4,
      modulationIndex: 2.2,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.003, decay: 1.8, sustain: 0, release: 1.8 },
      modulationEnvelope: { attack: 0.002, decay: 0.25, sustain: 0, release: 0.25 },
      volume: -15
    }).connect(tone);
    box.maxPolyphony = 8;

    // the stars and the "aww" sit outside the music filter so they stay bright
    const chime = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2,
      modulationIndex: 1.2,
      envelope: { attack: 0.004, decay: 1.4, sustain: 0, release: 1.4 },
      modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
      volume: -8
    }).connect(reverb);
    const swell = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsine', count: 3, spread: 18 },
      envelope: { attack: 0.9, decay: 0.6, sustain: 0.6, release: 3 },
      volume: -21
    }).connect(reverb);

    const transport = Tone.getTransport();
    transport.bpm.value = MORNING.bpm;
    let bar = 0, prev = 4;   // prev = index into BOX_NOTES of the last music-box note
    const loop = new Tone.Loop(time => {
      const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
      if (bar % 2 === 0) pad.triggerAttackRelease(chord.pad, '2m', time, 0.55);
      // up to 4 beats a bar; each gets a note about half the time
      for (let beat = 0; beat < 4; beat++) {
        const chance = beat === 0 ? 0.75 : 0.4;
        if (Math.random() > chance) continue;
        // step a little from the last note; prefer tones of the current chord
        let next = prev;
        for (let tries = 0; tries < 6; tries++) {
          next = Math.min(BOX_NOTES.length - 1, Math.max(0, prev + pick([-2, -1, -1, 1, 1, 2])));
          if (chord.tones.includes(BOX_NOTES[next].replace(/\d/, ''))) break;
        }
        prev = next;
        const t = time + beat * Tone.Time('4n').toSeconds() + rand(0, 0.03);
        box.triggerAttackRelease(BOX_NOTES[next], '8n', t, rand(0.35, 0.6));
      }
      bar++;
    }, '1m');

    return { out, reverb, musicVol, tone, pad, box, chime, swell, transport, loop, purr: makePurr(out) };
  }

  // A purr: rumbling noise, chopped ~25 times a second, swelling in and out with each breath.
  function makePurr(dest) {
    const Tone = T();
    const pan = new Tone.Panner(0.3).connect(dest);
    const breath = new Tone.Gain(0).connect(pan);
    const flutter = new Tone.Gain(0).connect(breath);
    const lp = new Tone.Filter({ type: 'lowpass', frequency: 280, Q: 0.7 }).connect(flutter);
    const noise = new Tone.Noise('brown').connect(lp).start();
    const lfo = new Tone.LFO({ frequency: 25, min: 0.05, max: 1, type: 'sine' }).connect(flutter.gain).start();
    return { pan, breath, lfo, noise, busyUntil: 0 };
  }

  async function start() {
    if (ready || !T()) return;
    try { await T().start(); } catch (e) { return; }
    const Tone = T();
    Tone.getDestination().volume.value = -8;
    Tone.getDestination().mute = muted;
    rig = buildRig();
    ready = true;
    startMusic();
    scheduleAmbient(2500);
  }

  function startMusic(fadeIn = 6) {
    rig.loop.start(0);
    rig.transport.start('+0.1');
    rig.musicVol.volume.rampTo(calm ? -5 : 0, fadeIn);
  }

  /* ───────────── purrs ───────────── */
  // force = true cuts in over a purr already playing (adoptions);
  // otherwise a purr that's still going wins and this one is skipped.
  function purr(seconds = rand(5, 8), level = 0.5, force = false) {
    if (!ready) return;
    const Tone = T();
    const v = rig.purr;
    const t = Tone.now();
    if (!force && t < v.busyUntil) return;
    const g = v.breath.gain;
    v.pan.pan.rampTo(rand(-0.6, 0.6), 0.1);
    v.lfo.frequency.rampTo(rand(22, 28), 0.1);
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    // each breath: in (louder, a little higher) then out (softer)
    const cycle = 1.5;
    const n = Math.max(1, Math.round(seconds / cycle));
    for (let i = 0; i < n; i++) {
      const t0 = t + i * cycle;
      g.linearRampToValueAtTime(level, t0 + 0.6);
      g.linearRampToValueAtTime(level * 0.35, t0 + cycle);
    }
    g.linearRampToValueAtTime(0, t + n * cycle + 0.6);
    v.busyUntil = t + n * cycle + 0.6;
  }

  // A cat you hover over purrs back: short and soft, at most every few seconds.
  function hoverPurr() {
    if (!ready) return;
    const now = T().now();
    if (now - lastHoverPurr < 4) return;
    lastHoverPurr = now;
    purr(1.5, 0.32);
  }

  // Ambient life from the back room: a purr every so often.
  function scheduleAmbient(wait) {
    clearTimeout(ambientTimer);
    ambientTimer = setTimeout(() => {
      if (!muted) purr(rand(5, 8), calm ? 0.35 : 0.5);
      scheduleAmbient(calm ? rand(16000, 26000) : rand(9000, 15000));
    }, wait);
  }

  /* ───────────── stars and the great-match cue ───────────── */
  const STAR_NOTES = ['C5', 'D5', 'F5', 'A5', 'C6'];   // each star a step higher

  // One star's note (i = 0..4). story.js plays these as the stars appear.
  function star(i) {
    if (!ready) return;
    rig.chime.triggerAttackRelease(STAR_NOTES[i], '8n', undefined, 0.5 + i * 0.07);
  }
  // All n stars in a row (used when the text appears at once).
  function stars(n, gap = 0.32) {
    if (!ready) return;
    const t = T().now();
    for (let i = 0; i < n; i++) rig.chime.triggerAttackRelease(STAR_NOTES[i], '8n', t + i * gap, 0.5 + i * 0.07);
  }

  // A great match: a warm chord swells in under the visitor's delight.
  function aww() {
    if (!ready) return;
    const t = T().now();
    rig.swell.triggerAttackRelease(['F4', 'A4', 'C5', 'G5'], 2.2, t, 0.6);
    rig.chime.triggerAttackRelease('A5', '8n', t + 0.5, 0.35);
    rig.chime.triggerAttackRelease('C6', '8n', t + 0.8, 0.3);
  }

  /* ───────────── mood over the day ───────────── */
  // visit 1..5: the music slows a touch and the filter closes, morning → evening.
  function setVisit(visit, of = 5) {
    if (!ready) return;
    const k = Math.min(1, Math.max(0, (visit - 1) / Math.max(1, of - 1)));
    rig.transport.bpm.rampTo(MORNING.bpm + (EVENING.bpm - MORNING.bpm) * k, 8);
    rig.tone.frequency.rampTo(MORNING.cutoff * Math.pow(EVENING.cutoff / MORNING.cutoff, k), 8);
  }

  // End of the day: the music box stops and the pad fades out on a last chord.
  function endOfDay() {
    if (!ready) return;
    const t = T().now();
    rig.loop.stop();
    rig.pad.releaseAll(t);
    rig.pad.triggerAttackRelease(['F3', 'C4', 'E4', 'G4'], 4, t + 0.5, 0.5);
    rig.box.triggerAttackRelease('F5', '4n', t + 1.2, 0.45);
    rig.musicVol.volume.rampTo(-60, 9);
    clearTimeout(ambientTimer);
  }

  function setCalm(v) {
    calm = v;
    if (ready && rig.loop.state === 'started') rig.musicVol.volume.rampTo(v ? -5 : 0, 2);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('catcafe-muted', m ? '1' : '0'); } catch (e) { /* fine */ }
    if (T()) T().getDestination().mute = m;
  }

  return {
    start, purr, hoverPurr, star, stars, aww, setVisit, endOfDay, setCalm,
    setMuted, isMuted: () => muted,
    // for rendering previews offline (see buildRig)
    _buildRig: buildRig, _CHORDS: CHORDS, _STAR_NOTES: STAR_NOTES
  };
})();
