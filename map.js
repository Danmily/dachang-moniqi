// 园区地图：静态底图预渲染，小人和光线每帧画。对外只暴露 World。

const T = 32, MW = 28, MH = 20;
const ZONES = [
  // id, x, y, w, h, 地板色, 站位, 门
  ['boss', 1, 2, 5, 3, '#c08a5e', [3, 4], [3, 5]], ['room', 7, 2, 6, 3, '#8f7fe6', [9, 4], [9, 5]], ['hr', 14, 2, 4, 3, '#f5a9b8', [16, 4], [16, 5]],
  ['sec', 19, 2, 4, 3, '#98a2b8', [20, 4], [20, 5]], ['stair', 24, 2, 3, 3, '#b4b2b6', [25, 4], [25, 5]],
  ['desk', 1, 8, 11, 6, '#6d88f5', [5, 10], null], ['biz', 13, 8, 7, 6, '#f5a35c', [16, 11], null], ['dev', 21, 8, 6, 6, '#58b592', [24, 11], null],
  ['wc', 1, 16, 4, 3, '#bfe6ee', [2, 18], [3, 15]], ['tea', 6, 16, 6, 3, '#ffd55e', [8, 18], [6, 15]], ['food', 13, 16, 6, 3, '#f7b990', [15, 18], [18, 15]],
  ['gym', 20, 16, 4, 3, '#86c77f', [21, 18], [21, 15]], ['gate', 25, 15, 2, 4, '#6274a8', [25, 17], null]
];
const FURN = [
  ['bigdesk', 2, 3, 3], ['shelf', 1, 2, 1], ['plant', 5, 2], ['table', 8, 3, 4], ['board', 9, 1, 3], ['bigdesk', 15, 3, 2], ['plant', 14, 2], ['tissue', 16, 3],
  ['bigdesk', 19, 3, 3], ['server', 22, 2], ['steps', 24, 2, 3],
  ...[2, 5, 8].flatMap(x => [['ws', x, 9, 2], ['ws', x, 12, 2]]), ['plant', 11, 8], ['printer', 11, 13],
  ...[14, 17].flatMap(x => [['ws', x, 9, 2], ['ws', x, 12, 2]]), ['kpi', 19, 8], ['plant', 13, 8],
  ['ws', 22, 9, 2], ['ws', 25, 9, 2], ['ws', 22, 12, 2], ['ws', 25, 12, 2],
  ['stall', 1, 16, 1], ['stall', 2, 16, 1], ['sink', 4, 16, 1], ['bar', 7, 16, 4], ['fridge', 11, 16], ['bar2', 13, 16, 5], ['round', 13, 18], ['round', 17, 17],
  ['mill', 20, 17], ['mill', 23, 17], ['turn', 26, 16]
];
// 人物站位：[npc, x, y, 朝向, 下班时刻]
const FOLK = [
  ['boss', 3, 2, 0, 1290], ['hr', 15, 2, 0, 1140], ['qin', 20, 2, 0, 1200], ['chen', 2, 10, 2, 1500], ['jie', 8, 10, 2, 1135], ['fang', 2, 13, 2, 1230], ['susu', 5, 13, 2, 1170], ['lu', 8, 13, 2, 1080],
  ['wang', 14, 10, 2, 1260], ['lin', 17, 10, 2, 1185], ['zhou', 14, 13, 2, 1320], ['kevin', 17, 13, 2, 1230], ['zhao', 19, 10, 0, 1200], ['bai', 22, 10, 2, 1400], ['adm', 10, 17, 0, 1110]
];
const EXTRA = [{ sk: '#eec39d', hc: '#24242e', h: 1, top: '#3c5c52', gl: 1 }, { sk: '#f4cba8', hc: '#33251f', h: 0, top: '#8d99ad', gl: 0 }];

