/* ================================================================== the map of the workout, on the whole screen
   It opens the workout, stands behind every rest, and ends at the prize. The log is written before anything moves, so a tap on
   "Continue" in the middle of a jump loses nothing: the next time the map is seen it is drawn again from the log */
const MAP = { w: null, key: '', run: 0, on: '' };
const mapOk = () => window.__map !== false && !!$('#map');
/* the points of this workout so far: the number on the pill at the top */
const ptsNow = () => { const s = live(S.tab); return s ? tally(Object.assign({}, s, { end: 0 })).xp : 0; };
const ptsPill = () => '<span class="xpp" role="img" aria-label="' + say('הנקודות של האימון', 'Points of this workout') + '">' + pic('star', 'xpp-i') + '<b>' + nf(S.ptsSeen != null ? S.ptsSeen : ptsNow()) + '</b></span>';
const ptsPaint = (n) => { for (const b of $$('.xpp b')) b.textContent = nf(n); };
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
