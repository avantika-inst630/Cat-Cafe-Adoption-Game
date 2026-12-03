/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · tools/test-match.mjs
   Checks the matching engine without opening the game:
     node tools/test-match.mjs
   Runs the five real visitors 200 times each, plus 1000 made-up visitors,
   and checks that
     · the best cat always scores clearly highest and keeps every deal-breaker
     · the bad cat breaks a deal-breaker (whenever some breed does)
     · the random cat keeps every deal-breaker
     · the three cats are never the same breed
   ────────────────────────────────────────────────────────────── */

import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Match = require(path.join(ROOT, 'match.js'));
const { breeds } = JSON.parse(await readFile(path.join(ROOT, 'data', 'breeds.json'), 'utf8'));
const CUSTOMERS = new Function(await readFile(path.join(ROOT, 'customers.js'), 'utf8') + '\nreturn CUSTOMERS;')();

// A made-up visitor wants 2–4 traits of some real breed, so they can always be satisfied.
const rnd = n => Math.floor(Math.random() * n);
function madeUpCustomer(i) {
  const ideal = breeds[rnd(breeds.length)];
  const traits = Object.keys(ideal.ratings).sort(() => Math.random() - 0.5).slice(0, 2 + rnd(3));
  return {
    id: 'sim' + i,
    needs: traits.map((trait, k) => ({ trait, target: ideal.ratings[trait], weight: 1 + rnd(3), dealBreaker: k < rnd(3) }))
  };
}

let problems = 0;
const fail = (c, msg) => { problems++; if (problems < 20) console.log(`✗ ${c.id}: ${msg}`); };

function check(c) {
  const { cats, roles } = Match.pickThree(breeds, c);
  const byId = Object.fromEntries(cats.map(b => [b.id, b]));
  const [best, bad, random] = [byId[roles.best], byId[roles.bad], byId[roles.random]];
  if (new Set(cats.map(b => b.id)).size !== 3) return fail(c, 'repeated breed');
  const s = b => Match.score(b, c);
  const sim = c.id.startsWith('sim');        // made-up visitors can be too easy to leave a clear gap
  if (!sim && (s(best) < s(bad) + Match.CLEAR_GAP || s(best) < s(random) + Match.CLEAR_GAP)) fail(c, `best ${s(best)} not clear of bad ${s(bad)} / random ${s(random)}`);
  if (s(best) <= s(bad) || s(best) <= s(random)) fail(c, `best ${s(best)} is not the top score`);
  if (Match.brokenDealBreakers(best, c).length) fail(c, `best cat ${best.id} breaks a deal-breaker`);
  // (a made-up deal-breaker can be one that no breed breaks, or almost every breed breaks)
  const breakers = breeds.filter(b => Match.brokenDealBreakers(b, c).length).length;
  if (breakers && !Match.brokenDealBreakers(bad, c).length) fail(c, `bad cat ${bad.id} keeps every deal-breaker`);
  if (breeds.length - breakers > 6 && Match.brokenDealBreakers(random, c).length) fail(c, `random cat ${random.id} breaks a deal-breaker`);
  return { best: s(best), bad: s(bad), random: s(random), bestStars: Match.stars(best, c), badStars: Match.stars(bad, c), roles };
}

console.log(`${breeds.length} breeds in data/breeds.json\n`);
for (const c of CUSTOMERS) {
  const runs = Array.from({ length: 200 }, () => check(c)).filter(Boolean);
  const avg = k => Math.round(runs.reduce((t, r) => t + r[k], 0) / runs.length);
  const bestIds = new Set(runs.map(r => r.roles.best));
  console.log(`${c.name.padEnd(8)} best ${avg('best')} (${avg('bestStars')}★, ${bestIds.size} different breeds)  random ${avg('random')}  bad ${avg('bad')} (${avg('badStars')}★)`);
}
for (let i = 0; i < 1000; i++) check(madeUpCustomer(i));

console.log(problems ? `\n${problems} problem(s)` : '\nAll checks passed.');
process.exit(problems ? 1 : 0);
