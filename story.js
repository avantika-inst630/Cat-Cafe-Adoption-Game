/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · story.js
   The story engine. The whole game is a small state machine:

     closed → opening → cafeOpen → arriving → explaining → choosing → adopting
                                      ↑                                            │
                                      └────────── nextVisit ← finishVisit() ───────┘
                                                  (after 5 → daySummary)

   In 'choosing' the matching engine (match.js) brings out 3 cats from
   data/breeds.json: the best match, a random one and a bad one, shuffled.
   'adopting' shows how happy the visitor is and the stars, then calls
   finishVisit(), which lets the next customer in. (The Chart.js result
   screen will slot in there later.)

   Each state has an enter() that does its part and then calls go(next).
   Everything the game knows lives in ONE object, `game` (open the browser
   console and type `game` to peek at it).

   The order of the 5 customers is shuffled every time the page loads.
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
  breeds: [],          // the breed pool from data/breeds.json
  cats: [],            // the 3 breed ids on offer, in counter order (left → right)
  catNames: [],        // the names the 3 cats go by this visit
  roles: null,         // which id is { best, bad, random } (secret until scoring)
  chosen: null,        // the breed id the player picks
  shownToday: [],      // breed ids already brought out today, so cats don't repeat
  results: []          // one entry per finished visit
};

// Pet names for the cats on offer; three different ones each visit.
const PET_NAMES = ['Mochi', 'Biscuit', 'Soot', 'Pudding', 'Miso', 'Tofu', 'Clover', 'Bean', 'Noodle', 'Pebble',
  'Maple', 'Sesame', 'Waffle', 'Juniper', 'Dumpling', 'Pickle', 'Toast', 'Fig', 'Button', 'Marble', 'Olive', 'Chai'];

// The breeds are a static file, built once by tools/fetch-breeds.mjs (the game never calls the API).
const breedsReady = fetch('data/breeds.json')
  .then(r => { if (!r.ok) throw new Error(r.status + ' ' + r.statusText); return r.json(); })
  .then(d => { game.breeds = d.breeds; return d.breeds; })
  .catch(err => { console.error('Could not load data/breeds.json:', err); return []; });
