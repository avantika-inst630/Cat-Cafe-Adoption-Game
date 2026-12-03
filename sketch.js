/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · sketch.js
   The café scene, drawn live with p5.js (global mode): the front door,
   the cats' food bowls and litter box, the visitors walking in, and
   (later, while choosing) the three cats.
   story.js drives it through window.scene (see the bottom of this file).

   p5 in one breath:
     setup()  runs once   → make the canvas, create the cats, paper grain
     draw()   runs every frame → repaint the whole picture

   The "drawn by hand" look comes from three tricks:
     1. every shape is a list of points that get nudged by a smooth wobble
     2. the colour wash is drawn a hair off the ink outline
     3. a faint second pencil pass sits behind the ink
   The lines are wobbly in shape but stand still (no "boiling").

   Each cat is the same loaf-shaped illustration, recoloured from
   BREED_COATS in breed-colors.js. Handy URLs while tweaking colours:
     ?breeds=siam,beng,bomb   pick the three cats on the counter
     ?gallery                 show every breed at once
   ────────────────────────────────────────────────────────────── */

const FIXED = new URLSearchParams(location.search).has('fixed');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const M = REDUCED ? 0 : 1;                       // motion multiplier (sign flip, hover, hearts)
const IDLE = 0;                                  // idle motion (clouds, rain, steam, sway); set to M to bring it back
const PARAMS = new URLSearchParams(location.search);
const GALLERY = PARAMS.has('gallery');
const CAT_NAMES = ['Mochi', 'Biscuit', 'Soot', 'Pudding', 'Miso', 'Tofu', 'Clover', 'Bean', 'Noodle', 'Pebble'];

const INK = '#4A2F29';
const C = {
  paper: '#F6E4C8', wall: '#F8DFC3', motif: '#E8C39A', floor: '#F0D3A9',
  wood: '#C98F6B', sage: '#A9C4A1', sageDeep: '#8DB387', sageDark: '#97B58F',
  rose: '#E8A39B', teal: '#CFE6E3', tealDeep: '#9CC3C0', mustard: '#F2C14E',
  sand: '#F4D9B8', cream: '#FFF9F1', terracotta: '#E7A66B'
};

// The scene is designed on a 1280×800 "virtual" page and scaled to fit.
// (0,0) in scene units is the middle of the door where it meets the floor.
let S = 1, cx = 0, floorY = 0;

let boilT = 0, shapeId = 0;     // wobble state
let grain;                      // paper-grain image, built once per window size
let cats = [], hearts = [], drops = [];
let catsVisible = false;        // the three cats on offer stay out of sight until it is time to choose
let catsPickable = false;       // clicking a cat picks it (only while choosing)
let hideoutsVisible = true;     // ...but three cats are (badly) hiding around the café
// The hiding cat behind the books. (The litter-box cat and the curtain cat are just ears and tails.)
const HIDERS = {
  books:  { coat: coatFor('jbob'), x: 0, y: 0, size: 0.72, hover: 0, bounce: 0, happyUntil: 0, showTag: false }
};
const TAIL_COAT = { fur: '#E8A15A', mark: '#B86B35' };   // the ginger tabby behind the curtain
let visitor = null;             // the customer currently in the café (see "visitors" below)
let talking = false;            // the visitor's mouth moves while their line types out
const door = { from: 0, to: 0, t0: 0, dur: 1 };   // 0 = shut, 1 = swung open
let canvasEl;
const pointer = { x: -999, y: -999, lx: -999, ly: -999, overUI: false };

// The OPEN/CLOSED sign
const sign = { state: 'closed', flipStart: 0, flipEnd: 0, openAmt: 0, announced: false };
const FLIP_MS = REDUCED ? 1 : 1300;

/* ───────────── setup / resize ───────────── */
function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  canvasEl = cnv.elt;

  // Put the canvas inside <div id="stage"> so the CSS can pin it behind the UI.
  if (FIXED) cnv.parent('stage');

  frameRate(30);
  if (GALLERY) document.querySelectorAll('.overlay, .hud').forEach(el => { el.hidden = true; el.style.display = 'none'; });
  buildGrain();

  // Three random breeds to start with (or the ones named in ?breeds=…).
  // story.js swaps in the matching engine's picks with setCatBreeds() when it is time to choose.
  const asked = (PARAMS.get('breeds') || '').split(',').map(s => s.trim()).filter(Boolean);
  setCatBreeds(asked.length ? asked : shuffleIds(BREED_IDS.slice()).slice(0, 3));

  for (let i = 0; i < 40; i++) drops.push({ x: random(), y: random(), v: random(0.6, 1.2) });

  watchPointer();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  buildGrain();
}

// Paper grain: a transparent layer of tiny brown speckles, drawn over everything.
function buildGrain() {
  if (grain) { try { grain.remove(); } catch (e) { /* p5 can throw here on resize; safe to ignore */ } }
  grain = createGraphics(width, height);
  grain.pixelDensity(1);
  grain.loadPixels();
  for (let i = 0; i < grain.pixels.length; i += 4) {
    const on = Math.random() < 0.2;
    grain.pixels[i] = 92; grain.pixels[i + 1] = 61; grain.pixels[i + 2] = 41;
    grain.pixels[i + 3] = on ? 8 + Math.random() * 28 : 0;
  }
  grain.updatePixels();
}

/* ───────────── draw ───────────── */
function draw() {
  const t = millis() / 1000;
  shapeId = 0;                                              // keeps each shape's wobble stable between frames
  boilT = 0;                                                // static lines (no boil)

  if (GALLERY) return drawGallery();

  layout();
  updateSign();
  updateCats();

  background(C.paper);
  drawWallAndFloor();

  push();
  translate(cx, floorY);
  scale(S);
  drawWindow(t);
  drawShelf(t);
  drawDoor(t);
  drawLightSpill();
  drawMat();
  drawFeeder();
  drawLitterBox();
  if (visitor && !visitor.behindDoor) drawVisitor();
  if (catsVisible) cats.forEach(c => drawCat(c, t));
  drawHearts();
  pop();

  drawPaperFinish();
}

function layout() {
  S = constrain(min(height / 800, max(width / 1280, 0.55)), 0.5, 1.5);
  cx = width / 2;
  floorY = height * 0.6;

  const spread = min(300, width / S / 2 - 90);
  cats.forEach(c => { c.x = c.slot * spread; c.size = width < 600 ? 0.85 : 1; });
  anchorNotepad();
}

// Pin the notepad just to the right of where the visitor's head is when they stand at the counter.
// (style.css reads --note-x / --note-y; on phones it falls back to the top-right corner.)
let noteAnchor = '';
function anchorNotepad() {
  const x = Math.round(cx + 150 * S), y = Math.round(max(84, floorY - 350 * S));
  if (x + ',' + y === noteAnchor) return;
  noteAnchor = x + ',' + y;
  document.documentElement.style.setProperty('--note-x', x + 'px');
  document.documentElement.style.setProperty('--note-y', y + 'px');
}

/* ───────────── hand-drawn toolkit ───────────── */

// A smooth, cheap "wobble": gently shifts a point depending on where it is.
function wobble(x, y, seed, amp) {
  const a = seed + boilT;
  const dx = sin(x * 0.031 + y * 0.017 + a) + 0.5 * sin(x * 0.071 - y * 0.053 + a * 1.7);
  const dy = cos(x * 0.023 - y * 0.037 + a * 1.3) + 0.5 * cos(x * 0.059 + y * 0.061 + a * 0.8);
  return [dx * amp * 0.65, dy * amp * 0.65];
}

