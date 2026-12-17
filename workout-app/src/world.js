/* ================================================================== the workout as a small world
   Every exercise is a station; the lifter's own character jumps from one to the next, and the prize stands at the top.
   The world is picked by the hour the workout began: islands in the sky in the morning, a mountain at noon, roofs at night.
   Nothing here decides anything: it is drawn from the log, and can be cut short at any moment */
const tween = (() => {
  let gen = 0;
  const f = (ms, fn, ez) => new Promise((ok) => {
    const my = gen, t0 = performance.now();
    (function k(n) { if (my !== gen) return; const p = ms <= 0 ? 1 : Math.max(0, Math.min(1, (n - t0) / ms)); fn((ez || EZ.io)(p), p); if (p < 1) requestAnimationFrame(k); else ok(); })(t0);
  });
  f.stop = () => { gen++; }; f.wait = (ms) => f(ms, () => {});
  return f;
})();
const EZ = { lin: (p) => p, io: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2), out: (p) => 1 - Math.pow(1 - p, 3), in: (p) => p * p * p,
  el: (p) => (p === 0 || p === 1 ? p : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (2 * Math.PI) / 3) + 1) };
/* which world: by the hour */
const worldAt = (ts) => { const h = window.__hour != null ? window.__hour : new Date(ts || Date.now()).getHours(); return h >= 5 && h < 12 ? 'isles' : h >= 12 && h < 18 ? 'peak' : 'city'; };
const World = (() => {
const OL = '#1B1035';
const rnd = (s) => { let x = s; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };

/* ---- what stands on a station: the gear of its exercise ---- */
const ol = 'stroke="' + OL + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const pr = (d, c) => '<path d="' + d + '" fill="' + c + '" ' + ol + '/>', prr = (x, y, w, h, r, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '" ' + ol + '/>';
const gl = (d, w) => '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="' + (w || 3) + '" stroke-linecap="round" opacity=".55"/>';
const PROP = {
  bench: () => prr(62, 4, 7, 74, 3, '#8D86B8') + prr(14, 30, 62, 5, 2.5, '#E9E6F7') + prr(16, 14, 11, 37, 5, '#FF5A6E') + prr(6, 20, 9, 25, 4, '#FF8A97') + prr(20, 62, 8, 16, 3, '#8D86B8') + prr(48, 62, 8, 16, 3, '#8D86B8') + pr('M14 58L46 58L66 34L73 39L54 68L14 68Z', '#6D3FE0') + gl('M20 62H42') + gl('M20 19V30', 2.6),
  pull: () => prr(8, 8, 8, 70, 3, '#8D86B8') + prr(64, 8, 8, 70, 3, '#8D86B8') + prr(4, 6, 72, 9, 4, '#FFC21F') + prr(2, 72, 20, 7, 3, '#5B5487') + prr(58, 72, 20, 7, 3, '#5B5487') + prr(24, 44, 32, 9, 4, '#6D3FE0') + gl('M10 9.500H40', 2.4) + '<path d="M28 15V44M52 15V44" stroke="' + OL + '" stroke-width="2.600"/>',
  row: () => prr(4, 64, 70, 9, 4, '#5B5487') + pr('M50 64L62 24L72 27L62 64Z', '#6D3FE0') + prr(26, 46, 26, 9, 4, '#8B63F7') + prr(34, 54, 8, 12, 2, '#8D86B8') + '<circle cx="15" cy="46" r="16" fill="#FF5A6E" ' + ol + '/><circle cx="15" cy="46" r="6" fill="#FFE1E5" ' + ol + '/>' + gl('M6 40Q9 33 16 33', 2.6) + '<path d="M15 46L48 34" stroke="' + OL + '" stroke-width="3.600" stroke-linecap="round"/>',
  bells: () => { const b = (x, y, c, c2) => prr(x + 10, y + 8, 22, 6, 2.5, '#E9E6F7') + prr(x, y, 13, 22, 5, c) + prr(x + 29, y, 13, 22, 5, c) + gl('M' + (x + 4.500) + ' ' + (y + 5) + 'v7', 2.400); return prr(4, 70, 72, 8, 4, '#5B5487') + b(2, 48, '#2BB6A3') + b(36, 48, '#2BB6A3') + b(19, 27, '#FFC21F'); },
  press: () => prr(54, 8, 20, 66, 5, '#5B5487') + [0, 1, 2, 3, 4].map((k) => prr(58, 18 + k * 10, 12, 8, 2, k < 2 ? '#FFC21F' : '#DAD5F2')).join('') + pr('M14 58H44V68H14Z', '#6D3FE0') + pr('M12 22L23 20L28 58H17Z', '#8B63F7') + prr(20, 68, 9, 10, 2, '#8D86B8') + '<path d="M54 14H40V36" fill="none" ' + ol + '/>' + prr(33, 34, 14, 8, 4, '#FF5A6E') + prr(6, 73, 68, 6, 3, '#5B5487'),
  cable: () => prr(44, 4, 12, 72, 4, '#8D86B8') + prr(30, 4, 40, 10, 4, '#6D3FE0') + '<path d="M34 12V42" stroke="' + OL + '" stroke-width="2.800"/><circle cx="34" cy="12" r="6" fill="#FFC21F" ' + ol + '/>' + pr('M22 44L34 38L46 44L44 49L34 44L24 49Z', '#FF5A6E') + prr(40, 34, 22, 34, 3, '#DAD5F2') + '<path d="M42 45H60M42 56H60" stroke="' + OL + '" stroke-width="2.400"/>' + prr(26, 72, 50, 7, 3, '#5B5487'),
  kettle: () => '<path d="M26 34Q22 10 40 10Q58 10 54 34" fill="none" stroke="' + OL + '" stroke-width="13" stroke-linecap="round"/><path d="M26 34Q22 10 40 10Q58 10 54 34" fill="none" stroke="#B7A0FF" stroke-width="7" stroke-linecap="round"/>' + pr('M40 28Q66 28 66 54Q66 78 52 78H28Q14 78 14 54Q14 28 40 28Z', '#6D3FE0') + '<circle cx="40" cy="54" r="12" fill="#fff" ' + ol + '/><path d="M36 48L44 54L36 60Z" fill="' + OL + '"/>' + gl('M21 50Q22 38 31 35'),
};
PROP.rack = () => prr(14, 10, 8, 68, 3, '#8D86B8') + prr(58, 10, 8, 68, 3, '#8D86B8') + prr(6, 72, 24, 7, 3, '#5B5487') + prr(50, 72, 24, 7, 3, '#5B5487') + prr(-1, 30, 82, 5, 2.5, '#E9E6F7') + prr(3, 14, 10, 37, 5, '#FF5A6E') + prr(67, 14, 10, 37, 5, '#FF5A6E') + gl('M8 20V32', 2.6) + gl('M72 20V32', 2.6);
PROP.mat = () => pr('M6 66L20 52H76L64 66Z', '#2BB6A3') + prr(4, 64, 62, 9, 4, '#1F8F80') + '<circle cx="13" cy="62" r="11" fill="#2BB6A3" ' + ol + '/><circle cx="13" cy="62" r="4.5" fill="#BDF3E7" ' + ol + '/>' + pr('M44 26H58V48Q58 54 51 54Q44 54 44 48Z', '#6D3FE0') + prr(46, 18, 10, 9, 3, '#FFC21F') + gl('M28 58H60', 2.6);
const propOf = (mv, last) => {
  const L = LIB[mv] || {}, q = L.eq, t = L.pat;
  const k = t === 'vpull' ? (q === 'cable' ? 'cable' : 'pull') : t === 'hpull' ? (q === 'db' ? 'bells' : q === 'bw' ? 'mat' : 'row') : q === 'bw' ? 'mat' : t === 'hpress' ? (q === 'machine' ? 'press' : 'bench')
    : q === 'cable' ? 'cable' : q === 'bar' || q === 'smith' ? 'rack' : q === 'db' ? 'bells' : 'press';
  /* two of the same in a row would look like a copy */
  return k === last ? ({ bells: 'kettle', press: 'rack', cable: 'press', bench: 'bells', row: 'cable' }[k] || 'kettle') : k;
};
const prop = (k) => '<svg viewBox="-2 0 84 82" class="w-prop">' + PROP[k]() + '</svg>';

/* ---- the ground plan: how many stations there are decides how tall the world is ---- */
const W = 390, STEP = 208;
const XL = [118, 112, 122, 128], XR = [276, 272, 280];
const plan = (N) => {
  const WH = 620 + (N + 1) * STEP, X = (i) => (i === N ? 195 : i % 2 ? XR[(i >> 1) % 3] : XL[(i >> 1) % 4]);
  const at = (i) => ({ x: X(i), y: WH - 250 - i * STEP - (i === N ? 26 : 0), side: i === N ? 0 : X(i) < 195 ? -1 : 1 });
  const arc = (i, t) => { const a = at(i), b = at(i + 1), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; return [x + Math.sin(Math.PI * t) * (i % 2 ? -1 : 1) * 30, y]; };
  return { N, WH, at, arc };
};
const cloud = (x, y, s, c, o) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" opacity="' + (o || 1) + '"><path d="M0 30Q-2 12 18 12Q24-6 44 0Q60-12 74 4Q98 0 100 20Q116 22 112 36Q110 44 98 44H12Q0 44 0 30Z" fill="' + c + '"/></g>';
const lights = (n, w) => { let h = ''; const d = Math.min(21, 92 / Math.max(1, n)); for (let k = 0; k < n; k++) h += '<i class="w-l" style="left:' + (w / 2 + (k - (n - 1) / 2) * -d) + 'px"></i>'; return h; };

const WORLD = {
  /* 1: islands that float in the sky */
  isles: {
    cls: 'wi', end: '#FFE6C7',
    sky: 'linear-gradient(180deg,#5B33D6 0%,#8A5CF5 26%,#C79BFF 52%,#FFC9DD 78%,#FFE6C7 100%)',
    far() { const r = rnd(7); let h = ''; for (let k = 0; k < 9; k++) h += cloud(r() * 330 - 50, 60 + k * 128, .9 + r() * .9, '#fff', .28 + r() * .2); h += '<g transform="translate(286 300)"><circle r="54" fill="#FFF3D0" opacity=".35"/><circle r="38" fill="#FFF3D0"/></g>';
      for (const [x, y, s] of [[40, 220, .5], [320, 520, .42], [30, 800, .55], [330, 1020, .5]]) h += '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" opacity=".55"><ellipse rx="60" ry="17" fill="#B9F2D3"/><path d="M-58 4Q-30 60 -4 84Q26 58 58 4Q0 26-58 4Z" fill="#7E58D8"/></g>'; return h; },
    mid(M) { const r = rnd(19); let h = ''; for (let k = 0; k < Math.ceil(M.WH / 280); k++) h += cloud(k % 2 ? 250 + r() * 70 : -60 + r() * 50, 110 + k * 205, .8 + r() * .5, '#fff', .8);
      return h; },
    station(i, goal) { const w = goal ? 250 : 188, e = goal ? 36 : 29, c = w / 2, d = goal ? 150 : 108;
      return '<svg class="w-plat" viewBox="0 0 ' + w + ' ' + (e * 2 + d + 12) + '" width="' + w + '"><path d="M6 ' + (e + 6) + 'Q' + w * .16 + ' ' + (e + d * .62) + ' ' + w * .34 + ' ' + (e + d * .7) + 'Q' + w * .42 + ' ' + (e + d * 1.12) + ' ' + w * .52 + ' ' + (e + d * 1.14) + 'Q' + w * .6 + ' ' + (e + d * .8) + ' ' + w * .72 + ' ' + (e + d * .68) + 'Q' + w * .88 + ' ' + (e + d * .5) + ' ' + (w - 6) + ' ' + (e + 6) + 'Z" fill="#7A4BE0" stroke="' + OL + '" stroke-width="3.500" stroke-linejoin="round"/>' +
        '<path d="M' + w * .3 + ' ' + (e * 1.8) + 'L' + w * .4 + ' ' + (e + d * .66) + 'L' + w * .52 + ' ' + (e + d * 1.05) + 'L' + w * .56 + ' ' + (e * 2) + 'Z" fill="#9B70F2"/><path d="M' + w * .72 + ' ' + (e * 1.8) + 'L' + w * .68 + ' ' + (e + d * .62) + 'L' + w * .86 + ' ' + (e + d * .42) + 'L' + w * .92 + ' ' + (e * 1.4) + 'Z" fill="#5B33B8"/>' +
        '<path d="M3 ' + (e + 2) + 'V' + (e + 12) + 'Q8 ' + (e + 24) + ' 16 ' + (e + 18) + 'Q24 ' + (e + 36) + ' 36 ' + (e + 26) + 'Q50 ' + (e + 48) + ' 64 ' + (e + 34) + 'Q' + (c - 8) + ' ' + (e + 54) + ' ' + (c + 10) + ' ' + (e + 38) + 'Q' + (w - 62) + ' ' + (e + 48) + ' ' + (w - 50) + ' ' + (e + 32) + 'Q' + (w - 32) + ' ' + (e + 38) + ' ' + (w - 24) + ' ' + (e + 22) + 'Q' + (w - 8) + ' ' + (e + 24) + ' ' + (w - 3) + ' ' + (e + 10) + 'V' + (e + 2) + 'Z" fill="#2FB57E" stroke="' + OL + '" stroke-width="3.500" stroke-linejoin="round"/>' +
        '<ellipse cx="' + c + '" cy="' + (e + 3) + '" rx="' + (c - 3) + '" ry="' + e + '" fill="#6FE3A6" stroke="' + OL + '" stroke-width="3.500"/><ellipse class="w-top" cx="' + c + '" cy="' + (e + 2) + '" rx="' + (c - 20) + '" ry="' + (e - 8) + '" fill="#9CF2C4"/>' +
        [[.14, .9], [.8, 1.5], [.55, 1.64]].map(([x, y]) => '<path d="M' + w * x + ' ' + e * y + 'q-3-9-6-9m6 9q0-11 1-12m-1 12q3-8 7-8" stroke="#2FB57E" stroke-width="2.600" fill="none" stroke-linecap="round"/>').join('') + '</svg>'; },
    stone: (x, y, k) => '<g class="w-st" data-k="' + k + '"><path d="M' + (x - 13) + ' ' + y + 'Q' + (x - 8) + ' ' + (y + 17) + ' ' + x + ' ' + (y + 19) + 'Q' + (x + 8) + ' ' + (y + 17) + ' ' + (x + 13) + ' ' + y + 'Z" fill="#7A4BE0" stroke="' + OL + '" stroke-width="2.600"/><ellipse class="s-t" cx="' + x + '" cy="' + y + '" rx="13.500" ry="5.800" stroke="' + OL + '" stroke-width="2.600"/></g>',
  },
  /* 2: the roofs of a city at night */
  city: {
    cls: 'wc', end: '#0D0824',
    sky: 'linear-gradient(180deg,#0D0824 0%,#1D1150 34%,#43218F 66%,#A23BA8 90%,#FF7A8A 100%)',
    far() { const r = rnd(5); let h = ''; for (let k = 0; k < 120; k++) h += '<circle class="' + (k % 5 ? '' : 'w-tw') + '" cx="' + (r() * W).toFixed(0) + '" cy="' + (r() * 1150).toFixed(0) + '" r="' + (.7 + r() * 1.5).toFixed(1) + '" fill="#fff" opacity="' + (.4 + r() * .6).toFixed(2) + '"/>';
      h += '<g transform="translate(292 250)"><circle r="70" fill="#C9B6FF" opacity=".12"/><circle r="46" fill="#F3ECFF"/><circle cx="-14" cy="-10" r="8" fill="#DCCFF8"/><circle cx="12" cy="14" r="11" fill="#DCCFF8"/><circle cx="18" cy="-18" r="5" fill="#DCCFF8"/></g>';
      let x = -20; while (x < W) { const w = 34 + r() * 40, t = 840 + r() * 170; h += '<rect x="' + x.toFixed(0) + '" y="' + t.toFixed(0) + '" width="' + w.toFixed(0) + '" height="900" fill="#2A1466"/>'; for (let y = t + 14; y < t + 260; y += 18) for (let q = x + 8; q < x + w - 8; q += 13) if (r() > .55) h += '<rect x="' + q.toFixed(0) + '" y="' + y.toFixed(0) + '" width="5" height="8" fill="#FFCF6B" opacity=".5"/>'; x += w + 2; } return h; },
    mid(M) { const r = rnd(29); let h = ''; for (let k = 0; k < Math.ceil(M.WH / 250); k++) { const w = 70 + r() * 30, x = k % 2 ? W - w + 34 : -34, t = 150 + k * 190; h += '<rect x="' + x.toFixed(0) + '" y="' + t + '" width="' + w.toFixed(0) + '" height="1600" fill="#25115E" stroke="#160A3D" stroke-width="3"/>'; for (let y = t + 18; y < t + 190; y += 24) for (let q = x + 10; q < x + w - 12; q += 18) h += '<rect x="' + q.toFixed(0) + '" y="' + y + '" width="9" height="13" rx="1.500" fill="' + (r() > .6 ? '#FFCF6B' : '#37208A') + '"/>'; }
      return h; },
    station(i, goal) { const w = goal ? 252 : 190, d = 470, r = rnd(31 + i * 7), body = ['#5A35C8', '#3D2BA6', '#7A2FB8', '#4B2AB5'][i % 4], sd = ['#43249E', '#2C1E80', '#5C2090', '#371C8C'][i % 4]; let win = '';
      for (let y = 92; y < d; y += 32) for (let q = 20; q < w - 40; q += 26) win += '<rect x="' + q + '" y="' + y + '" width="13" height="18" rx="2" fill="' + (r() > .45 ? '#FFD36E' : '#2A1670') + '"/>';
      return '<svg class="w-plat" viewBox="0 0 ' + w + ' ' + d + '" width="' + w + '"><path d="M8 34V' + d + 'H' + (w - 8) + 'V34Z" fill="' + body + '" stroke="' + OL + '" stroke-width="3.500"/><path d="M' + (w - 34) + ' 60V' + d + 'H' + (w - 8) + 'V34Z" fill="' + sd + '"/>' + win +
        '<path d="M4 34H' + (w - 4) + 'V62Q' + (w - 4) + ' 66 ' + (w - 8) + ' 66H8Q4 66 4 62Z" fill="#8B63F7" stroke="' + OL + '" stroke-width="3.500"/><path d="M24 6H' + (w - 24) + 'L' + (w - 4) + ' 40Q' + (w - 4) + ' 44 ' + (w - 8) + ' 44H8Q4 44 4 40Z" fill="#B39BFF" stroke="' + OL + '" stroke-width="3.500" stroke-linejoin="round"/><path class="w-top" d="M34 12H' + (w - 34) + 'L' + (w - 20) + ' 37H20Z" fill="#CDBDFF"/></svg>'; },
    stone: (x, y, k) => '<g class="w-st" data-k="' + k + '"><circle class="s-g" cx="' + x + '" cy="' + y + '" r="11"/><circle class="s-t" cx="' + x + '" cy="' + y + '" r="6"/></g>',
  },
  /* 3: a mountain to the top */
  peak: {
    cls: 'wp', end: '#E4F7FF',
    sky: 'linear-gradient(180deg,#2B7BEA 0%,#58B0FA 30%,#9AD9FF 62%,#E4F7FF 100%)',
    far() { const r = rnd(11); let h = '<g transform="translate(80 210)"><circle r="66" fill="#FFF0A8" opacity=".4"/><circle r="42" fill="#FFD84A"/></g>'; for (let k = 0; k < 8; k++) h += cloud(r() * 330 - 40, 70 + k * 120, .8 + r() * .7, '#fff', .75);
      h += '<path d="M-20 1200L60 760L120 900L200 640L290 880L340 790L420 1200Z" fill="#8FB6F2"/><path d="M60 760L36 892L58 868L76 900L92 834ZM200 640L164 752L188 738L206 770L228 744L240 750Z" fill="#fff" opacity=".85"/>'; return h; },
    mid() { return ''; },
    ground(M) { const { N, WH, at } = M, f = (WH - 420) / 1864, Y = (o) => (WH - o * f).toFixed(0); let h = '<path d="M-10 ' + WH + 'V' + Y(640) + 'L26 ' + Y(900) + 'L10 ' + Y(1120) + 'L66 ' + Y(1380) + 'L60 ' + Y(1520) + 'L120 ' + Y(1780) + 'L150 200L196 120L244 200L276 ' + Y(1780) + 'L326 ' + Y(1500) + 'L318 ' + Y(1330) + 'L380 ' + Y(1090) + 'L366 ' + Y(900) + 'L402 ' + Y(640) + 'V' + WH + 'Z" fill="#7C6AD9" stroke="' + OL + '" stroke-width="3.500" stroke-linejoin="round"/>';
      const r = rnd(41); for (let k = 0; WH - 60 - k * 78 > 560; k++) { const y = WH - 60 - k * 78, x = 60 + r() * 250; h += '<path d="M' + x.toFixed(0) + ' ' + y + 'l22-30 18 14 20-24 16 40z" fill="' + (k % 2 ? '#6A57C8' : '#917FEA') + '"/>'; }
      for (const [x, y] of [[20, 90], [352, 150], [48, 330], [346, 470], [30, 600], [360, 660], [330, 60]]) { const ty = WH - y; h += '<g transform="translate(' + x + ' ' + ty + ')"><rect x="-4" y="-8" width="8" height="16" fill="#7A5233" stroke="' + OL + '" stroke-width="2.600"/><path d="M0-66L24-30H14L30-6H-30L-14-30H-24Z" fill="#2FB57E" stroke="' + OL + '" stroke-width="3" stroke-linejoin="round"/><path d="M-4-52L-12-36" stroke="#9CF2C4" stroke-width="3.500" stroke-linecap="round"/></g>'; }
      h += '<path d="M150 200L196 120L244 200L262 330L232 300L214 346L190 300L168 340L150 306L132 340Z" fill="#fff" stroke="' + OL + '" stroke-width="3.500" stroke-linejoin="round"/>';
      let d = ''; for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1), m = (a.y + b.y) / 2; d += (i ? '' : 'M' + a.x + ' ' + (a.y + 8)) + 'C' + a.x + ' ' + m + ' ' + b.x + ' ' + (m + 20) + ' ' + b.x + ' ' + (b.y + 8); }
      return h + '<path d="' + d + '" transform="translate(0 9)" fill="none" stroke="' + OL + '" stroke-width="44" stroke-linecap="round"/><path d="' + d + '" transform="translate(0 7)" fill="none" stroke="#C98A4A" stroke-width="37" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#FFD9A0" stroke-width="37" stroke-linecap="round"/>'; },
    station(i, goal) { const w = goal ? 236 : 176, e = goal ? 34 : 27, c = w / 2; return '<svg class="w-plat" viewBox="0 0 ' + w + ' ' + (e * 2 + 30) + '" width="' + w + '"><path d="M3 ' + (e + 3) + 'V' + (e + 20) + 'A' + (c - 3) + ' ' + e + ' 0 0 0 ' + (w - 3) + ' ' + (e + 20) + 'V' + (e + 3) + 'Z" fill="#5A3BC4" stroke="' + OL + '" stroke-width="3.500"/><ellipse cx="' + c + '" cy="' + (e + 3) + '" rx="' + (c - 3) + '" ry="' + e + '" fill="#A78BFF" stroke="' + OL + '" stroke-width="3.500"/><ellipse class="w-top" cx="' + c + '" cy="' + (e + 2) + '" rx="' + (c - 18) + '" ry="' + (e - 8) + '" fill="#CDBDFF"/></svg>'; },
    stone: (x, y, k) => '<g class="w-st" data-k="' + k + '"><ellipse class="s-t" cx="' + x + '" cy="' + (y + 6) + '" rx="8" ry="4.600" stroke="' + OL + '" stroke-width="2"/></g>',
  },
};

class Map3 {
  /* list: for each exercise how many sets it has and what stands on its station */
  constructor(box, theme, list, fig) {
    const sets = list.map((x) => x.sets), N = list.length, M = plan(N), { WH, at, arc } = M;
    Object.assign(this, M); this.box = box; this.T = WORLD[theme]; this.sets = sets; this.cur = 0; this.done = sets.map(() => 0); this.ax = 0; this.ay = 0; this.camY = 0;
    const T = this.T, sc = this.sc = (box.clientWidth || W) / W; this.vh = (box.clientHeight || 800) / sc;
    let stones = ''; for (let i = 0; i < N; i++) for (let k = 1; k < 6; k++) { const t = .1 + k * .135, [x, y] = arc(i, t); stones += T.stone(+x.toFixed(1), +(y + 4).toFixed(1), i * 5 + k - 1); }
    let st = ''; for (let i = N; i >= 0; i--) { const p = at(i), goal = i === N; st += '<div class="w-s' + (goal ? ' end' : '') + '" data-i="' + i + '" style="left:' + p.x + 'px;top:' + p.y + 'px">' + '<div class="w-sb">' + T.station(i, goal) +
      (goal ? '<span class="w-gl"></span><span class="w-flag l">' + FLAG + '</span><span class="w-chest">' + boxSVG(2) + '</span><span class="w-flag r">' + FLAG + '</span>' : '<span class="w-pr ' + (p.side < 0 ? 'l' : 'r') + '">' + prop(list[i].prop) + '</span><span class="w-ls">' + lights(sets[i], 100) + '</span><span class="w-ok">' + CHECK + '</span>') + '</div></div>'; }
    box.className = 'world ' + T.cls; box.style.setProperty('--wsky', T.end); box.innerHTML = '<div class="w-sky" style="background:' + T.sky + '"></div><svg class="w-far" width="390" height="1250" viewBox="0 0 390 1250">' + T.far() + '</svg><svg class="w-mid" width="390" height="' + WH + '" viewBox="0 0 390 ' + WH + '">' + T.mid(M) + '</svg>' +
      '<div class="w-main" style="height:' + WH + 'px"><svg class="w-ground" width="390" height="' + WH + '" viewBox="0 0 390 ' + WH + '">' + (T.ground ? T.ground(M) : '') + (theme === 'city' ? '' : stones) + '</svg>' + st + (theme === 'city' ? '<svg class="w-ground over" width="390" height="' + WH + '" viewBox="0 0 390 ' + WH + '">' + stones + '</svg>' : '') + '<div class="w-av"><span class="w-sh"></span><div class="w-avb">' + fig + '</div></div><div class="w-fx"></div></div><div class="w-dust"></div>';
    const q = (s) => box.querySelector(s); this.main = q('.w-main'); this.far = q('.w-far'); this.mid = q('.w-mid'); this.av = q('.w-av'); this.avb = q('.w-avb'); this.shd = q('.w-sh'); this.fx = q('.w-fx'); this.svg = q('.w-avb svg');
    let d = ''; const r = rnd(3); for (let k = 0; k < 14; k++) d += '<i style="left:' + (r() * 100).toFixed(0) + '%;--s:' + (3 + r() * 5).toFixed(1) + 'px;--t:' + (7 + r() * 9).toFixed(1) + 's;--d:-' + (r() * 14).toFixed(1) + 's"></i>'; q('.w-dust').innerHTML = d;
    this.paint(); this.put(0); this.cam(this.camOf(0));
  }
  st(i) { return this.box.querySelector('.w-s[data-i="' + i + '"]'); }
  stand(i) { const p = this.at(i); return i === this.N ? [p.x + 54, p.y + 12] : [p.x - p.side * 34, p.y + 6]; }
  camOf(i) { const p = this.at(i); return Math.max(0, Math.min(this.WH - this.vh, p.y - this.vh * .56)); }
  cam(y) { this.camY = y; const s = this.sc, p = y / (this.WH - this.vh); this.main.style.transform = 'scale(' + s + ') translate3d(0,' + (-y).toFixed(1) + 'px,0)'; this.mid.style.transform = 'scale(' + s + ') translate3d(0,' + (-y * .62 - 60).toFixed(1) + 'px,0)'; this.far.style.transform = 'scale(' + s + ') translate3d(0,' + (-p * (1250 - this.vh)).toFixed(1) + 'px,0)'; }
  pos(x, y, h, sx, sy, r) { this.ax = x; this.ay = y; this.av.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; this.avb.style.transform = 'translate3d(0,' + (-(h || 0)).toFixed(1) + 'px,0) rotate(' + (r || 0).toFixed(1) + 'deg) scale(' + (sx || 1).toFixed(3) + ',' + (sy || 1).toFixed(3) + ')'; const k = Math.max(.3, 1 - (h || 0) / 190); this.shd.style.transform = 'scale(' + k.toFixed(2) + ')'; this.shd.style.opacity = (k * .5).toFixed(2); }
  put(i) { const [x, y] = this.stand(i); this.pos(x, y); }
  pose(c) { this.svg.classList.remove('flex', 'cheer', 'wave', 'grin'); if (c) for (const x of c.split(' ')) this.svg.classList.add(x); }
  /* a station with no sets left today is passed over; the stones light up behind what was done */
  paint() {
    const D = this.done;
    for (let i = 0; i < this.N; i++) {
      const s = this.st(i), off = !this.sets[i], dn = !off && D[i] >= this.sets[i];
      s.classList.toggle('off', off); s.classList.toggle('dn', dn); s.classList.toggle('cur', i === this.cur); s.classList.toggle('nxs', i !== this.cur && !dn);
      [...s.querySelectorAll('.w-l')].forEach((l, k) => { l.classList.toggle('on', k < D[i]); l.classList.remove('pop'); });
    }
    this.st(this.N).classList.toggle('cur', this.cur === this.N);
    for (const g of this.box.querySelectorAll('.w-st')) { const k = Math.floor(+g.dataset.k / 5); g.classList.toggle('on', k < this.cur && (!this.sets[k] || D[k] >= this.sets[k])); }
  }
  /* the world as the log has it, with no movement: the lifter stands on station i */
  still(i, done) {
    this.fx.textContent = ''; this.cur = i; this.done = done.slice(); this.av.style.opacity = 1;
    for (const x of this.box.querySelectorAll('.w-s')) x.classList.remove('hid', 'pop');
    this.paint(); this.put(i); this.cam(this.camOf(i)); this.pose('grin');
  }
  burst(x, y, n, cols, pow) { const r = Math.random; for (let k = 0; k < n; k++) { const e = document.createElement('i'), a = r() * Math.PI * 2, v = (pow || 80) * (.45 + r() * .8), star = k % 3 === 0; e.className = star ? 'bit star' : 'bit'; e.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + cols[k % cols.length] + ';--x:' + (Math.cos(a) * v).toFixed(0) + 'px;--y:' + (Math.sin(a) * v - 30).toFixed(0) + 'px;--r:' + (r() * 720 - 360).toFixed(0) + 'deg;width:' + (star ? 16 : 6 + r() * 6) + 'px;height:' + (star ? 16 : 6 + r() * 7) + 'px;animation-duration:' + (600 + r() * 500).toFixed(0) + 'ms'; this.fx.appendChild(e); setTimeout(() => e.remove(), 1200); } }
  dust(x, y) { for (const d of [-1, -.6, .6, 1]) { const e = document.createElement('i'); e.className = 'du'; e.style.cssText = 'left:' + x + 'px;top:' + y + 'px;--x:' + d * 52 + 'px;--k:' + (1.2 - Math.abs(d) * .3); this.fx.appendChild(e); setTimeout(() => e.remove(), 620); } }
  dip(i, pow) { const b = this.st(i).firstElementChild; b.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(' + (pow || 14) + 'px)', offset: .18 }, { transform: 'translateY(-5px)', offset: .48 }, { transform: 'translateY(2px)', offset: .72 }, { transform: 'translateY(0)' }], { duration: 700, easing: 'ease-out' }); }
  /* a fall from the sky onto a station */
  async land(i, from) { const [x, y] = this.stand(i); this.av.style.opacity = 1; this.pose('cheer'); await tween(620, (e, p) => this.pos(x, y, from * (1 - p * p), .92, 1.1, (1 - p) * -360), EZ.lin); this.pose('grin'); this.dust(x, y); this.dip(i, 18); sfx('land'); haptic('heavy'); await this.squash(x, y); }
  async squash(x, y, ms) { await tween(90, (e) => this.pos(x, y, 0, 1 + .24 * e, 1 - .28 * e), EZ.out); await tween(ms || 460, (e) => this.pos(x, y, 0, 1.24 - .24 * e, .72 + .28 * e), EZ.el); }
  /* from one station to the next: a crouch, small hops over the stones, a big jump with a turn, and a landing that shakes the place */
  async go(to) {
    const i = this.cur, j = to == null ? i + 1 : to; if (j === i || j > this.N) return;
    /* the stones are there only on the way up to the next station; to any other one it is a single long jump */
    const a = this.stand(i), b = this.stand(j), c0 = this.camY, c1 = this.camOf(j), dir = b[0] > a[0] ? 1 : -1, near = j === i + 1, pts = [a];
    if (near) for (const k of [1, 3, 5]) { const q = this.arc(i, .1 + k * .135); pts.push([q[0], q[1] + 8]); }
    pts.push(b); const L = pts.length - 1;
    this.pose('grin'); await tween(150, (e) => this.pos(a[0], a[1], 0, 1 + .16 * e, 1 - .22 * e), EZ.out);
    for (let s = 0; s < L; s++) {
      const p = pts[s], q = pts[s + 1], last = s === L - 1, ms = !last ? 250 : near ? 560 : 900, up = !last ? 42 : near ? 112 : 190; if (last) this.pose('cheer');
      await tween(ms, (e, t) => {
        const h = Math.sin(Math.PI * t) * up, v = Math.cos(Math.PI * t);
        this.pos(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, h, 1 - Math.abs(v) * .09, 1 + Math.abs(v) * .13, last ? dir * 360 * EZ.io(t) : dir * 9 * v);
        this.cam(c0 + (c1 - c0) * EZ.io((s + t) / L));
      }, EZ.lin);
      if (last) break;
      const n = i * 5 + [0, 2, 4][s]; for (const g of this.box.querySelectorAll('.w-st')) if (+g.dataset.k <= n && +g.dataset.k >= i * 5) g.classList.add('on');
      this.dust(q[0], q[1]); sfx('hop', s * 2); haptic('step'); await tween(50, () => this.pos(q[0], q[1], 0, 1.18, .8), EZ.lin);
    }
    this.cur = j; this.paint(); this.pose('grin'); this.dust(b[0], b[1]); this.dip(j, 20); sfx('land'); haptic('select'); await this.squash(b[0], b[1]); this.cam(c1);
  }
  shake() { this.box.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'translateY(-3px)' }, { transform: 'none' }], { duration: 240 }); }
  /* one more set on the station: its light comes on; with the last one the whole station turns gold */
  async set(done) {
    const i = this.cur, p = this.at(i), [x, y] = this.stand(i); this.done = done.slice(); const n = this.done[i], full = n >= this.sets[i];
    this.pose('flex grin'); const l = this.st(i).querySelectorAll('.w-l')[n - 1]; if (l) l.classList.add('on', 'pop');
    this.burst(p.x, p.y + 44, 10, ['#FFD84A', '#fff', '#B7A0FF'], 60);
    await tween(420, (e, t) => this.pos(x, y, Math.sin(Math.PI * t) * 26, 1, 1), EZ.lin); await this.squash(x, y, 320);
    if (!full) { this.pose('grin'); return; }
    this.paint(); this.dip(i, 10); this.burst(p.x, p.y - 20, 30, ['#FFD84A', '#FF5A6E', '#6FE3A6', '#8B63F7', '#fff'], 150); sfx('coin', 5); haptic('success'); this.pose('cheer');
    await tween(300, (e, t) => this.pos(x, y, Math.sin(Math.PI * t) * 46, 1, 1), EZ.lin); await this.squash(x, y, 300); this.pose('grin');
  }
  /* at the top: the chest, the flags and four rounds of paper */
  async top() {
    const p = this.at(this.N); this.pose('cheer grin'); sfx('done'); haptic('heavy');
    for (let k = 0; k < 4; k++) { this.burst(p.x + (k % 2 ? 80 : -80), p.y - 90 - k * 20, 28, ['#FFD84A', '#FF5A6E', '#6FE3A6', '#B7A0FF', '#fff'], 170); await tween.wait(420); }
  }
  /* the start of a workout: from the prize at the top all the way down, and the lifter drops in */
  async intro() { this.av.style.opacity = 0; const top = this.camOf(this.N), end = this.camOf(this.cur); this.cam(top); for (let i = 0; i < this.N; i++) this.st(i).classList.add('hid'); this.st(this.N).classList.add('cur'); await tween.wait(520);
    const seen = {}; await tween(1700, (e) => { this.cam(top + (end - top) * e); for (let i = this.N - 1; i >= 0; i--) if (!seen[i] && this.at(i).y < this.camY + this.vh * .8) { seen[i] = 1; this.st(i).classList.remove('hid'); this.st(i).classList.add('pop'); } }, EZ.io); for (let i = 0; i < this.N; i++) this.st(i).classList.remove('hid');
    const p = this.at(this.cur); this.st(this.N).classList.remove('cur'); await this.land(this.cur, 620); this.shake(); this.burst(p.x, p.y, 18, ['#FFD84A', '#fff', '#B7A0FF'], 110); this.pose('flex grin'); await tween.wait(420); this.pose('grin'); }
}
const CHECK = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#FFC21F" stroke="' + OL + '" stroke-width="3.500"/><path d="M12 21l6 6 11-13" fill="none" stroke="' + OL + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FLAG = '<svg viewBox="0 0 44 92"><path d="M8 4V90" stroke="' + OL + '" stroke-width="7" stroke-linecap="round"/><path d="M8 4V90" stroke="#E9E6F7" stroke-width="2.600" stroke-linecap="round"/><path class="w-fl" d="M10 8Q22 2 40 10L34 22L40 34Q22 26 10 34Z" fill="#FF5A6E" stroke="' + OL + '" stroke-width="3.500" stroke-linejoin="round"/></svg>';

return { make: (box, theme, list, fig) => new Map3(box, theme, list, fig), propOf };
})();
