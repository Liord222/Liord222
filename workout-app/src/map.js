/* ================================================================== the map of the workout, on the whole screen
   It opens the workout, stands behind every rest, and ends at the prize. The log is written before anything moves, so a tap on
   "Continue" in the middle of a jump loses nothing: the next time the map is seen it is drawn again from the log */
const MAP = { w: null, key: '', run: 0, on: '' };
const mapOk = () => window.__map !== false && !!$('#map');
/* the points of this workout so far: the number on the pill at the top */
const ptsNow = () => { const s = live(S.tab); return s ? tally(Object.assign({}, s, { end: 0 })).xp : 0; };
/* a point is a gold coin with a star struck in it; a level is a purple shield with a gold rim */
/* the gold coin and the face of the level medal, drawn once and used everywhere (the design handed over on 18 Dec 2026) */
const GOLD_DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
  '<radialGradient id="gcoinF" cx="0.34" cy="0.28" r="0.977"><stop offset="0" stop-color="#FFF0A8"/><stop offset="0.44" stop-color="#FFC93C"/><stop offset="1" stop-color="#F0A800"/></radialGradient>' +
  '<symbol id="gcoin" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="url(#gcoinF)"/><circle cx="50" cy="50" r="44.75" fill="none" stroke="#E09B00" stroke-width="10.5"/><circle cx="50" cy="50" r="45.75" fill="none" stroke="#F5B71E" stroke-width="8.5"/>' +
  '<path transform="translate(25 25) scale(2.08333)" d="M12 2.8l2.7 5.8 6.3.8-4.65 4.35 1.2 6.25L12 16.9 6.45 20l1.2-6.25L3 9.4l6.3-.8z" fill="#C28100" stroke="#C28100" stroke-width="1.7" stroke-linejoin="round"/></symbol>' +
  '<radialGradient id="gmedalF" cx="0.34" cy="0.28" r="0.977"><stop offset="0" stop-color="#9D80F7"/><stop offset="0.52" stop-color="#6D3FE0"/><stop offset="1" stop-color="#5A2FD0"/></radialGradient>' +
  '<symbol id="gmedal" viewBox="0 0 224 224"><circle cx="112" cy="112" r="112" fill="url(#gmedalF)"/><circle cx="112" cy="112" r="98.5" fill="none" stroke="#E5A100" stroke-width="27"/><circle cx="112" cy="112" r="100" fill="none" stroke="#F9BD27" stroke-width="24"/></symbol></defs></svg>';