/* ink(path, fillColour, options)
   path        list of [x, y] points
   fillColour  watercolour wash (null = no fill)
   options     line:false (wash only) · open:true (a line, not a closed shape)
               w (ink width) · amp (wobble) · col (ink colour) · inkAlpha */
function ink(path, fillCol, o = {}) {
  const seed = (shapeId++ % 997) * 0.37;
  const amp = o.amp ?? 1.8;
  const w = o.w ?? 2.6;
  const alpha = o.inkAlpha ?? 255;
  const shift = (pts, s, a) => pts.map(([x, y]) => { const [dx, dy] = wobble(x, y, s, a); return [x + dx, y + dy]; });
  const pts = shift(path, seed, amp);

  // 1. colour wash, sitting slightly off the outline
  if (fillCol && !o.open) {
    noStroke();
    fill(fillCol);
    beginShape();
    pts.forEach(([x, y]) => vertex(x + 1.6, y + 1.2));
    endShape(CLOSE);
  }
  if (o.line === false) return;

  // 2. faint second pencil pass behind the ink
  const inkCol = color(o.col || INK);
  const pts2 = shift(path, seed + 5, amp * 1.25);
  noFill();
  strokeJoin(ROUND); strokeCap(ROUND);
  inkCol.setAlpha(alpha * 0.3);
  stroke(inkCol);
  strokeWeight(w);
  push(); translate(1.7, 1.3);
  beginShape(); pts2.forEach(([x, y]) => vertex(x, y)); endShape(o.open ? undefined : CLOSE);
  pop();

  // 3. the ink line
  inkCol.setAlpha(alpha);
  stroke(inkCol);
  strokeWeight(w);
  beginShape(); pts.forEach(([x, y]) => vertex(x, y)); endShape(o.open ? undefined : CLOSE);
  noStroke();
}

// Path builders (they only make lists of points; ink() draws them)
function subdivide(pts, seg, closed) {
  const out = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const k = max(1, ceil(dist(a[0], a[1], b[0], b[1]) / seg));
    for (let j = 0; j < k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
function polyPath(pts, seg = 14) { return subdivide(pts, seg, true); }
function linePath(pts, seg = 16) { return subdivide(pts, seg, false); }

function ellipsePath(x, y, w, h, n = 28, rot = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (TWO_PI * i) / n;
    const px = cos(a) * w / 2, py = sin(a) * h / 2;
    pts.push([x + px * cos(rot) - py * sin(rot), y + px * sin(rot) + py * cos(rot)]);
  }
  return pts;
}

function rrectPath(x, y, w, h, r = 10) {
  r = min(r, w / 2, h / 2);
  const pts = [];
  const corner = (ccx, ccy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + (HALF_PI * i) / 4; pts.push([ccx + cos(a) * r, ccy + sin(a) * r]); } };
  corner(x + w - r, y + r, -HALF_PI);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, HALF_PI);
  corner(x + r, y + r, PI);
  return subdivide(pts, 14, true);
}

// An arch: bottom-centre (x, y), width w, straight sides h tall, then a round top.
function archPath(x, y, w, h) {
  const r = w / 2, pts = [[x - r, y], [x - r, y - h]];
  for (let i = 1; i < 14; i++) { const a = PI + (PI * i) / 14; pts.push([x + cos(a) * r, y - h + sin(a) * r]); }
  pts.push([x + r, y - h], [x + r, y]);
  return subdivide(pts, 16, true);
}

function bez(p0, c1, c2, p3, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([bezierPoint(p0[0], c1[0], c2[0], p3[0], t), bezierPoint(p0[1], c1[1], c2[1], p3[1], t)]);
  }
  return out;
}

// Limit drawing to a path (used to keep clouds and rain inside the glass)
function clipTo(path) {
  const ctx = drawingContext;
  ctx.beginPath();
  path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
}

/* ───────────── wall, floor, paper ───────────── */
function drawWallAndFloor() {
  noStroke();
  fill(C.wall);
  rect(-20, -20, width + 40, floorY + 20);

  // soft watercolour blotches: warm light by the window, rose wash in the corner
  fill(255, 233, 168, 70);  ellipse(cx - 400 * S, floorY - 200 * S, 540 * S, 500 * S);
  fill(244, 201, 181, 90);  ellipse(cx + 440 * S, floorY - 400 * S, 500 * S, 250 * S);

  // little wallpaper doodles
  stroke(C.motif);
  strokeWeight(2.2 * S);
  noFill();
  const step = 96 * S;
  let row = 0;
  for (let y = 26 * S; y < floorY - 20 * S; y += step, row++) {
    for (let x = (row % 2 ? 72 : 24) * S; x < width; x += 2 * step) {
      circle(x, y, 8 * S);
      line(x, y - 10 * S, x, y - 14 * S); line(x, y + 10 * S, x, y + 14 * S);
      line(x - 10 * S, y, x - 14 * S, y); line(x + 10 * S, y, x + 14 * S, y);
    }
  }
  noStroke();

  // floor
  fill(C.floor);
  rect(-20, floorY, width + 40, height - floorY + 20);
  ink(linePath([[-20, floorY], [width + 20, floorY]], 30), null, { open: true, w: 3, inkAlpha: 110 });
  const rows = 4, rh = (height - floorY) / rows;
  for (let r = 1; r < rows; r++) {
    ink(linePath([[-20, floorY + r * rh], [width + 20, floorY + r * rh]], 30), null, { open: true, w: 1.8, inkAlpha: 50 });
  }
}

