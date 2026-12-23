window.sheet = async part => {
  const shots = [], cv = document.querySelector('canvas'), wait = ms => new Promise(r => setTimeout(r, ms));
  const snap = async () => { await wait(60); G.layout(); G.paint(); const c = document.createElement('canvas'); c.width = 390; c.height = 844; c.getContext('2d').drawImage(cv, 0, 0, 390, 844); shots.push(c); };
  const clr = () => { let g = 0; while (G.cur && g++ < 40) { const c = G.cur; G.handle(c.ch[0].f()); } };
  const fn = n => { G.S.q = [{ k: 'fn', n }]; G.handle(null); };
  if (G.scr === 'health') tap(5, 5); if (G.scr === 'start') { G.layout(); const h = G.views.start.p.hits; h[h.length - 1].f(); } clr(); const S = G.S; S.spots = []; S.meet.forEach(m => m.done = 1);
  const go = k => { S.loc = k; G.World.put(k); };
  const act = re => { G.setTab('act'); G.layout(); const h = G.views.panel.p.hits; for (const x of h) { const before = G.cur; if (re === x) { x.f(); } } };
  if (part === 1) {
    go('desk'); await snap(); // 工位
    for (const h of [...G.views.panel.p.hits]) { h.f(); if (G.cur && G.cur.kind === 'idea') break; clr(); go('desk'); G.setTab('act'); G.layout(); }
    if (G.cur && G.cur.kind === 'idea') { await snap(); for (let i = 0; i < 9; i += 4) { const h = G.views.dlg.p.hits; h[i].f(); G.layout(); } await snap(); const h = G.views.dlg.p.hits; h[h.length - 2].f(); await snap(); clr(); }
    go('biz'); G.setTab('act'); G.layout(); for (const h of [...G.views.panel.p.hits]) { h.f(); if (G.cur && G.cur.kind === 'battle') break; clr(); go('biz'); G.setTab('act'); G.layout(); } await snap(); clr();
    G.setTab('proj'); await snap(); G.setTab('okr'); await snap(); S.min = 1100; G.setTab('im'); await snap();
  } else {
    fn('calib'); await snap(); G.handle(G.cur.ch[0].f()); if (G.cur) await snap(); clr();
    S.mp = 2; fn('promo'); await snap(); G.handle(G.cur.ch[0].f()); if (G.cur) await snap(); clr();
    S.lvl = 2; S.team = [{ n: '小鹿', tr: '00 后，准点下班', mo: 60, sk: 0.5 }, { n: '大壮', tr: '社恐高手', mo: 40, sk: 0.7 }, { n: '麦麦', tr: '应届生', mo: 80, sk: 0.4 }]; fn('quota'); if (G.cur) await snap(); clr();
    G.setTab('me'); await snap(); S.min = 1290; go('desk'); G.setTab('act'); await snap(); S.over = 'laid'; S.grades = [1, 2, 3]; G.handle(null); await snap();
  }
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#444;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:8px;z-index:9;align-content:start'; shots.forEach(c => { c.style.cssText = 'width:100%;height:auto'; d.append(c); }); document.body.append(d); return shots.length;
};