const goldDefs = () => { if (!document.getElementById('gcoin')) document.body.insertAdjacentHTML('afterbegin', GOLD_DEFS); };
const PT = (c) => { goldDefs(); return '<span class="ptc' + (c ? ' ' + c : '') + '" aria-hidden="true"><svg viewBox="0 0 100 100"><use href="#gcoin"/></svg></span>'; };
/* the counter of the points of this workout: hidden, it pops in at the top when points come, takes the coins, and goes */
function ptsCtr() {
  let c = document.getElementById('ptsCtr');
  if (!c) { document.body.insertAdjacentHTML('beforeend', '<div class="pctr" id="ptsCtr" aria-hidden="true"><div class="pod">' + PT() + '<b class="cnt">0</b></div></div>'); c = document.getElementById('ptsCtr'); }
  return c;
}
function ptsCtrHide(now) { const c = document.getElementById('ptsCtr'); if (!c) return; clearTimeout(c._t); if (now) c.classList.add('cut'); c.classList.remove('on'); if (now) { void c.offsetWidth; c.classList.remove('cut'); } }
const ptsPill = () => '<span class="xpp" role="img" aria-label="' + say('הנקודות של האימון', 'Points of this workout') + '">' + PT('xpp-i') + '<b>' + nf(S.ptsSeen != null ? S.ptsSeen : ptsNow()) + '</b></span>';
const ptsPaint = (n) => { for (const b of $$('.xpp b,#ptsCtr .cnt')) b.textContent = nf(n); };
const mapDone = (list) => { const s = live(S.tab); return list.map((e) => (s ? Math.min(e.sets, doneCount(s, e)) : 0)); };
function mapMake() {
  const box = $('#mapW'), s = live(S.tab), list = exList(S.tab, s), T = worldAt(s && hasDone(s) ? s.ts : Date.now());
  const key = [T, S.tab, S.lvl, JSON.stringify(S.cfg.me.look), S.cfg.me.shop.on.join(), box.clientWidth, box.clientHeight, list.map((e) => e.id + e.mv + e.sets).join()].join('|');
  if (MAP.w && MAP.key === key) return MAP.w;
  let last = ''; const L = list.map((e) => ({ sets: e.sets, prop: (last = World.propOf(e.mv, last)) }));
  MAP.w = World.make(box, T, L, avatar(S.lvl || 1)); MAP.key = key; return MAP.w;
}
function mapOpen(mode) { const el = $('#map'); el.hidden = false; void el.offsetWidth; el.className = 'map on ' + mode; MAP.on = mode; MAP.run++; tween.stop(); return MAP.run; }
/* late: something else is coming in over the map, which stays as it is until that has covered it */
function mapHide(late) {
  if (!MAP.on) return;
  const el = $('#map'), n = ++MAP.run, off = () => { if (MAP.run === n) { el.className = 'map'; el.hidden = true; } }; MAP.on = ''; tween.stop(); el.onclick = null;
  if (!late || reduced) el.className = 'map';
  setTimeout(off, reduced ? 0 : late || 420);
}
/* where the lifter stands on the screen: the points of a set rise from there */
const mapSpot = () => { const b = $('#mapW').getBoundingClientRect(), w = MAP.w; return { x: b.left + w.ax * w.sc, y: b.top + (w.ay - w.camY) * w.sc - 172 * w.sc }; };
/* the clock stands at the side the station leaves free */
const clockSide = (i) => {
  const d = $('#dock'); if (!d || !MAP.w) return;
  const a = d.dataset.side, b = MAP.w.at(i).x < 195 ? 'r' : 'l'; d.dataset.side = b;
  /* it does not slide over the lifter: it closes at one side and opens at the other */
  const c = a && a !== b && !reduced && $('.rt-clock', d); if (c) { c.classList.add('sw'); setTimeout(() => c.classList.remove('sw'), 620); }
};
/* the bar that logs a set leaves as a picture of itself, so that nothing blinks while the map opens over it */
function dockGhost() {
  const d = $('#dock'); if (reduced || !mapOk() || !d) return;
  const g = d.cloneNode(true); g.className = 'dock ghost'; g.removeAttribute('role'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  for (const x of [g, ...g.querySelectorAll('[id]')]) x.removeAttribute('id');
  d.after(g); setTimeout(() => g.remove(), 620);
}
/* a workout begins: from the prize at the top down to the first station, where the lifter drops in. A tap goes on at once */
async function mapIntro(then) {
  const e = shown(); if (!e) return;
  if (!mapOk() || reduced || window.__intro === false || (typeof TR !== 'undefined' && TR.on && TR.steps.some((x) => x.leave))) { then(); return; }
  const list = exList(S.tab, live(S.tab)), i = Math.max(0, list.findIndex((x) => x.id === e.id)), n = mapOpen('intro'), w = mapMake(); w.still(i, mapDone(list));
  $('#map .map-t').innerHTML = '<b>' + wkName(S.tab) + '</b>';
  const go = () => { if (MAP.run !== n) return; then(); mapHide(650); };
  $('#map').onclick = go; sfx('next'); await tween.wait(260); await w.intro(); go();
}
/* the rest after a set: the light of the set comes on, and when the exercise is finished the lifter jumps to the next station.
   to: the place of the exercise that comes next (-1: the prize, every set is done) */
async function mapRest(exId, to, wait, pr) {
  if (!mapOk()) return;
  const list = exList(S.tab, live(S.tab)), i = list.findIndex((x) => x.id === exId), done = mapDone(list), was = done.slice(); if (i < 0) return;
  was[i] = Math.max(0, was[i] - 1);
  $('#map .map-t').textContent = '';
  const top = to === -1, j = top ? list.length : to, n = mapOpen(top ? 'crest' : 'rest'), w = mapMake();
  if (reduced) { w.still(j, done); if (!top) clockSide(j); return; }
  if (top) $('#map').onclick = () => mapHide();
  w.still(i, was); clockSide(i); await tween.wait(wait);
  /* a personal best is given its moment before the lifter goes on */
  await w.set(done); if (j !== i) { await tween.wait(pr ? 900 : 260); if (!top) clockSide(j); await w.go(j); } if (top) await w.top();
}