function drawPaperFinish() {
  image(grain, 0, 0, width, height);
  const ctx = drawingContext;
  ctx.save();
  const g = ctx.createRadialGradient(width / 2, height * 0.48, min(width, height) * 0.4, width / 2, height * 0.48, max(width, height) * 0.75);
  g.addColorStop(0, 'rgba(138, 90, 60, 0)');
  g.addColorStop(1, 'rgba(138, 90, 60, 0.24)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/* ───────────── window (left) ───────────── */
function drawWindow(t) {
  const wx = -400, base = -62, w = 230, h = 170;
  const glass = archPath(wx, base, w, h);

  ink(archPath(wx, base + 10, w + 28, h + 8), C.wood);          // wooden frame
  ink(glass, C.teal);

  push();                                                       // clouds drift inside the glass
  clipTo(glass);
  noStroke();
  fill(255, 255, 255, 190);
  const drift = (t * 6 * IDLE) % 300;
  [[-60, -300], [60, -240]].forEach(([ox, oy], i) => {
    const x = wx + ox + ((drift + i * 140) % 300) - 150;
    ellipse(x, oy, 90, 32); ellipse(x + 24, oy - 14, 56, 34); ellipse(x - 26, oy - 6, 50, 26);
  });
  pop();

  ink([[wx, base], [wx, base - h - w / 2]], null, { open: true, w: 3 });                 // cross bars
  ink([[wx - w / 2, base - 110], [wx + w / 2, base - 110]], null, { open: true, w: 3 });

  if (hideoutsVisible) drawCurtainTail(wx);

  // curtains (left mirrors right), hanging from a rod above the window
  [-1, 1].forEach(s => {
    const pts = [
      [wx + s * 150, -368],
      ...bez([wx + s * 124, -368], [wx + s * 108, -326], [wx + s * 96, -258], [wx + s * 104, -178]),
      ...bez([wx + s * 104, -178], [wx + s * 108, -138], [wx + s * 88, -84], [wx + s * 82, -36]),
      [wx + s * 148, -36]
    ];
    ink(polyPath(pts, 12), C.rose);
    ink(ellipsePath(wx + s * 101, -172, 26, 15, 14), C.sand, { w: 2 });                     // tie-back
  });
  ink(rrectPath(wx - 176, -378, 352, 12, 6), C.wood, { w: 2.4 });                           // curtain rod
  [-1, 1].forEach(s => ink(ellipsePath(wx + s * 182, -372, 18, 18, 12), C.mustard, { w: 2.2 }));   // finials
  [-136, -116, -96, 96, 116, 136].forEach(dx => ink(ellipsePath(wx + dx, -366, 12, 12, 10), null, { w: 2, amp: 0.3 }));  // rings

  // sill and a little plant
  ink(rrectPath(wx - 142, base + 2, 284, 24, 8), C.wood);
  ink(polyPath([[wx - 64, base + 2], [wx - 52, base - 32], [wx - 20, base - 32], [wx - 8, base + 2]]), C.terracotta, { w: 2.2 });
  const sway = sin(t * 1.2) * 0.05 * IDLE;
  [[-0.5, 0], [0.4, 0], [0, -6]].forEach(([r, dy], i) => {
    ink(ellipsePath(wx - 36 + r * 20, base - 56 + dy, 18, 46, 16, r + sway), i === 2 ? C.sageDeep : C.sage, { w: 2.2 });
  });
}

// A ginger tabby tail curling out from behind the left curtain.
function drawCurtainTail(wx) {
  const pts = [...bez([wx - 118, -70], [wx - 150, -78], [wx - 186, -96], [wx - 178, -132], 14),
               ...bez([wx - 178, -132], [wx - 172, -156], [wx - 150, -150], [wx - 156, -136], 8).slice(1)];
  drawTail(pts, TAIL_COAT.fur);
  // stripes across the tail
  [2, 5, 8, 11, 16].forEach(i => {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const nx = -(by - ay), ny = bx - ax, l = Math.hypot(nx, ny) || 1;
    ink([[ax - nx / l * 7, ay - ny / l * 7], [ax + nx / l * 7, ay + ny / l * 7]], null, { open: true, w: 3, col: TAIL_COAT.mark, amp: 0.3 });
  });
}

/* ───────────── shelf (right) ───────────── */
function drawShelf(t) {
  const x0 = 330, y1 = -320, y2 = -190;

  ink(rrectPath(x0, y1, 240, 16, 6), C.wood);                               // top board
  ink(polyPath([[x0 + 20, y1 + 16], [x0 + 20, y1 + 40], [x0 + 44, y1 + 16]]), C.wood, { w: 2 });
  ink(polyPath([[x0 + 220, y1 + 16], [x0 + 220, y1 + 40], [x0 + 196, y1 + 16]]), C.wood, { w: 2 });

  // plant + pot: the leaves are drawn first and dip into the pot, so the rim hides their bases
  ink(ellipsePath(x0 + 40, y1 - 62, 18, 50, 16, -0.45), C.sage, { w: 2.2 });
  ink(ellipsePath(x0 + 64, y1 - 62, 18, 50, 16, 0.45), C.sageDeep, { w: 2.2 });
  ink(ellipsePath(x0 + 52, y1 - 70, 18, 56, 16, 0), C.sage, { w: 2.2 });
  ink(polyPath([[x0 + 24, y1], [x0 + 32, y1 - 42], [x0 + 72, y1 - 42], [x0 + 80, y1]]), C.rose, { w: 2.2 });

  // a calico "hiding" behind the books: ears, round sides and tail give it away
  if (hideoutsVisible) {
    const c = HIDERS.books;
    c.x = x0 + 194; c.y = y1;          // shifted right so one eye peeks past the books
    drawCat(c, t);
  }

  // books
  ink(rrectPath(x0 + 128, y1 - 28, 84, 28, 4), C.mustard, { w: 2.2 });
  ink(rrectPath(x0 + 134, y1 - 54, 72, 26, 4), C.rose, { w: 2.2 });
  ink(rrectPath(x0 + 130, y1 - 78, 76, 24, 4), C.tealDeep, { w: 2.2 });

  // lower shelf with a steaming mug
  ink(rrectPath(x0 + 60, y2, 180, 16, 6), C.wood);
  ink(ellipsePath(x0 + 188, y2 - 26, 22, 26, 14), C.sand, { w: 2.2 });                     // handle
  ink(rrectPath(x0 + 128, y2 - 46, 52, 46, 12), C.tealDeep, { w: 2.4 });                   // mug
  for (let i = 0; i < 2; i++) {
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push([x0 + 144 + i * 20 + sin(t * 2 * IDLE + k * 0.9 + i) * 5, y2 - 54 - k * 7]);
    ink(pts, null, { open: true, w: 2, inkAlpha: 90, amp: 0.6 });
  }
}

/* ───────────── the door and its sign ───────────── */
function drawDoor(t) {
  // soft glow behind the door once it's open
  if (sign.openAmt > 0) {
    push();
    noStroke();
    const g = drawingContext.createRadialGradient(0, -200, 40, 0, -200, 330);
    g.addColorStop(0, `rgba(255, 233, 168, ${0.55 * sign.openAmt})`);
    g.addColorStop(1, 'rgba(255, 233, 168, 0)');
    drawingContext.fillStyle = g;
    drawingContext.fillRect(-340, -540, 680, 680);
    pop();
  }

  ink(archPath(0, 0, 272, 300), C.wood);                  // frame

  // the door swings open on its left hinge: squash it sideways towards x = -112
  const open = doorAmount();
  if (open > 0.001) drawOutside();
  if (visitor && visitor.behindDoor) drawVisitor();
  push();
  translate(-112, 0);
  scale(1 - 0.84 * open, 1);
  translate(112, 0);

  ink(archPath(0, 0, 224, 296), C.sage);                  // door panel

  // glass: dull and rainy at first, warm and golden once the sign says OPEN
  const glass = archPath(0, -178, 142, 92);
  const glassCol = lerpColor(color('#BCD1D6'), color('#FFE9A8'), sign.openAmt);
  ink(glass, glassCol);
  push();
  clipTo(glass);
  stroke(255, 255, 255, 170 * (1 - sign.openAmt));
  strokeWeight(2);
  drops.forEach(d => {
    const f = (d.y + (millis() / 1000) * d.v * 0.6 * IDLE) % 1;
    const px = -70 + d.x * 140 + f * 14, py = -340 + f * 170;
    line(px, py, px - 3, py - 12);
  });
  noStroke();
  fill(255, 250, 220, 160 * sign.openAmt);
  ellipse(0, -270, 100, 100);
  pop();
  ink([[0, -178], [0, -340]], null, { open: true, w: 2.6 });
  ink([[-71, -250], [71, -250]], null, { open: true, w: 2.6 });

  ink(rrectPath(-92, -52, 184, 34, 8), C.sageDark, { w: 2.2 });            // kick plate
  ink(ellipsePath(84, -112, 18, 18, 12), C.mustard, { w: 2.2 });           // door knob

  drawSign(t);
  pop();
}

// What you see through the open door: sky, a hedge, the pavement.
function drawOutside() {
  const hole = archPath(0, 0, 224, 296);
  ink(hole, '#DCEBEA', { w: 2.2 });
  push();
  clipTo(hole);
  noStroke();
  fill(255, 250, 225, 210); ellipse(48, -330, 74, 74);                 // sun
  fill(C.sageDark); ellipse(-70, -80, 120, 60); ellipse(66, -84, 130, 66);  // hedges
  fill('#E9D9C2'); rect(-120, -60, 240, 70);                          // pavement
  stroke(74, 47, 41, 60); strokeWeight(2);
  line(-120, -60, 120, -60); line(-40, -60, -60, 0); line(40, -60, 60, 0);
  pop();
}

function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * pow(x - 1, 3) + c1 * pow(x - 1, 2);
}

function updateSign() {
  const now = millis();
  if (sign.state === 'flipping' && now >= sign.flipEnd) {
    sign.state = 'open';
    if (!sign.announced) { sign.announced = true; window.dispatchEvent(new Event('sign-opened')); }
  }
  if (sign.state === 'open') {
    sign.openAmt = REDUCED ? 1 : constrain((now - sign.flipEnd) / 1500, 0, 1);
  }
}

function drawSign(t) {
  const prog = sign.state === 'closed' ? 0
    : sign.state === 'open' ? 1
    : constrain((millis() - sign.flipStart) / FLIP_MS, 0, 1);

  const theta = PI * easeOutBack(prog);              // 0 = CLOSED facing us, PI = OPEN facing us
  const c = cos(theta);
  const side = c >= 0 ? 'closed' : 'open';
  const flipping = sign.state === 'flipping';
  const swing = (flipping ? sin(prog * PI * 3) * 0.06 : 0) * M;   // only swings while flipping
  const lift = flipping ? -10 * sin(prog * PI) : 0;

  ink(ellipsePath(0, -200, 11, 11, 10), C.mustard, { w: 2 });          // hook

  push();
  translate(0, -200);
  rotate(swing);                                     // the whole sign swings from its hook
  translate(0, 68 + lift);
  scale(max(abs(c), 0.03), 1);                       // squashing sideways = turning around

  ink([[0, -68], [-34, -27]], null, { open: true, w: 2 });
  ink([[0, -68], [34, -27]], null, { open: true, w: 2 });
  ink(rrectPath(-64, -27, 128, 54, 14), side === 'open' ? C.cream : C.sand);

  noStroke();
  fill(side === 'open' ? '#4F7D4B' : '#A5554F');
  textFont('Gaegu');
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  textSize(side === 'open' ? 38 : 32);
  text(side === 'open' ? 'OPEN' : 'CLOSED', 0, 1);
  pop();
}

function drawLightSpill() {
  if (sign.openAmt <= 0) return;
  noStroke();
  fill(255, 233, 168, 80 * sign.openAmt);
  beginShape();
  vertex(-110, 0); vertex(110, 0); vertex(210, 200); vertex(-210, 200);
  endShape(CLOSE);
}

function drawMat() {
  ink(rrectPath(-112, 12, 224, 40, 10), '#F4C9B5');
  push();
  drawingContext.setLineDash([6, 7]);
  noFill(); stroke(74, 47, 41, 110); strokeWeight(2);
  rect(-98, 21, 196, 22, 8);
  drawingContext.setLineDash([]);
  pop();
}

/* ───────────── the cats ───────────── */
function updateCats() {
  cats.forEach(c => {
    const near = catsVisible && !pointer.overUI && dist(pointer.lx, pointer.ly, c.x, c.y - 72) < 72 * c.size;
    c.isNear = near;
    c.hover += ((near ? 1 : 0) - c.hover) * 0.2;
    c.bounce *= 0.92;
  });
}

function arcPath(x, y, r, a0, a1, n = 8) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([x + cos(a) * r, y + sin(a) * r]); }
  return pts;
}

