/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · story.js
   The story engine. The whole game is a small state machine:

     closed → opening → cafeOpen → arriving → explaining → choosing → leaving
                                      ↑                                   │
                                      └──────── next visitor ─────────────┘
                                                (after 5 → daySummary)

   Each state has an enter() that does its part and then calls go(next).
   Everything the game knows lives in ONE object, `game` (open the browser
   console and type `game` to peek at it).

   'choosing' and 'daySummary' are stubs for now: the matching engine,
   radar charts and scoring come in later steps.
   ────────────────────────────────────────────────────────────── */

const VISITS_PER_DAY = 5;

const game = {
  state: 'closed',
  day: 1,
  visit: 0,            // 1–5 once the first visitor arrives
  order: [],           // the 5 customer ids for today, shuffled
  customer: null,      // the customer object from customers.js
  askedIndex: null,    // which question the player asked (exchange 2)
  notes: [],           // what the player has jotted down about this customer
  cats: [],            // the 3 breed ids on offer (filled by the matching engine later)
  chosen: null,        // the breed id the player picks
  results: []          // one entry per finished visit
};
window.game = game;

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const ui = {
  overlay: $('overlay'), flipBtn: $('flip-btn'), hud: $('hud'), mute: $('mute-btn'),
  box: $('dialogue'), speaker: $('speaker'), line: $('line'), choices: $('choices'), next: $('next-btn'),
  notepad: $('notepad'), noteWho: $('note-who'), notes: $('notes'),
  prompt: $('prompt'), promptText: $('prompt-text'), promptBtn: $('prompt-btn'),
  status: $('status')
};

/* ───────────── the state machine ───────────── */
const STATES = {
  closed: {
    enter() {
      ui.overlay.hidden = false;
      ui.flipBtn.focus();
    }
  },

  opening: {
    async enter() {
      ui.overlay.hidden = true;
      window.scene.flipSign();
      await signOpened();
      announce('The sign on the door now reads OPEN.');
      go('cafeOpen');
    }
  },

  // Frame 1: the café is open, you can hear the cats, but there's not one in sight.
  cafeOpen: {
    async enter() {
      for (const l of OPENING_LINES) {
        if (l.cue && CafeAudio[l.cue]) CafeAudio[l.cue]();
        await say(null, l.text);
      }
      go('arriving');
    }
  },

  // Frame 2: the bell rings and the next visitor walks in.
  arriving: {
    async enter() {
      hideBox();
      game.visit++;
      game.customer = CUSTOMERS_BY_ID[game.order[game.visit - 1]];
      game.notes = []; game.askedIndex = null; game.cats = []; game.chosen = null;
      updateHud();
      openNotepad(game.customer);
      CafeAudio.bell();
      await window.scene.walkIn(game.customer);
      go('explaining');
    }
  },

  // Frame 3: one or two exchanges where the visitor explains what they need.
  explaining: {
    async enter() {
      const c = game.customer;
      CafeAudio.setCalm(true);
      await say(null, c.intro);
      const g = pick(c.greet);
      await say(c.name, g.text, g.note);
      for (const l of c.opening) await say(c.name, l.text, l.note);

      game.askedIndex = await choose(c.ask.map(a => a.label));
      for (const l of c.ask[game.askedIndex].reply) await say(c.name, l.text, l.note);

      await say(c.name, c.outro);
      go('choosing');
    }
  },

  // STUB: the matching engine will pick best / random / bad cats here.
  choosing: {
    async enter() {
      hideBox();
      game.cats = shuffled(BREED_IDS).slice(0, 3);
      window.scene.setCatBreeds(game.cats);
      window.scene.showHideouts(false);    // the hiding cats slip away as the three come out
      window.scene.showCats(true);
      CafeAudio.meow({ pan: 0 });
      await showPrompt('Three cats pad out from the back room. (Picking the right one comes in the next step.)', 'Wave goodbye');
      game.results.push({ customer: game.customer.id, cats: game.cats, chosen: game.chosen, asked: game.askedIndex });
      go('leaving');
    }
  },

  leaving: {
    async enter() {
      window.scene.showCats(false);
      window.scene.showHideouts(true);
      CafeAudio.setCalm(false);
      await window.scene.walkOut();
      closeNotepad();
      go(game.visit < VISITS_PER_DAY ? 'arriving' : 'daySummary');
    }
  },

  // STUB: stars, happiness and the scatter of all 5 visits come later.
  daySummary: {
    async enter() {
      game.customer = null;
      updateHud();
      await showPrompt(`That's all ${VISITS_PER_DAY} visitors for day ${game.day}! (The day summary comes in a later step.)`, 'Start the next day');
      game.day++;
      game.visit = 0;
      game.results = [];
      game.order = shuffled(CUSTOMERS.map(c => c.id));
      go('arriving');
    }
  }
};

