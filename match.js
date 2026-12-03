/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · match.js
   The matching engine: how well a breed suits a visitor, and which
   three cats come out for them. No drawing, no DOM, so it can be
   tested on its own (node tools/test-match.mjs).

   COMPATIBILITY (0–100)
   Each need in customers.js is a rating, a target (1–5) and a weight (1–3).
     closeness = 1 − |cat rating − target| / 4     (1 = spot on, 0 = opposite end)
     score     = weighted average of closeness × 100
   A deal-breaker is broken when the cat is 2 or more points off its target.
   Breaking one caps the score at DEAL_BREAKER_CAP, however good the rest is.

   THE THREE CATS
     best    one of the top scores in the pool (within NEAR_TOP points of the
             very best, so replays vary), and every other cat on offer scores
             at least CLEAR_GAP lower, so it is clearly the best
     bad     breaks a deal-breaker but is otherwise the closest match, so it
             looks tempting. If the visitor has no deal-breakers it is a cat
             from the bottom third instead.
     random  from the middle of the pack, keeps every deal-breaker
   Their order on the counter is shuffled.
   ────────────────────────────────────────────────────────────── */

const DEAL_BREAKER_CAP = 45;
const CLEAR_GAP = 8;
const NEAR_TOP = 3;

const Match = (() => {
  const closeness = (value, target) => 1 - Math.abs(value - target) / 4;

  // Which of the visitor's deal-breakers this breed breaks (a list of needs).
  function brokenDealBreakers(breed, customer) {
    return customer.needs.filter(n => n.dealBreaker && Math.abs(breed.ratings[n.trait] - n.target) >= 2);
  }

  // The score before any deal-breaker cap.
  function rawScore(breed, customer) {
    let sum = 0, weights = 0;
    for (const n of customer.needs) {
      sum += closeness(breed.ratings[n.trait], n.target) * n.weight;
      weights += n.weight;
    }
    return weights ? (sum / weights) * 100 : 0;
  }

  // Compatibility 0–100, with the deal-breaker cap applied.
  function score(breed, customer) {
    const raw = rawScore(breed, customer);
    const broken = brokenDealBreakers(breed, customer);
    return Math.round(broken.length ? Math.min(raw, DEAL_BREAKER_CAP) : raw);
  }

  // A per-need breakdown, for the result screen and the scatter plot.
  function breakdown(breed, customer) {
    return customer.needs.map(n => ({
      trait: n.trait,
      wanted: n.target,
      offered: breed.ratings[n.trait],
      weight: n.weight,
      dealBreaker: !!n.dealBreaker,
      broken: !!n.dealBreaker && Math.abs(breed.ratings[n.trait] - n.target) >= 2
    }));
  }

  // Customer happiness: compatibility plus a little flavour when the cat's
  // temperament words match the ones the visitor hoped for.
  function happiness(breed, customer) {
    const wanted = (customer.temperament || []).map(w => w.toLowerCase());
    const shared = breed.temperament.filter(w => wanted.includes(w.toLowerCase())).length;
    return Math.min(100, score(breed, customer) + shared * 3);
  }

  // Stars out of 5. A broken deal-breaker never earns more than 2.
  function stars(breed, customer) {
    const h = happiness(breed, customer);
    const s = h >= 90 ? 5 : h >= 78 ? 4 : h >= 62 ? 3 : h >= 40 ? 2 : 1;
    return brokenDealBreakers(breed, customer).length ? Math.min(s, 2) : s;
  }

  const pickOne = list => list[Math.floor(Math.random() * list.length)];
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* Pick the three cats for a visitor.
     breeds  the pool (data/breeds.json → breeds)
     avoid   breed ids already shown today, used only if enough cats remain
     Returns { cats: [3 breeds, shuffled], roles: { best, bad, random } (ids) } */
  function pickThree(breeds, customer, avoid = []) {
    let pool = breeds.filter(b => !avoid.includes(b.id));
    if (pool.length < 12) pool = breeds;

    const rated = shuffle(pool)
      .map(b => ({ b, score: score(b, customer), raw: rawScore(b, customer), broken: brokenDealBreakers(b, customer).length }))
      .sort((x, y) => y.score - x.score);          // shuffled first, so equal scores land in random order

    // best: one of the top few (within NEAR_TOP points), so replays vary a little
    const best = pickOne(rated.filter(r => !r.broken && r.score >= rated[0].score - NEAR_TOP).concat(rated[0]));

    // everything else must be clearly worse (the gap shrinks only for odd, hard-to-meet visitors)
    let others = [];
    for (const gap of [CLEAR_GAP, 4, 1, 0]) {
      others = rated.filter(r => r !== best && r.score <= best.score - gap);
      if (others.length >= 2) break;
    }

    // bad: breaks a deal-breaker but otherwise looks like a good fit
    let bad;
    const breakers = others.filter(r => r.broken).sort((x, y) => y.raw - x.raw);
    if (breakers.length) bad = pickOne(breakers.slice(0, 4));
    else bad = pickOne(others.slice(Math.floor(others.length * 2 / 3)));

    // random: from the middle, keeps every deal-breaker, not the bad one
    const keepers = others.filter(r => r !== bad && !r.broken);
    const middle = keepers.slice(Math.floor(keepers.length / 4), Math.ceil(keepers.length * 3 / 4));
    const random = pickOne(middle.length ? middle : keepers.length ? keepers : others.filter(r => r !== bad));

    return {
      cats: shuffle([best.b, bad.b, random.b]),
      roles: { best: best.b.id, bad: bad.b.id, random: random.b.id }
    };
  }

  return { score, rawScore, brokenDealBreakers, breakdown, happiness, stars, pickThree, DEAL_BREAKER_CAP, CLEAR_GAP };
})();

if (typeof window !== 'undefined') window.Match = Match;
if (typeof module !== 'undefined') module.exports = Match;