// Spots, stripes and patches sit at fixed spots on the loaf so every cat of a breed looks the same.
const SPOTS = [[-46, -92, 14, 10], [-22, -102, 11, 8], [24, -100, 12, 9], [48, -88, 14, 10],
               [-62, -62, 12, 9], [62, -60, 12, 9], [-50, -36, 13, 9], [52, -34, 13, 9], [-30, -78, 9, 7], [32, -76, 9, 7]];

function drawCat(c, t) {
  const coat = c.coat;
  const now = millis() / 1000;
  const happy = c.hover > 0.5 || now < c.happyUntil;
  const hop = 14 * c.bounce * abs(sin(t * 16)) * M;
  const k = c.size * (1 + 0.04 * c.hover);
  const pointed = coat.pattern === 'pointed';
  const faceInk = coat.dark ? C.cream : INK;                        // mouth / whisker colour
  const earIn = coat.earIn || '#F2B8B0';
  const markAlpha = col => { const m = color(col); m.setAlpha(225); return m; };

  push();
  translate(c.x, c.y - hop);
  scale(k);

  noStroke(); fill(107, 74, 62, 36);
  ellipse(0, 4, 150, 16);                                           // shadow

  // tail (pointed and van cats have a coloured tail)
  const tailCol = coat.tail || (pointed ? coat.mark : coat.fur);
  ink(ellipsePath(84, -40, 30, 70, 16, 0.35), tailCol);
  if (coat.pattern === 'tabby') {
    [[78, -64, 92, -60], [80, -46, 96, -42], [80, -28, 94, -24]].forEach(([a, b, d, e]) =>
      ink([[a, b], [d, e]], null, { open: true, w: 3, col: coat.mark, amp: 0.4 }));
  }

  // ears: perk up on hover; folds sit low, big ears stand tall
  const perk = c.hover * 6;
  const earCol = pointed || coat.pattern === 'van' ? coat.mark : coat.fur;
  [-1, 1].forEach(s => {
    if (coat.ears === 'fold') {
      ink(polyPath([[s * 70, -96], [s * 58, -124 - perk], [s * 30, -112]], 12), earCol, { amp: 1.1 });
      ink(polyPath([[s * 60, -122 - perk], [s * 44, -110], [s * 60, -106]], 10), earCol, { w: 2, amp: 0.6 });
      return;
    }
    const tall = coat.ears === 'big' ? 14 : 0;
    const tipX = coat.ears === 'curl' ? s * 72 : s * 62;
    ink(polyPath([[s * 74, -92], [tipX, -150 - tall - perk], [s * 22, -110]], 12), earCol, { amp: 1.1 });
    ink(polyPath([[s * 62, -104], [tipX - s * 4, -134 - tall - perk], [s * 40, -112]], 12), earIn, { line: false });
    if (coat.ears === 'curl') ink(arcPath(tipX + s * 4, -148 - tall - perk, 6, s > 0 ? PI : 0, s > 0 ? TWO_PI : PI, 6), null, { open: true, w: 2.4, amp: 0.4 });
  });

  ink(ellipsePath(0, -58, 160, 118, 34), coat.fur);                 // body (the head is part of it)

  // markings
  switch (coat.pattern) {
    case 'patched':
      ink(ellipsePath(-38, -88, 56, 40, 18, -0.3), markAlpha(coat.mark), { line: false });
      ink(ellipsePath(52, -50, 38, 30, 14), markAlpha(coat.mark2 || coat.mark), { line: false });
      if (coat.mark2) ink(ellipsePath(30, -98, 30, 22, 12, 0.4), markAlpha(coat.mark2), { line: false });
      break;
    case 'tortie':
      [[-40, -90, 50, 34, -0.3], [44, -92, 40, 30, 0.4], [-56, -50, 34, 40, 0.2], [56, -48, 36, 30, 0]].forEach(([x, y, w, h, r]) =>
        ink(ellipsePath(x, y, w, h, 16, r), markAlpha(coat.mark), { line: false }));
      [[-12, -104, 30, 18, 0.2], [26, -64, 26, 20, 0], [-36, -66, 22, 16, 0.5]].forEach(([x, y, w, h, r]) =>
        ink(ellipsePath(x, y, w, h, 14, r), markAlpha(coat.mark2), { line: false }));
      break;
    case 'van':                                                     // colour only on top of the head
      ink(ellipsePath(-30, -104, 44, 22, 16, -0.2), markAlpha(coat.mark), { line: false });
      ink(ellipsePath(30, -104, 44, 22, 16, 0.2), markAlpha(coat.mark), { line: false });
      break;
    case 'spotted':
      SPOTS.forEach(([x, y, w, h]) => ink(ellipsePath(x, y, w, h, 10), markAlpha(coat.mark), { line: false }));
      break;
  }

  ink(ellipsePath(0, -30, 100, 54, 22), coat.light, { line: false }); // belly

  if (pointed) {                                                    // soft dark mask over the face
    const mask = color(coat.mark); mask.setAlpha(150);
    ink(ellipsePath(0, -64, 104, 50, 22), mask, { line: false });
    mask.setAlpha(200);
    ink(ellipsePath(0, -58, 46, 26, 16), mask, { line: false });
  }

  if (coat.pattern === 'tabby' || coat.pattern === 'spotted') {    // forehead "M"
    [[0, -116, 0, -102], [-14, -114, -12, -102], [14, -114, 12, -102]].forEach(([a, b, d, e]) =>
      ink([[a, b], [d, e]], null, { open: true, w: 3, col: coat.mark, amp: 0.4 }));
  }
  if (coat.pattern === 'tabby') {                                   // cheek stripes
    [[-74, -70, -60, -66], [-74, -56, -60, -54], [74, -70, 60, -66], [74, -56, 60, -54]].forEach(([a, b, d, e]) =>
      ink([[a, b], [d, e]], null, { open: true, w: 3, col: coat.mark, amp: 0.4 }));
  }
  if (coat.pattern === 'hairless') {                                // little forehead wrinkles
    [-108, -100].forEach((y, i) =>
      ink(arcPath(0, y + 30, 30 - i * 6, PI * 1.25, PI * 1.75, 8), null, { open: true, w: 2, col: coat.mark, amp: 0.3 }));
  }

  const pawCol = pointed && !coat.mitts ? coat.mark : coat.light;
  [-1, 1].forEach(s => {                                            // paws
    ink(ellipsePath(s * 30, -9, 38, 22, 14), pawCol);
    ink([[s * 30 - 5, -13], [s * 30 - 5, -4]], null, { open: true, w: 1.6, inkAlpha: 150, amp: 0.3 });
    ink([[s * 30 + 5, -13], [s * 30 + 5, -4]], null, { open: true, w: 1.6, inkAlpha: 150, amp: 0.3 });
  });

  // eyes: happy ^ ^ when hovered, otherwise still dots (or coloured eyes for some breeds)
  [-1, 1].forEach(s => {
    const ex = s * 36, ey = -72;
    if (happy) ink(arcPath(ex, ey + 4, 7, PI, TWO_PI), null, { open: true, w: 3, amp: 0.3, col: pointed ? C.cream : faceInk });
    else if (coat.eye) {
      noStroke();
      fill(INK); ellipse(ex, ey, 14, 16);
      fill(coat.eye); ellipse(ex, ey, 11, 13);
      fill(INK); ellipse(ex, ey + 0.5, 5, 9);
      fill(255); ellipse(ex + 2, ey - 3, 3.4, 3.4);
    } else {
      noStroke(); fill(INK); ellipse(ex, ey, 9, 12);
      fill(255); ellipse(ex + 1.6, ey - 3, 3.4, 3.4);
    }
  });

  noStroke(); fill(240, 140, 140, coat.dark ? 70 : 110);
  ellipse(-56, -58, 22, 12); ellipse(56, -58, 22, 12);              // blush
  const mouthInk = pointed || coat.dark ? C.cream : INK;
  ink(polyPath([[-5, -63], [5, -63], [0, -56]], 6), '#E58F94', { w: 1.6, amp: 0.3, col: mouthInk });   // nose
  ink(linePath([[0, -56], [0, -51]], 6), null, { open: true, w: 1.8, amp: 0.2, col: mouthInk });
  ink(arcPath(-5, -51, 5, 0, PI, 6), null, { open: true, w: 1.8, amp: 0.2, col: mouthInk });
  ink(arcPath(5, -51, 5, 0, PI, 6), null, { open: true, w: 1.8, amp: 0.2, col: mouthInk });
  [-1, 1].forEach(s => {                                            // whiskers
    ink([[s * 62, -63], [s * 94, -69]], null, { open: true, w: 1.6, inkAlpha: 150, amp: 0.6, col: faceInk });
    ink([[s * 62, -56], [s * 94, -54]], null, { open: true, w: 1.6, inkAlpha: 150, amp: 0.6, col: faceInk });
  });

  pop();

  if (c.showTag !== false) drawBreedTag(c);
}

