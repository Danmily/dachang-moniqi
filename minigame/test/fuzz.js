// 随机点击测试：await fuzz(毫秒)
window.fuzz = async ms => {
  const st = window.setTimeout; let q = []; window.setTimeout = f => { q.push(f); return 1; };
  const bad = new Set(), kinds = {}, ends = {}, over = new Set(); let n = 0, games = 0, maxC = 0, maxL = 0, err = null; const P = CanvasRenderingContext2D.prototype, ft = P.fillText;
  P.fillText = function (t, x, y) { if (/undefined|NaN|\[object|\{(boss|me|hr|big)\}|null/.test(t)) bad.add(t); return ft.call(this, t, x, y); };
  const t0 = performance.now();
  try {
    while (performance.now() - t0 < ms) {
      n++; G.layout(); if (n % 12 === 0) { G.paint(); } const V = G.views;
      for (const k of ['dlg', 'panel', 'start']) { const v = V[k]; if (v) for (const h of v.p.hits) if (h.x < -1 || h.x + h.w > innerWidth + 1) over.add(k + JSON.stringify([h.x, h.w])); }
      if (G.scr === 'start') { games++; const h = V.start.p.hits; for (let i = 0; i < 4; i++) h[Math.floor(Math.random() * h.length)].f(); if (G.scr === 'start') { G.layout(); const z = V.start.p.hits; z[z.length - 1].f(); } }
      else if (G.cur) { const c = G.cur, k = c.kind || 'plain'; kinds[k] = (kinds[k] || 0) + 1; if (k === 'end') ends[c.title] = (ends[c.title] || 0) + 1; let h = V.dlg.p.hits; if (!h.length) throw new Error('对话框没有可点的按钮 ' + c.title); if (/重新开始/.test(c.title)) h = h.slice(1); if (/确定要离职/.test(c.title) && Math.random() < 0.97) h = h.slice(1); h[Math.floor(Math.random() * h.length)].f(); }
      else { maxC = Math.max(maxC, G.S.cyc); maxL = Math.max(maxL, G.S.lvl); const r = Math.random(); if (r < 0.12) G.setTab(Object.keys(G.TABS)[Math.floor(Math.random() * Object.keys(G.TABS).length)]); else { const h = (r < 0.45 ? V.go : V.panel).p.hits; if (h.length) h[Math.floor(Math.random() * h.length)].f(); } }
      const z = q; q = []; z.forEach(f => f());
    }
  } catch (e) { err = e.stack; }
  P.fillText = ft; window.setTimeout = st; return JSON.stringify({ n, games, kinds, ends, maxC, maxL, bad: [...bad], over: [...over].slice(0, 5), err }, null, 1);
};
