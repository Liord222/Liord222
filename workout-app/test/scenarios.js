// Scenario checks that start from stored data: node test/scenarios.js  (needs playwright)
// An account from before mesocycles existed, the last deload of a mesocycle, the fresh mesocycle after it,
// backup and restore, and a long log whose oldest workouts move into the player's archive.
const { chromium } = require('playwright'), path = require('path');
const PREVIEW = 'file://' + require('./wrap.js'), SHOTS = process.env.SHOTS;
const { fillAll } = require('./help');
const snap = (pg, name, full) => (SHOTS ? pg.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full }) : null);
const ok = [], bad = [], errs = [];
const check = (name, cond, info) => (cond ? ok : bad).push(name + (cond ? '' : ' -> ' + JSON.stringify(info)));
/* seeded copies have passed the opening screens, unless a scenario is about them (fresh: true) */
async function open(b, store, fresh, locale) {
  if (!fresh) { store = Object.assign({}, store); store.cfg = Object.assign({}, store.cfg); store.cfg.me = Object.assign({ ob: 1 }, store.cfg.me); }
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: locale || 'he-IL' }), p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.addInitScript((s) => { if (!localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', s); }, JSON.stringify(store));
  await p.goto(PREVIEW); await p.waitForTimeout(700);
  return p;
}
const T = (p) => (sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\n/g, ' '), sel);
/* through the opening screens with these answers: as far as the plan (which is waited for while it is built), or the last screen.
   seen: called on every screen that is passed */
const obWalk = async (pg, a, to, seen) => {
  const look = async (k) => { if (seen) await seen(k); };
  const next = async () => { await pg.click('#obNext'); await pg.waitForTimeout(380); };
  await look('film'); await next();
  if (a.name != null) await pg.fill('#obName', a.name);
  await look('name'); await next();
  await pg.click('.ob-opt[data-ob="exp"][data-v="' + a.exp + '"]'); await look('exp'); await next();
  for (const g of a.goals) await pg.click('.ob-opt[data-ob="goals"][data-v="' + g + '"]');
  await look('goals'); await next();
  await pg.fill('#obDays', String(a.days || 4)); await look('days'); await next();
  await pg.click('.ob-opt[data-ob="place"][data-v="' + (a.place || 0) + '"]'); await look('place'); await next();
  if (a.age) await pg.fill('#obAge', String(a.age));
  await look('age'); await next();
  if (a.h) await pg.fill('#obH', String(a.h));
  if (a.kg) await pg.fill('#obKg', String(a.kg));
  await look('hw'); await next();
  if (a.focus != null) await pg.click('.ob-chip[data-ob="focus"][data-v="' + a.focus + '"]');
  await look('focus'); await next();
  for (const x of a.pain || []) await pg.click('.ob-chip[data-ob="pain"][data-v="' + x + '"]');
  await look('pain'); await next();
  for (const t of ['hair', 'hc', 'beard', 'shirt', 'skin']) { await pg.click('#ob [data-lktab="' + t + '"]'); await look('look-' + t); }
  await next(); await look('build');
  await pg.waitForSelector('#obNext:not([disabled])', { timeout: 12000 }); await pg.waitForTimeout(300); await look('plan');
  if (to === 'plan') return;
  await next(); await look('done');
};
/* the question about today's length, when it is asked: answered with the whole workout */
const gate = async (pg) => { const t = await pg.$('#tqGo'); if (t) { await pg.waitForTimeout(130); await t.click(); await pg.waitForTimeout(320); } };
/* the tour that follows the opening, left by its corner button */
const noTour = async (pg) => { await pg.waitForSelector('#tour:not([hidden])', { timeout: 5000 }); await pg.waitForTimeout(150); await pg.keyboard.press('Escape'); await pg.waitForTimeout(250); };
/* what steers the round is folded away on the first page of the plan: this unfolds it */
const adv = async (pg) => { if (await pg.$('#msAdv[aria-expanded="false"]')) { await pg.click('#msAdv'); await pg.waitForTimeout(250); } };
(async () => {
  const b = await chromium.launch(), day = 864e5, now = Date.now();
  // ---- 1. data saved by the previous version: no mesocycle fields at all, one finished and one running workout ----
  const old = { sound: true, dirty: [], gone: [], sessions: {
    smwdg4s9ew2: { id: 'smwdg4s9ew2', v: 1, w: 2, ts: now - 5 * day, end: now - 5 * day + 3e6, upd: now - 5 * day, sets: { ub8: [{ kg: 8, reps: 12, done: true, t: now - 5 * day }, { kg: 8, reps: 12, done: true, t: now - 5 * day }] } },
    sliveold: { id: 'sliveold', v: 2, w: 3, ts: now - 6e5, end: 0, upd: now - 6e4, sets: { lb1: [{ kg: 90, reps: 9, done: true, t: now - 6e4 }] } } } };
  let p = await open(b, old), txt = T(p);
  const up = await p.evaluate(() => { const s = S.sessions.sliveold, o = S.sessions.smwdg4s9ew2, e = findEx('ub8', null), t = targetOf(e, 0, null); return { m: s.m, wk: s.wk, rir: s.rir, n: s.n && s.n.lb1, rows: s.sets.lb1.length, oldM: o.m === undefined, oldRows: o.sets.ub8.length, tab: S.tab, t: t && [t.kg, t.reps, t.mode] }; });
  check('old data: the running workout joins mesocycle 1, week 1', up.m === 'm1' && up.wk === 1 && up.rir === 3 && up.n === 3 && up.rows === 1 && up.tab === 3, up);
  check('old data: the finished workout is untouched and still feeds targets', up.oldM && up.oldRows === 2 && JSON.stringify(up.t) === '[8,13,"reps"]', up);
  check('old data: the running workout shows its target for the next set', (await txt('.dk-set')).includes('2') && (await txt('#dkKg')).startsWith('90') && !!(await p.$('#dkHit')), [await txt('.dk-set'), await txt('#dkKg')]);
  await p.click('#dkHit'); await p.waitForTimeout(500);
  check('old data: logging still works', (await p.evaluate(() => S.sessions.sliveold.sets.lb1.filter((r) => r && r.done).length)) === 2, 'rows');
  await p.context().close();

  // ---- 2. the last deload workout of a mesocycle ----
  const R = (kg, reps, t) => ({ kg, reps, done: true, t, tk: kg, tr: reps });
  const mk = (id, w, ago, wk, dl, rir, sets, fb) => ({ id, v: 3, w, ts: now - ago, end: now - ago + 3e6, mt: now - ago, upd: now - ago, ft: now - ago, m: 'm1', wk, dl, rir, n: {}, mv: {}, sore: {}, cut: {}, fb: fb || {}, sets });
  const ses = {};
  [[0, { ua1: [60, 8] }], [1, { la1: [100, 8] }], [2, { ub1: [40, 8] }], [3, { lb1: [90, 8] }]].forEach(([w, ex], k) => {
    const id = Object.keys(ex)[0], kg = ex[id][0];
    for (let wk = 1; wk <= 4; wk++) { const ago = (40 - wk * 7 - k) * day, kk = w === 2 ? kg - (wk - 1) * 5 : kg + (wk > 2 ? 2.5 : 0); ses['s' + w + wk] = mk('s' + w + wk, w, ago, wk, 0, 4 - wk, { [id]: [R(kk, 8 + (wk % 2), now - ago), R(kk, 8, now - ago)] }, { [id]: { pain: 0, pump: 2, load: 1 } }); }
    if (w < 3) ses['d' + w] = mk('d' + w, w, (4 - k) * day, 5, 1, 4, { [id]: [R(kg * 0.85, 8, now - (4 - k) * day)] });
  });
  ses.dlive = Object.assign(mk('dlive', 3, 6e5, 5, 1, 4, { lb1: [R(77.5, 8, now - 6e4)] }), { end: 0, upd: now - 6e4 });
  p = await open(b, { sound: true, dirty: [], gone: [], sessions: ses, cfg: { upd: 5, weeks: 5, inc: {}, swap: {}, notes: {}, base: {}, meso: { id: 'm1', n: 1, start: 0, early: 0 }, past: [] } }); txt = T(p);
  check('easy week: the running workout opens on its exercise, far from failure', (await p.evaluate(() => S.view + ':' + S.open)) === 'workout:lb1' && (await p.evaluate(() => rirText(rirOf(findEx('lb1'), live(S.tab))))).includes('רחוק מכשל') && (await p.evaluate(() => findEx('lb1').sets)) === 3, [await txt('.fx-rx'), await p.evaluate(() => findEx('lb1').sets)]);
  await p.click('#listBtn'); await p.waitForTimeout(250);
  check('easy week: the list of exercises says so', (await txt('#sheet .kicker')).includes('שבוע קל') && (await p.$$('#allList .ex')).length === 7, await txt('#sheet .kicker'));
  await p.click('#finishBtn'); await p.waitForTimeout(500);
  const sheet = await txt('#sheet');
  check('finishing the last deload shows the mesocycle summary', sheet.includes('הסבב הושלם') && sheet.includes('שינוי כוח לפי תרגיל') && sheet.includes('לחיצת חזה בשיפוע עליון בסמית׳') && !sheet.includes('Incline') && sheet.includes('סטים בשבוע לפי שריר') && sheet.includes('20 אימונים · כוח ') && !sheet.includes('הגיבו') && !sheet.includes('תחושה'), sheet.slice(0, 400));
  check('the round summary also shows what the workout earned', (await txt('#sheet .xp-line')).includes('+1,100') && (await txt('#sheet .xp-line')).includes('רמה'), await txt('#sheet .xp-line'));
  await snap(p, 'h1-mesodone');
  const sm = await p.evaluate(() => { const r = mesoSummary('m1'); return { sets: r.sets, g: r.gains.map((x) => x.mv + ':' + x.pct.toFixed(1)), keys: Object.keys(r).sort().join() }; });
  check('summary numbers: weekly sets and strength change', sm.sets.start === 8 && sm.sets.peak === 8 && sm.g.length === 3 && sm.g.some((x) => x.startsWith('assistedPullup:') && !x.includes('-')) && sm.keys === 'gains,mus,n,sets', sm);
  await p.click('#sheetClose'); await p.waitForTimeout(300);
  // ---- 3. the next workout opens mesocycle 2 ----
  check('after the deload: next workout is week 1 of mesocycle 2', (await p.evaluate(() => { const P = phaseNext(0); return [P.n, P.wk, P.rir].join(); })) === '2,1,3' && (await txt('#home .week h2')).includes('השבוע') && !(await txt('#home .week h2')).includes('מתוך'), await txt('#home .week'));
  const t1 = await p.evaluate(() => { const e = findEx('ua1', null), t = targetOf(e, 0, null); return [t.kg, t.reps, t.mode, e.sets]; });
  check('new mesocycle starts further from failure, sets back to base', t1[2] === 'base' && t1[1] >= 6 && t1[1] <= 10 && t1[0] <= 62.5 && t1[3] === 3, t1);
  check('after the summary the app is back on today', (await p.evaluate(() => S.view)) === 'home' && (await txt('#home .next')).includes('אימון 1'), await txt('#home'));
  await p.click('#planBtn'); await p.waitForTimeout(300); await adv(p);
  check('between rounds the plan says so and offers the summary, with nothing to steer', (await txt('.ms-act')).includes('סבב 1 הושלם') && (await txt('#sheet [data-sum="m1"]')).includes('סיכום הסבב') && !(await p.$('#msDl')) && !(await p.$('#msNew')), await txt('#sheet'));
  await p.click('#sheet [data-close]'); await p.waitForTimeout(200);
  await p.click('#homeGo'); await p.waitForTimeout(400); await gate(p); await p.click('#preAll'); await p.waitForTimeout(300); await p.click('#dkHit'); await p.waitForTimeout(600);
  const m2 = await p.evaluate(() => { const s = live(S.tab); return { cfg: S.cfg.meso.id, past: S.cfg.past.map((x) => x.id), m: s.m, wk: s.wk, rir: s.rir, dl: s.dl }; });
  check('starting it rolls the mesocycle over', m2.cfg === 'm2' && m2.past.join() === 'm1' && m2.m === 'm2' && m2.wk === 1 && m2.rir === 3 && m2.dl === 0, m2);
  await p.context().close();

  // ---- 4. backup and restore: the whole log moves to an empty copy of the app through one file ----
  /* the player in this copy: a character that was set up, and an archive of four workouts older than anything in the log */
  const me = { name: 'ליאור', look: { skin: 2, hair: 3, hc: 1, beard: 2, shirt: 4, body: 0 }, made: 7, arch: { until: now - 100 * day, xp: 1000, wk: 4, sets: 60, prs: 3, kg: 30000, sw: 2, lw: 1 }, badges: { first: 5 } };
  /* the plan in this copy was changed: an added exercise in the second workout, and a workout that used it */
  const slots = { cabc12345: { w: 1, a: 'legExt', sets: 3, reps: '12–15', rest: [75, 75] } }, order = { 1: ['la1', 'cabc12345', 'la2', 'la3', 'la4', 'la5'] };
  const withAdded = Object.assign({}, ses, { cs1: Object.assign(mk('cs1', 1, 2 * day, 4, 0, 0, { cabc12345: [R(30, 12, now - 2 * day)], la1: [R(100, 8, now - 2 * day)] }), { o: order[1].slice() }) });
  p = await open(b, { sound: true, dirty: [], gone: [], sessions: withAdded, cfg: { upd: 9, weeks: 6, inc: { db: 2 }, swap: { ua5: 'inclineDb' }, notes: { hackSquat: 'מושב 4' }, base: { la5: { n: 4, t: 5 } }, slots, order, meso: { id: 'm1', n: 1, start: 0, early: 0 }, past: [], me } });
  const src = await p.evaluate(() => { const P = meNow(); return [P.T.xp, P.T.wk, P.L.lvl].join(); });
  const file = JSON.parse(await p.evaluate(() => backupData()));
  check('backup holds every workout, the settings and the player', file.app === 'gymi' && Object.keys(file.sessions).length === Object.keys(withAdded).length && file.cfg.weeks === 6 && file.cfg.me.name === 'ליאור' && file.cfg.me.arch.xp === 1000 && file.cfg.slots.cabc12345.a === 'legExt' && file.cfg.order[1].length === 6, Object.keys(file.sessions).length);
  await p.context().close();
  /* a file that was tampered with: text where numbers belong must not reach the page */
  file.sessions.evil = { id: 'evil', v: 3, w: 1, ts: now - 9 * day, end: now - 9 * day + 1e6, m: 'm1', wk: 1, n: { la1: '<img src=x onerror=alert(1)>' }, mv: { la1: '<b>x</b>' }, sets: { la1: [{ kg: '<img src=x>', reps: '<img src=x onerror=alert(1)>', done: true }, { kg: 50, reps: 8, done: true, t: now - 9 * day }] } };
  file.cfg.base.la1 = { n: '<img src=x onerror=alert(1)>', t: 1 };
  file.cfg.slots['bad id!'] = { w: 1, a: 'legExt', sets: 3, reps: '8–12', rest: [60, 60] }; file.cfg.slots.cevil0001 = { w: 1, a: '<img src=x>', sets: 3, reps: '8–12', rest: [60, 60] };
  file.cfg.order[1].push('cevil0001', '<img src=x>', 'ua1'); file.cfg.order[9] = ['la1'];
  p = await open(b, { sound: true, dirty: [], gone: [], sessions: {} }); txt = T(p);
  await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(200); await p.click('#setBtn'); await p.waitForTimeout(250);
  check('a fresh copy starts empty, and the settings offer to restore', (await p.evaluate(() => Object.keys(S.sessions).length)) === 0 && (await txt('#backup')).includes('שחזור מקובץ') && (await txt('#playerBtn')).includes('רמה 1'), await txt('#backup'));
  /* the file is read while the settings are open: what it brought is said there */
  await p.setInputFiles('#restoreFile', { name: 'gymi-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await p.waitForTimeout(500);
  const got = await p.evaluate(() => ({ n: Object.keys(S.sessions).length, weeks: S.cfg.weeks, note: S.cfg.notes.hackSquat, swap: S.cfg.swap.ua5, base: S.cfg.base, evil: S.sessions.evil && S.sessions.evil.sets.la1.map((r) => [r.kg, r.reps, r.done]), evilN: S.sessions.evil && S.sessions.evil.n, evilMv: S.sessions.evil && S.sessions.evil.mv, img: document.querySelectorAll('img[src="x"]').length, fb: S.sessions.s01.fb.ua1 }));
  const pl = await p.evaluate(() => ({ slots: Object.keys(S.cfg.slots).join(), order: JSON.stringify(S.cfg.order), plan: planSlots(1).map((x) => x.a).join(), row: S.sessions.cs1 && S.sessions.cs1.sets.cabc12345 && S.sessions.cs1.sets.cabc12345[0].kg, o: S.sessions.cs1 && S.sessions.cs1.o.join(), list: exList(1, S.sessions.cs1).map((e) => e.mv).join() }));
  check('restore brings back the changed plan, and the workout that used the added exercise', pl.slots === 'cabc12345' && pl.order === '{"1":["la1","cabc12345","la2","la3","la4","la5"]}' && pl.plan === 'hackSquat,legExt,rdl,legPress,seatedLegCurl,standingCalf' && pl.row === 30 && pl.o === 'la1,cabc12345,la2,la3,la4,la5' && pl.list.startsWith('hackSquat,legExt'), pl);
  check('restore brings back the workouts and the settings', got.n === Object.keys(withAdded).length + 1 && got.weeks === 6 && got.note === 'מושב 4' && got.swap === 'inclineDb' && got.fb.pump === 2 && (await txt('#backup')).includes('אימונים שוחזרו') && (await txt('#history')).includes('אימון 4'), [got.n, got.weeks, await txt('#backup')]);
  /* the tampered workout adds one finished workout of one set (110 points) to what the source copy had */
  const back = await p.evaluate(() => { const P = meNow(), m = S.cfg.me; return { xp: P.T.xp, wk: P.T.wk, name: m.name, look: m.look, made: m.made, first: m.badges.first, until: m.arch.until > 0 }; }), s0 = src.split(',').map(Number);
  check('restore brings the player back: character, archive and level', back.name === 'ליאור' && JSON.stringify(back.look) === JSON.stringify(me.look) && back.made === 7 && back.until && back.xp === s0[0] + 1100 && back.wk === s0[1] + 1 && (await txt('#playerBtn')).includes('היי ליאור'), [back, src]);
  check('restore keeps only numbers and known names from the file', got.img === 0 && JSON.stringify(got.evil) === '[[null,null,false],[50,8,true]]' && JSON.stringify(got.evilN) === '{}' && JSON.stringify(got.evilMv) === '{}' && got.base.la1 === undefined && got.base.la5.n === 4, got);
  await p.setInputFiles('#restoreFile', { name: 'gymi-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await p.waitForTimeout(400);
  check('restoring the same file again changes nothing', (await txt('#backup')).includes('אין בקובץ שום דבר חדש') && (await p.evaluate(() => Object.keys(S.sessions).length)) === got.n, await txt('#backup'));
  await p.setInputFiles('#restoreFile', { name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') }); await p.waitForTimeout(300);
  check('a file that is not a gymi backup is refused', (await txt('#backup')).includes('זה לא קובץ גיבוי'), await txt('#backup'));
  /* a file whose player fields were tampered with: text is shown as text, unknown choices fall back to the defaults */
  const evil = { app: 'gymi', v: 1, at: now, sessions: {}, cfg: { upd: now + 1e6, weeks: 5, meso: { id: 'm1', n: 1 }, me: { name: '<img src=x onerror=alert(1)>', look: { skin: '<b>', hair: 99, hc: -1, beard: 1.5, shirt: 3 }, made: 5, arch: { until: '<i>', xp: -5, wk: 'a' }, badges: { first: '<u>', nope: 5 } } } };
  await p.setInputFiles('#restoreFile', { name: 'evil.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(evil)) }); await p.waitForTimeout(400);
  await p.click('#sheet [data-close]'); await p.waitForTimeout(250);
  check('(the settings close and the profile is there)', (await p.evaluate(() => S.view + ':' + S.sheet)) === 'profile:null', await p.evaluate(() => S.view + ':' + S.sheet));
  const ev = await p.evaluate(() => ({ me: S.cfg.me, img: document.querySelectorAll('img[src="x"]').length, name: document.querySelector('.pf-name').textContent }));
  check('player fields from a file are cleaned too', ev.img === 0 && ev.name === '<img src=x onerr' && JSON.stringify(ev.me.look) === '{"skin":1,"hair":1,"hc":0,"beard":0,"shirt":3,"body":0}' && ev.me.arch.xp === 1000 && JSON.stringify(ev.me.badges) === '{}', ev);
  await p.context().close();

  // ---- 5. a long log: workouts beyond the newest forty move into the archive, and the profile still counts them ----
  const long = {};
  for (let i = 0; i < 46; i++) { const ago = (140 - i * 3) * day, w = i % 4, id = ['ua1', 'la1', 'ub1', 'lb1'][w]; long['L' + i] = Object.assign(mk('L' + i, w, ago, 1 + (i >> 2) % 4, 0, 2, { [id]: [R(50, 8, now - ago), R(50, 8, now - ago)] }), { m: 'm' + (1 + (i >> 4)) }); }
  p = await open(b, { sound: true, dirty: [], gone: [], sessions: long }); txt = T(p);
  const A = await p.evaluate(() => { const P = meNow(), a = S.cfg.me.arch; return { until: a.until, awk: a.wk, axp: a.xp, wk: P.T.wk, xp: P.T.xp, sets: P.T.sets, lvl: P.L.lvl, badges: Object.keys(S.cfg.me.badges).sort().join(), streak: P.X.streak }; });
  check('the six oldest workouts were folded into the archive', A.until === long.L5.ts && A.awk === 6 && A.axp === 6 * 120, A);
  check('the profile still counts all of them', A.wk === 46 && A.sets === 92 && A.xp === 46 * 1200 && A.lvl === (await p.evaluate(() => levelOf(55200).lvl)), A);
  /* drop the archived workouts from the device, as happens once the log outgrows what is kept: nothing is lost */
  const kept = JSON.parse(await p.evaluate(() => { for (let i = 0; i < 6; i++) delete S.sessions['L' + i]; saveLocal(); return localStorage.getItem('ul4:v1'); }));
  await p.context().close();
  p = await open(b, kept); txt = T(p);
  const A2 = await p.evaluate(() => { const P = meNow(); return { n: Object.keys(S.sessions).length, wk: P.T.wk, xp: P.T.xp, lvl: P.L.lvl, week: !!S.cfg.me.badges.week }; });
  check('the level survives when the old workouts are gone from the device', A2.n === 40 && A2.wk === 46 && A2.xp === A.xp && A2.lvl === A.lvl, A2);
  await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(300); await snap(p, 'h5-profile-long', true);
  check('the profile page shows the long run', (await txt('.pf-nums')).replace(/\s+/g, ' ').startsWith('46 אימונים') && (await txt('#profile')).includes('רמה ' + A.lvl), await txt('.pf-nums'));
  /* a workout on the old side of the archive keeps its side when its date is edited, so it is neither counted twice nor lost */
  const moved = await p.evaluate(() => { const cut = S.cfg.me.arch.until, s = S.sessions.L6, d = new Date(Date.now() - 864e5), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); S.edSid = 'L6'; editorDate(iso); const up = s.ts > cut; S.edSid = 'L6'; editorDate('2020-01-05'); return [up, s.ts > cut, meNow().T.wk].join(); });
  check('editing a date never crosses the archive line', moved === 'true,true,46', moved);
  await p.context().close();

  // ---- 6. a new player on an English phone: the opening screens in English, and a beginner's plan ----
  p = await open(b, { sound: true, dirty: [], gone: [], sessions: {} }, true, 'en-US'); txt = T(p);
  check('an English phone is met in English', (await p.isVisible('#ob')) && (await txt('#obTitle')) === 'Hi, I am Eilon' && (await txt('#obSkip')) === 'Skip' && (await p.evaluate(() => document.documentElement.dir)) === 'ltr' && (await p.getAttribute('#ob [data-lang="en"]', 'aria-pressed')) === 'true', await txt('#ob'));
  /* a beginner, for fitness and endurance, at home with dumbbells */
  const heb6 = [];
  await obWalk(p, { name: 'Sam', exp: 0, goals: [2], place: 2 }, 'plan', async (k) => { const t = await p.evaluate(() => { const c = document.querySelector('#ob').cloneNode(true); for (const x of c.querySelectorAll('.ob-lang')) x.remove(); return c.textContent; }); if (/[\u0590-\u05FF]/.test(t)) heb6.push(k + ': ' + t.slice(0, 80)); });
  await snap(p, 'h6-plan-en');
  const off6 = await p.evaluate(() => ({ title: document.querySelector('#obTitle').textContent, stats: [...document.querySelectorAll('.pl-stats li b')].map((x) => x.textContent), wks: [...document.querySelectorAll('.ob-wks2 li')].map((x) => x.querySelector('span b').textContent).join('|'), mins: [...document.querySelectorAll('.ob-wks2 li em')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), sets: fitPlanData(fitAns(OB)).slice(0, 4).every((l) => l.every((x) => x.sets === (x.full >= 3 ? x.full - 1 : x.full))) }));
  check('the plan is offered in English: three numbers, a row for each workout with its length (an hour at least, to five minutes), and the lighter start a beginner gets', off6.title === 'Your plan' && off6.stats.length === 3 && off6.stats[0] === '4' && off6.wks === 'Workout 1|Workout 2|Workout 3|Workout 4' && off6.mins.length === 4 && off6.mins.every((m) => /^\d+ min ?\d+ exercises$/.test(m) && parseInt(m, 10) % 5 === 0 && parseInt(m, 10) >= 60) && off6.sets && heb6.length === 0, [off6, heb6]);
  await p.click('#obNext'); await p.waitForTimeout(500);
  await snap(p, 'h6-ready-en');
  check('the last screen is in English too', (await txt('#obTitle')) === 'Sam you are all set' && (await txt('#obNext')) === 'To the first workout' && !/[\u0590-\u05FF]/.test(await txt('#ob')), await txt('#ob'));
  await p.click('#obNext'); await p.waitForTimeout(400); await noTour(p);
  const beg = await p.evaluate(() => ({ lang: S.cfg.lang, exp: S.cfg.me.exp, goal: S.cfg.me.goal, goals: S.cfg.me.goals.join(), place: S.cfg.me.place, sets: [0, 1, 2, 3].map((w) => exList(w).map((e) => e.sets).join('')).join(), hidden: document.querySelector('#ob').hidden, view: S.view,
    /* what the plan became: the equipment of every movement, how long each workout runs, and how many exercises it kept */
    gear: [...new Set([0, 1, 2, 3].flatMap((w) => exList(w).map((e) => LIB[e.mv].eq)))].sort().join(), mins: [0, 1, 2, 3].map((w) => minsOf(exList(w))), n: [0, 1, 2, 3].map((w) => exList(w).length), first: exList(0)[0].reps + ' ' + exList(0)[0].rest.join('-'),
    twice: [0, 1, 2, 3].some((w) => { const m = exList(w).map((e) => e.mv); return new Set(m).size !== m.length; }), tag: document.querySelector('#home .xp-tag').textContent, card: document.querySelector('#home .card.next .meta').textContent.replace(/\u00A0/g, ' ') }));
  check('a beginner starts with one set less where there were three', beg.lang === 'en' && beg.exp === 0 && beg.goal === 2 && beg.goals === '2' && /^2+(,2+){3}$/.test(beg.sets) && beg.hidden && beg.view === 'home', beg);
  check('the plan is fitted to the place: nothing in it needs more than dumbbells and the floor, and no movement comes twice in a workout', beg.place === 2 && beg.gear.split(',').every((g) => ['bw', 'db'].includes(g)) && !beg.twice, beg.gear);
  check('every workout keeps at least four exercises', beg.n.every((n) => n >= 4), [beg.mins, beg.n]);
  check('what was offered is what was made: the same number of exercises and minutes for each workout', off6.mins.join('|').replace(/min ?/g, 'min ') === beg.n.map((n, k) => beg.mins[k] + ' min ' + n + ' exercises').join('|'), [off6.mins, beg.n, beg.mins]);
  check('and to the goal: for fitness the first lift goes a step up, with a shorter rest', beg.first === '8–12 90-135', beg.first);
  check('the workout card tells the truth about it', beg.card.includes(beg.n[0] + ' exercises') && beg.card.includes(beg.mins[0] + ' min') && beg.tag === '+' + (beg.n[0] * 200 + 1000).toLocaleString('en-US') + ' pts', [beg.card, beg.tag]);
  /* the next visit starts from what this one kept (a new copy with the same storage: a reload right after a save can come too early for the test browser) */
  const keptEn = JSON.parse(await p.evaluate(() => localStorage.getItem('ul4:v1')));
  await p.context().close();
  p = await open(b, keptEn, true, 'en-US'); txt = T(p);
  check('the opening screens do not come back, and the language stays', (await p.isHidden('#ob')) && (await p.evaluate(() => LANG + ':' + document.documentElement.dir)) === 'en:ltr', await p.evaluate(() => LANG));
  await p.context().close();
  /* a copy that already has workouts, from before the opening screens existed: they are shown once, in Hebrew, and nothing in the plan changes */
  p = await open(b, { sound: true, dirty: [], gone: [], sessions: { s01: ses.s01 }, cfg: { upd: 3, weeks: 5, me: { name: 'ליאור', made: 4 } } }, true, 'en-US'); txt = T(p);
  check('an existing player sees the opening screens once, in the language the app always had', (await p.isVisible('#ob')) && (await txt('#obTitle')) === 'היי אני אילון', await txt('#obTitle'));
  let had = '';
  await obWalk(p, { exp: 0, goals: [0], time: 30, eq: 1 }, 'done', async (k) => { if (k === 'name') had = await p.inputValue('#obName'); });
  check('with the name already there', had === 'ליאור', had);
  check('and is sent on, not to a "first" workout', (await txt('#obNext')) === 'קדימה', await txt('#obNext'));
  await p.click('#obNext'); await p.waitForTimeout(400); await noTour(p);
  check('a plan that was already trained is left as it is: no sets taken off, no movement swapped and no exercise dropped', (await p.evaluate(() => [S.cfg.me.exp, planned(0, {}).ua1, Object.keys(S.cfg.base).length, S.cfg.lang, exList(0).length, Object.keys(S.cfg.swap).length, S.cfg.me.place].join())) === '0,3,0,he,8,0,0', await p.evaluate(() => JSON.stringify([S.cfg.base, S.cfg.swap, S.cfg.me])));
  await p.context().close();

  // ---- 7. numbers at the edges: nothing typed, pasted, restored or written by the coach may leave an absurd set in the log ----
  p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5 } }); txt = T(p);
  await p.click('#homeGo'); await p.waitForTimeout(350); await gate(p);
  await p.click('#dkKg'); await p.fill('#dkKgIn', '100000'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  await p.click('#dkReps'); await p.fill('#dkRepsIn', '5000'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  check('the bar caps a weight and a rep count that cannot be real', (await p.evaluate(() => document.querySelector('#dkKg b').textContent + '|' + document.querySelector('#dkReps b').textContent)) === '1000|200', [await txt('#dkKg'), await txt('#dkReps')]);
  await p.click('#dkKg'); await p.fill('#dkKgIn', '62,5'); await p.keyboard.press('Enter'); await p.click('#dkReps'); await p.fill('#dkRepsIn', '8'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  await p.click('#dkHit'); await p.waitForTimeout(500);
  check('a comma is read as a decimal point', (await p.evaluate(() => { const r = live(0).sets.ua1[0]; return r.kg + 'x' + r.reps; })) === '62.5x8', await p.evaluate(() => JSON.stringify(live(0).sets.ua1)));
  /* the coach writes sets through a line in his answer: only real numbers get in, and nothing valid means nothing happens */
  const logged = await p.evaluate(() => {
    const out = {}, before = Object.keys(S.sessions).length;
    out.none = applyLog('@@LOG {"ex":"la1","sets":[["abc",8],[50,"x"],[50,0],[50,-3],[2000,5]]}');
    out.started = Object.keys(S.sessions).length - before;
    const r = applyLog('@@LOG {"ex":"ua2","sets":[[-5,8],[0,9],["40",8],[40.25,7.6],[40,8],[40,8]]}');
    out.idx = r && r.idx.join(); out.rows = live(0).sets.ua2.map((x) => (x.kg == null ? '-' : x.kg) + 'x' + x.reps).join();
    out.bad = JSON.stringify([applyLog('@@LOG {"ex":"nope","sets":[[40,8]]}'), applyLog('@@LOG {"ex":"ua2","sets":"all"}'), applyLog('@@LOG not json'), applyLog('no line here')]);
    return out;
  });
  check('a line from the coach with nothing real in it writes nothing and starts no workout', logged.none && logged.none.none === true && logged.started === 0, logged);
  check('a set with a weight that is no weight is left out, zero means no weight, and the rest is written in order', logged.idx === '0,1,2' && logged.rows === '-x9,40x8,40.25x8', logged);
  check('a line that names no exercise or holds no sets writes nothing, and says so', logged.bad === '[{"none":true},{"none":true},null,null]', logged.bad);
  await p.click('#listBtn'); await p.waitForTimeout(250); await p.click('#finishBtn'); await p.waitForTimeout(500); await p.click('#sheetClose'); await p.waitForTimeout(250);
  await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(250); await p.click('#history [data-edit]'); await p.waitForTimeout(300);
  await p.fill('#sheet .ed-row[data-ex="ua1"][data-i="0"] [data-k="kg"]', '99999'); await p.fill('#sheet .ed-row[data-ex="ua1"][data-i="0"] [data-k="reps"]', '9999'); await p.waitForTimeout(150);
  check('fixing a finished workout caps the numbers the same way', (await p.evaluate(() => { const r = Object.values(S.sessions)[0].sets.ua1[0]; return r.kg + 'x' + r.reps; })) === '1000x200', await p.evaluate(() => JSON.stringify(Object.values(S.sessions)[0].sets.ua1)));
  await p.click('#sheetClose'); await p.waitForTimeout(200);
  const rest = await p.evaluate(() => {
    const now = Date.now(), row = (kg, reps) => ({ kg, reps, done: true, t: now - 9e7 });
    restoreData(JSON.stringify({ app: 'gymi', v: 1, at: now, sessions: { zz1: { id: 'zz1', v: 3, w: 1, ts: now - 9e7, end: now - 8.9e7, sets: { la1: [row(1e12, 8), row(80, 1e9), row(80, 8.4), row(-4, 8), row('80', 8)] } } } }));
    return S.sessions.zz1.sets.la1.map((x) => (x.kg == null ? '-' : x.kg) + 'x' + x.reps).join();
  });
  check('a restored file cannot bring absurd numbers in', rest === '1000x8,80x200,80x8,-x8,-x8', rest);
  check('and the profile still adds up to a number', (await p.evaluate(() => { const P = meNow(); return [P.T.kg, P.T.xp, P.L.lvl].every((x) => Number.isFinite(x)); })), await p.evaluate(() => JSON.stringify(meNow().T)));
  await p.context().close();

  // ---- 8. "two days ago" stays two days when the clocks moved in between (a 23-hour day) ----
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL', timezoneId: 'America/New_York' }), q = await ctx.newPage();
    q.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    await q.clock.install({ time: new Date('2026-03-09T09:00:00-04:00') });
    await q.addInitScript((s) => { if (!localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', s); }, JSON.stringify({ sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, me: { ob: 1 } } }));
    await q.goto(PREVIEW); await q.waitForTimeout(500);
    const days = await q.evaluate(() => { const at = (iso) => new Date(iso).getTime(); const he = [ago(at('2026-03-09T01:00:00-04:00')), ago(at('2026-03-08T23:00:00-04:00')), ago(at('2026-03-07T12:00:00-05:00')), ago(at('2026-03-04T12:00:00-05:00'))]; setLang('en'); return he.concat([ago(at('2026-03-07T12:00:00-05:00')), ago(at('2026-03-08T12:00:00-04:00'))]).join(' | '); });
    check('days are counted by the calendar, also across a clock change', days === 'היום | אתמול | לפני יומיים | לפני 5 ימים | 2 days ago | yesterday', days);
    await ctx.close();
  }

  // ---- 10. choices made by hand are not undone by something else ----
  p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5 } }); txt = T(p);
  const byHand = await p.evaluate(() => {
    const n = () => [planned(0, {}).ua1, planned(0, {}).ua2, planned(0, {}).ua5].join();
    setBase('ua1', 5); const out = [n()];
    for (const exp of [1, 0, 2]) { S.cfg.me.exp = exp; applyExp(); out.push(n()); }
    return out.join(' | ');
  });
  check('a set count chosen by hand survives every change of experience', byHand === '5,3,2 | 5,3,2 | 5,2,2 | 5,3,2', byHand);
  await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(250); await p.click('#lookBtn'); await p.waitForTimeout(250);
  await p.click('#lkName'); await p.keyboard.type('נועה'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  check('a name typed in the character sheet is kept when the sheet is closed with Escape', (await p.evaluate(() => S.cfg.me.name)) === 'נועה' && (await txt('.pf-name')) === 'נועה' && JSON.parse(await p.evaluate(() => localStorage.getItem('ul4:v1'))).cfg.me.name === 'נועה', await p.evaluate(() => S.cfg.me.name));
  await p.context().close();

  // ---- 11. the second tap of a double tap on "set done" lands where the timer's buttons have just appeared ----
  p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5 } }); txt = T(p);
  await p.click('#homeGo'); await p.waitForTimeout(350); await gate(p);
  /* the second tap is not held back until the rest has settled in its place: that is what a double tap is */
  await p.click('#dkHit'); await p.waitForSelector('#rtSkip'); await p.click('#rtSkip', { force: true }); await p.waitForTimeout(100);
  check('a double tap on "set done" logs one set and does not skip the rest', (await p.evaluate(() => rest.on + ':' + live(0).sets.ua1.filter((r) => r && r.done).length)) === 'true:1', await p.evaluate(() => rest.on));
  await p.waitForTimeout(500); await p.click('#rtSkip'); await p.waitForTimeout(150);
  check('a tap a moment later does skip it', (await p.evaluate(() => rest.on)) === false, 'rest');
  await p.context().close();

  // ---- 11b. a lighter workout: an exercise left out for today, a movement with no weight, and how often the question is asked ----
  p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5, me: { fb: 1 } } }); txt = T(p);
  await p.click('#homeGo'); await p.waitForTimeout(350); await gate(p);
  await p.click('#exNext'); await p.waitForTimeout(300);
  await p.click('.ex.open .how'); await p.waitForTimeout(300); await p.click('#moreSkip'); await p.waitForTimeout(450);
  const sk = await p.evaluate(() => ({ today: exList(0).map((e) => e.id).join(), plan: exList(0, null, true).length, open: S.open, toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, sub: document.querySelector('#wkTitle .sub').textContent, live: !!live(0), cfg: Object.keys(S.cfg.order).length }));
  check('an exercise can be left out for today from "more": the next one takes the screen, a line says so, and the plan keeps it', sk.today === 'ua1,ua3,ua4,ua5,ua6,ua7,ua8' && sk.plan === 8 && sk.open === 'ua3' && sk.toast.includes('דילגנו היום על מתח בסיוע') && sk.sub === 'תרגיל 2 מתוך 7' && !sk.live && sk.cfg === 0, sk);
  await p.click('#exPrev'); await p.waitForTimeout(300);
  await p.click('#dkHit'); await p.waitForTimeout(500);
  check('the workout that starts is the one without it', (await p.evaluate(() => live(0).o.join() + ':' + exList(0).length + ':' + JSON.stringify(S.day))) === 'ua1,ua3,ua4,ua5,ua6,ua7,ua8:7:{}', await p.evaluate(() => JSON.stringify([live(0).o, S.day])));
  await p.click('#rtSkip'); await p.waitForTimeout(250);
  await p.click('.ex.open .how'); await p.waitForTimeout(300);
  check('an exercise that has sets in it today cannot be left out', !(await p.$('#moreSkip')) && !!(await p.$('#moreAsk')) && !!(await p.$('.ex.open .swp')), await txt('#sheet .mr-rows'));
  await fillAll(p); await p.waitForTimeout(450);
  await p.waitForTimeout(400);
  check('nothing is asked when an exercise ends: the question "how was it" is gone, and the next exercise comes up by itself', (await p.$$('#dock [data-fb]')).length === 0 && (await p.evaluate(() => S.fbFor)) == null && (await p.evaluate(() => S.open)) !== 'ua1', await txt('#dock'));
  check('a question that is not answered is dropped, and never stands in the way', (await p.evaluate(() => S.fbFor + ':' + JSON.stringify(live(0).fb))) === 'null:{}' && !!(await p.$('#dkHit')) && !(await p.$('.fb-dock')), await p.evaluate(() => JSON.stringify(live(0).fb)));
  /* three sets of an exercise, each logged with the big button; the rest between them is passed */
  const three = async () => { for (let i = 0; i < 3; i++) { await p.click('#dkHit'); await p.waitForTimeout(450); if (i < 2) { await p.click('#rtSkip'); await p.waitForTimeout(260); } } };
  await p.evaluate(() => { S.open = 'ua4'; renderAll(); }); await p.waitForTimeout(250);
  await three();
  check('and a small lift gets none', (await p.evaluate(() => S.fbFor + ':' + doneCount(live(0), findEx('ua4')) + ':' + rest.on)) === 'null:3:true' && !(await p.$('.fb-dock')), await txt('#dock'));
  await p.click('#rtSkip'); await p.waitForTimeout(260);
  await p.evaluate(() => { S.cfg.me.fb = 0; S.open = 'ua3'; renderAll(); }); await p.waitForTimeout(250);
  await three();
  check('asked "never": nothing is asked at all, even about a heavy lift', (await p.evaluate(() => S.fbFor + ':' + doneCount(live(0), findEx('ua3')) + ':' + Object.keys(live(0).fb).length)) === 'null:3:0' && !(await p.$('.fb-dock')), await p.evaluate(() => JSON.stringify(live(0).fb)));
  check('every set that was logged started from the first guess and then repeated it: nothing had to be typed', (await p.evaluate(() => ['ua1', 'ua3', 'ua4'].map((id) => live(0).sets[id].map((r) => r.kg + 'x' + r.reps).join('/')).join())) === '40x8/40x8/40x8,40x10/40x10/40x10,6x14/6x14/6x14', await p.evaluate(() => JSON.stringify(live(0).sets)));
  await p.context().close();
  p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5, me: { exp: 0 } } }); txt = T(p);
  await p.evaluate(() => { openWorkout(2, true); }); await p.waitForTimeout(400); await gate(p);
  await p.evaluate(() => { S.open = 'ub9'; renderAll(); }); await p.waitForTimeout(300);
  const bw = await p.evaluate(() => ({ kg: document.querySelector('#dkKg').innerText.replace(/\s+/g, ' '), say: document.querySelector('#dkKg').getAttribute('aria-label'), badge: (document.querySelector('.dk-top .goal') || { textContent: '' }).textContent, cells: [...document.querySelectorAll('.ex.open .setp')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()).join(), dash: document.querySelector('#dock').innerText.includes('—') }));
  check('a movement done with the body\'s own weight says so: no dash, and no weight made up for it', bw.kg === 'גוף משקל גוף' && bw.say.startsWith('משקל: בלי משקל') && bw.badge === '' && !bw.dash && bw.cells === ',,', bw);
  await p.dispatchEvent('.step[data-d="1"]', 'pointerdown'); await p.dispatchEvent('.step[data-d="1"]', 'pointerup');
  check('weight can still be added to it', (await txt('#dkKg')).replace(/\s+/g, ' ') === '1 ק״ג', await txt('#dkKg'));
  await p.evaluate(() => { S.open = 'ub1'; renderAll(); }); await p.waitForTimeout(300);
  check('where more weight is more help, a beginner starts with the most of it', (await txt('#dkKg')).replace(/\s+/g, ' ') === '50 ק״ג סיוע' && (await p.evaluate(() => [0, 1, 2].map((x) => startKg('assistedPullup', x)).join())) === '50,30,20', await txt('#dkKg'));
  await p.context().close();

  // ---- 12. a long log: the account keeps every workout, the page asks only for the newest 60. Older ones are not sent again on every visit ----
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' }), q = await ctx.newPage();
    q.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    const all = {};
    for (let i = 1; i <= 70; i++) { const ts = now - (80 - i) * day; all['K' + i] = { id: 'K' + i, v: 3, w: i % 4, ts, end: ts + 3e6, mt: ts, upd: ts, ft: ts, m: 'm1', wk: 1, dl: 0, rir: 3, n: {}, mv: {}, sore: {}, cut: {}, fb: {}, sets: { [['ua1', 'la1', 'ub1', 'lb1'][i % 4]]: [{ kg: 50, reps: 8, done: true, t: ts }] } }; }
    /* one more workout that only this device has (it was never sent), newer than anything in the account */
    const local = Object.assign({}, all, { Knew: Object.assign({}, all.K70, { id: 'Knew', ts: now - 3e7, end: now - 2.7e7, upd: now - 2.7e7 }) });
    const fake = ([store, cloud]) => {
      if (!localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', store);
      window.__sets = [];
      /* the account as the runtime serves it: the newest 60 are a window, and a workout that leaves it is reported as removed */
      const docs = JSON.parse(cloud); let listener = null, shown = [];
      const ch = (type, d) => ({ type, doc: { id: d.id, data: () => d } });
      const emit = () => {
        const top = docs.slice().sort((a, b2) => b2.ts - a.ts).slice(0, 60), now2 = new Set(top.map((d) => d.id)), was = new Set(shown.map((d) => d.id));
        const out = top.filter((d) => !was.has(d.id)).map((d) => ch('added', d)).concat(shown.filter((d) => !now2.has(d.id)).map((d) => ch('removed', d)));
        shown = top; if (listener && out.length) listener({ docChanges: () => out });
      };
      const put = (id, v) => { const i = docs.findIndex((d) => d.id === id); if (i >= 0) docs[i] = v; else docs.push(v); setTimeout(emit, 5); };
      window.__drop = (id) => { const i = docs.findIndex((d) => d.id === id); if (i >= 0) docs.splice(i, 1); setTimeout(emit, 5); };
      const col = { orderBy() { return col; }, limit() { return col; },
        doc: (id) => ({ async set(v) { window.__sets.push(id); if (id !== 'cfg') put(id, Object.assign({ id }, JSON.parse(JSON.stringify(v)))); }, async delete() { window.__sets.push('del:' + id); window.__drop(id); },
          onSnapshot(next) { setTimeout(() => next({ id, exists: false, data: () => undefined }), 5); return () => {}; } }),
        onSnapshot(next) { listener = next; setTimeout(emit, 5); return () => {}; } };
      window.claude = { use: async (n) => (n === 'user' ? { id: async () => 'u1' } : n === 'db' ? { collection: () => col } : null) };
    };
    await q.addInitScript(fake, [JSON.stringify({ sound: false, dirty: [], gone: [], sessions: local, cfg: { upd: 3, me: { ob: 1 } } }), JSON.stringify(Object.values(all))]);
    await q.goto(PREVIEW); await q.waitForTimeout(2500);
    const sent = (await q.evaluate(() => window.__sets)).filter((x) => x !== 'cfg');
    check('workouts older than what the account sent are not written to it again on every visit', sent.filter((x) => x !== 'Knew').length === 0, sent);
    check('a workout the account has not seen is still sent', sent.includes('Knew'), sent);
    check('and the whole log is still on the device, though the oldest workout left the newest 60 when the new one went up', (await q.evaluate(() => Object.keys(S.sessions).length)) === 71 && (await q.evaluate(() => !!S.sessions.K11)), await q.evaluate(() => Object.keys(S.sessions).length));
    /* another device deletes a workout that is inside the window: it goes from here too */
    await q.evaluate(() => window.__drop('K40')); await q.waitForTimeout(400);
    check('a workout deleted on another device goes from this one too', (await q.evaluate(() => !S.sessions.K40 && Object.keys(S.sessions).length === 70)), await q.evaluate(() => Object.keys(S.sessions).length));
    /* next visit: while this device was away, another one deleted K50, and is in the middle of a workout this device last saw hours ago */
    const knew = await q.evaluate(() => Object.assign({ id: 'Knew' }, docOf(S.sessions.Knew)));
    await q.close();
    const q2 = await ctx.newPage();
    q2.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    const open5 = { id: 'Kopen', v: 3, w: 1, ts: now - 5 * 3600e3, end: 0, mt: 0, upd: now - 5 * 3600e3, ft: 0, m: 'm1', wk: 1, dl: 0, rir: 3, sets: { la1: [{ kg: 60, reps: 8, done: true, t: now - 5 * 3600e3 }] } };
    const openNow = Object.assign({}, open5, { upd: now - 6e4, sets: { la1: [{ kg: 60, reps: 8, done: true, t: now - 5 * 3600e3 }, { kg: 60, reps: 8, done: true, t: now - 6e4 }] } });
    await q2.addInitScript((o) => { const d = JSON.parse(localStorage.getItem('ul4:v1')); d.sessions.Kopen = JSON.parse(o); localStorage.setItem('ul4:v1', JSON.stringify(d)); }, JSON.stringify(open5));
    await q2.addInitScript(fake, ['', JSON.stringify(Object.values(all).filter((d) => d.id !== 'K40' && d.id !== 'K50').concat([knew, openNow]))]);
    await q2.goto(PREVIEW); await q2.waitForTimeout(2500);
    const sent2 = (await q2.evaluate(() => window.__sets)).filter((x) => x !== 'cfg');
    check('a workout deleted on another device while this one was away is not sent back to the account', !sent2.includes('K50') && (await q2.evaluate(() => !S.sessions.K50)), sent2);
    check('a workout still running on another device is not closed here on the copy from hours ago', await q2.evaluate(() => !!S.sessions.Kopen && !S.sessions.Kopen.end && S.sessions.Kopen.sets.la1.length === 2), await q2.evaluate(() => JSON.stringify(S.sessions.Kopen)));
    await ctx.close();
  }

  // ---- 13. while a sheet is open it is the only thing in reach, for the keyboard and for a screen reader ----
  p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5 } }); txt = T(p);
  const reach = () => p.evaluate(() => ({ inSheet: document.querySelector('#sheet').contains(document.activeElement), at: document.activeElement && document.activeElement.id, behind: [document.querySelector('.brand').inert, document.querySelector('.cols').inert, document.querySelector('#dock').inert].join() }));
  check('with nothing open the page is in reach', (await reach()).behind === 'false,false,false', await reach());
  await p.focus('#planBtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  check('an open sheet takes the focus, and the page behind it is out of reach', (await reach()).inSheet && (await reach()).behind === 'true,true,true', await reach());
  for (let i = 0; i < 40; i++) await p.keyboard.press('Tab');
  check('Tab does not leave the sheet', (await reach()).inSheet, await reach());
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  check('closing it gives the page back, with the focus on what opened it', (await reach()).at === 'planBtn' && (await reach()).behind === 'false,false,false', await reach());
  await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(200); await p.click('#setBtn'); await p.waitForTimeout(250); await p.click('#obAgain'); await p.waitForTimeout(300);
  check('the opening screens take the page the same way', (await p.evaluate(() => document.querySelector('#ob').contains(document.activeElement))) && (await reach()).behind === 'true,true,true', await reach());
  await p.click('#obSkip'); await p.waitForTimeout(300);
  check('and give it back', (await reach()).behind === 'false,false,false', await reach());
  await p.context().close();

  // ---- 9. a narrow phone (320 px), in English, where the words are longest: nothing may reach past the screen ----
  {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, locale: 'en-US' }), q = await ctx.newPage();
    q.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    await q.addInitScript((s) => { if (!localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', s); }, JSON.stringify({ sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, lang: 'en', me: { ob: 1, name: 'Maximilian-Alex' } } }));
    await q.goto(PREVIEW); await q.waitForTimeout(600);
    /* everything visible inside the bar at the bottom, and the page itself, against the width of the screen */
    const past = () => q.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page'); for (const el of document.querySelectorAll('#dock *, #exList .ex.open *')) { const r = el.getBoundingClientRect(); if (r.width && r.height && !el.closest('canvas,svg,.tempo,.stage-wrap') && (r.right > innerWidth + 1 || r.left < -1)) out.push(el.tagName + '.' + el.className); } return out.slice(0, 5); });
    await q.click('#homeGo'); await q.waitForTimeout(350); await gate(q);
    check('narrow phone: the exercise and the bar fit the screen', (await past()).length === 0, await past());
    await q.click('#dkHit'); await q.waitForTimeout(500);
    check('narrow phone: the rest timer fits', (await past()).length === 0 && (await q.isVisible('#rtUndo')), await past());
    await q.click('#rtSkip'); await q.waitForTimeout(200); await fillAll(q); await q.waitForTimeout(450);
    check('narrow phone: an exercise that is done shows the way on, and asks nothing', (await past()).length === 0 && (await q.evaluate(() => { const n = document.querySelector('#dkNext').getBoundingClientRect(); return !document.querySelector('#dock .fb-o') && n.left >= 0 && n.right <= innerWidth; })), await past());
    /* pain is reported from the details of the exercise; its two answers are as tall as a finger */
    await q.click('.ex.open .how'); await q.waitForTimeout(300);
    const tapH = await q.evaluate(() => document.querySelector('#sheet .fb-o').getBoundingClientRect().height);
    await q.click('#sheet [data-fb="pain"][data-v="2"]'); await q.waitForTimeout(300);
    check('narrow phone: a pain report fits too', (await past()).length === 0, await past());
    await snap(q, 'h9-narrow-pain');
    check('a text link has a tap area of a finger\'s size', tapH >= 44, tapH);
    await ctx.close();
  }
  // ---- 14. the settings meet the account's copy: a fresh device used before that copy arrives, a device that was offline
  //      while another one changed things, and a backup restored right after the opening screens ----
  {
    /* an account with a whole profile in it. Its settings arrive late; every write is kept with what was written */
    const acct = { kind: 'cfg', upd: now - 3 * day, lang: 'he', weeks: 6, inc: {}, swap: { ua5: 'inclineDb' }, notes: {}, base: {}, slots: {}, order: {}, meso: { id: 'm3', n: 3, start: now - 9 * day, early: 0, asked: '' }, past: [],
      me: { name: 'ליאור', look: { skin: 2, hair: 3, hc: 1, beard: 2, shirt: 4 }, made: now - 60 * day, ob: now - 60 * day, exp: 1, goal: 0, badges: { first: now - 50 * day } } };
    const withAccount = async (store, cfgAt, other) => {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' }), q = await ctx.newPage();
      q.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
      await q.addInitScript(([s, cloud, at]) => {
        if (s && !localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', s);
        window.__w = []; window.__cfgAt = Infinity;
        const col = { orderBy() { return col; }, limit() { return col; },
          doc: (id) => ({ async set(v) { window.__w.push({ id, at: Date.now(), v: JSON.parse(JSON.stringify(v)) }); }, async delete() { window.__d = (window.__d || []).concat(id); },
            onSnapshot(next) { setTimeout(() => { window.__cfgAt = Date.now(); next({ id, exists: true, data: () => JSON.parse(cloud) }); }, at); return () => {}; } }),
          onSnapshot(next) { setTimeout(() => next({ docChanges: () => [] }), 5); return () => {}; } };
        window.claude = { use: async (n) => (n === 'user' ? { id: async () => 'u1' } : n === 'db' ? { collection: () => col } : null) };
      }, [store ? JSON.stringify(store) : '', JSON.stringify(other || acct), cfgAt]);
      await q.goto(PREVIEW);
      return q;
    };
    const state = (q) => q.evaluate(() => { const c = S.cfg, w = window.__w.filter((x) => x.id === 'cfg'), last = w.length ? w[w.length - 1].v : null, pick = (x) => x && { weeks: x.weeks, meso: x.meso.id, name: x.me.name, swap: x.swap.ua5, note: x.notes.hackSquat };
      return { now: pick(c), sent: pick(last), early: w.filter((x) => x.at < window.__cfgAt).length, ob: !document.querySelector('#ob').hidden }; });
    const whole = (x, note) => !!x && x.weeks === 6 && x.meso === 'm3' && x.name === 'ליאור' && x.swap === 'inclineDb' && x.note === note;

    /* the account was deleted on another device: this one, which still holds the profile, workouts and an exercise of its own, lets it all go */
    {
      const mine = { sound: false, dirty: ['s9'], gone: [], sessions: { s9: { id: 's9', v: 3, w: 0, ts: now - 2 * day, end: now - 2 * day + 3e6, mt: 1, upd: now - 2 * day, ft: 1, m: 'm3', wk: 1, dl: 0, rir: 3, n: {}, mv: {}, sore: {}, cut: {}, fb: {}, sets: { ua1: [{ kg: 50, reps: 8, done: true, t: now - 2 * day }] } } },
        cfg: Object.assign({}, acct, { upd: now - 1000, slots: { cmine0001: { w: 1, a: 'legExt', sets: 3, reps: '8–12', rest: [60, 60] } }, order: { 1: ['la1', 'cmine0001'] } }) };
      /* the account answers before this device has sent anything of its own */
      const w = await withAccount(mine, 60, { kind: 'cfg', upd: now - 5000, wiped: now - 5000, lang: 'he', weeks: 5, inc: {}, swap: {}, notes: {}, base: {}, slots: {}, order: {}, meso: { id: 'm1', n: 1, start: 0, early: 0, asked: '' }, past: [], me: {} });
      await w.waitForTimeout(1500);
      const dead = await w.evaluate(() => ({ sessions: Object.keys(S.sessions).length, off: (window.__d || []).join(), name: S.cfg.me.name, slots: Object.keys(S.cfg.slots).length, order: Object.keys(S.cfg.order).length, wiped: S.cfg.wiped > 0, sent: window.__w.length, opening: !document.querySelector('#ob').hidden, ls: Object.keys(JSON.parse(localStorage.getItem('ul4:v1')).sessions).length, dirty: Array.from(S.dirty).join() }));
      check('a deletion made on another device reaches this one: its workouts, its profile and its own exercise are let go, nothing is sent back up (its own copy of a workout is taken off the account instead), and the opening starts', dead.sessions === 0 && dead.off === 's9' && dead.name === '' && dead.slots === 0 && dead.order === 0 && dead.wiped && dead.sent === 0 && dead.opening && dead.ls === 0, dead);
      /* and a workout from before the deletion that some other device sends up again is not taken back in */
      const late = await w.evaluate(() => { const before = Object.keys(S.sessions).length; return { before, wiped: S.cfg.wiped, old: S.cfg.wiped - 1000 }; });
      check('(the device knows when the account was deleted)', late.before === 0 && late.wiped > 0, late);
      await w.context().close();
    }
    /* a new device: a note is written before the account answered */
    let q = await withAccount(null, 2000);
    await q.waitForTimeout(400);
    await q.evaluate(() => { S.cfg.notes.hackSquat = 'מושב 3'; saveCfg(); });
    await q.waitForTimeout(3200);
    let st = await state(q);
    check('a new device writes no settings to the account before the account\'s copy has arrived', st.early === 0, st);
    check('the account keeps its whole profile, and the note written before it arrived is added to it', whole(st.now, 'מושב 3') && whole(st.sent, 'מושב 3') && !st.ob, st);
    await q.context().close();

    /* a device that was offline: it wrote a note on the copy it last had, while another device set a swap */
    const old = Object.assign({}, acct, { upd: now - 5 * day, swap: {} });
    q = await withAccount({ sound: false, dirty: ['cfg'], gone: [], sessions: {}, cfg: Object.assign({}, old, { upd: now - day, notes: { hackSquat: 'מושב 3' } }), cb: old }, 50);
    await q.waitForTimeout(1500);
    st = await state(q);
    check('a device that was offline keeps the other device\'s change and adds its own', whole(st.now, 'מושב 3') && whole(st.sent, 'מושב 3'), st);
    await q.context().close();

    /* the phone app, fresh: the opening screens were just passed (they save the settings), then the backup is restored */
    /* the file was saved days ago; the screens saved this copy's settings a moment ago, so they are the newer ones */
    const t = Date.now(), bak = JSON.parse(JSON.stringify(file)); bak.cfg.upd = now - 5 * day;
    p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: t, lang: 'he', me: { name: 'Sam', made: t, ob: t, exp: 0, goal: 1 } } }, true); txt = T(p);
    await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(200); await p.click('#setBtn'); await p.waitForTimeout(250);
    await p.setInputFiles('#restoreFile', { name: 'gymi-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bak)) }); await p.waitForTimeout(500);
    const fr = await p.evaluate(() => ({ weeks: S.cfg.weeks, note: S.cfg.notes.hackSquat, swap: S.cfg.swap.ua5, name: S.cfg.me.name, look: S.cfg.me.look, ob: S.cfg.me.ob > 0, n: Object.keys(S.sessions).length }));
    check('a backup restored right after the opening screens brings its settings and its character', fr.weeks === 6 && fr.note === 'מושב 4' && fr.swap === 'inclineDb' && fr.name === 'ליאור' && JSON.stringify(fr.look) === JSON.stringify(me.look) && fr.ob && fr.n > 0, fr);
    /* now the device has its workouts, and its settings are newer than this older file: they stay, and the note says so */
    const older = JSON.parse(JSON.stringify(bak)); older.cfg.weeks = 4;
    await p.setInputFiles('#restoreFile', { name: 'older.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(older)) }); await p.waitForTimeout(400);
    check('an older file does not replace newer settings, and the note says they were kept', (await p.evaluate(() => S.cfg.weeks)) === 6 && (await txt('#backup')).includes('ההגדרות במכשיר חדשות יותר'), await txt('#backup'));
    await p.context().close();
  }
  // ---- 15. the answers the other suites only ever say "no" to: clear, delete, reset, an early easy week, a backup. And the coach when Claude fails ----
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' }), q = await ctx.newPage();
    q.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    const ses = {};
    for (let i = 0; i < 3; i++) { const ts = now - (7 - i * 2) * day; ses['Y' + i] = { id: 'Y' + i, v: 3, w: i, ts, end: ts + 3e6, mt: ts, upd: ts, ft: 0, m: 'm1', wk: 1, dl: 0, rir: 3, sets: { [['ua1', 'la1', 'ub1'][i]]: [{ kg: 50, reps: 8, done: true, t: ts }] } }; }
    ses.Ylive = { id: 'Ylive', v: 3, w: 3, ts: now - 36e5, end: 0, mt: 0, upd: now - 6e4, ft: 0, m: 'm1', wk: 1, dl: 0, rir: 3, sets: { lb1: [{ kg: 50, reps: 8, done: true, t: now - 6e4 }] } };
    const store = { sound: false, dirty: [], gone: [], sessions: ses, cfg: { upd: 3, me: { ob: 1, name: 'Y' }, swap: { ua5: 'inclineDb' }, meso: { id: 'm1', n: 1, start: now - 8 * day, early: 0, asked: '' } } };
    await q.addInitScript((st) => {
      if (!localStorage.getItem('ul4:v1')) localStorage.setItem('ul4:v1', st);
      window.__files = [];
      /* Claude as the runtime gives it, failing on purpose for chosen questions */
      const sample = async (input, opts) => {
        const last = input[input.length - 1].content;
        if (/מגבלה/.test(last)) throw { code: 'rate_limited', message: 'limit' };
        if (/באמצע/.test(last)) { opts.onText({ text: 'הנה חצי תשובה', delta: 'הנה חצי תשובה' }); throw { code: 'upstream_error', message: 'cut', text: 'הנה חצי תשובה' }; }
        return { text: 'בסדר.', truncated: false };
      };
      sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 4, maxInputBytes: 2e7, mediaTypes: ['image/jpeg', 'image/png'] } });
      window.claude = { use: async (n) => (n === 'sample' ? sample : n === 'downloads' ? { save: async (r) => { window.__files.push(r); return { status: 'saved' }; } } : null) };
    }, JSON.stringify(store));
    await q.goto(PREVIEW); await q.waitForTimeout(900);
    /* clear the running workout: it goes, and its deletion waits to be sent */
    /* the page opens on the running workout */
    await q.click('#listBtn'); await q.waitForTimeout(250);
    await q.click('#resetBtn'); await q.waitForTimeout(200); await q.click('#resetYes'); await q.waitForTimeout(300);
    check('"Yes, clear" removes the running workout and marks it deleted', await q.evaluate(() => !S.sessions.Ylive && S.gone.has('Ylive') && S.dirty.has('Ylive')), await q.evaluate(() => Object.keys(S.sessions).join()));
    /* delete a finished workout from its editor */
    await q.evaluate(() => { setView('home'); openEditor('Y0'); }); await q.waitForTimeout(350);
    await q.click('#edDelAsk'); await q.waitForTimeout(200); await q.click('#edDelYes'); await q.waitForTimeout(300);
    check('"Yes, delete" in the editor deletes that workout', await q.evaluate(() => !S.sessions.Y0 && S.gone.has('Y0') && $('#sheet').hidden), await q.evaluate(() => Object.keys(S.sessions).join()));
    /* reset the plan, then start an easy week early */
    await q.evaluate(() => { S.cfg.order = { 0: ['ua2', 'ua1'] }; openMeso(); }); await q.waitForTimeout(300);
    await q.evaluate(() => { S.msAsk = 'plan'; renderMeso(); }); await q.waitForTimeout(150);
    if (await q.$('#planResetYes')) { await q.click('#planResetYes'); await q.waitForTimeout(200); }
    check('"Yes" on resetting the plan clears the order and the swaps', await q.evaluate(() => !Object.keys(S.cfg.order).length && !Object.keys(S.cfg.swap).length), await q.evaluate(() => JSON.stringify([S.cfg.order, S.cfg.swap])));
    await q.evaluate(() => { S.msPage = ''; S.msAsk = 'dl'; renderMeso(); }); await q.waitForTimeout(150);
    await q.click('#msDlYes'); await q.waitForTimeout(300);
    check('"Yes, easy week" starts the easy week now', await q.evaluate(() => !!S.cfg.meso.early && $('#sheet').hidden), await q.evaluate(() => JSON.stringify(S.cfg.meso)));
    /* a backup goes out whole, and reads back */
    await q.evaluate(() => { setView('profile'); openSettings(); }); await q.waitForTimeout(300);
    await q.click('#backupBtn'); await q.waitForTimeout(300);
    const bk = await q.evaluate(() => { const f = window.__files[0]; let d = null; try { d = JSON.parse(f.data); } catch (e) { /* not json */ } return { name: f && f.filename, ids: d && d.sessions ? Object.keys(d.sessions).sort().join() : '', note: S.backupNote }; });
    check('the backup is saved as a file that holds the log', /^gymi-backup-\d{4}-\d\d-\d\d\.json$/.test(bk.name || '') && bk.ids === 'Y1,Y2' && bk.note.includes('נשמר'), bk);
    await q.evaluate(() => closeSheet()); await q.waitForTimeout(200);
    /* the coach: a refusal by the service puts the question back; a stream cut in the middle keeps what was written */
    await q.evaluate(() => { setView('home'); openChat(); }); await q.waitForTimeout(400);
    await q.fill('#chatInput', 'הגעתי למגבלה?'); await q.click('#sendBtn'); await q.waitForTimeout(600);
    const lim = await q.evaluate(() => ({ box: $('#chatInput').value, note: $('#compNote').hidden ? '' : $('#compNote').textContent, turns: chat.turns.length }));
    check('when Claude says no for now, the question goes back in the box with a note', lim.box === 'הגעתי למגבלה?' && lim.note.includes('מגבלת השימוש') && lim.turns === 0, lim);
    await q.fill('#chatInput', 'נקטע באמצע?'); await q.waitForTimeout(500); await q.click('#sendBtn'); await q.waitForTimeout(700);
    const cut = await q.evaluate(() => ({ last: chat.turns.length ? chat.turns[chat.turns.length - 1] : null, shown: $('#msgs').innerText }));
    check('an answer cut in the middle keeps the part that came', !!cut.last && cut.last.role === 'assistant' && cut.last.content === 'הנה חצי תשובה' && cut.shown.includes('הנה חצי תשובה'), cut);
    await ctx.close();
  }

  // ---- 16. the kiosk: coins from the points that were earned, a box that waits, a box that is bought, a thing worn and taken off ----
  {
    const p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5, me: { name: 'דנה', made: 5, exp: 1, goals: [0], tour: 5, shop: { own: ['towel'], on: [], inv: [1, 0, 0, 0, 0], sd: 77 }, arch: { until: 1, xp: 1000, wk: 4, sets: 80, prs: 3, kg: 9000, sw: 1, lw: 1 } } } }), txt = T(p);
    const st = () => p.evaluate(() => ({ own: S.cfg.me.shop.own.join(), on: S.cfg.me.shop.on.join(), inv: S.cfg.me.shop.inv.join(''), sp: S.cfg.me.shop.sp, bal: coinsLeft(meNow().T.xp, S.cfg.me.shop), dot: document.querySelector('#tabbar [data-view="profile"]').classList.contains('new'), lvl: meNow().L.lvl }));
    const s0 = await st();
    check('the points that were earned are coins (a hundred points each), what was bought before the boxes stays paid for, a box kept from before is a common one, and the profile\'s tab is marked while it waits', s0.bal === 70 && s0.sp === 30 && s0.dot && s0.own === 'towel' && s0.inv === '100000', s0);
    await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(300);
    const card = await p.evaluate(() => ({ h: document.querySelector('#profile .kiosk h2').textContent, meta: document.querySelector('#profile .kiosk .meta').textContent, wait: document.querySelector('#shopWait b').textContent, peek: document.querySelectorAll('#profile .ks-peek li svg.av').length, order: [...document.querySelectorAll('#profile > *')].map((x) => x.id || x.className.split(' ').slice(0, 2).join('.')).join() }));
    check('the profile: the character, then the kiosk (its name, the collection counted, the box that waits), then the weigh-ins', card.h === 'הקיוסק' && card.meta === '1 מתוך 180 פריטים' && card.wait === 'קופסה אחת מחכה לך' && card.peek === 1 && card.order === 'pf-top,card.kiosk,bodyBtn', card);
    await p.click('#shopWait'); await p.waitForTimeout(400);
    const k0 = await p.evaluate(() => ({ title: document.querySelector('#sheet .ks-title').textContent, me: !!document.querySelector('#sheet .ks-fig, #sheet .ks-stage, #sheet .ks-say'), wait: [...document.querySelectorAll('#sheet .ks-boxes.wait [data-open]')].map((x) => x.dataset.open + ':' + x.querySelector('b').textContent + ' ' + x.querySelector('.ks-st').textContent).join(),
      boxes: [...document.querySelectorAll('#sheet [data-box]')].map((x) => x.dataset.box + ':' + x.querySelector('b').textContent + ':' + (x.querySelector('.ks-pr').classList.contains('far') ? 'far' : 'can') + ':' + x.querySelector('.ks-pr').innerText.trim()).join(), secs: [...document.querySelectorAll('#sheet .ks-sec h3')].map((h) => h.firstChild.textContent).join(),
      fits: document.documentElement.scrollWidth <= innerWidth, tap: Math.min.apply(null, [...document.querySelectorAll('#sheet .ks-bx, #sheet .ks-week .btn, #sheet .ks-shelf button')].map((x) => x.getBoundingClientRect().height)), shelf: document.querySelector('#sheet [data-shelf][aria-checked="true"]').dataset.shelf,
      all: document.querySelectorAll('#sheet .ks-qs .ks-q').length, got: [...document.querySelectorAll('#sheet .ks-q.got [data-shop]')].map((x) => x.dataset.shop).join(), groups: [...document.querySelectorAll('#sheet .ks-rar h4')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).join('|'),
      odds: [...document.querySelectorAll('#sheet .ks-chance li')].map((li) => [...li.querySelectorAll('i span')].reduce((a, x) => a + parseFloat(x.textContent), 0)).join() }));
    check('the kiosk: its name, the box that waits, a box for each rarity at its own price (quiet while the coins are short), what is sold for a limited time, the whole collection by rarity, and the odds of each box, which add up to a hundred',
      k0.title === 'הקיוסק' && !k0.me && k0.wait === '0:רגיל לפתוח' && k0.boxes === '0:רגיל:can:40,1:נדיר:far:80,2:סופר נדיר:far:150,3:אפיק:far:300,4:מיתי:far:600,5:אגדי:far:1,200' && k0.secs === 'מחכות לך,קופסאות,מוגבל בזמן,האוסף שלך,הסיכוי בכל קופסה' && k0.fits && k0.tap >= 40 && k0.shelf === 'all' && k0.all === 180 && k0.got === 'towel' && k0.groups.startsWith('רגיל1 מתוך 53|נדיר0 מתוך 54') && k0.odds === '100,100,100,100,100,100', k0);
    await p.click('#sheet [data-box="2"]'); await p.waitForTimeout(300);
    check('a box the coins cannot buy says how many are missing, and nothing is opened', (await txt('#toast')).includes('חסרים עוד 80 מטבעות') && !(await p.$('#boxUp')) && (await st()).own === 'towel', await txt('#toast'));
    await p.click('#sheet [data-open="0"]'); await p.waitForTimeout(350);
    const r0 = await p.evaluate(() => { const el = document.querySelector('#boxUp'), r = el.getBoundingClientRect(); return { label: el.getAttribute('aria-label'), hint: document.querySelector('#buHint').textContent, got: document.querySelector('#buGot').hidden, full: r.width >= innerWidth && r.height >= innerHeight, focus: document.activeElement.id, own: S.cfg.me.shop.own.length }; });
    check('a box that waits is opened on the whole screen: first the box itself, to be tapped', r0.label === 'קופסת רגיל' && r0.hint === 'לחץ על הקופסה' && r0.got && r0.full && r0.focus === 'buBox' && r0.own === 2, r0);
    await p.click('#buBox'); await p.waitForTimeout(1250);
    const r1 = await p.evaluate(() => { const id = S.cfg.me.shop.own[1], it = shopItem(id); return { id, r: it.r, box: document.querySelector('#buBox').hidden, text: document.querySelector('#buGot').innerText.replace(/\s+/g, ' ').trim(), want: nm(rareOf(it)) + ' ' + nm(it) + ' ללבוש המשך', pic: !!document.querySelector('#buGot .bu-pic svg.av'), rc: document.querySelector('#boxUp').style.getPropertyValue('--rc') === rareOf(it).c, label: document.querySelector('#boxUp').getAttribute('aria-label'), focus: document.activeElement.id }; });
    const s1 = await st();
    check('a tap opens it: a thing that was not owned, of the rarities a common box holds, drawn on the lifter\'s own character, with how rare it is and its name; it cost nothing', r1.r <= 2 && r1.box && r1.text === r1.want && r1.pic && r1.rc && r1.label.startsWith('בקופסה ') && r1.focus === 'buWear' && s1.inv === '000000' && s1.bal === 70 && s1.on === '', [r1, s1]);
    await p.click('#buWear'); await p.waitForTimeout(450);
    const w1 = await p.evaluate((id) => ({ gone: !document.querySelector('#boxUp'), on: S.cfg.me.shop.on.join(), cell: document.querySelector('#sheet [data-shop="' + id + '"]').closest('li').className, kept: JSON.parse(localStorage.getItem('ul4:v1')).cfg.me.shop, wait: !!document.querySelector('#sheet .ks-boxes.wait'), me: document.querySelector('#tbMe svg').outerHTML.includes(shopItem(id).c[0]) }), r1.id);
    check('it is put on at once, wherever the character is drawn, it is kept, and with no box waiting the mark on the tab is gone', w1.gone && w1.on === r1.id && w1.cell.includes('got') && w1.cell.includes('on') && w1.kept.own.join() === 'towel,' + r1.id && w1.kept.on.join() === r1.id && w1.kept.n === 1 && w1.kept.bx === 2 && !w1.wait && !(await st()).dot, w1);
    await p.click('#sheet [data-shop="' + r1.id + '"]'); await p.waitForTimeout(300);
    const off = await st();
    await p.click('#sheet [data-shop="' + r1.id + '"]'); await p.waitForTimeout(300);
    check('what is owned goes off and on with a tap, and costs nothing', off.on === '' && off.bal === 70 && (await st()).on === r1.id && (await st()).bal === 70, off);
    /* more coins: a box is bought, the thing of the week, and a shield for the streak */
    await p.evaluate(() => { S.cfg.me.arch.xp += 6000; saveCfg(); renderMe(); renderShop(); });
    await p.click('#sheet [data-box="2"]'); await p.waitForTimeout(300); await p.click('#buBox'); await p.waitForTimeout(1250);
    const b2 = await p.evaluate(() => { const id = S.cfg.me.shop.own[2]; return { id, r: shopItem(id).r }; });
    await p.click('#buOk'); await p.waitForTimeout(400);
    const s2 = await st();
    check('a box that is bought takes its coins and gives a thing of its rarity or rarer; left in the wardrobe, it is not worn', b2.r >= 2 && s2.bal === 520 && s2.sp === 180 && s2.on === r1.id && s2.own.split(',').length === 3, [b2, s2]);
    const wk = await p.evaluate(() => { const b = document.querySelector('#sheet [data-week]'), it = weekItem(weekIdx(Date.now())); return { w: b.dataset.week, price: b.innerText.trim(), name: document.querySelector('#sheet .ks-week b').textContent, want: it.he, tag: document.querySelector('#sheet .ks-week .rr').textContent, days: [...document.querySelectorAll('#sheet .ks-sec h3')].find((h) => h.textContent.includes('מוגבל בזמן')).querySelector('small').textContent }; });
    await p.click('#sheet [data-week]'); await p.waitForTimeout(450);
    const s3 = await st();
    check('what is sold for a limited time says in how many days it goes; bought, it is worn at once and cannot be bought again', wk.price === '200' && wk.name === wk.want && wk.tag === 'מהדורה שבועית' && /^(יורד עוד \d ימים|יורד היום)$/.test(wk.days) && s3.bal === 320 && s3.own.includes('wk' + wk.w) && s3.on.includes('wk' + wk.w) && !(await p.$('#sheet [data-week]')) && (await txt('#toast')).includes('שלך'), [wk, s3]);
    await p.click('#sheet [data-shield]'); await p.waitForTimeout(400);
    const s4 = await p.evaluate(() => ({ sh: S.cfg.me.shop.sh, bal: coinsLeft(meNow().T.xp, S.cfg.me.shop), btn: !!document.querySelector('#sheet [data-shield]'), st: document.querySelector('#sheet .ks-shield .ks-st').innerText.trim() }));
    check('a shield for the streak costs more than a box, and is bought once and held', s4.sh === 1 && s4.bal === 20 && !s4.btn && s4.st === 'יש לך', s4);
    await p.click('#sheet [data-shelf="me"]'); await p.waitForTimeout(300);
    const sh0 = await p.evaluate(() => ({ mine: document.querySelectorAll('#sheet .ks-grid .ks-it.own').length, own: S.cfg.me.shop.own.length, names: [...document.querySelectorAll('#sheet .ks-grid .ks-it b')].every((b) => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1), qs: document.querySelectorAll('#sheet .ks-qs').length }));
    await p.click('#sheet [data-shelf="all"]'); await p.waitForTimeout(300);
    const sh1 = await p.evaluate(() => ({ all: document.querySelectorAll('#sheet .ks-qs .ks-q').length, got: document.querySelectorAll('#sheet .ks-q.got').length, plain: S.cfg.me.shop.own.map(shopItem).filter((x) => x.wk == null).length, label: document.querySelector('#sheet .ks-q:not(.got)').getAttribute('aria-label'), mark: document.querySelector('#sheet .ks-q:not(.got)').textContent }));
    check('the collection: "mine" is what is owned, each name whole; "all" is every thing there is, drawn when it is owned and a question mark until then', sh0.mine === sh0.own && sh0.own === 4 && sh0.names && sh0.qs === 0 && sh1.all === 180 && sh1.got === sh1.plain && sh1.label === 'פריט שעוד לא גילית' && sh1.mark === '?', [sh0, sh1]);
    /* a week whose own thing is a hat takes the place of the hat that was worn */
    const wkSlot = await p.evaluate((id) => weekItem(weekIdx(Date.now())).slot === shopItem(id).slot, r1.id);
    await p.click('#sheet [data-close]'); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(800);
    const back = await p.evaluate((id) => ({ own: S.cfg.me.shop.own.length, on: S.cfg.me.shop.on.includes(id), sh: S.cfg.me.shop.sh, n: S.cfg.me.shop.n, wait: S.cfg.me.shop.inv.some((n) => n > 0), dot: document.querySelector('#tabbar [data-view="profile"]').classList.contains('new') }), r1.id);
    check('the wardrobe is there on the next visit; the tab is marked only while a box waits (the road gave some for the levels that were reached), never for coins that buy nothing', back.own === 4 && (wkSlot || back.on) && back.sh === 1 && back.n === 2 && back.dot === back.wait, back);
    await p.context().close();
  }

  // ---- 17. the answers in the settings: a plan the app built follows them at once; one the lifter changed stays, and can be built again ----
  {
    const p = await open(b, { sound: false, dirty: [], gone: [], sessions: {}, cfg: { upd: 3, weeks: 5, me: { tour: 5 } } }, true), txt = T(p);
    await p.evaluate(() => { Object.assign(OB, { name: 'טל', exp: 1, goals: [0], time: 0, eq: 0, fb: 2 }); obFinish(false); }); await p.waitForTimeout(400);
    await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(250); await p.click('#setBtn'); await p.waitForTimeout(300);
    const plan = () => p.evaluate(() => ({ ok: [0, 1, 2, 3].every((w) => planSlots(w).every((pe) => canDo(moveOf(pe, null), fitAns(S.cfg.me)))), place: S.cfg.me.place, n: [0, 1, 2, 3].map((w) => planSlots(w).length).join(), changed: planChanged(), note: !!document.querySelector('#sheet .st-note'), first: moveOf(planSlots(0)[0], null) }));
    const p0 = await plan();
    await p.click('#sheet [data-set="place"][data-v="2"]'); await p.waitForTimeout(250);
    const p1 = await plan();
    check('home with dumbbells: the plan that the app built changes to movements that can be done there, at once and without a word', p0.n === '8,6,9,7' && !p0.changed && p1.place === 2 && p1.ok && !p1.changed && !p1.note && p1.first !== p0.first, [p0, p1]);
    await p.click('#sheet [data-set="place"][data-v="1"]'); await p.waitForTimeout(250);
    const p2 = await plan();
    check('an outdoor gym: the bars and the body\'s own weight, and the settings stay quiet', p2.place === 1 && p2.ok && !p2.changed && !p2.note && p2.first !== p0.first, p2);
    /* now the lifter changes the plan by hand, and then an answer */
    await p.evaluate(() => { const pe = planSlots(0)[0], mv = moveOf(pe, null); swapTo(pe.id, sameKind(mv).find((k) => k !== mv && canDo(k, fitAns(S.cfg.me))), true); }); await p.waitForTimeout(150);
    const mine = await p.evaluate(() => moveOf(planSlots(0)[0], null));
    await p.click('#sheet [data-set="place"][data-v="0"]'); await p.waitForTimeout(250);
    const p3 = await plan();
    check('a plan the lifter changed by hand stays as it is when an answer changes, and the settings offer to build it again', p3.first === mine && p3.changed && p3.note && p3.n === p2.n && (await txt('#sheet .st-note')).includes('התוכנית נשארה כפי ששינית אותה') && (await txt('#setRefit')) === 'לבנות את התוכנית מחדש', [p3, await txt('#sheet .st-note')]);
    await p.click('#setRefit'); await p.waitForTimeout(350);
    const p4 = await plan();
    check('"build it again" gives the plan the new answers ask for', !p4.changed && !p4.note && p4.first === p0.first && p4.ok && p4.n === '8,6,9,7' && (await txt('#toast')).includes('התוכנית נבנתה מחדש'), p4);
    await p.context().close();
  }

  // ---- 18. the week follows the days a week the lifter can train: whole-body workouts for two or three, upper and lower for four,
  //      and push, pull and legs added for five. A code kept by an older version is let go: the app opens with no door ----
  {
    const t0 = Date.now() - 6 * 864e5;
    const mk = (id, w, d, ex) => ({ id, v: 3, w, ts: t0 + d * 864e5, end: t0 + d * 864e5 + 3600e3, upd: t0 + d * 864e5 + 3600e3, ft: t0 + d * 864e5, m: 'm1', wk: 1, dl: 0, rir: 3, n: {}, mv: {}, sore: {}, cut: {}, fb: {}, sets: { [ex]: [{ kg: 40, reps: 8, done: true, t: t0 + d * 864e5 + 600e3 }] } });
    const p = await open(b, { sound: false, dirty: [], gone: [], sessions: { o1: mk('o1', 0, 0, 'ua1') }, cfg: { upd: 3, weeks: 5, meso: { id: 'm1', n: 1, start: t0, early: 0, asked: '' }, me: { ob: 1, name: 'נועה', made: 5, tour: 1, days: 3, pin: 'a'.repeat(64) } } }), txt = T(p);
    const rows = () => p.evaluate(() => [...document.querySelectorAll('.wk-segs i')].map((x, k) => wkName(week()[k]) + ':' + x.className));
    const add = (list) => p.evaluate((list) => { for (const x of list) { S.sessions[x.id] = x; touch(x); } S.touched = false; S.tab = nextUp().next; renderAll(); }, list);
    const st = await p.evaluate(() => ({ lock: !!document.querySelector('#lock'), pin: S.cfg.me.pin, days: S.cfg.me.days, week: week().join() }));
    check('a code from an older version is let go, and there is no door', !st.lock && st.pin === undefined, JSON.stringify(st));
    check('three days a week: three whole-body workouts, each with a name of its own and what it trains', st.days === 3 && st.week === '4,5,6' && (await rows()).join() === 'אימון 1:next,אימון 2:todo,אימון 3:todo' && (await txt('#home')).includes('כל הגוף') && (await p.$$('#tabs .tab')).length === 2, JSON.stringify(await rows()));
    check('a workout from before the days changed, no longer in the week, is called by what it trains', (await p.evaluate(() => wkName(S.sessions.o1.w))) === 'חזה · גב · זרועות', await p.evaluate(() => wkName(S.sessions.o1.w)));
    /* the three of the week, one after the other: then the first comes round again */
    await add([mk('a1', 4, 1, 'fa1'), mk('a2', 5, 2, 'fb1')]);
    const wkMus3 = await p.evaluate(() => wkMus(6));
    check('after the first two, the third is next, and the first two are done', (await rows()).join() === 'אימון 1:done,אימון 2:done,אימון 3:next' && (await txt('#home .next .k')) === 'האימון הבא · אימון 3' && (await txt('#home .next h2')) === wkMus3, JSON.stringify(await rows()));
    await add([mk('a3', 6, 3, 'fc1')]);
    check('and after the third, the week starts again from the first', (await p.evaluate(() => nextUp().next)) === 4 && (await txt('#home .next .k')).endsWith('אימון 1'), await txt('#home .next'));
    /* five days, from the settings: the week grows, the plan sheet follows it */
    await p.click('#tabbar [data-view="profile"]'); await p.waitForTimeout(250); await p.click('#setBtn'); await p.waitForTimeout(300);
    await p.click('#sheet [data-set="days"][data-v="5"]'); await p.waitForTimeout(250);
    const five = await p.evaluate(() => ({ days: S.cfg.me.days, kept: JSON.parse(localStorage.getItem('ul4:v1')).cfg.me.days, pressed: document.querySelector('#sheet [data-set="days"][aria-pressed="true"]').dataset.v }));
    await p.click('#sheet [data-close]'); await p.waitForTimeout(250); await p.click('#tabbar [data-view="home"]'); await p.waitForTimeout(300);
    check('five days, set in the settings and kept: upper, lower, then push, pull and legs', five.days === 5 && five.kept === 5 && five.pressed === '5' && (await rows()).map((x) => x.split(':')[0]).join() === 'אימון 1,אימון 2,אימון 3,אימון 4,אימון 5' && (await txt('#tabs')).includes('חזה · כתפיים · טריספס'), JSON.stringify([five, await rows()]));
    check('the meter of the week counts five', (await txt('.wk-meter b')).includes('מתוך 5'), await txt('.week-h'));
    await p.click('#planBtn'); await p.waitForTimeout(350);
    check('the plan shows the five workouts of the week, and no drawings of clothes', (await p.$$('#sheet .pl-card')).length === 5 && (await txt('#sheet .pl-cards')).includes('אימון 5') && (await txt('#sheet .pl-cards')).includes('גב · ביספס · בטן') && !(await p.$('#sheet .pl-ic svg')), await txt('#sheet .pl-cards'));
    await p.click('#sheet [data-close]'); await p.waitForTimeout(200);
    await p.context().close();
  }

  console.log('PASS ' + ok.length); console.log('FAIL ' + bad.length + (bad.length ? ':\n  ' + bad.join('\n  ') : '')); console.log('ERRORS: ' + (errs.join(' | ') || 'none'));
  process.exitCode = bad.length || errs.length ? 1 : 0;
  await b.close();
})().catch((e) => { console.log('PASS ' + ok.length, 'FAIL', bad); console.log('CRASH', e.stack.split('\n').filter((l) => !/retrying|waiting \d|scrolling/.test(l)).slice(-22).join('\n')); process.exit(1); });