// A little paper tag under each cat with its breed name.
function drawBreedTag(c) {
  push();
  translate(c.x, c.y);
  scale(c.size);
  textFont('Patrick Hand');
  textStyle(NORMAL);
  textSize(19);
  const w = textWidth(c.coat.name) + 26;
  ink(rrectPath(-w / 2, 16, w, 30, 10), C.cream, { w: 2 });
  noStroke(); fill(INK);
  textAlign(CENTER, CENTER);
  text(c.coat.name, 0, 31);
  pop();
}

// Swap the cats on the counter, e.g. setCatBreeds(['siam', 'beng', 'bomb'], ['Mochi', 'Bean', 'Soot']).
function setCatBreeds(ids, names = CAT_NAMES) {
  cats = ids.slice(0, 3).map((id, i) => ({
    breed: id, coat: coatFor(id), name: names[i % names.length],
    slot: i - 1, x: 0, y: 100, size: 1, hover: 0, bounce: 0, happyUntil: 0
  }));
}
window.setCatBreeds = setCatBreeds;

// ?gallery: every breed in a grid, for checking the colours side by side.
function drawGallery() {
  background(C.paper);
  const cols = max(2, floor(width / 190)), cell = width / cols, ch = 190;
  const rows = ceil(BREED_IDS.length / cols);
  if (height !== rows * ch + 20) resizeCanvas(width, rows * ch + 20);
  BREED_IDS.forEach((id, i) => {
    const c = { coat: BREED_COATS[id], x: 0, y: 0, size: 1, hover: 0, bounce: 0, happyUntil: 0 };
    push();
    translate((i % cols + 0.5) * cell, floor(i / cols) * ch + 140);
    scale(0.8);
    drawCat(c, 0);
    pop();
  });
}

