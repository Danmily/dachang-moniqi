// 新增场景的拼图检查
window.sheet2 = async () => {
  const shots = [], cv = document.querySelector('canvas');
  const snap = async sc => { await new Promise(r => setTimeout(r, 60)); G.layout(); if (sc) G.views[G.cur ? 'dlg' : 'panel'].sc = Math.min(sc, G.views[G.cur ? 'dlg' : 'panel'].max); G.paint(); const c = document.createElement('canvas'); c.width = 390; c.height = 844; c.getContext('2d').drawImage(cv, 0, 0, 390, 844); shots.push(c); };
  const clr = () => { let g = 0; while (G.cur && g++ < 40) G.handle(G.cur.ch[0].f()); }, fn = (n, o) => { G.S.q = [{ k: 'fn', n, ...o }]; G.handle(null); };
  if (G.scr === 'health') tap(5, 5); G.layout(); await snap(); const h = G.views.start.p.hits; h[h.length - 1].f(); clr(); const S = G.S; S.spots = []; S.meet = []; S.evAt = []; S.day = 1;
  fn('land1'); await snap(); clr(); S.day = 5; fn('land3'); await snap(); G.handle(G.cur.ch[0].f()); S.over = null; G.handle(null); clr();
  S.hum = 60; fn('alien', { i: 2 }); await snap(); clr(); G.setTab('me'); await snap(); G.setTab('act'); G.layout(); await snap(9999);
  const a = G.views.panel.p.hits; a[a.length - 1].f(); await snap(); G.handle(G.cur.ch[0].f()); await snap(); G.handle(G.cur.ch[2].f()); await snap();
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#444;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:8px;z-index:9;align-content:start'; shots.forEach(c => { c.style.cssText = 'width:100%;height:auto'; d.append(c); }); document.body.append(d); return shots.length;
};