const World = (() => {
  let cv, cx, base, grid, reg, P, path = [], keys = {}, raf = 0, last = 0, tnow = 0, onArrive = () => {}, onZone = () => {}, view = { s: 1, ox: 0, oy: 0 }, info = {}, still = false, cssW = 0, cssH = 0, dpr = 1;
  const zone = id => ZONES.find(z => z[0] === id);
  const R = (c, x, y, w, h, f, r = 0) => { c.fillStyle = f; if (r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); } else c.fillRect(x, y, w, h); };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

  function build() {
    grid = Array.from({ length: MH }, () => Array(MW).fill(0)); reg = Array.from({ length: MH }, () => Array(MW).fill(null));
    const wall = (x, y) => { if (x >= 0 && y >= 0 && x < MW && y < MH) grid[y][x] = 1; };
    for (let x = 0; x < MW; x++) { wall(x, 0); wall(x, 1); wall(x, 5); wall(x, 19); if (x < 25) wall(x, 15); }
    for (let y = 0; y < MH; y++) { wall(0, y); wall(27, y); }
    for (const x of [6, 13, 18, 23]) for (let y = 1; y < 6; y++) wall(x, y);
    for (const x of [5, 12, 19, 24]) for (let y = 15; y < 19; y++) wall(x, y);
    for (const [id, x, y, w, h, , , d] of ZONES) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) reg[j][i] = id; if (d) grid[d[1]][d[0]] = 0; }
    for (const [k, x, y, w = 1] of FURN) if (k !== 'board') for (let i = 0; i < w; i++) if (!grid[y][x + i]) grid[y][x + i] = 2;
    for (const [, x, y] of FOLK) if (!grid[y][x]) grid[y][x] = 3;
    base = document.createElement('canvas'); const k = 2; base.width = MW * T * k; base.height = MH * T * k;
    const c = base.getContext('2d'); c.scale(k, k);
    // 走廊水磨石
    R(c, 0, 0, MW * T, MH * T, '#f3efe8');
    let sd = 7; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) R(c, rn() * MW * T, rn() * MH * T, 2 + rn() * 3, 2 + rn() * 2, ['#d9d2c6', '#c9d2ee', '#f2cdbf', '#e3dccf'][i % 4], 1);
    for (const [id, x, y, w, h, col] of ZONES) {
      R(c, x * T, y * T, w * T, h * T, col);
      const tile = ['wc', 'food', 'sec'].includes(id), wood = ['boss', 'gym'].includes(id);
      for (let j = 0; j < h * (wood ? 3 : 1); j++) for (let i = 0; i < w; i++) {
        if (tile) { if ((i + j) % 2) R(c, (x + i) * T, (y + j) * T, T, T, shade(col, 0.18)); }
        else if (wood) { R(c, x * T, y * T + j * T / 3, w * T, 1, shade(col, -0.13)); if ((i + j) % 3 === 0) R(c, (x + i) * T, y * T + j * T / 3, 1, T / 3, shade(col, -0.13)); }
        else { R(c, (x + i) * T + 6, (y + j) * T + 9, 5, 2, shade(col, 0.16)); R(c, (x + i) * T + 20, (y + j) * T + 23, 5, 2, shade(col, -0.07)); }
      }
      if (!zone(id)[7] && id !== 'gate') { c.strokeStyle = shade(col, -0.16); c.lineWidth = 2; c.strokeRect(x * T + 1, y * T + 1, w * T - 2, h * T - 2); }
    }
    // 墙：下方不是墙的画立面，否则画顶面
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (grid[y][x] === 1) {
      const front = y + 1 < MH && grid[y + 1][x] !== 1;
      R(c, x * T, y * T, T, T, '#232a5e');
      if (front) { R(c, x * T, y * T + 6, T, T - 6, '#fbfaf7'); R(c, x * T, y * T + T - 5, T, 5, '#c9cde6'); R(c, x * T, y * T + T, T, 5, 'rgba(20,24,60,.16)'); }
      
    }
    for (const f of FURN) furn(c, ...f);
    for (const [id, , , , , , , d] of ZONES) if (d) { R(c, d[0] * T, d[1] * T, T, T, shade(zone(id)[5], 0.25)); R(c, d[0] * T, d[1] * T, 3, T, '#232a5e'); R(c, d[0] * T + T - 3, d[1] * T, 3, T, '#232a5e'); }
    R(c, 25 * T, 18 * T + 12, 2 * T, 20, '#3d4a78'); R(c, 25 * T + 6, 18 * T + 17, 52, 2, '#5a69a0'); R(c, 25 * T + 6, 18 * T + 23, 52, 2, '#5a69a0');
  }
  function furn(c, k, tx, ty, w = 1) {
    const x = tx * T, y = ty * T, W = w * T, sh = (a, b, d, e) => R(c, a, b, d, e, 'rgba(20,24,60,.18)', 4);
    if (k === 'ws') {
      sh(x + 2, y + 22, W - 2, 12); R(c, x + 1, y + 4, W - 2, 20, '#f6e3bd', 3); R(c, x + 1, y + 21, W - 2, 7, '#d8b77d', 2);
      R(c, x + 1, y - 7, W - 2, 12, '#dfe5ff', 3); R(c, x + 1, y + 2, W - 2, 3, '#aeb9ea');
      R(c, x + 14, y - 5, 24, 16, '#20264f', 2); R(c, x + 16, y - 3, 20, 12, '#7fd0ff', 1); R(c, x + 18, y, 12, 2, '#fff'); R(c, x + 18, y + 4, 8, 2, '#fff'); R(c, x + 24, y + 11, 4, 4, '#20264f');
      R(c, x + 16, y + 15, 20, 4, '#b9bfd6', 1); R(c, x + 44, y + 9, 7, 9, ['#ff5a45', '#ffd43b', '#fff'][(tx + ty) % 3], 2); R(c, x + 5, y + 9, 6, 9, '#fff'); R(c, x + 6, y + 10, 6, 9, '#ffe27a');
    } else if (k === 'bigdesk') {
      sh(x + 2, y + 20, W, 12); R(c, x + 2, y - 2, W - 4, 22, '#8a4f2f', 3); R(c, x + 2, y - 2, W - 4, 4, '#a96a45', 2); R(c, x + 2, y + 18, W - 4, 10, '#6b3a22', 2);
      R(c, x + 10, y - 8, 24, 16, '#20264f', 2); R(c, x + 12, y - 6, 20, 12, '#394587', 1); R(c, x + W - 22, y + 4, 12, 9, '#fff', 1); R(c, x + W - 20, y + 6, 8, 1, '#9aa'); R(c, x + W - 20, y + 9, 6, 1, '#9aa');
    } else if (k === 'table') {
      for (const i of [0.3, 1.4, 2.5]) { R(c, x + i * T + 8, y - 12, 18, 14, '#4b3fa6', 5); R(c, x + i * T + 8, y + 26, 18, 12, '#4b3fa6', 5); }
      sh(x + 4, y + 18, W - 6, 14); R(c, x, y - 2, W, 26, '#fdfcf8', 12); R(c, x, y + 14, W, 12, '#d6d2ea', 8); R(c, x, y - 2, W, 21, '#fdfcf8', 11);
      R(c, x + 20, y + 4, 14, 9, '#20264f', 2); R(c, x + 84, y + 5, 14, 9, '#20264f', 2); R(c, x + 56, y + 5, 10, 7, '#ffd43b', 1);
    } else if (k === 'board') {
      R(c, x, y + 7, W, 19, '#20264f', 2); R(c, x + 2, y + 9, W - 4, 15, '#fff', 1); R(c, x + 7, y + 13, 14, 7, '#ff5a45', 1); R(c, x + 30, y + 13, 14, 7, '#2f4bff', 1); R(c, x + 54, y + 13, 14, 7, '#ffd43b', 1); R(c, x + 21, y + 16, 9, 1, '#20264f'); R(c, x + 44, y + 16, 10, 1, '#20264f'); R(c, x + 74, y + 13, 16, 1, '#99a'); R(c, x + 74, y + 17, 11, 1, '#99a');
    } else if (k === 'plant') {
      sh(x + 6, y + 22, 22, 9); R(c, x + 9, y + 14, 14, 14, '#fff', 3); R(c, x + 9, y + 22, 14, 6, '#d5d8ea', 3);
      c.fillStyle = '#2c8f5a'; for (const [a, b, r] of [[16, 2, 9], [9, 8, 7], [23, 8, 7]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, 7); c.fill(); } c.fillStyle = '#4cb87b'; for (const [a, b, r] of [[14, 0, 5], [7, 6, 4], [21, 5, 4]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, 7); c.fill(); }
    } else if (k === 'shelf' || k === 'server' || k === 'fridge') {
      const col = k === 'shelf' ? '#7b4a2f' : k === 'server' ? '#2b325f' : '#eef1fb'; sh(x + 3, y + 24, 28, 8); R(c, x + 3, y - 16, 26, 44, col, 3);
      if (k === 'shelf') for (const [i, q] of [['#ffd43b', 0], ['#ff5a45', 1], ['#7fd0ff', 2]]) { R(c, x + 6, y - 12 + q * 13, 20, 9, '#5a3421'); R(c, x + 7 + q * 2, y - 11 + q * 13, 5, 8, i); R(c, x + 14, y - 10 + q * 13, 4, 7, '#fff'); }
      else if (k === 'server') for (let q = 0; q < 6; q++) { R(c, x + 6, y - 12 + q * 6, 20, 3, '#444d8c'); R(c, x + 7, y - 11 + q * 6, 2, 1, q % 2 ? '#7dff9b' : '#ff5a45'); } else { R(c, x + 3, y + 2, 26, 2, '#b9c0dc'); R(c, x + 24, y - 8, 2, 8, '#8d96bd'); R(c, x + 24, y + 7, 2, 10, '#8d96bd'); R(c, x + 7, y - 10, 8, 8, '#ffd43b'); }
    } else if (k === 'steps') { for (let i = 0; i < 6; i++) { R(c, x + 4, y + 26 - i * 9, W - 8, 9, i % 2 ? '#8b8a92' : '#a3a1aa'); R(c, x + 4, y + 26 - i * 9, W - 8, 2, '#d5d3da'); } R(c, x + 2, y - 24, 4, 60, '#ffb52e', 2); R(c, x + W - 6, y - 24, 4, 60, '#ffb52e', 2); }
    else if (k === 'printer') { sh(x + 4, y + 22, 26, 9); R(c, x + 4, y + 4, 24, 22, '#e6e9f7', 3); R(c, x + 4, y + 14, 24, 4, '#454e86'); R(c, x + 9, y - 2, 14, 8, '#fff'); R(c, x + 9, y + 18, 14, 9, '#fff'); }
    else if (k === 'kpi') { R(c, x + 2, y - 22, 28, 34, '#20264f', 2); R(c, x + 4, y - 20, 24, 30, '#fff', 1); R(c, x + 7, y - 4, 4, 11, '#2f4bff'); R(c, x + 13, y - 9, 4, 16, '#2f4bff'); R(c, x + 19, y - 1, 4, 8, '#ff5a45'); R(c, x + 7, y - 17, 17, 3, '#20264f'); }
    else if (k === 'stall') { R(c, x + 1, y - 18, 30, 46, '#eef9fb', 2); R(c, x + 4, y - 14, 24, 40, tx === 1 ? '#5fb7c7' : '#7fcbd8', 2); R(c, x + 23, y + 5, 3, 5, tx === 1 ? '#ff5a45' : '#fff', 1); }
    else if (k === 'sink') { R(c, x + 2, y - 14, 28, 20, '#dff5ff', 2); R(c, x + 5, y - 11, 9, 14, '#fff'); R(c, x + 2, y + 8, 28, 16, '#fff', 4); R(c, x + 8, y + 11, 16, 7, '#a9dbe6', 4); }
    else if (k === 'bar' || k === 'bar2') {
      sh(x + 2, y + 22, W, 10); R(c, x, y - 2, W, 14, '#fff', 3); R(c, x, y + 10, W, 18, k === 'bar' ? '#d9952b' : '#d4693f', 2);
      if (k === 'bar') { R(c, x + 8, y - 20, 24, 24, '#20264f', 3); R(c, x + 12, y - 15, 16, 7, '#ff5a45', 1); R(c, x + 16, y - 5, 8, 7, '#fff', 1); for (let i = 0; i < 4; i++) R(c, x + 48 + i * 13, y - 6, 8, 9, ['#ff5a45', '#2f4bff', '#2c8f5a', '#fff'][i], 2); R(c, x + 104, y - 8, 16, 11, '#e4572e', 2); }
      else for (let i = 0; i < 4; i++) { R(c, x + 10 + i * 36, y - 5, 26, 11, '#c5cae0', 2); R(c, x + 12 + i * 36, y - 4, 22, 7, ['#e4572e', '#ffd43b', '#2c8f5a', '#8a4f2f', '#f2e6cf'][i], 2); }
    } else if (k === 'round') { sh(x + 3, y + 16, 28, 12); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + 16, y + 12, 15, 11, 0, 0, 7); c.fill(); R(c, x + 10, y + 7, 12, 8, '#ff8a5c', 3); }
    else if (k === 'mill') { sh(x + 6, y + 20, 22, 11); R(c, x + 7, y - 2, 18, 30, '#20264f', 4); R(c, x + 10, y + 2, 12, 24, '#454e86', 2); R(c, x + 5, y - 14, 22, 10, '#ff5a45', 3); R(c, x + 9, y - 12, 14, 5, '#7fd0ff', 1); }
    else if (k === 'turn') { R(c, x + 6, y - 6, 20, 30, '#e6e9f7', 4); R(c, x + 6, y + 14, 20, 10, '#aab3d8', 4); R(c, x + 11, y, 10, 5, '#5be39a', 2); R(c, x - 18, y + 6, 24, 4, '#ff5a45', 2); }
    else if (k === 'tissue') { R(c, x + 6, y + 6, 14, 8, '#7fd0ff', 2); R(c, x + 10, y + 1, 7, 7, '#fff', 2); }
  }

  function person(c, x, y, n, o = {}) {
    const w = o.walk ? Math.sin(tnow / 70) : 0, bob = o.walk ? Math.abs(w) * 1.6 : still ? 0 : Math.sin(tnow / 620 + x) * 0.7, back = o.dir === 2;
    const X = x + T / 2, Y = y + T - 3;
    c.fillStyle = 'rgba(20,24,60,.22)'; c.beginPath(); c.ellipse(X, Y + 1, 11, 4.5, 0, 0, 7); c.fill();
    if (!o.sit) { R(c, X - 6, Y - 9 + Math.max(0, w) * -3, 5, 10, '#2a3160', 2); R(c, X + 1, Y - 9 + Math.max(0, -w) * -3, 5, 10, '#2a3160', 2); }
    const by = Y - 24 - bob;
    R(c, X - 9, by, 18, 18, n.top, 6); R(c, X + 3, by + 1, 6, 16, shade(n.top, -0.16), 5);
    R(c, X - 12, by + 3 + w * 2, 5, 11, shade(n.top, -0.08), 3); R(c, X + 7, by + 3 - w * 2, 5, 11, shade(n.top, -0.2), 3);
    if (!back) { c.strokeStyle = o.lan || '#ffd43b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X - 4, by + 1); c.lineTo(X, by + 9); c.lineTo(X + 4, by + 1); c.stroke(); R(c, X - 3, by + 8, 6, 7, '#fff', 1); }
    const hy = by - 17;
    if (n.bot) {
      const ln = (a, b) => { c.strokeStyle = shade(n.sk, -0.3); c.lineWidth = 2; c.beginPath(); c.moveTo(X + a, hy + 1); c.lineTo(X + b, hy - 6); c.stroke(); c.fillStyle = n.hc; c.beginPath(); c.arc(X + b, hy - 7, 2.6, 0, 7); c.fill(); };
      if (n.h === 'a') ln(0, 0); else if (n.h === 'b') { ln(-5, -8); ln(5, 8); } else R(c, X - 7, hy - 5, 14, 8, n.hc, 5);
      R(c, X - 12, hy + 6, 24, 7, shade(n.sk, -0.24), 2); R(c, X - 10, hy, 20, 18, n.sk, 5); if (n.worn) R(c, X + 4, hy + 1, 4, 3, '#a8643a', 1);
      if (!back) { const lx = o.dir === 1 ? 1.5 : o.dir === 3 ? -1.5 : 0; R(c, X - 7.5, hy + 4, 15, 11, '#17204f', 3); R(c, X - 5 + lx, hy + 7, 3, 4, '#7df0ff', 1); R(c, X + 2 + lx, hy + 7, 3, 4, '#7df0ff', 1); }
      return;
    }
    if (n.h === 2) R(c, X - 11, hy + 2, 22, 24, n.hc, 9); if (n.h === 6) R(c, X - 11, hy + 1, 22, 18, n.hc, 8); if (n.h === 3) { c.fillStyle = n.hc; c.beginPath(); c.arc(X, hy - 3, 5.5, 0, 7); c.fill(); }
    R(c, X - 9.5, hy, 19, 19, n.sk, 8);
    if (back) { if (n.h === 4) R(c, X - 10, hy + 7, 20, 9, n.hc, 5); else R(c, X - 10, hy - 2, 20, n.h === 2 ? 24 : 17, n.hc, 8); }
    else {
      c.fillStyle = n.hc;
      if (n.h === 4) { R(c, X - 10.5, hy + 6, 4, 8, n.hc, 2); R(c, X + 6.5, hy + 6, 4, 8, n.hc, 2); R(c, X - 3, hy - 1, 1.5, 3, n.hc); R(c, X + 1, hy - 1, 1.5, 3, n.hc); }
      else { R(c, X - 10, hy - 2, 20, n.h === 1 ? 5 : 8, n.hc, 5); if (n.h === 5) { R(c, X - 10, hy + 2, 5, 7, n.hc, 3); R(c, X + 5, hy + 2, 5, 7, n.hc, 3); } if (n.h === 0) R(c, X - 10, hy + 2, 8, 6, n.hc, 3); }
      if (n.thin) { R(c, X - 2, hy - 1, 2, 6, n.sk); R(c, X + 3, hy, 1.5, 5, n.sk); }
      const lx = o.dir === 1 ? 2 : o.dir === 3 ? -2 : 0; R(c, X - 5 + lx, hy + 9, 2.6, 3.4, '#1d2146', 1); R(c, X + 2.6 + lx, hy + 9, 2.6, 3.4, '#1d2146', 1);
      if (n.gl) { c.strokeStyle = '#1d2146'; c.lineWidth = 1; c.strokeRect(X - 6.5 + lx, hy + 8, 5.6, 5.4); c.strokeRect(X + 1 + lx, hy + 8, 5.6, 5.4); }
      R(c, X - 2 + lx, hy + 14.5, 4, 1.4, '#a04a3c', 1);
    }
  }

  function bfs(sx, sy, tx, ty) {
    if (grid[ty]?.[tx] !== 0) { let b = null, bd = 9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (grid[ty + j]?.[tx + i] === 0 && Math.hypot(i, j) < bd) { bd = Math.hypot(i, j); b = [tx + i, ty + j]; } if (!b) return []; [tx, ty] = b; }
    const from = {}, k = (x, y) => y * MW + x, Q = [[sx, sy]]; from[k(sx, sy)] = -1;
    while (Q.length) { const [x, y] = Q.shift(); if (x === tx && y === ty) break; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b; if (grid[ny]?.[nx] === 0 && from[k(nx, ny)] === undefined) { from[k(nx, ny)] = k(x, y); Q.push([nx, ny]); } } }
    if (from[k(tx, ty)] === undefined) return []; const out = []; let c = k(tx, ty); while (c !== k(sx, sy)) { out.unshift([c % MW, Math.floor(c / MW)]); c = from[c]; } return out;
  }

  function frame(t) {
    raf = 0; const dt = Math.min(120, t - last || 16); last = t; tnow = t;
    if (!path.length && !info.lock) { const d = keys.ArrowLeft || keys.a ? [-1, 0] : keys.ArrowRight || keys.d ? [1, 0] : keys.ArrowUp || keys.w ? [0, -1] : keys.ArrowDown || keys.s ? [0, 1] : null; if (d) { const nx = Math.round(P.x) + d[0], ny = Math.round(P.y) + d[1]; P.dir = d[0] > 0 ? 1 : d[0] < 0 ? 3 : d[1] < 0 ? 2 : 0; if (grid[ny]?.[nx] === 0) { path = [[nx, ny]]; P.key = 1; } } }
    const moving = path.length > 0;
    let step = dt / 1000 * (P.key ? 7 : 11);
    while (path.length && step > 0) { const [nx, ny] = path[0], dx = nx - P.x, dy = ny - P.y, d = Math.abs(dx) + Math.abs(dy); if (d > 0.001) P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy < 0 ? 2 : 0; if (d <= step) { P.x = nx; P.y = ny; path.shift(); step -= d; } else { P.x += Math.sign(dx) * Math.min(Math.abs(dx), step); P.y += Math.sign(dy) * Math.min(Math.abs(dy), step); step = 0; } }
    const z = reg[Math.round(P.y)][Math.round(P.x)];
    if (moving && !path.length) { P.key = 0; const held = Object.values(keys).some(Boolean); if (z !== P.zone) { P.zone = z; onZone(z); } if (!held) onArrive(z); }
    render(moving);
    if (cv.isConnected && !document.hidden && (moving || Object.values(keys).some(Boolean) || !still)) go();
  }
  let slow = 0;
  function go() { if (!raf) raf = requestAnimationFrame(t => { if (!path.length && !Object.values(keys).some(Boolean) && t - slow < 60) { raf = 0; go(); return; } slow = t; frame(t); }); }

  function render(moving) {
    const vw = cssW / view.s, vh = cssH / view.s, ww = MW * T, wh = MH * T;
    view.ox = ww <= vw ? (ww - vw) / 2 : Math.max(0, Math.min(ww - vw, P.x * T + 16 - vw / 2)); view.oy = wh <= vh ? (wh - vh) / 2 : Math.max(0, Math.min(wh - vh, P.y * T + 16 - vh / 2));
    const k = view.s * dpr, m = info.min || 600; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#1a2050'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.setTransform(k, 0, 0, k, -view.ox * k, -view.oy * k); cx.drawImage(base, 0, 0, ww, wh);
    const nt = Math.max(0, Math.min(1, (m - 1060) / 170)), sky = nt === 0 ? '#9bd4ff' : nt < 0.35 ? '#ffb27a' : nt < 0.7 ? '#8a6bd1' : '#141a4d';
    for (let i = 1; i < 27; i += 2) if (![6, 13, 18, 23].includes(i) && !(i >= 9 && i <= 11)) { R(cx, i * T + 3, T + 8, 26, 16, sky, 2); if (nt > 0.6) { R(cx, i * T + 8, T + 17, 4, 7, '#2a3380'); R(cx, i * T + 15, T + 13, 6, 11, '#2a3380'); R(cx, i * T + 17, T + 16, 2, 2, '#ffe27a'); } else R(cx, i * T + 7, T + 11, 9, 4, 'rgba(255,255,255,.7)', 2); }
    const ppl = FOLK.filter(f => m < f[4] && !(f[0] === 'boss' && info.bossAway)).map(([id, x, y, dir]) => ({ n: id === 'boss' || NPC[id] ? NPC[id] : EXTRA[0], x, y, dir, sit: dir === 2 }));
    if (m < 1260) ppl.push({ n: EXTRA[0], x: 25, y: 10, dir: 2, sit: 1 }); if (m < 1200) ppl.push({ n: EXTRA[1], x: 22, y: 13, dir: 2, sit: 1 });
    ppl.push({ n: info.me || NPC.me, x: P.x, y: P.y, dir: P.dir, walk: moving, me: 1 }); ppl.sort((a, b) => a.y - b.y);
    for (const p of ppl) { if (p.sit) R(cx, p.x * T + 6, p.y * T + 8, 20, 20, '#2f3a86', 6); person(cx, p.x * T, p.y * T, p.n, { dir: p.dir, walk: p.walk, sit: p.sit, lan: p.me ? info.lan : '#fff' }); }
    if (nt > 0) { cx.fillStyle = `rgba(16,18,74,${0.56 * nt})`; cx.fillRect(0, 0, ww, wh);
      for (const [f, x, y] of FURN) if (f === 'ws') { const who = ppl.some(p => Math.round(p.y) === y + 1 && Math.abs(p.x - x) < 1); if (who) { R(cx, x * T + 16, y * T - 3, 20, 12, '#9fe0ff', 1); cx.fillStyle = `rgba(160,220,255,${0.16 * nt})`; cx.beginPath(); cx.ellipse(x * T + 24, y * T + 26, 38, 30, 0, 0, 7); cx.fill(); } }
      cx.fillStyle = `rgba(255,226,130,${0.13 * nt})`; for (const [a, b, r] of [[8.5, 17.5, 90], [15.5, 17.5, 90], [9.5, 3.5, 90]]) { cx.beginPath(); cx.arc(a * T, b * T, r, 0, 7); cx.fill(); } }
    // 标注用屏幕像素画，保证清晰
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const sx = x => (x - view.ox) * view.s, sy = y => (y - view.oy) * view.s, small = view.s < 0.85;
    for (const [id, x, y, w, , , st, d] of ZONES) {
      const lx = sx((d ? d[0] + 0.5 : x + w / 2) * T), ly = sy(d ? (d[1] + (d[1] < 10 ? -4.5 : 0.02)) * T : (y - 0.12) * T), tx = PLACES[id]; cx.font = `700 ${small ? 11 : 12.5}px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif`;
      const tw = cx.measureText(tx).width + 14, on = P.zone === id; R(cx, lx - tw / 2, ly - 10, tw, 20, on ? '#ffd43b' : '#4453c4', 10); cx.fillStyle = on ? '#14183a' : '#fff'; cx.fillText(tx, lx, ly + 0.5);
      const mk = info.mark?.[id]; if (mk) { const bx = sx((st[0] + 0.5) * T), by = sy((st[1] - 0.9) * T) + (still ? 0 : Math.sin(t2() / 260) * 3); cx.fillStyle = mk === '!' ? '#ff4a33' : '#ffd43b'; cx.beginPath(); cx.arc(bx, by - 8, 11, 0, 7); cx.moveTo(bx - 5, by); cx.lineTo(bx, by + 8); cx.lineTo(bx + 5, by); cx.fill(); cx.fillStyle = mk === '!' ? '#fff' : '#14183a'; cx.font = '800 14px sans-serif'; cx.fillText(mk, bx, by - 7.5); }
    }
    if (info.bossAway) { cx.font = '600 11.5px "PingFang SC","Noto Sans SC",sans-serif'; const bx = sx(3.5 * T), by = sy(2.55 * T); R(cx, bx - 26, by - 10, 52, 20, '#fff', 6); cx.fillStyle = '#d2311d'; cx.fillText('开会中', bx, by + 0.5); }
  }
  // 动画帧不触发时（页面在后台、减少动态效果）直接到达
  let jump = 0;
  function land() { const [x, y] = path.at(-1); path = []; P.x = x; P.y = y; const z = reg[y][x]; if (z !== P.zone) { P.zone = z; onZone(z); } onArrive(z); go(); }
  const t2 = () => tnow;
  function fit() { const r = cv.parentElement.getBoundingClientRect(); cssW = Math.max(200, r.width); cssH = Math.max(160, r.height); dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = cssW * dpr; cv.height = cssH * dpr; cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px'; view.s = Math.max(0.74, Math.min(1.9, Math.min(cssW / (MW * T), cssH / (MH * T)))); go(); }

  return {
    init(canvas, cb) {
      cv = canvas; cx = cv.getContext('2d'); onArrive = cb.arrive; onZone = cb.zone; P = { x: 25, y: 17, dir: 2, zone: 'gate' }; still = matchMedia('(prefers-reduced-motion: reduce)').matches; build();
      const ro = new ResizeObserver(fit); ro.observe(cv.parentElement); fit();
      const K = e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'].includes(k)) return; if (e.type === 'keydown' && (info.lock || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA/.test(document.activeElement?.tagName))) return; keys[k] = e.type === 'keydown'; if (k.startsWith('Arrow') && !info.lock) e.preventDefault(); go(); };
      addEventListener('keydown', K); addEventListener('keyup', K); addEventListener('blur', () => { keys = {}; }); document.addEventListener('visibilitychange', () => go());
      cv.addEventListener('click', e => { if (info.lock) return; const r = cv.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / view.s + view.ox) / T), y = Math.floor(((e.clientY - r.top) / view.s + view.oy) / T), z = reg[y]?.[x]; if (z && zone(z)[7] || z && grid[y][x] !== 0) World.walk(z); else World.to(x, y); });
    },
    set(o) { Object.assign(info, o); if (o.lock) keys = {}; go(); },
    to(x, y) { x = Math.max(0, Math.min(MW - 1, x)); y = Math.max(0, Math.min(MH - 1, y)); path = bfs(Math.round(P.x), Math.round(P.y), x, y); P.key = 0; go(); clearTimeout(jump); jump = setTimeout(() => { if (path.length) land(); }, still ? 0 : path.length * 95 + 450); },
    walk(id) { const [x, y] = zone(id)[6]; if (Math.round(P.x) === x && Math.round(P.y) === y) return onArrive(id); World.to(x, y); },
    put(id) { const [x, y] = zone(id)[6]; path = []; P.x = x; P.y = y; P.zone = id; P.dir = 2; go(); },
    pos() { return [(P.x * T + 16 - view.ox) * view.s, (P.y * T - 20 - view.oy) * view.s]; },
    zone: () => P.zone
  };
})();