function shuffleIds(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ───────────── the cats' corner: food, water, litter ─────────────
   Signs of cats without a cat in sight. */
function drawFeeder() {
  const x = -330, y = 40;
  ink(rrectPath(x - 92, y - 6, 184, 40, 16), C.rose, { w: 2.2 });             // placemat
  ink(ellipsePath(x + 66, y + 16, 22, 10, 10), null, { w: 1.6, inkAlpha: 120, amp: 0.3 });   // fish doodle
  ink(polyPath([[x + 76, y + 16], [x + 85, y + 10], [x + 85, y + 22]], 6), null, { w: 1.6, inkAlpha: 120, amp: 0.3 });
  drawBowl(x - 38, y + 12, C.cream, 'kibble');
  drawBowl(x + 22, y + 12, C.tealDeep, 'water');
}

function drawBowl(bx, by, col, what) {
  ink(polyPath([[bx - 30, by - 14], [bx + 30, by - 14], [bx + 22, by + 8], [bx - 22, by + 8]], 8), col, { w: 2.2 });
  ink(ellipsePath(bx, by - 14, 62, 14, 18), what === 'water' ? '#E4F1EF' : '#C9976C', { w: 2 });
  noStroke();
  if (what === 'kibble') {
    fill('#8A5A3C');
    [[-16, -16], [-6, -18], [5, -15], [15, -17], [0, -12], [-10, -12], [10, -12]].forEach(([dx, dy]) => ellipse(bx + dx, by + dy, 8, 5));
  } else {
    fill(255, 255, 255, 190);
    ellipse(bx - 10, by - 15, 18, 4);
  }
}

function drawLitterBox() {
  const x = 340, y = 46;
  // scoop leaning against the right side
  ink(polyPath([[x + 84, y - 50], [x + 93, y - 52], [x + 110, y + 6], [x + 101, y + 8]], 10), C.mustard, { w: 2 });
  ink(polyPath([[x + 96, y + 2], [x + 122, y - 6], [x + 132, y + 24], [x + 106, y + 30]], 10), C.mustard, { w: 2 });
  ink(polyPath([[x - 84, y - 30], [x + 84, y - 30], [x + 76, y - 14], [x - 76, y - 14]], 14), '#EFE1C8', { w: 2.2 });   // litter
  noStroke(); fill(160, 130, 100, 120);
  [[-50, -24], [-22, -20], [6, -25], [30, -21], [58, -24], [-64, -19], [44, -18]].forEach(([dx, dy]) => ellipse(x + dx, y + dy, 4, 3));
  if (hideoutsVisible) drawLitterHider(x, y);     // a grey cat buried in the litter: just ears and a tail
  ink(polyPath([[x - 88, y - 20], [x + 88, y - 20], [x + 80, y + 24], [x - 80, y + 24]], 14), C.tealDeep);   // tray
  ink(linePath([[x - 70, y - 6], [x + 70, y - 6]], 16), null, { open: true, w: 1.8, inkAlpha: 90 });
  // a few stray grains and a trail of paw prints heading off-stage
  fill(160, 130, 100, 110);
  [[-96, 30], [-104, 18], [92, 32]].forEach(([dx, dy]) => ellipse(x + dx, y + dy, 4, 3));
  [[150, 40], [196, 26], [242, 44]].forEach(([dx, dy], i) => drawPawPrint(x + dx, y + dy, i % 2 ? -0.2 : 0.2));
}

function drawPawPrint(px, py, r) {
  push();
  translate(px, py); rotate(r);
  noStroke(); fill(74, 47, 41, 55);
  ellipse(0, 4, 14, 11);
  [[-8, -5], [-3, -9], [3, -9], [8, -5]].forEach(([dx, dy]) => ellipse(dx, dy, 5, 6));
  pop();
}

// Ears poking out of the litter at one end, a tail curling up at the other.
function drawLitterHider(x, y) {
  const coat = coatFor('rblu');
  drawTail([...bez([x + 34, y - 22], [x + 40, y - 46], [x + 30, y - 62], [x + 46, y - 74], 10),
            ...bez([x + 46, y - 74], [x + 58, y - 82], [x + 66, y - 70], [x + 58, y - 66], 6).slice(1)], coat.fur);
  const ex = x - 28, by = y - 20;
  [-1, 1].forEach(s => {
    ink(polyPath([[ex + s * 30, by], [ex + s * 22, by - 30], [ex + s * 6, by]], 8), coat.fur, { amp: 0.8 });
    ink(polyPath([[ex + s * 24, by - 1], [ex + s * 21, by - 20], [ex + s * 12, by - 1]], 6), '#F2B8B0', { line: false });
  });
  noStroke(); fill('#EFE1C8');                      // little mounds of litter over the ear and tail bases
  ellipse(ex, by + 1, 76, 10);
  ellipse(x + 36, by + 1, 30, 9);
}

// A thick, round-ended tail along a list of points.
function drawTail(pts, fur, w = 17) {
  push();
  noFill(); strokeCap(ROUND); strokeJoin(ROUND);
  const path = () => { beginShape(); pts.forEach(([px, py]) => vertex(px, py)); endShape(); };
  stroke(INK); strokeWeight(w + 6); path();         // ink outline
  stroke(fur); strokeWeight(w); path();             // fur
  pop();
}

/* ───────────── visitors ─────────────
   A visitor walks from the doorway (depth 0, small) to just behind where the
   cats will sit (depth 1, full size). Everything eases in and out; the only
   extra motion is a small step bob while walking and the mouth while talking. */
const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2);

function doorAmount() {
  const p = constrain((millis() - door.t0) / door.dur, 0, 1);
  return lerp(door.from, door.to, easeInOut(p));
}
function swingDoor(to, ms) {
  door.from = doorAmount(); door.to = to; door.t0 = millis(); door.dur = REDUCED ? 1 : ms;
}

function visitorDepth() {
  const v = visitor;
  const p = constrain((millis() - v.t0) / v.dur, 0, 1);
  return { d: lerp(v.from, v.to, easeInOut(p)), walking: p < 1 && v.from !== v.to ? p : -1 };
}
function moveVisitor(to, ms) {
  const d = visitorDepth().d;
  Object.assign(visitor, { from: d, to, t0: millis(), dur: REDUCED ? 1 : ms });
}

function drawVisitor() {
  const { d, walking } = visitorDepth();
  const L = visitor.def.look;
  const k = lerp(0.5, 1, d) * (L.height || 1);
  const bob = walking >= 0 ? -abs(sin(walking * PI * 6)) * 5 * M : 0;
  const mouthOpen = talking && !REDUCED && floor(millis() / 140) % 2 === 0;
  push();
  translate(0, lerp(-2, 96, d) + bob);
  scale(k);
  drawPerson(L, mouthOpen);
  pop();
}

/* drawPerson(look, mouthOpen)
   One portrait recipe for everybody, in the same ink-and-wash style as the
   cats: feet at (0, 0), about 450 units tall. `look` comes from customers.js. */