window.game = game;

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const ui = {
  overlay: $('overlay'), flipBtn: $('flip-btn'), hud: $('hud'), mute: $('mute-btn'),
  box: $('dialogue'), speaker: $('speaker'), line: $('line'), choices: $('choices'), next: $('next-btn'),
  notepad: $('notepad'), noteWho: $('note-who'), notes: $('notes'),
  card: $('cat-card'), cardName: $('card-name'), cardBreed: $('card-breed'), cardTraits: $('card-traits'),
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
      game.notes = []; game.askedIndex = null; game.cats = []; game.catNames = []; game.roles = null; game.chosen = null;
      updateHud();
      CafeAudio.setVisit(game.visit, VISITS_PER_DAY);    // the music drifts from morning to evening
      openNotepad(game.customer);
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

  // The matching engine brings out three cats. Hover one to see its card,
  // then click it (or use the buttons) and confirm.
  choosing: {
    async enter() {
      const c = game.customer;
      const breeds = await breedsReady;
      if (!breeds.length) {
        await say(null, 'The cats are too shy to come out right now. (The breed list did not load: open the console for details.)');
        return;
      }

      const { cats, roles } = Match.pickThree(breeds, c, game.shownToday);
      game.cats = cats.map(b => b.id);
      game.roles = roles;
      game.catNames = shuffled(PET_NAMES).slice(0, 3);
      game.shownToday.push(...game.cats);

      window.scene.setCatBreeds(game.cats, game.catNames);
      window.scene.showCats(true);
      await say(null, 'Three cats pad out from the back room and settle in front of the counter. Hover over one to get to know them.');

      window.scene.setPickable(true);
      for (;;) {
        const i = await choose(game.catNames, `Who goes home with ${c.name}?`,
                               { cats: true, labels: game.cats.map((id, k) => `${game.catNames[k]} the ${breedById(id).name}`) });
        hideCard();
        const yes = await choose([`Yes, ${game.catNames[i]} it is`, 'Let me look again'],
                                 `${game.catNames[i]} the ${breedById(game.cats[i]).name}? Are you sure?`);
        if (yes === 0) { game.chosen = game.cats[i]; break; }
      }
      window.scene.setPickable(false);
      go('adopting');
    }
  },

  // The visitor meets their cat: a reaction, how happy they are, and stars out of 5.
  adopting: {
    async enter() {
      const c = game.customer;
      const breed = breedById(game.chosen);
      const name = game.catNames[game.cats.indexOf(game.chosen)];
      const happiness = Match.happiness(breed, c);
      const stars = Match.stars(breed, c);

      const role = Object.keys(game.roles).find(k => game.roles[k] === game.chosen);

      window.scene.cheer(game.chosen, stars >= 4 ? 8 : 4);
      CafeAudio.purr(2 + stars, 0.3 + stars * 0.05, true);     // the new cat purrs; happier match, bigger purr
      if (stars >= 5 || (role === 'best' && stars >= 4)) CafeAudio.aww();
      await say(c.name, reactionLine(c, breed, name, stars));
      // the stars appear one at a time, each with a note a step higher
      await say(null, `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}   ${c.name} is ${happiness}% happy with ${name}.`, null,
                { slowChars: 5, slowMs: 340, onSlowChar: i => { if (i < stars) CafeAudio.star(i); },
                  onSkip: shown => { if (shown < stars) CafeAudio.stars(stars - shown); } });

      finishVisit({
        chosen: game.chosen, happiness, stars,
        score: Match.score(breed, c),
        role,
        needs: Match.breakdown(breed, c)
      });
    }
  },

  // Reached only through finishVisit(), once scoring exists.
  nextVisit: {
    enter() {
      hideCard();
      window.scene.showCats(false);
      window.scene.clearVisitor();
      closeNotepad();
      CafeAudio.setCalm(false);
      go(game.visit < VISITS_PER_DAY ? 'arriving' : 'daySummary');
    }
  },

  // STUB: a short wrap-up for now. The happiness chart and scatter of all 5 visits come later.
  daySummary: {
    async enter() {
      game.customer = null;
      updateHud();
      CafeAudio.endOfDay();
      const avg = game.results.reduce((t, r) => t + (r.stars || 0), 0) / Math.max(1, game.results.length);
      await say(null, `That's everyone for today! ${game.results.length} cats found their people, with an average of ${avg.toFixed(1)} stars.`);
      hideBox();
    }
  }
};

/* The trigger for the next customer. 'adopting' calls it with the visit's
   result, e.g. { chosen: 'siam', happiness: 82, stars: 4, role: 'best', needs: [...] }. */
function finishVisit(result = {}) {
  if (game.state !== 'adopting') return;
  game.results.push(Object.assign({ customer: game.customer.id, cats: game.cats, roles: game.roles, chosen: game.chosen, asked: game.askedIndex }, result));
  go('nextVisit');
}
window.finishVisit = finishVisit;

function go(name) {
  game.state = name;
  STATES[name].enter();
}

/* ───────────── dialogue: typewriter + click to continue ───────────── */
let advance = null;      // set while a line is on screen; calling it moves on

// Show a line (speaker null = narration). Resolves when the player clicks on.
// opts.slowChars: type the first n characters slowly (opts.slowMs each), calling
// opts.onSlowChar(i) as each appears; opts.onSkip(shown) runs if the player clicks
// through before they're all out. (Used for the star reveal.)
function say(speaker, text, note, opts = {}) {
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
    const slow = opts.slowChars || 0;
    window.scene.setTalking(!!speaker);
    const finish = () => {
      clearTimeout(timer);
      if (typing && i < slow && opts.onSkip) opts.onSkip(i);
      typing = false;
      ui.line.textContent = text;
      window.scene.setTalking(false);
      ui.next.hidden = false;
      if (note) addNote(note);
      note = null;
    };
    const tick = () => {
      if (i < slow && opts.onSlowChar) opts.onSlowChar(i);
      i += 1;
      ui.line.textContent = text.slice(0, i);
      if (i >= text.length) return finish();
      timer = setTimeout(tick, i < slow ? opts.slowMs : 26);
    };
    if (REDUCED_MOTION) finish();
    else timer = setTimeout(tick, slow ? 250 : 26);

    advance = () => {
      if (typing) return finish();     // first click completes the line
      advance = null;
      resolve();
    };
  });
}