function go(name) {
  game.state = name;
  STATES[name].enter();
}

/* ───────────── dialogue: typewriter + click to continue ───────────── */
let advance = null;      // set while a line is on screen; calling it moves on

// Show a line (speaker null = narration). Resolves when the player clicks on.
function say(speaker, text, note) {
  return new Promise(resolve => {
    showBox();
    ui.box.classList.toggle('narrator', !speaker);
    ui.speaker.textContent = speaker || '';
    ui.speaker.hidden = !speaker;
    ui.choices.hidden = true;
    ui.next.hidden = true;
    ui.line.textContent = '';
    announce(speaker ? `${speaker}: ${text}` : text);

    let i = 0, typing = true, timer = null;
    window.scene.setTalking(!!speaker);
    const finish = () => {
      clearInterval(timer);
      typing = false;
      ui.line.textContent = text;
      window.scene.setTalking(false);
      ui.next.hidden = false;
      if (note) addNote(note);
      note = null;
    };
    if (REDUCED_MOTION) finish();
    else timer = setInterval(() => { i += 1; ui.line.textContent = text.slice(0, i); if (i >= text.length) finish(); }, 26);

    advance = () => {
      if (typing) return finish();     // first click completes the line
      advance = null;
      CafeAudio.pop();
      resolve();
    };
  });
}

// The player's side of the exchange: pick one of the questions. Resolves with its index.
function choose(labels) {
  return new Promise(resolve => {
    showBox();
    ui.box.classList.remove('narrator');
    ui.speaker.hidden = false;
    ui.speaker.textContent = 'You';
    ui.line.textContent = 'What do you ask?';
    ui.next.hidden = true;
    ui.choices.replaceChildren(...labels.map((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn choice';
      b.textContent = label;
      b.addEventListener('click', () => { CafeAudio.pop(); ui.choices.hidden = true; resolve(i); });
      return b;
    }));
    ui.choices.hidden = false;
    announce('What do you ask? ' + labels.join(' or '));
    ui.choices.querySelector('button').focus();
  });
}

function showBox() { ui.box.hidden = false; ui.prompt.hidden = true; }
function hideBox() { ui.box.hidden = true; advance = null; window.scene.setTalking(false); }

// A small panel at the top with one button (used by the stubs).
function showPrompt(text, buttonLabel) {
  return new Promise(resolve => {
    hideBox();
    ui.promptText.textContent = text;
    ui.promptBtn.textContent = buttonLabel;
    ui.prompt.hidden = false;
    announce(text);
    ui.promptBtn.focus();
    ui.promptBtn.onclick = () => { CafeAudio.pop(); ui.prompt.hidden = true; resolve(); };
  });
}

/* ───────────── notepad: what the visitor said ───────────── */
function openNotepad(c) {
  ui.noteWho.textContent = c.name;
  ui.notes.replaceChildren();
  ui.notepad.hidden = false;
}
function closeNotepad() { ui.notepad.hidden = true; }
function addNote(text) {
  if (game.notes.includes(text)) return;
  game.notes.push(text);
  const li = document.createElement('li');
  li.textContent = text;
  ui.notes.appendChild(li);
}

/* ───────────── little helpers ───────────── */
function updateHud() {
  ui.hud.textContent = game.visit
    ? `Day ${game.day} · Visit ${game.visit} of ${VISITS_PER_DAY}`
    : `Day ${game.day}`;
}
function announce(text) { ui.status.textContent = text; }
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function signOpened() {
  return new Promise(resolve => {
    window.addEventListener('sign-opened', resolve, { once: true });
    setTimeout(resolve, 3000);           // safety net if the animation event never arrives
  });
}

/* ───────────── input ───────────── */
ui.flipBtn.addEventListener('click', () => {
  CafeAudio.start();                     // sound may only start after a click
  if (game.state === 'closed') go('opening');
});

ui.next.addEventListener('click', e => { e.stopPropagation(); if (advance) advance(); });

// Click anywhere on the scene (not on a button or the notepad) to continue.
document.addEventListener('click', e => {
  if (e.target.closest('button, .notepad, .overlay, .prompt')) return;
  if (advance) advance();
});
document.addEventListener('keydown', e => {
  if ((e.key === ' ' || e.key === 'Enter') && advance && !e.target.closest('button, summary')) {
    e.preventDefault();
    advance();
  }
});

function renderMute() {
  const m = CafeAudio.isMuted();
  ui.mute.textContent = m ? 'Sound off' : 'Sound on';
  ui.mute.setAttribute('aria-pressed', String(m));
}
ui.mute.addEventListener('click', () => { CafeAudio.setMuted(!CafeAudio.isMuted()); renderMute(); });
renderMute();

/* ───────────── start ───────────── */
game.order = shuffled(CUSTOMERS.map(c => c.id));
go('closed');