function drawPerson(L, mouthOpen) {
  const has = e => (L.extras || []).includes(e);
  const hy = -378;                                   // centre of the head
  const W = 0.94 + 0.06 * (L.height || 1);           // shorter people are a touch narrower

  noStroke(); fill(107, 74, 62, 40);
  ellipse(0, 2, 180, 18);                            // shadow

  [-1, 1].forEach(s => {                             // legs and shoes
    ink(rrectPath(s * 30 - 16, -104, 32, 96, 12), L.legs, { w: 2.4 });
    ink(ellipsePath(s * 36, -10, 52, 22, 16), L.shoes, { w: 2.4 });
  });

  drawHairBack(L, hy);
  ink(rrectPath(-17, hy + 46, 34, 44, 10), L.skin, { w: 2.2 });       // neck
  if (has('backpack')) {                                               // hood behind the neck
    ink(ellipsePath(0, -314, 150, 38, 20), L.topDeep, { w: 2.2 });
  }

  // body: soft shoulders, flaring a little to the hem
  const body = [
    ...bez([-52 * W, -312], [-84 * W, -308], [-100 * W, -290], [-102 * W, -252]),
    ...bez([-102 * W, -252], [-104 * W, -200], [-110 * W, -140], [-112 * W, -96]),
    ...bez([112 * W, -96], [110 * W, -140], [104 * W, -200], [102 * W, -252]),
    ...bez([102 * W, -252], [100 * W, -290], [84 * W, -308], [52 * W, -312])
  ];
  ink(polyPath(body, 14), L.top);
  drawOutfit(L, has);

  if (L.hairStyle === 'braid') {                     // braid over the right shoulder
    for (let i = 0; i < 5; i++) {
      ink(ellipsePath(50 + i * 5, hy + 70 + i * 24, 26 - i, 30, 14, 0.2), L.hair, { w: 2 });
    }
    ink(ellipsePath(76, hy + 186, 16, 10, 10), C.rose, { w: 1.8 });
    ink(polyPath([[70, hy + 190], [84, hy + 190], [88, hy + 212], [66, hy + 212]], 8), L.hair, { w: 1.8 });
  }

  // arms: hanging at the sides, or holding the cat carrier in front
  const carry = has('carrier');
  [-1, 1].forEach(s => {
    const rot = carry ? s * 0.28 : -s * 0.06;
    if (has('tshirt')) {                             // bare arm with a short sleeve over the top
      ink(ellipsePath(s * 118 * W, -206, 32, 136, 18, -s * 0.1), L.skin, { w: 2.4 });
      ink(polyPath([[s * 80 * W, -306], [s * 116 * W, -290], [s * 136 * W, -244], [s * 100 * W, -226]], 10), L.top);
    } else ink(ellipsePath(s * (carry ? 96 : 104) * W, -222, 42, 150, 18, rot), L.top);
    const hx = carry ? s * 74 : s * (has('tshirt') ? 124 : 110) * W, hyy = carry ? -152 : -140;
    if (!carry) ink(ellipsePath(hx, hyy, 30, 32, 14), L.skin, { w: 2.2 });
  });
  if (carry) drawCarrier(L);
  if (has('tote')) drawTote();

  // head
  [-1, 1].forEach(s => ink(ellipsePath(s * 57, hy + 6, 18, 26, 12), L.skin, { w: 2.2 }));   // ears
  ink(ellipsePath(0, hy, 116, 128, 30), L.skin);
  if (has('beard')) drawBeard(L, hy, 175, true);
  if (has('stubble')) drawBeard(L, hy, 90, false);

  // face
  noStroke();
  [-1, 1].forEach(s => {
    fill('#2B1A14'); ellipse(s * 22, hy + 2, 9, 12);
    fill(255); ellipse(s * 22 + 1.6, hy - 1.5, 3.2, 3.2);
    fill(240, 140, 140, 95); ellipse(s * 35, hy + 20, 20, 10);           // blush
    ink(arcPath(s * 22, hy - 4, 13, PI * 1.3, PI * 1.7, 6), null, { open: true, w: 3, col: L.brow || L.hair, amp: 0.3 });   // soft arched brows
  });
  ink(arcPath(0, hy + 9, 4, 0.4, PI - 0.4, 5), null, { open: true, w: 2, amp: 0.2, inkAlpha: 170 });   // nose
  if (mouthOpen) ink(ellipsePath(0, hy + 30, 14, 10, 12), '#B5585A', { w: 2, amp: 0.3 });
  else ink(arcPath(0, hy + 22, 9, 0.25, PI - 0.25, 8), null, { open: true, w: 2.4, amp: 0.3 });

  if (has('glasses')) {
    [-1, 1].forEach(s => ink(rrectPath(s * 22 - 15, hy - 11, 30, 25, 9), null, { w: 2.6, amp: 0.3 }));
    ink(arcPath(0, hy + 2, 8, PI * 1.15, PI * 1.85, 5), null, { open: true, w: 2.4, amp: 0.2 });   // bridge
    [-1, 1].forEach(s => ink([[s * 37, hy - 4], [s * 56, hy - 6]], null, { open: true, w: 2.4, amp: 0.2 }));   // arms
  }
  drawHairFront(L, hy);
  if (has('hoops')) [-1, 1].forEach(s => ink(ellipsePath(s * 58, hy + 26, 12, 14, 10), null, { w: 2.2, col: '#C9932E', amp: 0.2 }));
}

function drawHairBack(L, hy) {
  switch (L.hairStyle) {
    case 'bun':   ink(ellipsePath(0, hy - 64, 58, 48, 20), L.hair); break;
    case 'bangs': ink(rrectPath(-70, hy - 50, 140, 130, 44), L.hair); break;
    case 'braid': ink(ellipsePath(0, hy - 2, 132, 142, 30), L.hair); break;
  }
}

function drawHairFront(L, hy) {
  const top = (a0, a1, w = 126, h = 140, dy = 0) => {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const a = a0 + ((a1 - a0) * i) / 20; pts.push([cos(a) * w / 2, hy + dy + sin(a) * h / 2]); }
    return pts;
  };
  let pts;
  switch (L.hairStyle) {
    case 'bun':     // swept back with a side part
      pts = [...top(PI + 0.05, TWO_PI - 0.05), ...bez([60, hy - 6], [40, hy - 30], [24, hy - 40], [12, hy - 40]), ...bez([12, hy - 40], [-20, hy - 36], [-48, hy - 24], [-60, hy - 6])];
      break;
    case 'bangs':   // straight fringe, hair framing the face
      pts = [...top(PI - 0.32, TWO_PI + 0.32), [52, hy + 22], [46, hy - 18]];
      for (let i = 0; i <= 6; i++) pts.push([44 - i * 88 / 6, hy - 22 + (i % 2 ? 4 : 0)]);
      pts.push([-46, hy - 18], [-52, hy + 22]);
      break;
    case 'wavy':    // short and wavy
      pts = [...top(PI + 0.12, TWO_PI - 0.12, 128, 142)];
      for (let i = 0; i <= 8; i++) pts.push([58 - i * 116 / 8, hy - 30 + (i % 2 ? -8 : 2)]);
      break;
    case 'braid':   // centre part
      pts = [...top(PI - 0.1, TWO_PI + 0.1), ...bez([60, hy + 4], [52, hy - 26], [24, hy - 44], [0, hy - 46]), ...bez([0, hy - 46], [-24, hy - 44], [-52, hy - 26], [-60, hy + 4])];
      break;
    case 'crop':    // close crop
      pts = [...top(PI + 0.32, TWO_PI - 0.32, 120, 134), ...bez([50, hy - 34], [30, hy - 42], [-30, hy - 42], [-50, hy - 34])];
      break;
    default: return;
  }
  ink(polyPath(pts, 10), L.hair);
}

// A beard (or stubble): a band from the cheeks round the chin, leaving the mouth clear.
function drawBeard(L, hy, alpha, full) {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const a = 0.12 + (PI - 0.24) * i / 16; pts.push([cos(a) * 58, hy + sin(a) * 64]); }
  for (let i = 0; i <= 12; i++) { const a = PI - PI * i / 12; pts.push([cos(a) * 34, hy + 16 + sin(a) * 20]); }
  const col = color(L.hair); col.setAlpha(alpha);
  ink(polyPath(pts, 10), col, full ? { w: 1.8, inkAlpha: 120 } : { line: false });
  if (full) ink(ellipsePath(0, hy + 16, 36, 9, 14), L.hair, { w: 1.6, amp: 0.3 });   // moustache
}

