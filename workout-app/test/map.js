// The workout as a road: a whole workout by taps, with the map, the opening of each exercise, the days in a row and the end of it all
// left on, in each of the three worlds; then the same with motion turned down, and the ways back.
const { chromium } = require('playwright');
const FILE = 'file://' + require('./wrap.js');
const ok = [], bad = [], errs = [];
const check = (n, c, got) => { (c ? ok : bad).push(c ? n : n + ' -> ' + JSON.stringify(got)); };
const seed = { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5, me: { ob: 1, made: 1, name: 'נועה', tour: 1 } } };
async function open(b, hour, o) {
  const c = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, locale: 'he-IL' }, o)), p = await c.newPage();
  p.on('pageerror', (e) => errs.push(hour + ' ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(hour + ' ' + m.text()); });
  await p.addInitScript((h) => { window.__map = window.__intro = window.__streak = window.__eq = true; window.__hour = h; }, hour);
  await p.addInitScript((s) => { if (!localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', s); }, JSON.stringify(seed));
  await p.goto(FILE); await p.waitForTimeout(700); return p;
}
const state = (p) => p.evaluate(() => { const m = document.querySelector('#map'), x = document.querySelector('#exIntro'), q = (s) => document.querySelector(s); return { map: !m.hidden && m.classList.contains('on') ? (m.classList.contains('crest') ? 'crest' : m.classList.contains('intro') ? 'intro' : 'rest') : '', intro: !x.hidden && x.classList.contains('on') && !x.classList.contains('out') ? q('#xiT').textContent : '', rest: rest.on, hit: !!q('#dkHit'), fin: !!q('#dkFinish'), stk: !!q('#stkGo') && !q('.stk.out'), sum: !!q('.fn') }; });
/* goes on by the one button that is there, until `stop` says so */
async function drive(p, stop, seen) {
  for (let k = 0; k < 160; k++) {
    const s = await state(p); if (seen) await seen(s); if (stop(s)) return s;
    const at = s.stk ? '#stkGo' : s.intro ? '#xiGo' : s.rest ? '#rtSkip' : s.hit ? '#dkHit' : s.fin ? '#dkFinish' : null;
    if (at) await p.click(at, { timeout: 8000 }).catch(() => null);
    await p.waitForTimeout(at === '#dkHit' ? 900 : 350);
  }
  return null;
}
(async () => {
  const b = await chromium.launch();
  for (const [hour, world] of [[8, 'wi'], [14, 'wp'], [22, 'wc']]) {
    const p = await open(b, hour), T = world + ': ';
    await p.click('#homeGo'); await p.waitForSelector('#tqGo'); await p.waitForTimeout(600);
    await p.evaluate(() => tqSet(timeInfo(S.tab).min)); await p.click('#tqGo'); await p.waitForTimeout(600);
    await p.click('#eqGo'); await p.waitForTimeout(900);
    const m0 = await p.evaluate(() => ({ map: document.querySelector('#map').className, w: document.querySelector('#mapW').className, st: document.querySelectorAll('#mapW .w-s').length, n: exList(S.tab, live(S.tab)).length, fig: !!document.querySelector('#mapW .w-avb svg'), txt: document.querySelector('#mapW').innerText.trim() }));
    check(T + 'the workout opens on its map: a station for each exercise and the chest at the end, the lifter on it, and no word about the world', /on/.test(m0.map) && /intro/.test(m0.map) && m0.w.includes(world) && m0.st === m0.n + 1 && m0.fig && m0.txt === '', m0);
    await p.waitForSelector('#xiGo', { state: 'visible', timeout: 9000 }); await p.waitForTimeout(900);
    const names = await p.evaluate(() => exList(S.tab, live(S.tab)).map((e) => e.nm)), order = [];
    check(T + 'then the first exercise opens by itself, and the map is gone', (await state(p)).intro === names[0], await state(p));
    /* the speed and the pause of the demo */
    await p.click('#exIntro [data-sp="0.5"]'); const sp = await p.evaluate(() => player.speed); await p.click('#exIntro .stage-wrap'); await p.waitForTimeout(150); const off = await p.evaluate(() => player.playing); await p.click('#exIntro .stage-wrap'); await p.waitForTimeout(150);
    check(T + 'the demo runs at the speed that was chosen, stops at a tap and goes on at another', sp === 0.5 && off === false && (await p.evaluate(() => player.playing)) === true, [sp, off]);
    /* the first set: the map, the points, and the set taken back */
    await p.click('#xiGo'); await p.waitForTimeout(500); const x0 = await p.evaluate(() => MAP.w && [Math.round(MAP.w.ax), Math.round(MAP.w.ay)]);
    await p.click('#dkHit'); await p.waitForTimeout(4400);
    const r1 = await p.evaluate(() => ({ map: document.querySelector('#map').className, pts: document.querySelector('#dock .xpp b').textContent, on: document.querySelectorAll('#mapW .w-s.cur .w-l.on').length, at: [Math.round(MAP.w.ax), Math.round(MAP.w.ay)], txt: document.querySelector('#dock').innerText.replace(/\s+/g, ' ').trim() }));
    check(T + 'a set done returns to the map: one more light on the station, the points counted at the top, and no line about sets', /on/.test(r1.map) && /rest/.test(r1.map) && r1.pts === '100' && r1.on === 1 && !/סט|נרשם|אחרי/.test(r1.txt), r1);
    await p.click('#rtUndo'); await p.waitForTimeout(900);
    const u1 = await p.evaluate(() => ({ done: doneCount(live(S.tab), exList(S.tab, live(S.tab))[0]), xp: meNow().T.xp, hidden: document.querySelector('#map').hidden, pts: document.querySelector('#wkBar .xpp b').textContent }));
    check(T + 'the arrow takes the set back, with its points, and returns to the exercise', u1.done === 0 && u1.xp === 0 && u1.hidden && u1.pts === '0', u1);
    /* on to the end */
    let last = null; const spots = new Set();
    const end = await drive(p, (s) => s.map === 'crest' && s.fin, async (s) => {
      if (s.intro && s.intro !== last) { last = s.intro; order.push(s.intro); }
      if (s.rest) spots.add(await p.evaluate(() => (MAP.w ? MAP.w.cur : -1)));
    });
    check(T + 'the exercises open one after the other, each once, as the lifter reaches them', order.join() === names.slice(1).join(), order);
    await p.waitForTimeout(4400);
    const g = await p.evaluate(() => ({ cur: MAP.w.cur, N: MAP.w.N, dn: document.querySelectorAll('#mapW .w-s.dn').length, ax: Math.round(MAP.w.ax), to: MAP.w.stand(MAP.w.N).map(Math.round) }));
    check(T + 'after the last set the lifter stands by the chest, with every station behind done', !!end && g.cur === g.N && g.dn === g.N && Math.abs(g.ax - g.to[0]) < 3, g);
    await p.click('#dkFinish'); await p.waitForSelector('#stkGo'); await p.waitForTimeout(1900);
    const k = await p.evaluate(() => { const n = document.querySelector('.stk-now').getBoundingClientRect(), go = document.querySelector('#stkGo'), c = getComputedStyle(go).backgroundColor; return { n: document.querySelector('.stk-now').textContent, w: document.querySelector('.stk-w').textContent, in: n.top >= 0 && n.bottom <= innerHeight, dots: document.querySelectorAll('.stk-wk').length, c, map: document.querySelector('#map').hidden }; });
    check(T + 'the first workout of the day shows the days in a row: the whole number, a black button and no circles', k.n === '1' && k.w === 'רצף יומי' && k.in && !k.dots && k.c === 'rgb(21, 16, 31)', k);
    await p.click('#stkGo'); await p.waitForTimeout(700);
    check(T + 'it goes on at one tap, and the end of the workout is already there', !(await p.$('#stk')) && !!(await p.$('.fn')), 'streak');
    await p.click('.fn-sc'); await p.waitForTimeout(700);
    const f = await p.evaluate(() => { const s = Object.values(S.sessions)[0], R = tally(s); return { xp: document.querySelector('#stXp').textContent, want: '+' + nf(R.xp), sets: document.querySelector('#stSets').textContent, n: exList(s.w, s).reduce((a, e) => a + e.sets, 0), up: document.querySelector('#sumUp') ? document.querySelector('#sumUp').className : '', lv: document.querySelector('#sumLv').textContent, real: 'רמה ' + meNow().L.lvl, over: document.documentElement.scrollWidth <= innerWidth }; });
    check(T + 'a tap jumps to the end of the show: every number is the true one', f.xp === f.want && +f.sets > 0 && f.lv === f.real && f.over, f);
    await p.click('#sheetClose'); await p.waitForTimeout(700);
    check(T + 'and then home, with nothing left on the screen', await p.evaluate(() => S.view === 'home' && document.querySelector('#sheet').hidden && document.querySelector('#map').hidden && !document.querySelector('.dock.ghost,.pts,.fst,#stk') && !rest.on), 'home');
    await p.context().close();
  }
  /* motion turned down: no flights, the same workout */
  {
    const p = await open(b, 9, { reducedMotion: 'reduce' });
    await p.click('#homeGo'); await p.waitForTimeout(600); await p.evaluate(() => tqSet(timeInfo(S.tab).min)); await p.click('#tqGo'); await p.waitForTimeout(600); await p.click('#eqGo'); await p.waitForTimeout(900);
    const end = await drive(p, (s) => s.sum);
    check('with motion turned down the same workout runs to its end', !!end, end); await p.waitForTimeout(500);
    const t = await p.evaluate(() => [document.querySelector('#stXp').textContent, '+' + nf(tally(Object.values(S.sessions)[0]).xp)]);
    check('and its numbers are there at once', t[0] === t[1], t);
    await p.context().close();
  }
  /* the ways back: the home in the middle of a rest, and a page that was closed and opened again */
  {
    const p = await open(b, 19);
    await p.click('#homeGo'); await p.waitForTimeout(600); await p.click('#tqGo'); await p.waitForTimeout(600); await p.click('#eqGo'); await p.waitForSelector('#xiGo', { state: 'visible', timeout: 9000 }); await p.waitForTimeout(800);
    await p.click('#xiBack'); await p.waitForTimeout(600);
    check('a step back from the first exercise returns to the list of today', await p.evaluate(() => document.querySelector('#map').hidden && !!document.querySelector('#pre .eq-list')), 'back');
    await p.click('#eqGo'); await p.waitForTimeout(700); await p.click('#map'); await p.waitForTimeout(1400);
    check('a tap on the map goes straight to the exercise', !!(await state(p)).intro, await state(p));
    await p.click('#xiGo'); await p.waitForTimeout(500); await p.click('#dkHit'); await p.waitForTimeout(1500);
    await p.evaluate(() => window.gymiBack()); await p.waitForTimeout(700);
    const h = await p.evaluate(() => ({ v: S.view, map: document.querySelector('#map').hidden, tap: (document.elementFromPoint(195, 800).closest('button') || {}).className }));
    check('the back of the phone, in the middle of a rest, leaves no map over the home', h.v === 'home' && h.map, h);
    await p.reload(); await p.waitForTimeout(900);
    check('the set is kept after the page is opened again', await p.evaluate(() => Object.values(S.sessions).some((s) => Object.values(s.sets).flat().filter((r) => r && r.done).length === 1)), 'kept');
    await p.context().close();
  }
  await b.close();
  console.log('MAP PASS ' + ok.length + '\nFAIL ' + bad.length + (bad.length ? ':\n  ' + bad.join('\n  ') : '') + '\nERRORS: ' + (errs.join(' | ') || 'none')); process.exit(bad.length || errs.length ? 1 : 0);
})().catch((e) => { console.log('MAP PASS ' + ok.length, 'FAIL', bad, errs); console.log('CRASH', e.stack); process.exit(1); });
