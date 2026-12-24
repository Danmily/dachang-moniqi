// 小游戏界面层：全部用 canvas 画。SHARED 标记处由 build.py 填入网页版 ui.js 里的立绘和提示代码。
(function () {
  'use strict';
  const W = SYS.windowWidth, H = SYS.windowHeight, D = Math.min(3, SYS.pixelRatio || 2), ctx = SCREEN.getContext('2d');
  SCREEN.width = Math.round(W * D); SCREEN.height = Math.round(H * D);
  const safe = SYS.safeArea || { top: SYS.statusBarHeight || 20, bottom: H }, BOT = Math.max(0, H - safe.bottom);
  let menu = null; try { menu = wx.getMenuButtonBoundingClientRect(); } catch (e) { /* 旧版本没有胶囊接口 */ }
  if (!menu || !menu.width) { const t = (safe.top || 20) + 4; menu = { left: W - 97, top: t, bottom: t + 32, height: 32, width: 87 }; }
  const FF = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif', font = (sz, wt) => `${wt} ${sz}px ${FF}`;
  const C = { blue: '#2340e0', deep: '#141c5e', yel: '#ffd43b', red: '#f0432c', paper: '#ffffff', ink: '#14183a', dim: '#5a6080', soft: '#eef1ff', line: '#d5dbf7', good: '#0b7a4b', bad: '#c92f1a', ok: '#0b9a5e' };
  const AK = 'duiqi_ach_v1', BK = 'duiqi_best_v1';
  const store = { get(k) { try { return JSON.parse(wx.getStorageSync(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { wx.setStorageSync(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { wx.removeStorageSync(k); } catch (e) { /* 同上 */ } } };
  const SV = makeSaves(store); let arm = '', warned = 0;
  let scr = 'health', cur = null, tab = 'act', last = null, sample = null, ready = false, feed = [], acts = [], day = '', dirty = true, popText = '', popEnd = 0, flys = [], marked = {};
  const pickd = { co: 'zt', role: 'pm', bg: 'xz', look: 0, name: '小王' };
  const NAMES = ['小王', '小李', '阿成', '小陈', '嘉怡', '子涵', '老周', '阿珍', '浩然', '小满', '一诺', '大鹏'];

  /*SHARED*/

  // ————— 基础绘制 —————
  function rect(c, x, y, w, h, col, r) { if (w <= 0 || h <= 0) return; c.fillStyle = col; if (r) { c.beginPath(); rrPath(c, x, y, w, h, r); c.fill(); } else c.fillRect(x, y, w, h); }
  const widths = new Map();
  function measure(s, sz, wt) {
    const k = sz + '|' + wt; let m = widths.get(k); if (!m) widths.set(k, m = new Map());
    let w = 0, set = false; for (const ch of s) { let v = m.get(ch); if (v === undefined) { if (!set) { ctx.font = font(sz, wt); set = true; } v = ctx.measureText(ch).width; m.set(ch, v); } w += v; } return w;
  }
  const NOSTART = /^[，。、！？：；）”’」》…%·]/, NOEND = /[（“‘「《]$/;
  function wrap(s, sz, wt, w) {
    const out = [];
    for (const para of String(s === undefined || s === null ? '' : s).split('\n')) {
      let line = [], lw = 0; const flush = () => { out.push(line.join('')); line = []; lw = 0; };
      const toks = []; for (const t of para.match(/[A-Za-z0-9.%+\-/:]+|[\s\S]/gu) || []) measure(t, sz, wt) > w ? toks.push(...t) : toks.push(t);
      for (const t of toks) {
        const tw = measure(t, sz, wt);
        if (lw + tw > w && line.length) {
          // 标点不放行首，前引号不留行尾：把前面的字一起带到下一行
          const carry = []; let head = t;
          while (line.length > 1 && carry.length < 3 && (NOSTART.test(head) || NOEND.test(line[line.length - 1]))) { head = line.pop(); carry.unshift(head); }
          flush(); line = carry; lw = measure(carry.join(''), sz, wt); if (t === ' ' && !carry.length) continue;
        }
        line.push(t); lw += tw;
      }
      flush();
    }
    return out;
  }
  function cut(s, sz, wt, w) { if (measure(s, sz, wt) <= w) return s; let o = ''; for (const ch of s) { if (measure(o + ch + '…', sz, wt) > w) break; o += ch; } return o ? o + '…' : ''; }
  function say(c, s, x, y, sz, wt, col, al) { c.font = font(sz, wt); c.fillStyle = col; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y); }

  // 立绘是 SVG 字符串，这里只解析它用到的那几种标签
  const pics = new Map();
  const hex = v => { const m = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(v); if (!m) return v; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${(parseInt(m[2], 16) / 255).toFixed(3)})`; };
  function svgPath(c, d) {
    const t = d.match(/[A-Z]|-?\d*\.?\d+/g) || []; let i = 0, k = '', x = 0, y = 0, px = 0, py = 0, sx = 0, sy = 0; const n = () => +t[i++];
    while (i < t.length) {
      if (/[A-Z]/.test(t[i])) k = t[i++];
      if (k === 'M') { x = sx = n(); y = sy = n(); c.moveTo(x, y); k = 'L'; px = x; py = y; }
      else if (k === 'L') { x = n(); y = n(); c.lineTo(x, y); px = x; py = y; }
      else if (k === 'H') { x = n(); c.lineTo(x, y); px = x; py = y; }
      else if (k === 'V') { y = n(); c.lineTo(x, y); px = x; py = y; }
      else if (k === 'Q') { px = n(); py = n(); x = n(); y = n(); c.quadraticCurveTo(px, py, x, y); }
      else if (k === 'C' || k === 'S') { let a, b; if (k === 'C') { a = n(); b = n(); } else { a = 2 * x - px; b = 2 * y - py; } px = n(); py = n(); x = n(); y = n(); c.bezierCurveTo(a, b, px, py, x, y); }
      else if (k === 'Z') { c.closePath(); x = px = sx; y = py = sy; k = ''; }
      else i++;
    }
  }
  function drawSvg(c, svg) {
    const st = [{ fill: '#000000' }], clips = {}; let clip = null;
    for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
      const tag = m[2]; if (m[1]) { if (tag === 'clipPath') clip = null; if (tag === 'g') st.pop(); continue; }
      const own = {}; for (const a of m[3].matchAll(/([\w-]+)="([^"]*)"/g)) own[a[1]] = a[2];
      const a = Object.assign({}, st[st.length - 1], own), g = k => +(own[k] || 0);
      if (tag === 'g') { st.push(a); continue; } if (tag === 'clipPath') { clip = own.id; continue; }
      if (clip) { clips[clip] = own.d; continue; } if (!['path', 'rect', 'circle', 'ellipse'].includes(tag)) continue;
      c.save(); const cp = /url\(#(.+?)\)/.exec(a['clip-path'] || ''); if (cp) { c.beginPath(); svgPath(c, clips[cp[1]]); c.clip(); }
      if (a.opacity) c.globalAlpha = +a.opacity; c.beginPath();
      if (tag === 'path') svgPath(c, own.d); else if (tag === 'circle') c.arc(g('cx'), g('cy'), g('r'), 0, Math.PI * 2); else if (tag === 'ellipse') elPath(c, g('cx'), g('cy'), g('rx'), g('ry')); else if (own.rx) rrPath(c, g('x'), g('y'), g('width'), g('height'), g('rx')); else c.rect(g('x'), g('y'), g('width'), g('height'));
      if (a.fill !== 'none') { c.fillStyle = hex(a.fill); c.fill(); }
      if (a.stroke) { c.strokeStyle = hex(a.stroke); c.lineWidth = +(a['stroke-width'] || 1); c.lineCap = a['stroke-linecap'] || 'butt'; c.stroke(); }
      c.restore();
    }
  }
  function picture(svg) {
    let p = pics.get(svg); if (p) return p; if (pics.size > 60) pics.clear();
    p = wx.createCanvas(); p.width = p.height = 240; const c = p.getContext('2d'); c.scale(2, 2); drawSvg(c, svg); pics.set(svg, p); return p;
  }
  function blit(c, svg, x, y, s, r) { const p = picture(svg); c.save(); c.beginPath(); rrPath(c, x, y, s, s, r); c.clip(); c.drawImage(p, x, y, s, s); c.restore(); }

  // ————— 竖向排版：边排边记下要画什么、哪里能点 —————
  class Pane {
    constructor(x, w, y) { this.x = x; this.w = w; this.y = y || 0; this.ops = []; this.hits = []; }
    op(y, h, f) { this.ops.push([y, h, f]); return this; }
    gap(n) { this.y += n; return this; }
    text(s, o) {
      o = o || {}; const sz = o.sz || 14, wt = o.wt || 400, lh = o.lh || Math.round(sz * 1.55), x = this.x + (o.dx || 0), w = (o.w || this.w - (o.dx || 0)), y = this.y, col = o.col || C.ink, L = wrap(s, sz, wt, w);
      const ax = o.al === 'center' ? x + w / 2 : o.al === 'right' ? x + w : x;
      L.forEach((l, i) => this.op(y + i * lh, lh, c => say(c, l, ax, y + i * lh + lh / 2 + 0.5, sz, wt, col, o.al)));
      this.y += L.length * lh; return this;
    }
    pair(a, b, o) { o = o || {}; const sz = o.sz || 14, y = this.y, x = this.x, w = this.w; this.op(y, 22, c => { const bw = measure(b, sz, 600); say(c, cut(a, sz, o.wt || 600, w - bw - 10), x, y + 11, sz, o.wt || 600, o.col || C.ink); say(c, b, x + w, y + 11, sz, 600, o.col || C.ink, 'right'); }); this.y += 22; return this; }
    bar(v, ok, h) { h = h || 9; const { x, y, w } = this; this.op(y, h + 8, c => { rect(c, x, y + 4, w, h, C.soft, h / 2); const u = w * Math.max(0, Math.min(100, v)) / 100; if (u > 0) rect(c, x, y + 4, Math.max(h, u), h, ok ? C.ok : C.blue, h / 2); }); this.y += h + 10; return this; }
    chips(a, bg) {
      if (!a || !a.length) return this; this.y += 8; let x = this.x, y = this.y;
      for (const c0 of a) { const t = `${c0.l} ${c0.s}`.trim(), w = measure(t, 12.5, 600) + 16, col = bg ? C.ink : c0.good === true ? C.good : c0.good === false ? C.bad : C.dim; if (x + w > this.x + this.w && x > this.x) { x = this.x; y += 29; } const X = x, Y = y; this.op(Y, 24, c => { rect(c, X, Y, w, 24, bg || C.soft, 7); say(c, t, X + 8, Y + 12.5, 12.5, 600, col); }); x += w + 6; }
      this.y = y + 24; return this;
    }
    card(o, fn) {
      const x0 = this.x, w0 = this.w, y0 = this.y, i = this.ops.length, p = o.p === undefined ? 11 : o.p, px = o.px === undefined ? 13 : o.px, x = o.x === undefined ? x0 : o.x, w = o.w || w0; this.ops.push(null);
      this.x = x + px; this.w = w - px * 2; this.y = y0 + p; fn(this); const h = Math.max(o.mh || 0, this.y - y0 + p);
      this.ops[i] = [y0, h, c => { if (o.bg) rect(c, x, y0, w, h, o.bg, o.r === undefined ? 12 : o.r); }]; if (o.hit) this.hits.push({ x, y: y0, w, h, f: o.hit });
      this.x = x0; this.w = w0; this.y = y0 + h + (o.mb === undefined ? 8 : o.mb); return this;
    }
    btn(t, f, o) { o = o || {}; const y = this.y, h = o.h || 46, w = o.w || this.w, x = o.x === undefined ? this.x : o.x, sz = o.sz || 15.5; this.op(y, h, c => { c.globalAlpha = o.off ? 0.45 : 1; rect(c, x, y, w, h, o.bg || C.blue, 12); say(c, t, x + w / 2, y + h / 2 + 1, sz, 700, o.col || '#fff', 'center'); c.globalAlpha = 1; }); if (!o.off) this.hits.push({ x, y, w, h, f }); if (!o.stay) this.y += h + 8; return this; }
    face(svg, s, r, x, y) { const X = x === undefined ? this.x : x, Y = y === undefined ? this.y : y; return this.op(Y, s, c => blit(c, svg, X, Y, s, r)); }
    side(svg, s, r, fn, g) { const x = this.x, w = this.w, y = this.y; this.face(svg, s, r); this.x += s + (g || 11); this.w -= s + (g || 11); fn(this); this.x = x; this.w = w; this.y = Math.max(this.y, y + s); return this; }
    grid(n, g, items, opt, fn) {
      const w = (this.w - g * (n - 1)) / n;
      for (let i = 0; i < items.length; i += n) {
        const y = this.y, row = items.slice(i, i + n).map((it, j) => { const o = opt(it, i + j), s = new Pane(this.x + j * (w + g) + (o.px || 10), w - (o.px || 10) * 2, y + (o.p || 9)); fn(s, it, i + j); return [o, s, this.x + j * (w + g)]; });
        const h = Math.max(...row.map(([o, s]) => s.y - y + (o.p || 9)));
        for (const [o, s, x] of row) { this.op(y, h, c => { rect(c, x, y, w, h, o.bg, o.r || 12); if (o.ring) { c.strokeStyle = o.ring; c.lineWidth = 3; c.beginPath(); rrPath(c, x + 1.5, y + 1.5, w - 3, h - 3, o.r || 12); c.stroke(); } }); this.ops.push(...s.ops); if (o.hit) this.hits.push({ x, y, w, h, f: o.hit }); }
        this.y = y + h + g;
      }
      return this;
    }
  }

  // 可滚动视口
  const views = { start: null, panel: null, dlg: null, go: null };
  function mount(k, v, keep) { const o = views[k]; v.sc = keep && o ? Math.max(0, Math.min(v.max, o.sc)) : 0; v.v = 0; views[k] = v; }
  function drawView(c, v) {
    c.save(); c.beginPath(); c.rect(v.x, v.y, v.w, v.h); c.clip(); if (v.horiz) c.translate(v.x - v.sc, v.y); else c.translate(0, v.y - v.sc);
    for (const o of v.p.ops) if (v.horiz || o[0] + o[1] >= v.sc - 4 && o[0] <= v.sc + v.h + 4) o[2](c);
    if (press && press.v === v && !press.moved && press.hit) { const h = press.hit; rect(c, h.x, h.y, h.w, h.h, 'rgba(20,24,58,.14)', 12); }
    if (!v.horiz && v.max > 0 && v.bar !== 0) { const t = v.h / (v.h + v.max), bh = Math.max(24, v.h * t); rect(c, v.x + v.w - 4, v.sc + (v.h - bh) * v.sc / v.max, 3, bh, 'rgba(120,130,190,.45)', 1.5); }
    c.restore();
  }

  // ————— 主循环 —————
  function handle(r) {
    if (r === 'restart') { SV.drop(); return opening(); }
    if (r && r.light) { last = r; fly(r.chips); r = null; }
    if (!r) r = next();
    if (r && r.light) return handle(r);
    if (r) show(r); else free();
  }
  function free() { cur = null; stage.isConnected = true; World.set({ lock: false }); if (!SV.keep() && !warned) { warned = 1; pop('手机存储满了，进度没存上'); } draw(); }
  function draw() {
    const d = S.cyc + '-' + S.day + S.co;
    if (d !== day) { const fresh = day !== ''; day = d; last = null; feed = shuf(FEED).slice(0, 12).map(f => [ri(CO().start - 30, 1380), ...f]).sort((a, b) => b[0] - a[0]); if (fresh || S.loc === 'gate') World.put('gate'); S.loc = 'gate'; if (fresh) tab = 'act'; }
    marks(); refresh(false);
  }
  function marks() {
    const m = {}; for (const p of live()) { const k = ['biz', 'sec', 'dev', 'desk'][p.stage]; if (k && !(k === 'biz' && S.did['talk' + p.id]) && !(k === 'dev' && S.did['sch' + p.id]) && !(k === 'sec' && S.did['perm' + p.id] >= 2)) m[k] = '→'; }
    if (!live().length) m.desk = '→'; for (const s of S.spots) m[s.at] = '!';
    marked = m; World.set({ min: S.min, mark: m, me: mine(), lan: CO().c, bossAway: !bossIn() });
  }
  let keepPanel = false; function refresh(keep) { keepPanel = keep; dirty = true; }
  function setTab(t) { tab = t; refresh(false); }
  function show(s) {
    cur = s; dlgKeep = false; guard = Date.now() + 160; stage.isConnected = false; World.set({ lock: true }); marks(); dirty = true;
    if (s.kind === 'end') { store.set(BK, Math.max(store.get(BK) || 0, s.days)); SV.drop(); store.set(AK, [...new Set([...(store.get(AK) || []), ...S.ach])]); }
  }
  let dlgKeep = false, guard = 0;
  const choose = c => handle(c.f());
  function opening() { S = null; cur = null; stage.isConnected = false; scr = 'start'; startKeep = false; dirty = true; }
  let startKeep = false;
  function begin(save) {
    scr = 'main'; day = ''; last = null; tab = 'act'; views.panel = views.go = null;
    if (!ready) { World.init(stage, { arrive, zone(z) { S.loc = z; last = null; if (tab !== 'im') tab = 'act'; marks(); refresh(false); } }); ready = true; }
    if (save) { S = save; S.loc = 'gate'; free(); handle(null); } else { newGame({ ...pickd }); draw(); handle(null); }
  }
  function arrive(z) {
    if (cur || !S) return; S.loc = z; const i = S.spots.findIndex(s => s.at === z);
    if (i >= 0) { const e = EV.loc.find(e => e.id === S.spots[i].id); S.spots.splice(i, 1); if (e) return show(evScene(e, '偶遇')); }
    marks(); refresh(true);
  }
  function pop(t) { popText = t; popEnd = Date.now() + 2600; dirty = true; }
  onAch = id => { pop(`成就：${ACH[id][0]}`); store.set(AK, [...new Set([...(store.get(AK) || []), id])]); };
  function fly(cs) { if (!cs || !ready) return; const [x, y] = World.pos(); cs.filter(c => c.k !== 't').slice(0, 4).forEach((c, i) => flys.push({ t: `${c.l} ${c.s}`, g: c.good, x: Math.max(60, Math.min(W - 60, x)), y: y - 10 - i * 27, at: Date.now() + i * 90 })); }
  const result = () => `我在${CO().n}坚持了 ${dayNo()} 天，还剩 ${S.hum}% 的自己，结局是「${ENDS[S.over][0]}」`;
  const share = () => ({ title: S && S.over ? result() : '入职大厂之前，先活一遍。你能坚持多少天？' });

  // ————— 各个页面 —————
  const TABS = { act: '行动', im: '消息', okr: 'OKR', proj: '项目', me: '小本本', save: '存档' };
  const h2 = (p, t) => p.text(t, { sz: 20, wt: 800, lh: 28 }), h3 = (p, t) => p.gap(14).text(t, { sz: 15, wt: 700 }).gap(5), hintT = (p, t) => p.text(t, { sz: 13.5, col: C.dim }).gap(8), logT = (p, t) => p.text(t, { sz: 13.5, col: C.dim }).gap(6);
  const PANEL = {
    act(p) {
      const z = S.loc; acts = z ? actions(z).filter(a => !a.ai || sample) : [];
      if (last) p.card({ bg: C.yel, mb: 12 }, q => { q.text(last.text, { sz: 14.5 }); q.chips(last.chips, 'rgba(255,255,255,.72)'); });
      h2(p, z ? PLACES[z] : '走廊'); p.text(z ? DESC[z] : '点地图或下方地名走过去。', { sz: 13.5, col: C.dim }); hintT(p, hint());
      for (const a of acts) p.card({ bg: C.soft, hit: a.no ? null : () => handle(a.f()) }, q => { const i = q.ops.length; q.text(a.t, { sz: 15.5, wt: 700 }); q.text(a.d, { sz: 13, col: C.dim, lh: 19 }); q.text(a.no || a.cost, { sz: 12.5, wt: 600, col: a.no ? C.bad : C.blue, lh: 20 }); if (a.no) for (let k = i; k < q.ops.length; k++) { const f = q.ops[k][2]; q.ops[k][2] = c => { c.globalAlpha = 0.6; f(c); c.globalAlpha = 1; }; } });
    },
    im(p) {
      const a = imList().sort((x, y) => y.at - x.at), all = [...a.map(i => [i.at, 1, i]), ...feed.filter(f => f[0] <= S.min).map(f => [f[0], 0, f])].sort((x, y) => y[0] - x[0]);
      if (a.some(i => !i.done)) hintT(p, '下班前没回的消息会扣口碑。'); if (!all.length) hintT(p, '暂时没人找你。珍惜这一刻。');
      for (const [t, k, i] of all) {
        if (!k) { p.x += 48; p.w -= 48; p.text(`${i[1]}  ${hm(t)}`, { sz: 13, wt: 600, col: C.dim, lh: 19 }); logT(p, i[2]); p.x -= 48; p.w += 48; p.gap(6); continue; }
        p.side(pic(i.e.who, 0), 38, 10, q => {
          q.text(`${npcName(i.e.who)}  ${hm(t)}`, { sz: 12.5, col: C.dim, lh: 19 }).gap(3).card({ bg: C.soft, p: 7, px: 11, mb: 6 }, u => u.text(fmt(i.e.x), { sz: 14.5 }));
          if (i.done) { q.card({ bg: '#d9f5e7', p: 7, px: 11, mb: 4 }, u => u.text(fmt(i.e.c[i.a][0]), { sz: 14.5 })); q.text(i.r, { sz: 13.5, col: C.dim }); }
          else i.e.c.forEach((c, n) => q.card({ bg: C.blue, p: 8, px: 12, mb: 6, r: 10, hit: () => { const r = imReply(i.id, n); if (r) { fly(r.chips); last = r; const tb = tab; handle(null); if (!cur) { tab = tb; refresh(true); } } } }, u => u.text(fmt(c[0]), { sz: 14, wt: 600, col: '#fff' })));
        }, 10).gap(12);
      }
    },
    okr(p) {
      const g = progress(), G = S.goal, kr = (a, b, v, ok) => p.pair(a, b).bar(v, ok).gap(6); h2(p, cycLabel());
      hintT(p, `综合完成度 ${Math.round(g.tot)}%，时间过了 ${Math.round((S.day + Math.max(0, S.min - CO().start) / 840) / 8 * 100)}%。`);
      kr('落地合作项目', `${S.ship} / ${G.k1} 个`, g.k1, g.k1 >= 100); kr(ROLES[S.role].kr2, `${S.kr2}%`, S.kr2, S.kr2 >= 100); kr('可归因的业务增量', `${S.val} / ${G.k3} 万`, g.k3, g.k3 >= 100); kr('曝光（汇报、发言、抢镜）', `${Math.round(S.vis)}`, S.vis);
      h3(p, '绩效怎么算'); hintT(p, `OKR 完成度占大头，其次是老板信任、曝光和口碑，然后和组里另外五个人强制排名。前两名才有 ${gradeName(3)}，垫底的背 ${gradeName(1)}。`);
      h3(p, '晋升进度'); hintT(p, (S.lvl >= 5 ? '已经到顶了。' : `攒够 2 次 ${gradeName(3)} 参加答辩，升 ${lvName(S.lvl + 1)}（${TITLES[S.lvl + 1]}）${S.lvl ? '' : '后开始带人'}。现在 ${S.mp}/2。`) + (S.pip ? '\n你已背一次低绩效，再来一次就要被谈话。' : '')); p.bar(S.mp * 50, S.mp >= 2);
      if (S.grades.length) { h3(p, '历史绩效'); p.gap(-8).chips(S.grades.map((x, i) => ({ l: cycLabel(i), s: gradeName(x), good: x > 2 ? true : x < 2 ? false : null }))); }
    },
    proj(p) {
      const L = live().sort((a, b) => b.stage - a.stage), dead = S.proj.filter(q => q.stage === 9), done = S.proj.filter(q => q.stage === 5); h2(p, '合作项目'); if (!L.length) hintT(p, '手上没有项目。回工位憋一个增量点，再去说服业务方。'); p.gap(4);
      for (const j of L) p.card({ bg: C.soft, mb: 12 }, q => {
        q.text(j.n, { sz: 15, wt: 700, lh: 22 }).text(`含金量 ${'★'.repeat(j.st)}${'☆'.repeat(5 - j.st)}，预期 ${j.val} 万，对接人${NPC[j.npc].n}${j.debt ? '，AI 写的代码' : ''}`, { sz: 13, col: C.dim, lh: 20 }).gap(8);
        const y = q.y, x = q.x, w = (q.w - 16) / 5; STAGES.forEach((s, i) => q.op(y, 28, c => { rect(c, x + i * (w + 4), y, w, 7, i < j.stage ? C.ok : i === j.stage ? C.yel : C.line, 3.5); say(c, s, x + i * (w + 4) + w / 2, y + 19, 12, i === j.stage ? 700 : 400, i === j.stage ? C.ink : C.dim, 'center'); })); q.y += 32;
        if (j.stage === 1) for (const n of j.nodes) { const ny = q.y; q.op(ny, 20, c => rect(c, q.x + 13, ny + 5, 12, 12, [C.line, C.ok, C.yel, C.red][n.s], 6)); q.text(n.n, { sz: 13.5, dx: 21, lh: 21 }).text(n.m || '等待中', { sz: 13, dx: 21, col: C.dim, lh: 19 }).gap(5); }
        if (j.stage === 3) q.bar(j.work); if (j.stage === 4) q.text('灰度中，结果快出来了。', { sz: 13, col: C.dim });
      });
      if (done.length) { h3(p, '已落地'); done.forEach(j => logT(p, j.n)); } if (dead.length) { h3(p, '项目墓地'); dead.forEach(j => logT(p, `${j.short}，安息`)); }
    },
    me(p) {
      const w = WIND[S.wind]; h2(p, '小本本'); p.gap(6).pair('还剩多少自己', S.hum + '%').bar(S.hum); hintT(p, `入职第 ${dayNo()} 天。加班、说套话、违背本心都会磨掉人味。`); h3(p, '战略风向'); hintT(p, S.windKnown ? `「${w.a}」加「${w.c}」。${w.s}。` : '还不清楚，去茶水间打听。'); h3(p, '业务方的脾气');
      for (const b of BIZ) p.side(face(NPC[b]), 42, 11, q => q.text(`${NPC[b].n}  ${NPC[b].t}`, { sz: 14, wt: 600, lh: 21 }).text((S.know.includes(b) ? `吃${NPC[b].like.map(t => TAGS[t]).join('、')}，烦${TAGS[NPC[b].hate]}` : '还没摸清') + (S.fav[b] ? '，对你有好感' : ''), { sz: 13.5, col: C.dim, lh: 20 })).gap(10);
      if (S.team.length) { h3(p, '你带的人'); for (const m of S.team) { p.pair(m.n, `士气 ${m.mo}`).bar(m.mo); logT(p, `${m.tr}，能力 ${Math.round(m.sk * 100)}`); } }
      h3(p, '最近发生的事'); S.log.slice(0, 12).forEach(l => logT(p, `${l.h}  ${l.t}`)); h3(p, '成就'); achGrid(p, 0); p.gap(8);
      const y = p.y, bw = (p.w - 8) / 2; p.btn('玩法说明', () => info('怎么玩', HOW.join('\n\n')), { w: bw, bg: C.soft, col: C.ink, stay: 1 }); p.y = y; p.btn('重新开始', () => info('重新开始？', '当前这份工作的进度会清空，成就和手动存档保留。', [{ t: '确定，重新投胎', f: () => 'restart' }, { t: '接着上班', f: () => null }]), { x: p.x + bw + 8, w: bw, bg: C.soft, col: C.ink });
    },
    save(p) {
      h2(p, '存档'); hintT(p.gap(4), '每走一步都会自动保存，下次点“继续上班”就能接着玩。想多留几个节点，可以手动存 3 份。'); slots(p, 0);
      p.gap(6).btn('保存并回到主页', () => { SV.keep(); opening(); }, { bg: C.soft, col: C.ink }); hintT(p.gap(4), '存档只在这台手机里，删除小游戏会一起清掉。');
    }
  };
  const HOW = ['半年一个绩效周期，浓缩成 8 个关键工作日。每天在园区里走动、干活、开会、回消息，时间和精力都有限。', '想拿高绩效要造增量：打听风向，回工位拼增量点，说服业务方，催权限，抢排期，开发，等数据。任何一步都可能黄掉。', '每个业务方吃的话术不一样，去茶水间、食堂打听，能少挨很多骂。', '绩效是强制排名。攒够两次 M+ 参加晋升答辩，升级后开始带人，也要给别人打低绩效。连续两次 M- 会被请进小会议室。', '心态或发量归零会出事。准点下班有代价，不下班也有。', '前半年是试用期，要过 landing 沟通和转正答辩，过不了就得走。', '你会一点点变得不像自己。任何时候都可以离职，看看你能坚持多少天。', '进度自动保存，也可以在“存档”里手动存 3 份。'];
  function info(title, text, ch) { show({ who: 'me', title, text, ch: ch || [{ t: '回去', f: () => null }] }); }
  // 危险操作要点两次：第一次只变提示
  function ask(k) { if (arm === k) { arm = ''; return true; } arm = k; redraw(); return false; }
  function redraw() { if (S) refresh(true); else { startKeep = true; dirty = true; } }
  function load(s, msg) { const old = SV.auto(); try { begin(s); pop(msg); } catch (e) { console.error(e); if (old) store.set('duiqi_save_v1', old); else SV.drop(); opening(); pop('这份存档坏了，读不出来'); } }
  function slots(p, dark) {
    SV.list().forEach((s, i) => {
      if (!S && !s) return; const l = s && SV.line(s), sub = dark ? '#dbe1ff' : C.dim;
      p.card({ bg: dark ? 'rgba(255,255,255,.12)' : C.soft }, q => {
        q.text(`存档 ${i + 1}`, { sz: 15, wt: 700, col: dark ? '#fff' : C.ink }); if (s) q.text(l[0], { sz: 14, col: dark ? '#fff' : C.ink }); q.text(s ? l[1] : '空的', { sz: 13, col: sub }).gap(8);
        const B = []; if (S) B.push(['put', s ? '覆盖' : '存到这里', () => { if (s && !ask('put' + i)) return; const ok = SV.put(i); redraw(); pop(ok ? `已存到存档 ${i + 1}` : '手机存储满了，没存上'); }]);
        if (s) B.push(['load', '读取', () => { if ((S || SV.auto()) && !ask('load' + i)) return; load(s, `已读取存档 ${i + 1}`); }], ['del', '删除', () => { if (ask('del' + i)) { SV.del(i); redraw(); pop('已删除'); } }]);
        const y = q.y, w = (q.w - 8 * (B.length - 1)) / B.length; B.forEach(([k, t, f], j) => { const on = arm === k + i; q.y = y; q.btn(on ? '再点确认' : t, f, { x: q.x + j * (w + 8), w, h: 40, sz: 14, bg: on ? C.yel : dark ? 'rgba(255,255,255,.2)' : !s ? C.blue : '#fff', col: on ? C.ink : dark || !s ? '#fff' : C.ink }); }); q.y -= 8;
      });
    });
  }
  function achGrid(p, dark) {
    const a = new Set([...(store.get(AK) || []), ...(S ? S.ach : [])]);
    p.grid(2, 8, Object.entries(ACH), ([k]) => ({ bg: a.has(k) ? C.yel : dark ? 'rgba(255,255,255,.1)' : C.soft }), (q, [k, [n, d]]) => { const on = a.has(k), col = on ? C.ink : dark ? '#b9c4ff' : C.dim; q.text(on ? n : '未解锁', { sz: 14, wt: 700, col, lh: 21 }).text(on ? d : d.replace(/[^，。 ]/g, (c, i) => i < 2 ? c : '·').slice(0, 9), { sz: 12.5, col, lh: 18 }); });
  }

  function buildDlg() {
    const s = cur, p = new Pane(18, W - 36, 18), who = s.who || 'me', me = who === 'me';
    p.side(pic(who, s.mood), 76, 13, q => {
      q.gap(3); let dx = 0; if (s.tag) { const w = measure(s.tag, 12.5, 600) + 14, y = q.y; q.op(y, 22, c => { rect(c, q.x + 0, y, 0, 0, C.red); }); const X = q.x; q.op(y, 22, c => { rect(c, X, y, w, 21, C.red, 6); say(c, s.tag, X + 7, y + 11, 12.5, 600, '#fff'); }); dx = 1; }
      if (dx) q.gap(25); q.text(me ? `${S.name}  ${lvName(S.lvl)}` : `${npcName(who)}  ${(NPC[who] || {}).t || ''}`, { sz: 13, col: C.dim, lh: 20 }); q.text(s.title || '', { sz: 20, wt: 800, lh: 27 });
    }).gap(10);
    p.text(s.text, { sz: 16, lh: 26 }); p.chips(s.chips);
    if (s.meter) { p.gap(12); const y = p.y; p.op(y, 20, c => { say(c, s.meter.l, 18, y + 10, 13.5, 400, C.dim); say(c, `${Math.round(s.meter.v)} / 100`, W - 18, y + 10, 13.5, 400, C.dim, 'right'); }); p.y += 20; p.bar(s.meter.v, s.meter.v >= 100, 13); }
    if (s.know) p.gap(4).text(s.know, { sz: 13.5, col: C.dim });
    if (s.kind === 'idea') {
      p.gap(12); const y = p.y, x = p.x, w0 = p.w, w = (p.w - 16) / 3; let mx = y;
      [['a', '抓手', s.a], ['b', '场景', s.b], ['c', '指标', s.c]].forEach(([k, n, L], j) => { p.x = x + j * (w + 8); p.w = w; p.y = y; p.text(n, { sz: 13.5, wt: 700, col: C.dim }).gap(3); for (const v of L) { const on = s['p' + k] === v; p.card({ bg: on ? C.blue : '#ffe98a', p: 8, px: 9, mb: 7, r: 9, mh: 44, hit: () => { s['p' + k] = v; dlgKeep = true; dirty = true; } }, q => { const col = on ? '#fff' : C.ink; q.text(Array.isArray(v) ? v[0] : v, { sz: 13.5, wt: 600, col, lh: 19 }); if (Array.isArray(v)) q.text(`说服${NPC[v[1]].n}`, { sz: 12, col, lh: 17 }); }); } mx = Math.max(mx, p.y); });
      p.x = x; p.w = w0; p.y = mx; const { pa, pb, pc } = s, ok = pa && pb && pc; p.gap(4).text(ok ? `以${pa}为抓手，打透${pb[0]}场景，撬动${pc}。` : '选三张便利贴，拼一个增量点。', { sz: 15, wt: 600 }).gap(10);
      p.btn('写进文档', () => handle(s.done(pa, pb, pc)), { off: !ok }).btn(s.ch[0].t, () => choose(s.ch[0]), { bg: C.soft, col: C.ink }); return p;
    }
    if (s.kind === 'rank') {
      p.gap(10); for (const r of s.rows) { const y = p.y, isMe = r.id === 'me'; p.face(pic(r.id, 0), 34, 9).op(y, 34, c => { say(c, cut(r.n, 14.5, 700, 62), 61, y + 17, 14.5, 700, isMe ? C.blue : C.ink); const bx = 126, bw = W - 18 - 58 - bx; rect(c, bx, y + 9, bw, 16, C.soft, 8); rect(c, bx, y + 9, Math.max(16, bw * Math.min(100, r.s) / 100), 16, isMe ? C.blue : '#aab6f2', 8); say(c, gradeName(r.g), W - 18, y + 17, 14.5, 700, r.g < 2 ? C.bad : C.ink, 'right'); }); p.y += 42; }
      if (s.why) p.gap(4).text(s.why, { sz: 15.5, lh: 25 }); p.gap(8); tiles(p, s.parts.map(([l, v]) => [Math.round(v) + '', l]));
    } else if (s.kind === 'report') { p.gap(12); tiles(p, s.rows.map(([l, v, u]) => [`${v > 0 ? '+' : ''}${v}${u}`, l, v > 0 ? C.good : v < 0 ? C.bad : C.ink])); }
    else if (s.kind === 'end') {
      const n = S.cnt; p.gap(12); tiles(p, [[s.days + '天', '坚持了'], [lvName(S.lvl), '最终职级'], [S.cash.toFixed(1) + '万', '存款'], [(n.meet || 0) + '个', '开过的会'], [(n.value || 0) + '次', '被问价值'], [`${n.ship || 0}/${(n.die || 0) + (n.ship || 0)}`, '项目落地'], [(n.reject || 0) + '次', '审批驳回'], [S.hum + '%', '剩余人味']]);
      p.gap(4).text(s.foot, { sz: 15.5, lh: 25 }); p.chips(S.grades.map((g, i) => ({ l: cycLabel(i), s: gradeName(g), good: g > 2 ? true : g < 2 ? false : null }))); p.gap(12).btn('转发给同事', () => wx.shareAppMessage(share()), { bg: C.yel, col: C.ink });
    }
    p.gap(s.kind === 'end' ? 0 : 14);
    if (s.ch.length === 1) p.btn(s.ch[0].t, () => choose(s.ch[0]), { h: 48 });
    else s.ch.forEach((c0, i) => p.card({ bg: C.soft, p: 10, px: 12, mh: 46, hit: () => choose(c0) }, q => { const y = q.y, x = q.x; q.op(y, 24, c => { rect(c, x, y, 23, 23, C.blue, 7); say(c, i + 1 + '', x + 11.5, y + 12.5, 13, 700, '#fff', 'center'); }); q.x += 33; q.w -= 33; if (c0.tag) q.text(c0.tag, { sz: 13, wt: 700, col: C.blue, lh: 21 }); q.text(c0.t, { sz: 15.5, lh: 24 }); if (c0.sub) q.text(c0.sub, { sz: 13, col: C.dim, lh: 20 }); }));
    return p;
  }
  function tiles(p, a) { p.grid(4, 7, a, () => ({ bg: C.soft, px: 8 }), (q, [v, l, col]) => { const sz = measure(v, 18, 800) > q.w ? 14 : 18; q.text(v, { sz, wt: 800, col: col || C.ink, lh: 25 }).text(l, { sz: 11.5, col: C.dim, lh: 17 }); }); }

  function buildStart() {
    const p = new Pane(16, W - 32, menu.top), sv = SV.auto(), c0 = COS[pickd.co], r0 = ROLES[pickd.role], b0 = BGS[pickd.bg], bw = 146, bx = W - 16 - bw, y = p.y + 44;
    const tw = bx - 16 - 12; p.y = y + 46; p.text('大厂模拟器', { sz: Math.min(44, Math.floor(tw / 5)), wt: 900, col: '#fff', w: tw + 6, lh: 54 }).gap(6).text('入职之前，先活一遍。开不完的会，讲不清的价值，和一点点不像自己的你。', { sz: 14, col: '#dbe1ff', w: tw });
    p.op(y - 60, 330, c => { const cx = bx + bw / 2; c.fillStyle = c0.c; c.beginPath(); c.moveTo(cx - 36, y - 60); c.lineTo(cx - 6, y + 36); c.lineTo(cx + 6, y + 36); c.lineTo(cx + 36, y - 60); c.lineTo(cx + 22, y - 60); c.lineTo(cx, y + 12); c.lineTo(cx - 22, y - 60); c.fill(); rect(c, bx + 5, y + 44, bw - 10, 226, '#1a30ad', 16); rect(c, bx, y + 34, bw, 226, '#fff', 16); c.save(); c.beginPath(); rrPath(c, bx, y + 34, bw, 226, 16); c.clip(); rect(c, bx, y + 34, bw, 46, c0.c); c.restore(); rect(c, cx - 22, y + 40, 44, 7, C.blue, 3.5); say(c, c0.n, cx, y + 65, 18, 800, '#fff', 'center'); blit(c, face({ ...LOOKS[pickd.look], top: r0.c }, 1, { lan: c0.c }), cx - 45, y + 90, 90, 13); say(c, pickd.name, cx, y + 199, 20, 800, C.ink, 'center'); say(c, `${r0.n}，${c0.lv[0]}`, cx, y + 222, 12.5, 400, C.dim, 'center'); say(c, `${SEXES[SEX_OF[pickd.look]].n}，${b0.n}`, cx, y + 240, 12.5, 400, C.dim, 'center'); });
    p.y = Math.max(p.y, y + 278) + 14; const h = t => p.gap(12).text(t, { sz: 20, wt: 800, col: '#fff', lh: 30 }).gap(6);
    if (sv) p.btn('继续上班', () => load(SV.auto(), '接着上班'), { bg: C.yel, col: C.ink, h: 54, sz: 19 }).text(SV.line(sv).join('\n'), { sz: 13.5, col: '#dbe1ff' });
    if (SV.list().some(Boolean)) { h('存档'); slots(p, 1); }
    if (store.get(BK)) p.gap(8).text(`你的最长纪录：坚持了 ${store.get(BK)} 天`, { sz: 14, wt: 600, col: C.yel });
    const O = (g, n, obj, sub) => p.grid(n, 9, Object.entries(obj), ([k]) => ({ bg: pickd[g] === k ? '#fff' : 'rgba(255,255,255,.12)', p: 11, px: 12, hit: () => { pickd[g] = k; startKeep = true; dirty = true; } }), (q, [k, v]) => { const on = pickd[g] === k; q.text(v.n, { sz: 16, wt: 800, col: on ? C.ink : '#fff' }).text(v.d, { sz: 13, lh: 20, col: on ? '#4a5072' : '#dbe1ff' }); if (sub) q.gap(3).text(v.perk, { sz: 12.5, lh: 19, col: on ? '#c0311c' : C.yel }); });
    h('你是'); { const sx = SEX_OF[pickd.look]; p.grid(3, 8, Object.entries(SEXES), ([k]) => ({ bg: sx === k ? '#fff' : 'rgba(255,255,255,.12)', p: 12, px: 6, mh: 46, hit: () => { if (SEX_OF[pickd.look] !== k) pickd.look = SEX_OF.indexOf(k); startKeep = true; dirty = true; } }), (q, [k, v]) => { const cx = q.x + q.w / 2, Y0 = q.y; q.op(Y0, 24, c => say(c, v.n, cx, Y0 + 12, 16, 800, sx === k ? C.ink : '#fff', 'center')); q.y += 24; });
      const ids = LOOKS.map((l, i) => i).filter(i => SEX_OF[i] === sx), s = Math.min(76, (p.w - 16) / 3), Y = p.y + 2; ids.forEach((i, j) => { const x = p.x + j * (s + 8), on = pickd.look === i; p.op(Y, s, c => { blit(c, face({ ...LOOKS[i], top: r0.c }), x, Y, s, 12); if (on) { c.strokeStyle = C.yel; c.lineWidth = 3; c.beginPath(); rrPath(c, x + 1, Y + 1, s - 2, s - 2, 11); c.stroke(); } }); p.hits.push({ x, y: Y, w: s, h: s, f: () => { pickd.look = i; startKeep = true; dirty = true; } }); }); p.y = Y + s + 10; p.text(`剧情里${SEXES[sx].d}`, { sz: 13, col: '#dbe1ff' }); }
    h('去哪家'); O('co', 1, COS, 1); h('做什么'); O('role', 1, ROLES, 1); h('什么背景'); O('bg', 1, BGS, 0); h('工牌上的名字');
    p.text(`你将以${SEXES[SEX_OF[pickd.look]].n}身份，入职${c0.n}，做${r0.n}。`, { sz: 14, col: '#dbe1ff' }).gap(8);
    p.btn(`叫${pickd.name}，换一个`, () => { pickd.name = NAMES[(NAMES.indexOf(pickd.name) + 1) % NAMES.length]; startKeep = true; dirty = true; }, { bg: 'rgba(255,255,255,.16)' }).btn(arm === 'new' ? '再点一次，覆盖旧进度' : '领工牌，入职', () => { if (!SV.auto() || ask('new')) begin(); }, { bg: C.yel, col: C.ink, h: 56, sz: 20 });
    h('怎么玩'); HOW.forEach(t => p.text(t, { sz: 14, col: '#dbe1ff', lh: 23 }).gap(7)); h('成就'); achGrid(p, 1);
    p.gap(10).text('公司、人物和情节都是虚构的讽刺创作，如有雷同，说明大家都一样。', { sz: 13, col: '#b9c4ff' }).gap(12).text(HEALTH, { sz: 12.5, col: '#b9c4ff', lh: 20 }); p.gap(24 + BOT); return p;
  }
  const HEALTH = '健康游戏忠告\n抵制不良游戏，拒绝盗版游戏。\n注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。\n合理安排时间，享受健康生活。';

  // ————— 布局 —————
  const Y1 = menu.top - 1, STATY = Math.max(menu.bottom, Y1 + 36) + 7, CALY = STATY + 32, MAPY = CALY + 27, REST = H - MAPY, MAPH = Math.round(REST * 0.43), TABY = MAPY + MAPH, PANY = TABY + 44;
  // 地图画在离屏画布上。map.js 每帧会读一次 width，借此知道画面更新了
  const mapCv = wx.createCanvas(); let mapDirty = false, tapMap = null;
  const stage = { isConnected: false, style: {}, parentElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: MAPH }) }, getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: MAPH }), getContext: t => mapCv.getContext(t), get width() { mapDirty = true; return mapCv.width; }, set width(v) { mapCv.width = v; }, get height() { return mapCv.height; }, set height(v) { mapCv.height = v; }, addEventListener(t, f) { if (t === 'click') tapMap = f; } };
  function layout() {
    if (scr === 'start') { const p = buildStart(); mount('start', { p, x: 0, y: 0, w: W, h: H, max: Math.max(0, p.y - H) }, startKeep); return; }
    if (scr !== 'main' || !S) return;
    const p = new Pane(16, W - 32, 14); PANEL[tab](p); p.gap(16 + BOT); mount('panel', { p, x: 0, y: PANY, w: W, h: H - PANY, max: Math.max(0, p.y - (H - PANY)) }, keepPanel);
    const g = new Pane(0, 0, 0); let x = 10; for (const [k, n] of Object.entries(PLACES)) { const m = marked[k], w = measure(n, 13.5, 600) + 24 + (m ? 22 : 0), X = x, on = S.loc === k; g.op(0, 34, c => { rect(c, X, 0, w, 34, on ? C.yel : 'rgba(255,255,255,.93)', 17); say(c, n, X + 12, 17.5, 13.5, 600, C.ink); if (m) { rect(c, X + w - 28, 8, 18, 18, m === '!' ? C.red : C.blue, 9); say(c, m, X + w - 19, 17.5, 12, 700, '#fff', 'center'); } }); g.hits.push({ x: X, y: 0, w, h: 34, f: () => World.walk(k) }); x += w + 6; }
    mount('go', { p: g, horiz: 1, x: 0, y: TABY - 43, w: W, h: 36, max: Math.max(0, x + 4 - W) }, true);
    if (cur) { const d = buildDlg(); d.gap(8 + BOT); const mh = H - menu.bottom - 14, h = Math.min(mh, d.y); mount('dlg', { p: d, x: 0, y: H - h, w: W, h, max: Math.max(0, d.y - h) }, dlgKeep); } else views.dlg = null;
  }
  function paintMap(c) {
    rect(c, 0, MAPY, W, MAPH, '#1a2050'); c.drawImage(mapCv, 0, MAPY, W, MAPH); const g = c.createLinearGradient(0, TABY - 62, 0, TABY); g.addColorStop(0, 'rgba(16,21,64,0)'); g.addColorStop(1, 'rgba(16,21,64,.8)'); c.fillStyle = g; c.fillRect(0, TABY - 62, W, 62); if (views.go) drawView(c, views.go);
    const now = Date.now(); flys = flys.filter(f => now - f.at < 1700); c.save(); c.beginPath(); c.rect(0, MAPY, W, MAPH); c.clip();
    for (const f of flys) { const k = (now - f.at) / 1700; if (k < 0) continue; const w = measure(f.t, 13.5, 700) + 18, y = MAPY + f.y - 60 * k * (2 - k); c.globalAlpha = 1 - k * k; rect(c, f.x - w / 2, y, w, 24, '#fff', 12); say(c, f.t, f.x, y + 12.5, 13.5, 700, f.g ? C.good : C.bad, 'center'); } c.restore();
  }
  function paintHud(c) {
    const co = CO(); rect(c, 0, 0, W, CALY, C.blue); blit(c, pic('me'), 14, Y1, 34, 9);
    const clockR = menu.left - 12, clockL = clockR - Math.max(measure(hm(S.min), 21, 800), measure(`${dateLabel().split(' ')[0]} 第${dayNo()}天`, 11, 400)), nw = clockL - 56 - 8;
    say(c, cut(S.name, 14.5, 700, nw), 56, Y1 + 9, 14.5, 700, '#fff'); say(c, cut(`${co.n} ${lvName(S.lvl)}`, 12, 400, nw), 56, Y1 + 26, 12, 400, '#cfd7ff'); say(c, hm(S.min), clockR, Y1 + 10, 21, 800, '#fff', 'right'); say(c, `${dateLabel().split(' ')[0]} 第${dayNo()}天`, clockR, Y1 + 28, 11, 400, '#cfd7ff', 'right');
    const st = [['精力', S.en], ['心态', S.mind], ['发量', S.hair], ['信任', S.boss], ['口碑', S.rep], ['存款', S.cash]], w = (W - 28 - 40) / 6;
    st.forEach(([l, v], i) => { const x = 14 + i * (w + 8), money = i === 5, low = money ? v < 0 : v < 28, ls = W < 350 ? 10 : 11.5; let t = money ? v.toFixed(1) + '万' : Math.round(v) + ''; say(c, l, x, STATY + 8, ls, 400, '#fff'); const free = w - measure(l, ls, 400) - 2; if (money && measure(t, 9.5, 700) > free) t = Math.round(v) + '万'; let sz = 12.5; while (sz > 8 && measure(t, sz, 700) > free) sz -= 0.5; say(c, t, x + w, STATY + 8, sz, 700, low ? C.yel : '#fff', 'right'); rect(c, x, STATY + 19, w, 5, 'rgba(255,255,255,.22)', 2.5); const u = w * Math.max(0, Math.min(100, v)) / 100; if (u > 1) rect(c, x, STATY + 19, Math.max(5, u), 5, low ? C.yel : '#fff', 2.5); });
    rect(c, 0, CALY, W, 27, C.deep); const a = co.start, X = m => (Math.min(m, 1440) - a) / (1440 - a) * W; rect(c, 0, CALY, X(S.min), 27, 'rgba(255,255,255,.08)');
    for (const h of [12, 14, 16, 18, 20, 22]) { rect(c, X(h * 60), CALY, 1, 27, 'rgba(255,255,255,.12)'); say(c, h + '', X(h * 60) + 5, CALY + 14, 11.5, 400, '#8f9be0'); }
    for (const m of S.meet) { const x = X(m.at), mw = Math.max(12, X(m.at + m.d) - x - 1); rect(c, x, CALY + 3, mw, 21, m.done ? '#47529f' : '#ff8f7e', 5); const t = mw > 26 ? cut(m.n, 11, 600, mw - 6) : ''; if (t && t !== '…') say(c, t, x + 4, CALY + 14, 11, 600, m.done ? '#cfd7ff' : '#2a0d08'); }
    rect(c, X(S.min) - 1.5, CALY, 3, 27, C.yel);
  }
  function paint() {
    const c = ctx; c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1;
    if (scr === 'health') { rect(c, 0, 0, W, H, C.blue); say(c, '大厂模拟器', W / 2, H * 0.36, 46, 900, '#fff', 'center'); HEALTH.split('\n').forEach((l, i) => say(c, l, W / 2, H * 0.36 + 74 + i * 26, i ? 14 : 15.5, i ? 400 : 700, i ? '#dbe1ff' : '#fff', 'center')); return; }
    if (scr === 'start') { rect(c, 0, 0, W, H, C.blue); if (views.start) drawView(c, views.start); }
    else {
      paintHud(c); paintMap(c); rect(c, 0, TABY, W, 44, C.soft); rect(c, 0, PANY, W, H - PANY, C.paper); const un = imList().filter(i => !i.done).length, tw = W / Object.keys(TABS).length;
      Object.entries(TABS).forEach(([k, n], i) => { const on = k === tab; if (on) { rect(c, i * tw, TABY, tw, 44, C.paper); rect(c, i * tw, TABY, tw, 3, C.blue); } say(c, n, (i + 0.5) * tw, TABY + 23, 14.5, 600, on ? C.ink : C.dim, 'center'); if (k === 'im' && un) { rect(c, (i + 1) * tw - 17, TABY + 4, 16, 16, C.red, 8); say(c, un + '', (i + 1) * tw - 9, TABY + 12.5, 10.5, 700, '#fff', 'center'); } });
      if (views.panel) drawView(c, views.panel);
      if (cur && views.dlg) { const v = views.dlg; rect(c, 0, 0, W, H, 'rgba(11,16,64,.72)'); rect(c, 0, v.y, W, v.h + 20, C.paper, 18); drawView(c, v); }
    }
    if (popText) { const w = measure(popText, 14.5, 600) + 32, y = menu.bottom + 10; rect(c, W / 2 - w / 2, y, w, 40, C.yel, 13); say(c, popText, W / 2, y + 20.5, 14.5, 600, C.ink, 'center'); }
  }

  // ————— 触摸 —————
  let press = null, need = false;
  const at = e => { const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]); return { x: t.clientX, y: t.clientY, id: t.identifier }; };
  const inV = (v, x, y) => v && x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h;
  function target(x, y) { if (scr === 'start') return views.start; if (cur) return inV(views.dlg, x, y) ? views.dlg : null; if (inV(views.go, x, y)) return views.go; return inV(views.panel, x, y) ? views.panel : null; }
  function hitOf(v, x, y) { const lx = v.horiz ? x - v.x + v.sc : x, ly = v.horiz ? y - v.y : y - v.y + v.sc; for (let i = v.p.hits.length - 1; i >= 0; i--) { const h = v.p.hits[i]; if (lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h) return h; } return null; }
  wx.onTouchStart(e => { if (press) return; const { x, y, id } = at(e); if (scr === 'health') { opening(); return; } if (dirty) { layout(); dirty = false; need = true; } const v = target(x, y); press = { x, y, id, lx: x, ly: y, v, t: Date.now(), moved: false, hit: v && hitOf(v, x, y), scr, cur }; if (v) v.v = 0; need = true; });
  wx.onTouchMove(e => {
    if (!press) return; const { x, y, id } = at(e); if (id !== press.id) return; if (!press.moved && Math.hypot(x - press.x, y - press.y) > 8) press.moved = true;
    const v = press.v; if (press.moved && v) { const d = v.horiz ? press.lx - x : press.ly - y, now = Date.now(), dt = Math.max(1, now - press.t); v.sc = Math.max(0, Math.min(v.max, v.sc + d)); v.v = 0.6 * v.v + 0.4 * d / dt * 16; press.t = now; need = true; } press.lx = x; press.ly = y;
  });
  wx.onTouchEnd(e => {
    const p = press; if (!p || at(e).id !== p.id) return; press = null; need = true; if (p.v && Date.now() - p.t > 90) p.v.v = 0;
    if (p.moved || p.scr !== scr || p.cur !== cur || Date.now() < guard) return;
    if (p.v) { if (p.hit) { const a = arm; p.hit.f(); if (a && arm === a) { arm = ''; redraw(); } } return; } if (scr !== 'main' || cur) return;
    if (p.y >= TABY && p.y < PANY) { const K = Object.keys(TABS); arm = ''; setTab(K[Math.min(K.length - 1, Math.floor(p.x / W * K.length))]); } else if (p.y >= MAPY && p.y < TABY && tapMap) tapMap({ clientX: p.x, clientY: p.y - MAPY });
  });
  if (wx.onTouchCancel) wx.onTouchCancel(() => { press = null; need = true; });

  function loop() {
    requestAnimationFrame(loop);
    for (const k of ['start', 'panel', 'dlg', 'go']) { const v = views[k]; if (v && (!press || press.v !== v) && Math.abs(v.v) > 0.3) { const o = v.sc; v.sc = Math.max(0, Math.min(v.max, v.sc + v.v)); v.v = v.sc === o ? 0 : v.v * 0.95; need = true; } }
    if (popText && Date.now() > popEnd) { popText = ''; need = true; }
    if (dirty) { dirty = false; layout(); need = true; }
    if (cur && mapDirty) need = true; // 开对话框后地图停在最后一帧
    if (need) { need = false; mapDirty = false; paint(); }
    else if (scr === 'main' && (mapDirty || flys.length) && !cur) { mapDirty = false; ctx.setTransform(D, 0, 0, D, 0, 0); ctx.globalAlpha = 1; paintMap(ctx); if (popText) need = true; }
  }
  if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: false }); if (wx.onShareAppMessage) wx.onShareAppMessage(share);
  wx.onShow(() => { need = true; if (S && scr === 'main' && !cur) World.set({}); }); wx.onHide(() => { if (S && !S.over && !cur) SV.keep(); });
  setTimeout(() => { if (scr === 'health') opening(); }, 2600);
  if (typeof __TEST__ !== 'undefined') __TEST__({ get S() { return S; }, get cur() { return cur; }, get scr() { return scr; }, views, show, handle, setTab, World, layout, paint, TABS, wrap, measure, isDirty: () => dirty });
  loop();
})();