function drawOutfit(L, has) {
  const line2 = (pts, o = {}) => ink(linePath(pts, 12), null, Object.assign({ open: true, w: 2, inkAlpha: 170, amp: 0.5 }, o));
  if (L.inner) {                                     // cardigan over a shirt
    ink(polyPath([[-36, -311], [36, -311], [0, -248]], 10), L.inner, { w: 2 });
    line2([[0, -248], [0, -98]]);
    noStroke(); fill(L.topDeep);
    [-220, -184, -148].forEach(y => { ellipse(-8, y, 8, 8); });
  }
  if (has('pearls')) {
    line2([[-34, -311], [-10, -262]]); line2([[34, -311], [10, -262]]);    // lapels
    for (let i = 0; i <= 10; i++) {
      const a = PI * 0.12 + (PI * 0.76 * i) / 10;
      ink(ellipsePath(cos(a) * 36, -318 + sin(a) * 24, 9, 9, 8), C.cream, { w: 1.4, amp: 0.2 });
    }
  }
  if (has('brooch')) ink(ellipsePath(-56, -262, 18, 18, 10), C.mustard, { w: 1.8 });
  if (has('backpack')) {                             // hoodie: strings, pocket, backpack straps
    line2([[-12, -306], [-14, -258]], { w: 2.2 }); line2([[12, -306], [14, -258]], { w: 2.2 });
    ink(rrectPath(-58, -176, 116, 52, 16), L.topDeep, { w: 2.2 });
    [-1, 1].forEach(s => ink(polyPath([[s * 66, -310], [s * 80, -308], [s * 90, -196], [s * 76, -196]], 10), C.rose, { w: 2 }));
  }
  if (has('tshirt')) ink(arcPath(0, -318, 26, 0.25, PI - 0.25, 10), null, { open: true, w: 2.4, amp: 0.3 });   // crew neck
  if (has('tote') || (!L.inner && !has('pearls') && !has('backpack') && !has('tshirt'))) {   // open jacket with a zip / lapels
    line2([[0, -312], [0, -98]]);
  }
  if (has('headphones')) {
    ink(arcPath(0, -314, 46, 0.15, PI - 0.15, 12), null, { open: true, w: 6, col: '#5A4038', amp: 0.3 });
    [-1, 1].forEach(s => ink(ellipsePath(s * 46, -306, 24, 32, 12), '#6B4A3E', { w: 2.2 }));
  }
  if (has('tote')) ink(linePath([[58, -312], [96, -196]], 12), null, { open: true, w: 4, col: '#E3CBA4', amp: 0.4 });
}

function drawTote() {
  ink(rrectPath(66, -200, 80, 88, 10), '#F4E3C3', { w: 2.2 });
  // a tiny cat face printed on the bag
  ink(ellipsePath(106, -150, 34, 26, 14), C.rose, { w: 1.6, amp: 0.3 });
  ink(polyPath([[92, -158], [94, -172], [102, -162]], 6), C.rose, { w: 1.6, amp: 0.3 });
  ink(polyPath([[120, -158], [118, -172], [110, -162]], 6), C.rose, { w: 1.6, amp: 0.3 });
  noStroke(); fill(INK); ellipse(100, -151, 3, 4); ellipse(112, -151, 3, 4);
}

function drawCarrier(L) {
  ink(rrectPath(-84, -206, 168, 100, 18), C.tealDeep);
  ink(rrectPath(-50, -190, 100, 72, 14), '#E9F3F1', { w: 2.2 });
  for (let i = 1; i < 5; i++) ink([[-50 + i * 20, -188], [-50 + i * 20, -120]], null, { open: true, w: 2, amp: 0.3, inkAlpha: 200 });
  [-1, 1].forEach(s => ink(ellipsePath(s * 80, -160, 30, 32, 14), L.skin, { w: 2.2 }));   // hands on the sides
  // the big red bow on top
  ink(polyPath([[0, -210], [-38, -232], [-40, -200]], 8), '#D9605A', { w: 2 });
  ink(polyPath([[0, -210], [38, -232], [40, -200]], 8), '#D9605A', { w: 2 });
  ink(ellipsePath(0, -210, 16, 14, 10), '#C24E49', { w: 2 });
}

/* ───────────── hearts ───────────── */
function burst(c, n) {
  for (let i = 0; i < n; i++) {
    hearts.push({ x: c.x + random(-30, 30), y: c.y - 150, vx: random(-0.6, 0.6), vy: random(-1.8, -0.9), life: 1, s: random(0.7, 1.2) });
  }
}

function drawHearts() {
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h.x += h.vx + sin(h.y * 0.05) * 0.4;
    h.y += h.vy;
    h.life -= 0.012;
    if (h.life <= 0) { hearts.splice(i, 1); continue; }
    const pts = [];
    for (let a = 0; a < TWO_PI; a += TWO_PI / 22) {
      pts.push([h.x + 0.9 * h.s * 16 * pow(sin(a), 3),
                h.y - 0.9 * h.s * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]);
    }
    const col = color(C.rose); col.setAlpha(255 * min(1, h.life * 1.6));
    ink(pts, col, { w: 2, amp: 0.5, inkAlpha: 255 * min(1, h.life * 1.6) });
  }
}

/* ───────────── pointer + page hooks ─────────────
   The page UI sits on top of the canvas, so we listen on the whole window
   and convert the pointer into scene coordinates ourselves. */
function watchPointer() {
  const update = e => {
    const r = canvasEl.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.lx = (pointer.x - cx) / S;
    pointer.ly = (pointer.y - floorY) / S;
    pointer.overUI = !!e.target.closest('.panel, .btn');
  };

  // story.js listens for these two: 'cat-hover' (to show the cat's card) and 'cat-picked'.
  let hovered = null;
  const catUnderPointer = () => (pointer.overUI || !catsVisible) ? null
    : cats.find(c => dist(pointer.lx, pointer.ly, c.x, c.y - 72) < 72 * c.size) || null;

  window.addEventListener('pointermove', e => {
    update(e);
    const c = catUnderPointer();
    document.body.style.cursor = c && catsPickable ? 'pointer' : '';
    if (c !== hovered) {
      hovered = c;
      window.dispatchEvent(new CustomEvent('cat-hover', { detail: c ? catOnScreen(c) : null }));
    }
  });

  window.addEventListener('pointerdown', e => {
    update(e);
    const c = catUnderPointer();
    if (!c || !catsPickable) return;
    window.dispatchEvent(new CustomEvent('cat-picked', { detail: { breed: c.breed } }));
  });
}

// Where a cat is on the page, in CSS pixels (for the hover card).
function catOnScreen(c) {
  return { breed: c.breed, name: c.name, x: cx + c.x * S, top: floorY + (c.y - 170 * c.size) * S, bottom: floorY + (c.y + 46) * S };
}

// A happy hop and a few hearts.
function cheer(id, n = 5) {
  const c = cats.find(c => c.breed === id);
  if (!c) return;
  c.bounce = 1;
  c.happyUntil = millis() / 1000 + 1.6;
  burst(c, n);
}

// game.js calls this when the player closes the pop-up.
window.flipSign = function () {
  if (sign.state !== 'closed') return;
  sign.state = 'flipping';
  sign.flipStart = millis();
  sign.flipEnd = sign.flipStart + FLIP_MS;
};

/* ───────────── window.scene: what story.js can ask for ───────────── */
function wait(ms) { return new Promise(r => setTimeout(r, REDUCED ? 0 : ms)); }

window.scene = {
  flipSign: () => window.flipSign(),

  // The door swings open, the visitor walks in, the door swings shut behind them.
  async walkIn(def) {
    visitor = { def, from: 0, to: 0, t0: millis(), dur: 1, behindDoor: true };
    swingDoor(1, 700);
    await wait(650);
    visitor.behindDoor = false;
    moveVisitor(1, 2600);
    await wait(1500);
    swingDoor(0, 750);
    await wait(1150);
  },

  // Clear the visitor away (used when the next customer is let in).
  clearVisitor() { visitor = null; },

  setTalking(v) { talking = v; },
  showCats(v) { catsVisible = v; if (!v) catsPickable = false; },
  setPickable(v) { catsPickable = v; },
  cheer,
  // The cat's spot on the page, for the hover card when choosing with the keyboard.
  catOnScreen(id) { const c = cats.find(c => c.breed === id); return c ? catOnScreen(c) : null; },
  showHideouts(v) { hideoutsVisible = v; },
  setCatBreeds
};