// The player's side: pick one of the options. Resolves with its index.
// With { cats: true } the options are the cats on the counter: clicking a cat
// counts too, and focusing a button shows that cat's card.
let pickCat = null;      // set while the player is choosing a cat
function choose(labels, prompt = 'What do you ask?', { cats = false, labels: longLabels = labels } = {}) {
  return new Promise(resolve => {
    const done = i => { ui.choices.hidden = true; pickCat = null; resolve(i); };
    showBox();
    ui.box.classList.remove('narrator');
    ui.speaker.hidden = false;
    ui.speaker.textContent = 'You';
    ui.line.textContent = prompt;
    ui.next.hidden = true;
    ui.choices.replaceChildren(...labels.map((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn choice';
      b.textContent = label;
      if (longLabels[i] !== label) b.setAttribute('aria-label', longLabels[i]);
      b.addEventListener('click', () => done(i));
      if (cats) {
        b.addEventListener('focus', () => showCard(window.scene.catOnScreen(game.cats[i])));
        b.addEventListener('blur', hideCard);
      }
      return b;
    }));
    ui.choices.hidden = false;
    if (cats) pickCat = id => done(game.cats.indexOf(id));
    announce(prompt + ' ' + longLabels.join(' or '));
    if (!cats) ui.choices.querySelector('button').focus();
  });
}

/* ───────────── the cat card (hover a cat while choosing) ───────────── */
function breedById(id) { return game.breeds.find(b => b.id === id); }

function showCard(spot) {
  const breed = spot && breedById(spot.breed);
  if (!breed || game.state !== 'choosing') return hideCard();
  ui.cardName.textContent = spot.name;
  ui.cardBreed.textContent = `${breed.name} · from ${breed.origin}`;
  ui.cardTraits.replaceChildren(...breed.temperament.slice(0, 4).map(w => {
    const li = document.createElement('li');
    li.textContent = w.charAt(0).toUpperCase() + w.slice(1);
    return li;
  }));
  ui.card.style.setProperty('--card-x', Math.round(Math.min(Math.max(spot.x, 126), innerWidth - 126)) + 'px');
  ui.card.style.setProperty('--card-y', Math.round(Math.max(spot.top, 150)) + 'px');
  ui.card.hidden = false;
}
function hideCard() { ui.card.hidden = true; }

/* ───────────── the visitor's reaction ─────────────
   Cosy, never cruel: even a poor match gets "we'll make it work". */
function reactionLine(c, breed, name, stars) {
  if (stars >= 5) return `Oh, ${name}! You're exactly who I was hoping for. Thank you, truly.`;
  if (stars === 4) return `${name} is lovely. I think we're going to get on beautifully.`;
  if (stars === 3) return `${name} isn't quite who I pictured… but look at that little face. We'll be fine.`;
  // the need that was missed the most, in plain words
  const miss = Match.breakdown(breed, c)
    .map(n => ({ ...n, gap: Math.abs(n.offered - n.wanted) * n.weight }))
    .sort((a, b) => (b.broken - a.broken) || (b.gap - a.gap))[0];
  const t = TRAITS[miss.trait];
  const wanted = miss.wanted <= 2 ? t.low : t.high;     // e.g. "barely sheds", "great with kids"
  return `Hmm, I was really hoping for "${wanted}"… but ${name} and I will figure it out. Won't we?`;
}

function showBox() { ui.box.hidden = false; }
function hideBox() { ui.box.hidden = true; advance = null; window.scene.setTalking(false); }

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

// The scene tells us when a cat is hovered or clicked.
window.addEventListener('cat-hover', e => {
  showCard(e.detail);
  if (e.detail && game.state === 'choosing') CafeAudio.hoverPurr();   // the cat you look at purrs back
});
window.addEventListener('cat-picked', e => { if (pickCat) pickCat(e.detail.breed); });

ui.next.addEventListener('click', e => { e.stopPropagation(); if (advance) advance(); });

// Click anywhere on the scene (not on a button or the notepad) to continue.
document.addEventListener('click', e => {
  if (e.target.closest('button, .notepad, .overlay')) return;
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
  ui.mute.setAttribute('aria-pressed', String(m));
  ui.mute.setAttribute('aria-label', m ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
  ui.mute.title = m ? 'Sound off' : 'Sound on';
}
ui.mute.addEventListener('click', () => { CafeAudio.setMuted(!CafeAudio.isMuted()); renderMute(); });
renderMute();

/* ───────────── start ───────────── */
game.order = shuffled(CUSTOMERS.map(c => c.id));
go('closed');
