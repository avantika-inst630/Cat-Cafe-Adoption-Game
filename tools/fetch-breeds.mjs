/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · tools/fetch-breeds.mjs
   Builds data/breeds.json, the game's static copy of TheCatAPI breeds.
   The game never calls the API itself, so no key ever reaches the browser.

   Run it from the repo folder with Node 18 or newer:

     CAT_API_KEY=your-key node tools/fetch-breeds.mjs        (macOS / Linux)
     $env:CAT_API_KEY="your-key"; node tools/fetch-breeds.mjs (Windows PowerShell)

   or curate a breeds list you already saved from the API:

     node tools/fetch-breeds.mjs path/to/raw-breeds.json

   The key is read from the environment only. Never paste it into a file
   that gets committed.

   CURATION
   Keeps only breeds that have all ten 1–5 ratings and a hand-drawn coat in
   breed-colors.js, and only the fields the game uses. Each breed also gets
   a `radar` with the 6 chart axes, all scaled so that higher reads as
   "more of a good thing" for the player:
     affection, energy, kids, dogs, tidy (6 − shedding), quiet (6 − vocalisation)
   ────────────────────────────────────────────────────────────── */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'breeds.json');

const RATINGS = [
  'affection_level', 'energy_level', 'child_friendly', 'dog_friendly', 'shedding_level',
  'vocalisation', 'social_needs', 'stranger_friendly', 'intelligence', 'grooming'
];

async function loadRaw() {
  const file = process.argv[2];
  if (file) return JSON.parse(await readFile(file, 'utf8'));

  const key = process.env.CAT_API_KEY;
  if (!key) {
    console.error('Set CAT_API_KEY first, or pass a saved breeds JSON file. See the top of this file.');
    process.exit(1);
  }
  const res = await fetch('https://api.thecatapi.com/v1/breeds', { headers: { 'x-api-key': key } });
  if (!res.ok) throw new Error(`TheCatAPI answered ${res.status} ${res.statusText}`);
  return res.json();
}

// breed-colors.js is a plain browser script; read its ids without running it.
async function coatIds() {
  const src = await readFile(path.join(ROOT, 'breed-colors.js'), 'utf8');
  return new Set([...src.matchAll(/^\s{2}([a-z]{4}):\s*\{/gm)].map(m => m[1]));
}

const firstSentence = s => (s || '').trim().split(/(?<=[.!?])\s+/)[0];

const raw = await loadRaw();
const coats = await coatIds();
const dropped = [];

const breeds = raw.filter(b => {
  const missing = RATINGS.filter(k => !Number.isInteger(b[k]) || b[k] < 1 || b[k] > 5);
  if (missing.length) { dropped.push(`${b.id} (missing ${missing.join(', ')})`); return false; }
  if (coats.size && !coats.has(b.id)) { dropped.push(`${b.id} (no coat in breed-colors.js)`); return false; }
  return true;
}).map(b => ({
  id: b.id,
  name: b.name,
  origin: b.origin,
  temperament: b.temperament.split(',').map(s => s.trim()).filter(Boolean),
  fact: firstSentence(b.description),
  image: b.reference_image_id || null,
  ratings: Object.fromEntries(RATINGS.map(k => [k, b[k]])),
  radar: {
    affection: b.affection_level,
    energy: b.energy_level,
    kids: b.child_friendly,
    dogs: b.dog_friendly,
    tidy: 6 - b.shedding_level,
    quiet: 6 - b.vocalisation
  }
})).sort((a, b) => a.name.localeCompare(b.name));

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({
  source: 'https://api.thecatapi.com/v1/breeds',
  built: new Date().toISOString().slice(0, 10),
  radarAxes: ['affection', 'energy', 'kids', 'dogs', 'tidy', 'quiet'],
  breeds
}, null, 1) + '\n');

console.log(`Wrote ${breeds.length} breeds to data/breeds.json`);
if (dropped.length) console.log('Dropped:\n  ' + dropped.join('\n  '));
