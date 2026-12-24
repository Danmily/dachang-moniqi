// 存档界面的拼图检查
window.sheet3 = async () => {
  const shots = [], out = {}, cv = document.querySelector('canvas'), w = ms => new Promise(r => setTimeout(r, ms));
  const snap = async () => { await w(60); G.layout(); G.paint(); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); shots.push(c); };
  const clr = () => { let g = 0; while (G.cur && g++ < 60) G.handle(G.cur.ch[0].f()); }, hit = (v, i) => { G.layout(); const h = G.views[v].p.hits; h[i < 0 ? h.length + i : i].f(); G.layout(); };
  if (G.scr === 'health') tap(5, 5); hit('start', -1); clr(); G.setTab('save'); await snap();
  G.S.cash = 12.3; hit('panel', 0); G.S.cash = 50; hit('panel', 0); await snap(); hit('panel', 1); hit('panel', 1); clr(); out.loaded = G.S.cash;
  G.setTab('save'); hit('panel', -1); out.home = G.scr; await snap(); hit('start', -1); out.newBlocked = G.scr === 'start'; hit('start', 0); clr(); out.cont = G.S.cash;
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#444;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:8px;z-index:9;align-content:start'; shots.forEach(c => { c.style.cssText = 'width:100%;height:auto'; d.append(c); }); document.body.append(d); return JSON.stringify(out);
};
