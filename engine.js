// 游戏规则引擎。纯状态计算，不碰 DOM。界面只需要：newGame / next / actions / imReply，
// 并把返回的“场景”画出来。场景 = {who, title, text, chips, meter, ch:[{t,sub,f}]}，light 表示轻提示。

let S = null;
let onAch = () => {};

const rr = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuf = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');

const CO = () => COS[S.co];
const bossName = () => CO().boss[S.bossI % 4];
const gradeName = i => CO().g[i];
const lvName = l => CO().lv[l];
const LAB = { en: '精力', mind: '心态', hair: '发量', boss: '老板信任', rep: '口碑', vis: '曝光', cash: '存款', hum: '人味', kr2: '本职进度', val: '增量价值', work: '项目进度', team: '团队士气', t: '耗时' };
const npcName = id => id === 'boss' ? bossName() : id === 'hr' ? CO().hr : id === 'me' ? S.name : id === 'big' ? CO().big : NPC[id].n;
const sex = () => SEXES[SEX_OF[S.look || 0]];
const live = () => S.proj.filter(p => p.stage < 5);

function fmt(s) {
  const p = live().sort((a, b) => b.stage - a.stage)[0];
  const m = { boss: bossName(), hr: CO().hr, me: S.name, co: CO().n, val: CO().val, big: CO().big, ta: sex().ta, bro: sex().bro, pal: sex().pal, kid: sex().kid, proj: p ? '「' + p.short + '」' : '你手上那个事' };
  return s.replace(/\{(\w+)\}/g, (a, k) => m[k] ?? a);
}

function ach(id) { if (!S.ach.includes(id)) { S.ach.push(id); onAch(id); } }
function count(k, n = 1) { return (S.cnt[k] = (S.cnt[k] || 0) + n); }
function log(t) { S.log.unshift({ d: dateLabel(), h: hm(S.min), t }); if (S.log.length > 60) S.log.pop(); }

// ————— 日期 —————
const DAYS = [['1-12', '2-3', '2-26', '3-17', '4-9', '5-7', '5-28', '6-18'], ['7-6', '7-28', '8-18', '9-9', '9-29', '10-20', '11-11', '12-15']];
function theDate(c = S.cyc, d = S.day) {
  const [m, dd] = DAYS[c % 2][Math.min(d, 7)].split('-').map(Number);
  const t = new Date(2027 + Math.floor(c / 2), m - 1, dd);
  while (t.getDay() % 6 === 0) t.setDate(t.getDate() + 1);
  return t;
}
const dayNo = () => Math.round((theDate() - theDate(0, 0)) / 864e5) + 1; // 入职第几天（自然日）
function dateLabel() { const t = theDate(); return `${t.getMonth() + 1}月${t.getDate()}日 周${'日一二三四五六'[t.getDay()]}`; }
const cycLabel = (c = S.cyc) => `${2027 + Math.floor(c / 2)} ${c % 2 ? '下' : '上'}半年`;
const age = () => S.age + Math.floor(S.cyc / 2);
const salary = () => +(SALARY[S.lvl] * CO().sal * S.mul).toFixed(1);

// ————— 开局 —————
function newGame({ co, role, bg, name, look }) {
  const r = ROLES[role], b = BGS[bg];
  S = {
    v: 1, co, role, bg, look: look || 0, name: name || '小王', lvl: 0, cyc: 0, day: 0, min: 600, loc: 'gate',
    en: 100, mind: 72, hair: 85, hum: 100, boss: 45, rep: 42, vis: 8, cash: b.cash, kr2: 0, val: 0, ship: 0,
    goal: { k1: 2, k3: 70, amb: 0 }, proj: [], pid: 1, team: [], q: [], meet: [], im: [], spots: [], evAt: [], did: {}, seen: [], know: [], combo: [],
    wind: ri(0, WIND.length - 1), windKnown: 0, bossI: 0, bossAway: [], grades: [], mp: 0, pip: 0, cnt: {}, flags: {}, hunt: 0, bai: 0, fav: {},
    age: b.age, mul: 1, log: [], ach: [], over: null, enNext: 100, snap: null
  };
  for (const k in { ...r.st, ...b.st }) S[k] = +(S[k] + (r.st[k] || 0) + (b.st[k] || 0)).toFixed(2);
  ach('first');
  startDay();
  return S;
}

// ————— 数值结算 —————
function apply(e = {}) {
  const chips = [], c = S.co;
  const add = (k, v) => {
    if (!v) return;
    if (k === 'mind' && v < 0) v *= c === 'px' ? 1.2 : S.role === 'ux' ? 1.08 : 1;
    if (k === 'mind' && v < 0 && c === 'ks') v *= 0.92;
    if (k === 'mind' && v > 0 && S.mind > 55) v *= S.mind > 75 ? 0.35 : 0.65;
    if (k === 'hair' && v < 0 && c === 'px') v *= 1.25;
    if (k === 'rep' && v > 0 && c === 'zt') v *= 1.2;
    if (k === 'vis' && v > 0 && c === 'mc') v *= 1.3;
    if (k === 'boss' && v > 0 && S.role === 'ux') v *= 1.15;
    if (k === 'boss' && v > 0 && S.boss > 70) v *= 0.6;
    if (k === 'boss' && v < 0 && S.boss < 40) v *= 0.55;
    if ((k === 'vis' || k === 'rep') && v > 0 && S[k] > 50) v *= S[k] > 75 ? 0.3 : 0.55;
    if (k === 'kr2' && v > 0 && S.kr2 >= 100) v *= 0.4;
    v = k === 'cash' ? +v.toFixed(2) : Math.round(v) || Math.sign(v);
    S[k] = k === 'cash' ? +(S[k] + v).toFixed(2) : ['val', 'kr2'].includes(k) ? Math.max(0, S[k] + v) : clamp(S[k] + v);
    chips.push({ k, l: LAB[k], v, s: k === 'cash' ? (v > 0 ? '+' : '') + (Math.abs(v) < 0.1 ? Math.round(v * 10000) + ' 元' : v + ' 万') : (v > 0 ? '+' : '') + v, good: v > 0 });
  };
  for (const k of ['mind', 'en', 'hair', 'boss', 'rep', 'vis', 'kr2', 'val', 'cash', 'hum']) add(k, e[k]);
  if (e.work) {
    const p = S.proj.find(p => p.stage === 3);
    if (p) { p.work = clamp(p.work + e.work, 0, 200); chips.push({ k: 'work', l: '项目进度', s: (e.work > 0 ? '+' : '') + e.work, good: e.work > 0 }); }
  }
  if (e.t) { S.min += e.t; chips.push({ k: 't', l: '耗时', s: e.t + ' 分钟', good: null }); }
  if (e.team && S.team.length) { S.team.forEach(m => m.mo = clamp(m.mo + e.team)); chips.push({ k: 'team', l: '团队士气', s: (e.team > 0 ? '+' : '') + e.team, good: e.team > 0 }); }
  if (e.bai) { S.bai = clamp(S.bai + e.bai, -3, 6); chips.push({ k: 'bai', l: '老白的好感', s: e.bai > 0 ? '+' : '-', good: e.bai > 0 }); }
  if (e.wind) { S.windKnown = 1; chips.push({ k: 'wind', l: '得知战略风向', s: `${WIND[S.wind].a} × ${WIND[S.wind].c}`, good: true }); }
  if (e.know) for (const id of learn(e.know)) chips.push({ k: 'know', l: '摸清喜好', s: NPC[id].n, good: true });
  if (e.fav) { S.fav[e.fav] = 1; chips.push({ k: 'fav', l: NPC[e.fav].n + '的好感', s: '+', good: true }); learn(0, e.fav); }
  if (e.hunt) { S.hunt += e.hunt; chips.push({ k: 'hunt', l: '跳槽线索', s: '+1', good: true }); }
  if (e.perm) { const p = S.proj.find(p => p.stage === 1); if (p) { tickPerm(p, 0.35); chips.push({ k: 'perm', l: '审批', s: '有进展', good: true }); } }
  if (e.reject) if (count('reject') >= 5) ach('reject');
  if (e.side) S.flags.side = 1;
  if (e.info) S.flags.info = 1;
  if (e.lose && S.team.length) { const m = S.team.splice(ri(0, S.team.length - 1), 1)[0]; chips.push({ k: 'lose', l: '离队', s: m.n, good: false }); }
  if (e.hire) { addMember(); chips.push({ k: 'hire', l: '新人加入', s: S.team.at(-1).n, good: true }); }
  if (e.go) S.flags.go = 1;
  return chips;
}
function learn(n, id) {
  const got = [];
  if (id && !S.know.includes(id)) { S.know.push(id); got.push(id); }
  for (const x of shuf(BIZ.filter(x => !S.know.includes(x))).slice(0, n)) { S.know.push(x); got.push(x); }
  if (BIZ.every(x => S.know.includes(x))) ach('gossip');
  return got;
}

const cont = (label = '继续', f = () => null) => [{ t: label, f }];
const res = (text, eff, o = {}) => ({ who: o.who, mood: o.mood, title: o.title, text: fmt(text), chips: apply(eff), ch: cont(o.btn, o.f), res: 1 });
const light = (text, eff) => { const r = { light: 1, text: fmt(text), chips: apply(eff) }; log(r.text); return r; };

function draw(pool, extra = () => true) {
  const ok = e => (!e.co || e.co === S.co) && (e.at == null || typeof e.at === 'string' || S.min >= e.at) && extra(e);
  let a = pool.filter(e => ok(e) && !S.seen.includes(e.id));
  if (!a.length) { S.seen = S.seen.filter(id => !pool.some(e => e.id === id)); a = pool.filter(ok); }
  if (!a.length) return null;
  const bag = a.flatMap(e => Array(e.w || (typeof e.at === 'number' ? 3 : 1)).fill(e)), e = pick(bag);
  S.seen.push(e.id);
  return e;
}
const evAll = () => [...EV.am, ...EV.day, ...EV.meet, ...EV.loc, ...EV.im, ...EV.team, ...EV.org, ...EV.role[S.role]];

function evScene(e, tag, after) {
  if (e.f === 'value' && count('value') >= 10) ach('value');
  return {
    who: e.who, mood: e.m || 0, title: e.n, tag, text: fmt(e.x),
    ch: e.c.map(c => ({
      t: fmt(c[0]), f: () => {
        let [, r, eff] = c;
        if (Array.isArray(r)) { let x = Math.random(); const o = r.find(o => (x -= o[0]) < 0) || r.at(-1); r = o[1]; eff = o[2]; }
        log(`${e.n}：${fmt(c[0])}`);
        return res(r, eff, { who: e.who, title: e.n, f: after });
      }
    }))
  };
}

// ————— 每天开始 —————
const MEETN = ['双周例会', '需求评审', '跨部门拉齐会', '项目周会', '数据复盘', 'OKR 对齐会', '方案评审', '风险同步会', '一页纸评审', '拉通会', '专项晨会', '闭门讨论', '站会（坐着开的）', 'AI 提效分享会', '会前沟通会', '关于减少会议的会'];
function startDay() {
  const c = CO();
  S.min = c.start; S.en = clamp(S.enNext); S.did = {}; S.hum = clamp((S.hum == null ? 100 : S.hum) - (S.cyc || S.day ? 2 : 0)); S.mind = clamp(S.mind - 2, 1); S.vis = clamp(S.vis - 2); if (S.rep > 60) S.rep -= 1; if (S.boss < 42) S.boss += 1; S.loc = 'gate';
  S.snap = { hum: S.hum, mind: S.mind, hair: S.hair, boss: S.boss, rep: S.rep, vis: S.vis, cash: S.cash, kr2: S.kr2, val: S.val, ship: S.ship };
  const slots = shuf([c.start + 30, 690, 840, 900, 960, 1020, 1110]).slice(0, 3 + (S.lvl > 1 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0)).sort((a, b) => a - b);
  S.meet = slots.map((at, i) => ({ at, d: Math.min(pick([45, 60, 60, 75]), (slots[i + 1] || 1440) - at), n: pick(MEETN), p: ri(5, 23) }));
  S.bossAway = shuf([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]).slice(0, 4);
  S.evAt = [ri(c.start + 60, 780), ri(870, 1010), ri(1080, 1180)];
  S.im = []; const n = ri(2, 3);
  for (let i = 0; i < n; i++) { const e = draw(EV.im); if (e) S.im.push({ id: e.id, at: ri(c.start, 1080) }); }
  S.spots = []; for (let i = 0; i < 3; i++) { const e = draw(EV.loc, e => !S.spots.some(s => s.at === e.at)); if (e) S.spots.push({ at: e.at, id: e.id }); }
  S.q = [];
  if (S.cyc === 0 && S.day === 0) S.q.push({ k: 'fn', n: 'intro' });
  if (S.day === 0) S.q.push({ k: 'fn', n: 'okr' });
  tickTeam();
  S.proj.forEach(p => {
    if (p.stage === 1) { const t = tickPerm(p, 0); if (t) S.q.push({ k: 'note', x: t }); }
    if (p.stage >= 2 && p.stage < 5 && !p.gone) {
      const first = !S.flags.gone && p.stage >= 3;
      if (first || Math.random() < 0.13 - 0.045 * (p.rel || 0) + (S.co === 'mc' ? 0.03 : S.co === 'ks' ? 0.05 : 0)) { p.gone = 1; S.flags.gone = 1; S.q.push({ k: 'fn', n: 'gone', p: p.id }); return; }
    }
    if (p.stage === 4 && --p.wait <= 0) S.q.push({ k: 'fn', n: 'result', p: p.id });
  });
  if (S.cyc === 0 && !S.flags.hop && [1, 2, 5].includes(S.day)) S.q.push({ k: 'fn', n: 'land' + { 1: 1, 2: 2, 5: 3 }[S.day] });
  if (S.day === 3) S.q.push({ k: 'fn', n: 'mid' });
  else if (S.day === 4) { const e = draw(EV.org, e => e.id !== 'o_wind' || S.co !== 'px'); S.q.push({ k: 'ev', id: e.id, tag: '组织' }); }
  else if (S.day === 6) S.q.push({ k: 'fn', n: 'self' });
  if (S.day !== 0 && S.day !== 4) { const e = draw(EV.am); S.q.push({ k: 'ev', id: e.id, tag: '早上' }); }
  if (S.team.length && S.day % 2 === 1) { const e = draw(EV.team); if (e) S.q.push({ k: 'ev', id: e.id, tag: '你的团队' }); }
}

// 核心推进：返回下一个必须处理的场景；null 表示自由活动
function next() {
  if (S.hum == null) S.hum = 100; // 旧存档
  if (S.over) return endScene();
  if (S.mind <= 0) return F.breakdown();
  if (S.hair <= 0) return F.hospital();
  if (S.q.length) {
    const i = S.q.shift();
    if (i.k === 'fn') { const r = F[i.n](i); return r || next(); }
    if (i.k === 'note') return { who: 'qin', title: '审批进展', text: i.x, ch: cont('知道了') };
    const e = evAll().find(e => e.id === i.id); if (!e) return next();
    if (e.fx) orgFx(e.fx);
    return evScene(e, i.tag);
  }
  const al = [86, 68, 48, 28, 10].findIndex((v, i) => S.hum <= v && i >= (S.flags.al || 0)); if (al >= 0) { S.flags.al = al + 1; return F.alien({ i: al }); }
  if (S.flags.go) { S.flags.go = 0; return goHome(); }
  const m = S.meet.find(m => !m.done && S.min >= m.at);
  if (m) { m.done = 1; return meetScene(m); }
  if (S.min >= 1410) return goHome(true);
  if (S.evAt.length && S.min >= S.evAt[0]) {
    S.evAt.shift();
    const own = Math.random() < 0.34 ? draw(EV.role[S.role]) : null, e = own || draw(EV.day);
    if (e) return evScene(e, own ? ROLES[S.role].n + '日常' : '突发');
  }
  return null;
}

function orgFx(k) {
  if (k === 'wind') { S.wind = (S.wind + ri(1, WIND.length - 1)) % WIND.length; S.windKnown = 1; }
  if (k === 'boss') { S.bossI++; S.boss = 38; }
  if (k === 'cut' && S.boss < 30) S.flags.risk = 1;
}

// ————— 会议 —————
const MQ = ['会议结论：下次会议再确认结论。', '你们用 40 分钟对齐了一个名词的定义，然后决定换一个名词。', '全场最有价值的一句话是“那今天先到这儿”。', '会议产出：一个文档，六个 TODO，全部写着“待定”。', '讨论了 A 方案和 B 方案，最后选了“再看看”。', '有四个人说了“我同意”，没人记得同意了什么。', '你学到了一个新词：“反向抓手”。', '投影仪坏了 15 分钟，那是全场最放松的 15 分钟。', '这个会的主要议题是定下一个会的时间。', '有人问“这个会需要我吗”，全场羡慕地看着他离开。'];
function meetScene(m) {
  count('meet');
  const late = Math.floor(S.min - m.at);
  const go = (eff, p) => {
    const chips = apply({ ...eff, t: Math.max(10, m.d - Math.max(0, late)) }), e = Math.random() < p ? draw(EV.meet) : null;
    if (e) { const s = evScene(e, m.n); s.chips = chips; return s; }
    return { who: pick(['chen', 'susu', 'boss']), title: m.n, text: pick(MQ), chips, ch: cont('散会') };
  };
  return {
    who: 'boss', title: m.n, tag: '会议', cal: 1,
    text: `${hm(m.at)}，${m.n}，${m.p} 人参会，预计 ${m.d} 分钟。` + (late > 8 ? `你已经迟到 ${late} 分钟，会议室里没有座位了。` : pick(['日历弹窗第三次提醒你。', '会议描述为空。', '你不知道为什么被邀请了。', '会议链接打不开，大家在群里问会议链接。'])),
    ch: [
      { t: '认真参会', sub: '曝光和信任小涨', f: () => go({ en: -8, boss: late > 8 ? -2 : 1, vis: 1, mind: -2 }, 0.5) },
      { t: '带电脑进去，边开边干', sub: '推进本职，可能被点名', f: () => go({ en: -11, kr2: Math.round(m.d / 25), mind: -2 }, 0.6) },
      { t: '“我这边有个冲突的会。”', sub: '省时间，有风险', f: () => {
        const x = Math.random(); count('skip');
        if (x < 0.5) return light('没有人注意到你没来。你有点高兴，又有点失落。', { mind: 2, rep: -1 });
        if (x < 0.8) return res('会后你收到纪要，TODO 第一条的负责人是你。缺席的人负责，这是会议的第一定律。', { rep: -2, en: -8, mind: -5 }, { who: 'susu', title: m.n });
        return res('{boss} 在会上问：“{me} 呢？”阿杰说你在开另一个会。那个会的组织者也在现场。', { boss: -6, mind: -3 }, { who: 'boss', mood: -1, title: m.n });
      } }]
  };
}

// ————— 造增量 —————
function ideaScene() {
  return {
    kind: 'idea', who: 'me', title: '憋一个增量点',
    text: S.windKnown ? `你盯着空白文档。最近上面的风向是「${WIND[S.wind].a}」和「${WIND[S.wind].c}」。` : '你盯着空白文档。要是知道最近上面在念叨什么词就好了，去茶水间打听打听。',
    a: withWind(CARD.a, 'a', 4), b: shuf(CARD.b).slice(0, 4), c: withWind(CARD.c, 'c', 4),
    done: (a, b, c) => makeIdea(a, b, c), ch: [{ t: '算了，今天没灵感', f: () => null }]
  };
}
function withWind(arr, k, n) { const w = WIND[S.wind][k], a = shuf(arr).slice(0, n); if (!a.includes(w) && Math.random() < 0.7) a[ri(0, n - 1)] = w; return a; }
function makeIdea(a, b, c) {
  const w = WIND[S.wind], key = a + b[0] + c;
  let st = 1.6 + rr(0, 1.2) + (a === w.a ? 1.4 : 0) + (c === w.c ? 1.2 : 0) + (S.role === 'da' ? 0.2 : 0);
  if (S.combo.includes(key)) st -= 1.5;
  S.combo.push(key);
  st = clamp(Math.round(st), 1, 5);
  const p = { id: S.pid++, a, b: b[0], c, npc: b[1], short: a + b[0], n: `以${a}为抓手，打透${b[0]}场景，撬动${c}`, st, val: 11 + st * 8, stage: 0, tries: 0, work: 0, rel: 0, day: S.day, cyc: S.cyc };
  S.proj.push(p); if (st === 5) ach('wind');
  const t = ['{boss}：“这个……你自己信吗？”但总比没有强，先写进文档。', '{boss}：“听着有点旧，先去跟业务聊聊，看人家要不要。”', '{boss}：“方向可以，先找业务方谈。谈不下来就是空中楼阁。”', '{boss} 坐直了一点：“这个有意思，抓紧推，别让隔壁组抢了。”', '{boss} 站了起来：“就是这个！这就是我一直想说的！”他从没说过，但是没关系。'][st - 1];
  return { who: 'boss', mood: st > 3 ? 1 : st < 2 ? -1 : 0, title: '含金量 ' + '★'.repeat(st) + '☆'.repeat(5 - st), text: `「${p.n}」。${fmt(t)}接下来要去业务方区说服${NPC[p.npc].n}。`, chips: apply({ mind: st >= 4 ? 4 : st <= 1 ? -4 : 0, hum: -2 }), ch: cont('去约时间') };
}

// ————— 说服业务方 —————
function battle(p) {
  S.did['talk' + p.id] = 1;
  const chips = apply({ t: 40, en: -11 });
  if (count('value') >= 10) ach('value');
  const b = { p, npc: p.npc, r: 0, qs: shuf(QS).slice(0, 4), conv: 10 + S.rep * 0.12 + p.st * 4 + p.tries * 12 + (S.role === 'pm' ? 8 : 0) + (S.fav[p.npc] ? 12 : 0) + (p.carry || 0), hist: [] };
  return ask(b, chips);
}
function ask(b, chips) {
  const q = b.qs[b.r], n = NPC[b.npc];
  return {
    kind: 'battle', who: b.npc, title: `说服${n.n}`, tag: `第 ${b.r + 1} / 4 轮`, text: q.q, chips, meter: { l: '被说服程度', v: clamp(b.conv), g: 100 },
    know: S.know.includes(b.npc) ? `吃这套：${n.like.map(t => TAGS[t]).join('、')}　反感：${TAGS[n.hate]}` : `不知道${n.n}吃哪一套，可以去茶水间打听`,
    ch: shuf(q.o).map(([tag, line]) => ({
      t: `“${line}”`, tag: TAGS[tag], f: () => {
        const k = n.like.includes(tag) ? 'like' : n.hate === tag ? 'hate' : 'mid';
        return judged(b, k === 'like' ? rr(22, 29) : k === 'hate' ? -rr(10, 16) : rr(6, 11), pick(REACT[b.npc][k]), k === 'like' ? 1 : k === 'hate' ? -1 : 0, line);
      }
    })),
    free: { npc: b.npc, q: q.q, proj: b.p.n, hist: b.hist, apply: (line, reply, score) => judged(b, clamp(score, -15, 34), reply, score > 14 ? 1 : score < 0 ? -1 : 0, line) }
  };
}
function judged(b, d, line, mood, mine) {
  b.conv += d; b.hist.push([b.qs[b.r].q, mine, line]); b.r++;
  const done = b.conv >= 100 || b.r >= 4;
  return { who: b.npc, mood, title: `说服${NPC[b.npc].n}`, text: line, chips: [{ l: '被说服程度', s: (d > 0 ? '+' : '') + Math.round(d), good: d > 0 }], meter: { l: '被说服程度', v: clamp(b.conv), g: 100 }, ch: cont(done ? '看他怎么说' : '继续', () => done ? outcome(b) : ask(b)) };
}
function outcome(b) {
  const p = b.p, n = NPC[b.npc];
  if (b.conv >= 82) {
    const soft = b.conv < 100; if (soft) p.val = Math.round(p.val * 0.85);
    p.stage = p.back || 1; if (p.stage === 1) p.nodes = p.nodes || mkNodes(); p.back = 0; p.carry = 0;
    log(`谈下了${n.n}：${p.short}`);
    return res((soft ? `${n.n}看了看表：“行吧，先小范围试，别抱太大期望。”（预期增量打了 85 折）` : `${n.n}往椅背上一靠：“可以，那就搞。先说好，出了问题算你的。”`) + (p.stage === 1 ? '下一步是权限审批，祝你好运。' : '之前的进度基本保住了，接着干。'), { mind: 7, rep: 3 }, { who: b.npc, mood: 1, title: '谈成了' });
  }
  p.tries++;
  if (p.tries >= 3) { p.stage = 9; if (count('die') >= 3) ach('die3'); return res(`${n.n}站起来送客：“不用再约了，我们今年确实没这个计划。”「${p.short}」到此为止。`, { mind: -10, vis: -2 }, { who: b.npc, mood: -1, title: '彻底没戏' }); }
  return res(`${n.n}：“我还是没看到价值。你回去再想想，想清楚了再约。”他已经打开了下一个会的链接。`, { mind: -7 }, { who: b.npc, mood: -1, title: '没谈拢' });
}

// ————— 审批 —————
function mkNodes() {
  const a = NODES.slice(0, 3); if (S.role === 'da') a.push('法务', '成本中心'); else if (Math.random() < 0.5) a.push(pick(['法务', '成本中心']));
  return a.map(n => ({ n, s: 0, m: '' }));
}
function tickPerm(p, boost) {
  const from = p.nodes.filter(n => n.s === 1).length; let msg = '';
  for (let k = 0; k < 2; k++) {
    const n = p.nodes.find(n => n.s !== 1); if (!n) break;
    const x = Math.random(), pass = 0.46 + boost + (S.co === 'zt' ? 0.07 : 0);
    if (x < pass) { n.s = 1; n.m = '已通过'; continue; }
    if (x < pass + (1 - pass) * 0.6) { n.s = 2; n.m = pick(STUCK); msg = `「${p.short}」卡在【${n.n}】：${n.m}。`; }
    else {
      n.s = 3; n.m = pick(REJECT); msg = `「${p.short}」在【${n.n}】被驳回：“${n.m}”`;
      if (count('reject') >= 5) ach('reject');
      if (Math.random() < 0.3) { p.nodes.forEach(m => { if (m.s === 1) { m.s = 0; m.m = '流程重置，需重新审批'; } }); msg += ' 流程已重置，从第一个节点重新开始。'; }
    }
    break;
  }
  const now = p.nodes.filter(n => n.s === 1).length;
  if (now === p.nodes.length) { p.stage = 2; if (now - from >= 3) ach('perm'); return `「${p.short}」的权限全部批下来了！有效期 30 天。下一步去研发区抢排期。`; }
  return msg || `「${p.short}」审批进度 ${now}/${p.nodes.length}。`;
}

// ————— 抢排期 —————
function schedule(p) {
  S.did['sch' + p.id] = 1; const rd = S.role === 'rd';
  const chips = apply({ t: 30, en: -6 }), base = (p.stry || 0) * 0.16;
  const win = (line) => { p.stage = 3; log(`抢到排期：${p.short}`); return res(line + '现在可以回工位推进项目了。', { mind: 5 }, { who: 'bai', mood: 1, title: '有排期了' }); };
  const lose = () => { p.stry = (p.stry || 0) + 1; return res(pick(['“你看这张表，红的是满了，深红的是已经延期了。”整张表没有第三种颜色。', '“这两周在还技术债。”上两周也在还，利息很高。', '“P0 才能插队。”你说你就是 P0。“大家都是 P0。”', '“人是有，被拉去支持 AI 专项了。”']) + '明天再来磨一磨。', { mind: -5 }, { who: 'bai', mood: -1, title: '没排上' }); };
  const roll = (c, l) => Math.random() < c ? win(l) : lose();
  return {
    who: 'bai', title: rd ? '抢测试环境' : '抢排期', chips,
    text: rd ? '老白头也没抬：“测试环境就一套，前面排了六个组。你虽然是自己人，也得排队。”' : pick(['老白头也没抬：“又来了。先说，这次是真需求还是老板随口一说？”', '老白指了指墙上贴的四个字：不接急活。']),
    ch: [
      { t: '把收益和工作量讲清楚', sub: '看口碑和交情', f: () => roll(0.32 + S.rep / 260 + S.bai * 0.07 + p.st * 0.03 + base, '他听完，在表里给你挤出一条缝：“就冲你把边界条件都写全了。”') },
      { t: '拎着奶茶来的', sub: '花 80 元', f: () => { S.cash = +(S.cash - 0.01).toFixed(2); S.bai = clamp(S.bai + 1, -3, 6); return roll(0.4 + S.bai * 0.08 + base, '他插上吸管：“三分糖，你记得啊。行，插你一个。”'); } },
      { t: '“{boss} 说这个优先级很高。”'.replace('{boss}', bossName()), sub: '消耗老板信任', f: () => { apply({ boss: -3 }); S.bai = clamp(S.bai - 1, -3, 6); return roll(0.3 + S.boss / 170 + base, '他叹了口气：“行，领导的需求。”他把“领导的”三个字咬得很重。'); } },
      { t: '“算了，我自己用 AI 写。”', sub: '不用排期，但质量没保证', f: () => { p.debt = 1; return win('老白终于抬起头，眼神复杂：“上线前叫我一声，我想离服务器远一点。”'); } }]
  };
}

// ————— 固定剧情 —————
const F = {
  intro() {
    const c = CO(), r = ROLES[S.role];
    return {
      who: 'hr', title: `欢迎加入${c.n}`, text: `“欢迎欢迎！这是你的工牌、电脑，还有一本《${c.n}文化手册》。你的岗位是${r.n}，职级${lvName(0)}。记住我们的价值观：${c.val}。”她笑得很标准，“食堂在那边，厕所在那边，会议室……会议室没有了。”`,
      ch: [{ t: '“好的，我会努力的。”', f: () => a('她在表格上打了个勾。') }, { t: '“请问几点下班？”', f: () => a('她的笑容停了半秒：“我们是弹性工作制。”') }, { t: '“上一个坐我工位的人呢？”', f: () => a('“他啊，去寻找新的机会了。”抽屉里还有他没吃完的胃药。') }]
    };
    function a(t) {
      return { who: 'boss', title: '你的直属领导', text: `${t}然后你见到了${bossName()}。“来了啊，坐。我直接一点，咱们半年一次绩效，攒够两次${gradeName(3)}就能晋升，之后可以带人。但名额是固定的，你上去了，就有人下来。”`, ch: cont('明白了') };
    }
  },
  // ————— 试用期 landing（只在第一个半年） —————
  land1() {
    const k = (t, e) => () => res(t, e, { who: 'chen', title: 'Landing 计划' });
    return { who: 'chen', tag: `入职第 ${dayNo()} 天`, title: 'Landing 计划', text: '导师小陈发来一份模板：30 天熟悉业务，60 天独立负责，90 天做出“超出预期的结果”。你问业务文档在哪儿，他说：“都在大家脑子里。”他自己上个月才转正。',
      ch: [{ t: '每天约三个人聊，把业务问明白', sub: '费精力，但真的能懂', f: k('你问了十一个人同一个问题，得到了九种答案。但你大概知道谁说了算了。', { en: -18, rep: 5, know: 1, t: 60 }) },
        { t: '先抢一个活干出来再说', sub: '老板喜欢，但容易踩坑', f: k('你接了个没人要的活。后来才知道，它没人要是有原因的。', { boss: 6, kr2: 8, mind: -8, en: -10 }) },
        { t: '按模板认真填满 90 天计划', f: k('你写了四页，老板回了一个“👌”。你盯着那个表情研究了十分钟。', { vis: 5, hum: -3, t: 40 }) }] };
  },
  land2() {
    const k = (t, e) => () => res(t, e, { who: 'boss', title: '试用期中期沟通' });
    return { who: 'boss', mood: -1, tag: `入职第 ${dayNo()} 天`, title: '试用期中期沟通', text: `“来一个多月了，感觉怎么样？”你刚要开口，${bossName()}接着说：“我直说，你现在的节奏还是上一家的节奏，或者说，还是学生的节奏。我们这边，没有人会等你准备好。”`,
      ch: [{ t: '“我会再加快。”', f: k('“不是快，是要有 sense。”你把“sense”记在本子上，画了两道线，还是不知道是什么。', { boss: 4, mind: -8, hum: -4 }) },
        { t: '“能具体说说哪里不够吗？”', f: k('他想了一会儿：“就是一种感觉。”你被一种感觉评价了。', { boss: -2, mind: -4, hum: 2 }) },
        { t: '“权限批了三周，我现在还打不开数据。”', f: k('“那你有没有主动去推动呢？”你推了，推了十一次。', { boss: -3, mind: -6, perm: 1 }) }] };
  },
  land3() {
    const v = Math.min(110, S.kr2) * 0.3 + S.boss * 0.7 + S.rep * 0.4 + S.ship * 10 + live().length * 4, D = dayNo();
    const go = add => {
      if (v + add >= 84) { ach('land'); return res('答辩开了 25 分钟，其中 20 分钟在讨论另一个项目。最后有人想起来问：“对了，{ta}转正没问题吧？”没人反对。你转正了，工牌带子的颜色变了，其他什么都没变。', { mind: 10, boss: 3 }, { who: 'boss', mood: 1, title: '恭喜转正' }); }
      if (v + add >= 75 || Math.random() < 0.5) { S.flags.risk = 1; return res('“综合来看，还需要再观察一下。”试用期延长。{hr} 说这很常见，她安慰人的语速，和念通知的语速一样。', { mind: -14, boss: -4, hum: -4 }, { who: 'hr', mood: -1, title: '延长试用期' }); }
      S.over = 'nolan'; return res('“你很优秀，只是和我们不太匹配。”从坐下到站起来，一共七分钟。你花了五轮面试进来，用了七分钟出去。', {}, { who: 'hr', mood: -1, title: '不予转正', btn: '交还工牌' });
    };
    return { who: 'boss', tag: `入职第 ${D} 天`, title: '转正答辩', text: `十五页 PPT，讲清楚你这 ${D} 天“带来了什么不可替代的价值”。台下坐着四个人，两个在回消息。`,
      ch: [{ t: '实话实说：做了什么，卡在哪里', f: () => { S.hum = clamp(S.hum + 3); return go(0); } },
        { t: '包装一下：把“参与”改成“主导”', sub: '更容易过，但你知道那不是真的', f: () => { S.hum = clamp(S.hum - 8); return go(8); } },
        { t: '熬两个通宵把 PPT 做漂亮', sub: '发量和精力换把握', f: () => { apply({ hair: -8, en: -25, hum: -4 }); return go(10); } }] };
  },

  // ————— 异化：人味每掉一档，发生一件小事 —————
  alien(q) {
    const A = [
      ['语言', 'mom', '妈妈问你过年回不回家，你打字：“这个我先对一下，晚点给你同步结论。”发出去之后你看了很久。她回：“好的，妈妈等你同步。”', '撤回，重新说一句人话', '你说：“想回，想吃你做的排骨。”她发来一条十几秒的语音，前面三秒没有声音。'],
      ['名字', 'adm', '快递员让你签字，你写下的是工号。阿姨在旁边笑：“小伙子小姑娘，来的时候都有名字，过一阵就都没了。”', '划掉，写上自己的名字', '你的字有点生疏。那一笔写下去，你想起小学课本的封面。'],
      ['时间', 'me', `大学室友结婚，请柬三个月前就发了。你看了一眼日历，那天有个“重要但不紧急”的会。你回：“太不巧了，那天有冲突。”${sex().ta}回：“没事，知道你忙。”你们以前睡上下铺。`, '把那个会拒掉，去喝喜酒', '你到的时候刚好敬酒。{ta}抱着你说：“我以为你不会来。”那个会后来也没开成。'],
      ['感受', 'jie', '群里说老方被优化了，下周走。你脑子里第一个念头是：他手上的排期谁来接？第二个念头才是老方。中间隔了大概四秒。', '下楼找老方待一会儿', '老方说：“你能下来，挺好的。上次走的那个人，我也只想到了排期。”'],
      ['镜子', 'me', '体检表上有一栏“兴趣爱好”。你想了五分钟，写了“复盘”。晚上刷牙时，镜子里的人用汇报的表情看着你，好像在等你说第一点。', '把手机关掉，出门走一晚', '你走了很远，路过一家琴行，才想起自己以前会弹吉他。手指按下去很疼，你按了很久。']
    ][q.i];
    return { who: A[1], mood: -1, tag: `异化：${A[0]}`, title: ['你开始说另一种话', '你忘了写自己的名字', '你没有空了', '你慢了四秒', `你不认识${sex().ta}`][q.i], text: A[2],
      ch: [{ t: '没时间想这个，继续干活', f: () => res('你划走了通知。过两天就不会再为这种事停下来了，这叫成长，也叫适应。', { boss: 3, kr2: 5, mind: -2 }, { who: 'me', title: '继续' }) },
        { t: A[3], f: () => res(A[4], { hum: 9, mind: 6, boss: -5, t: 30 }, { who: A[1], mood: 1, title: '停了一下' }) }] };
  },
  okr() {
    const L = S.lvl, k1 = [2, 2, 3, 3, 4][L], k3 = [70, 92, 130, 165, 205][L];
    Object.assign(S, { kr2: 0, val: 0, ship: 0, vis: Math.round(S.vis * 0.35), boss: Math.round(S.boss * 0.7 + 13) });
    S.proj = S.proj.filter(p => p.stage < 5); S.proj.forEach(p => p.gone = 0); S.flags.scold = 0;
    if (S.cyc) { if (Math.random() < (S.co === 'zt' ? 0.75 : 0.5)) { S.wind = (S.wind + ri(1, 7)) % 8; S.windKnown = 0; } }
    const set = (d1, m, amb, boss, t) => () => { S.goal = { k1: Math.max(1, k1 + d1), k3: Math.round(k3 * m), amb }; return res(t, { boss, mind: amb > 0 ? -4 : 0 }, { who: 'boss', title: 'OKR 已锁定', mood: amb > 0 ? 1 : 0, btn: '开始干活' }); };
    return {
      who: 'boss', title: `${cycLabel()} OKR`, tag: '定目标',
      text: S.cyc ? `“上个半年已经过去了，成绩归零，重新开始。”${bossName()}把文档投到屏幕上，“你自己先报一个，我看看你的野心。”` : `“先把 OKR 定了。O 是我定的，KR 你自己填，填完我再帮你改成我想要的。”`,
      ch: [
        { t: `保守：落地 ${Math.max(1, k1 - 1)} 个合作，增量 ${Math.round(k3 * 0.72)} 万`, sub: '好完成，评级时吃亏', f: set(-1, 0.72, -8, -5, '“就这？”他停了三秒，“行，那你先把这个做到。”他在你名字旁边画了一个小小的圈。') },
        { t: `正常：落地 ${k1} 个合作，增量 ${k3} 万`, sub: '标准难度', f: set(0, 1, 0, 0, '“嗯，及格线。”他说，“及格线的意思是，做到了也只是及格。”') },
        { t: `激进：落地 ${k1 + 1} 个合作，增量 ${Math.round(k3 * 1.35)} 万`, sub: '评级加分，做不到很惨', f: set(1, 1.35, 7, 6, '“这才对！”他当场截图发到了群里。现在全组都知道你立了军令状。') }]
    };
  },
  mid() {
    const g = progress().tot, lv = g < 30 ? 'low' : g < 58 ? 'mid' : 'high';
    return {
      who: 'boss', mood: lv === 'high' ? 1 : lv === 'low' ? -1 : 0, tag: '双月复盘', title: 'OKR 中期检查', text: `你的进度：${Math.round(g)}%。${pick(SCOLD[lv])}`,
      ch: [
        { t: '“明白，我调整一下打法。”', f: () => res(lv === 'low' ? '“调整什么？”你说了三条。“早干嘛去了？”' : '“嗯，盯紧一点。”今天的谈话算是过关了。', { boss: lv === 'low' ? -4 : 2, mind: lv === 'low' ? -11 : -3 }, { who: 'boss', title: '复盘结束' }) },
        { t: '“主要是外部依赖卡住了，权限和排期都……”', f: () => res('“每个人都有外部依赖。你的价值就是把外部依赖变成没有依赖。”你在心里给这句话打了 0 分。', { boss: lv === 'low' ? -7 : -3, mind: -5 }, { who: 'boss', mood: -1, title: '复盘结束' }) },
        { t: '当场列出接下来三步和时间点', f: () => res('他一条条看完：“早这样讲不就好了。”他的语气软了一点。你为此准备到了凌晨。', { boss: 5, vis: 3, en: -14, mind: -4 }, { who: 'boss', title: '复盘结束' }) },
        { t: '“您觉得这个目标本身合理吗？”', f: () => Math.random() < 0.25 ? res('办公室安静了很久。“你说得对，这个数我也是被压下来的。”那一刻，他像个人。', { boss: 9, mind: 9 }, { who: 'boss', mood: 1, title: '复盘结束' }) : res('“目标没有合不合理，只有相不相信。”他让你把这句话写进周报。', { boss: -10, mind: -3 }, { who: 'boss', mood: -1, title: '复盘结束' }) }]
    };
  },
  self() {
    return {
      who: 'hr', title: '绩效自评与 360 环评', tag: '绩效季', text: '系统开放自评，限 3000 字。{hr} 提醒大家：“请客观、真实，用事实说话。”同时你需要邀请 3 位同事给你写环评。'.replace('{hr}', CO().hr),
      ch: [
        { t: '写得比实际大两号', sub: '“主导”“从 0 到 1”“行业首创”', f: () => inv(S.ship ? '你把一个按钮写成了一场战役。写到最后你自己都有点感动。' : '你没有落地任何项目，但你写出了 2800 字。这是另一种能力。', { vis: 12, rep: -3, mind: -3 }) },
        { t: '如实写，附上所有数据', f: () => inv('每一条都有链接，每个链接都打得开。这份自评大概率只有你自己点开过。', { vis: 5, boss: 3, rep: 2, en: -10 }) },
        { t: '写自己还有很多不足', f: () => inv('“自我认知清晰。”后来这句话原样出现在了你的低分理由里。', { vis: -3, boss: 2, mind: -3 }) }]
    };
    function inv(t, e) {
      const s = res(t, e, { who: 'hr', title: '接下来选环评人' });
      s.ch = [
        { t: '选三个关系好的，互相写好话', f: () => res('你给阿杰写了“极具创造力”。他给你写了“为人随和，经常一起吃饭”。', { rep: 5, vis: 1 }, { who: 'jie', title: '360 环评' }) },
        { t: '选合作过的业务方', f: () => S.ship ? res('业务方写：“配合度高，结果明确。”八个字，比你三千字管用。', { rep: 9, vis: 5, boss: 3 }, { who: pick(BIZ), mood: 1, title: '360 环评' }) : res('业务方写：“聊过几次，暂未看到产出。”', { rep: -6, mind: -5 }, { who: pick(BIZ), mood: -1, title: '360 环评' }) },
        { t: '选苏苏，赌她会写好话', f: () => Math.random() < 0.45 ? res('她写了很长一段好话，语气比你妈还亲。你开始反思自己是不是错怪了她。', { boss: 7, rep: 3 }, { who: 'susu', mood: 1, title: '360 环评' }) : res('“{me} 很努力，建议在全局观、主动性、沟通效率、结果导向上进一步提升。”基本上是全部。', { boss: -7, mind: -7 }, { who: 'susu', title: '360 环评' }) }];
      return s;
    }
  },
  gone({ p: id }) {
    const p = S.proj.find(p => p.id === id); if (!p || p.stage >= 5) return null;
    ach('gone'); const n = NPC[p.npc], old = p.npc;
    const re = (t, e, m) => {
      p.back = Math.min(p.stage, 3); p.stage = 0; p.tries = 0; p.carry = 26; p.work = Math.round(p.work * 0.6); p.rel = 0;
      p.npc = pick(['sun', 'he', ...BIZ].filter(x => x !== old));
      const k = NPC[p.npc];
      return res(`${t}新的对接人是${k.n}（${k.t}）。第一句话是：“${k.say}”一切从头谈起，之前的开发进度保住了六成。`, e, { who: p.npc, mood: m, title: '人走，茶凉' });
    };
    return {
      who: p.npc, mood: -1, title: '对接人离职', tag: '噩耗',
      text: `「${p.short}」已经走到【${STAGES[p.stage]}】，眼看就要成了。早上打开对话框，${n.n}的头像变成灰色，签名写着“已离职”。最后一条消息是昨天你发的：“明天见！”群里没有人知道现在归谁管。`,
      ch: [
        { t: '找继任者，从头再谈一遍', f: () => re('', { mind: -9 }, 0) },
        { t: `请${bossName()}出面保项目`, sub: `成功率看老板信任（${S.boss}）`, f: () => Math.random() < S.boss / 125 ? res(`${bossName()}打了一通电话，声音很大，挂断后说：“继续做。你欠我一次。”项目保住了。`, { boss: -8, mind: 2 }, { who: 'boss', title: '保住了' }) : re(`${bossName()}打了一通电话，回来说：“那边组织也在调，你先跟新的人聊聊。”意思是没用。`, { boss: -5, mind: -10 }, 0) },
        { t: '体面收尾，沉淀成方法论', sub: '项目终止，换点曝光', f: () => { p.stage = 9; if (count('die') >= 3) ach('die3'); return res(`你写了一篇《「${p.short}」项目的探索与思考》，浏览量 61，其中 40 次是你自己在改错别字。投进去的几周换成了三千字。`, { vis: 10, val: Math.round(p.val * 0.2), mind: -7 }, { who: 'me', title: '有始有终' }); } }]
    };
  },
  result({ p: id }) {
    const p = S.proj.find(p => p.id === id); if (!p || p.stage !== 4) return null;
    const x = Math.random(), g = 0.4 + p.st * 0.08 - (p.debt ? 0.14 : 0), n = NPC[p.npc];
    const fin = (m, eff, t, mood) => () => { p.stage = 5; S.ship++; ach('ship'); count('ship'); log(`项目落地：${p.short}`); return res(t, { ...eff, val: Math.max(3, Math.round(p.val * m * (S.role === 'bd' ? 1.2 : 1))) }, { who: p.npc, mood, title: '项目落地 +1' }); };
    if (x < g) {
      const m = rr(1, 1.35);
      return {
        who: p.npc, mood: 1, title: '数据出来了，正向', tag: '上线结果', text: `「${p.short}」灰度结果：${p.c}有显著提升。你还没来得及截图，${n.n}说：“涨是涨了，但这个是大盘自然涨的吧？我们那周也在做投放。”`,
        ch: [
          { t: '拿出对照组数据，一条条扣', sub: S.role === 'da' ? '你的强项' : '耗精力', f: fin(S.role === 'da' ? m * 1.2 : m, { en: S.role === 'da' ? -6 : -14, vis: 6, boss: 4, mind: 4 }, '你把投放、节假日、大盘三个因素逐一剔除，剩下的那一截，干干净净是你的。没人鼓掌，但也没人再说话。', 0) },
          { t: '功劳一人一半', f: fin(m * 0.72, { rep: 10, mind: 5 }, `${n.n}满意地点头：“以后有事直接找我。”你少了些数字，多了一个能用的人。`, 1) },
          { t: '抢先发战报，标题写自己', f: fin(m * 1.12, { vis: 12, rep: -9, boss: 5 }, '战报发出去 200 个赞。业务方在群里打了一个微笑的表情，是那种微笑。', -1) }]
      };
    }
    if (x < g + 0.3) return {
      who: p.npc, title: '数据出来了，不显著', tag: '上线结果', text: `「${p.short}」跑了一周：${p.c} +0.3%，P 值 0.41。${n.n}：“所以，是涨了，还是没涨？”`,
      ch: [
        { t: '切人群，找出涨的那一部分', f: fin(0.62, { en: -12, mind: -3, vis: 3 }, '在“25 到 30 岁、周三、使用安卓、最近失恋”的人群中，提升显著。战报的标题只写了“提升显著”。', 0) },
        { t: '实话实说：不显著', f: fin(0.3, { rep: 8, boss: -4, mind: 2 }, '“你是第一个跟我说不显著的。”他记住了你。绩效系统没有记住。', 1) }]
    };
    return {
      who: p.npc, mood: -1, title: '数据出来了，负向', tag: '上线结果', text: `「${p.short}」上线三天，${p.c}跌了 2.1%。${n.n}发来一个问号，隔了一分钟，又发来一个。`,
      ch: [
        { t: '立刻回滚，写复盘', f: fin(0.12, { rep: 4, boss: -5, mind: -8 }, '你写了一份诚恳的复盘。最后一条经验是：下次不要在周五上线。', 0) },
        { t: '“短期阵痛，长期看好。”', f: fin(0.35, { rep: -8, vis: 4, mind: -4 }, '“长期”是个好词，长到负责的人都换了。', -1) },
        { t: '在群里问是不是算法那边动了什么', f: () => Math.random() < 0.4 ? fin(0.5, { mind: 4 }, '算法那边还真动了。人生第一次，锅是别人的。', 0)() : fin(0.1, { rep: -10, mind: -6 }, '算法同学甩出了变更记录，昨天没有发布。前天也没有。', -1)() }]
    };
  },

  // ————— 周期结算 —————
  calib() {
    const p = progress(), g = S.goal, base = S.lvl * 3;
    const me = Math.round(p.tot * 0.55 + S.boss * 0.22 + S.rep * 0.11 + S.vis * 0.12 + g.amb + rr(-3, 3));
    const mates = S.lvl >= 2 ? [['chen', '小陈组', 77], ['susu', '苏苏组', 74], ['fang', '老方组', 57], ['jie', '阿杰组', 47], ['lu', '新业务组', 60]] : [['chen', '小陈', 77], ['susu', '苏苏', 73], ['fang', '老方', 57], ['jie', '阿杰', 45], ['lu', '小鹿', 56]];
    const rows = [...mates.map(([id, n, b]) => ({ id, n, s: Math.round(b + base + rr(-8, 8)) })), { id: 'me', n: S.name, s: me }].sort((a, b) => b.s - a.s || (a.id === 'me' ? 1 : -1));
    const rank = rows.findIndex(r => r.id === 'me') + 1;
    let gi = rank === 1 && me >= 94 ? 4 : rank <= 2 && me >= 62 ? 3 : rank <= 5 ? 2 : 1, why = '';
    if (rank === 3 && S.boss >= 72 && Math.random() < 0.5) { gi = 3; why = `${bossName()}在校准会上为你说了话，你从中间档被提了上去。`; }
    if (rank === 5 && S.boss < 36) { gi = 1; why = `原本垫底的不是你。${bossName()}说：“${S.name}还年轻，这次替团队承担一下。”`; }
    if (rank === 6 && me >= 66) { gi = 2; why = '你分数不低，只是大家都疯了。{boss} 争取了一下，没让你垫底。'.replace('{boss}', bossName()); }
    if (me < 24 && S.cyc > 0) gi = 0;
    rows.forEach((r, i) => r.g = r.id === 'me' ? gi : i === 0 ? 3 : i === 5 ? 1 : i === 1 && gi < 3 ? 3 : 2);
    if (gi > 1 && !rows.some(r => r.g < 2)) rows.filter(r => r.id !== 'me').at(-1).g = 1;
    S.gi = gi; S.grades.push(gi);
    return { kind: 'rank', who: 'hr', title: '绩效校准会', tag: cycLabel(), text: '你不在现场。八位管理者关着门，把每个人的名字拖来拖去。有人为自己的人争，有人看手机。每个名字平均讨论 90 秒。', rows, parts: [['OKR 完成', Math.round(p.tot)], ['老板信任', S.boss], ['口碑', S.rep], ['曝光', S.vis]], why, ch: cont('等结果') };
  },
  talk() {
    const gi = S.gi, g = gradeName(gi), L = salary();
    const T = [
      ['“结果不太理想，{hr} 也在，我们一起聊一下。”你看到 {hr} 面前放着一包没拆的纸巾。', { mind: -22, boss: -6 }],
      ['“我先说结论，这次是' + g + '。不是你不努力，是大家都很优秀，总要有人在这个位置。你要相信，我对你的期待没有变。”他给你倒了杯水，水是凉的。', { mind: -18 }],
      ['“这次是' + g + '，符合预期。”他说“符合预期”的时候，语气像在说一道没放盐的菜，“离上一档就差一点点，差的那一点，你自己想想。”', { mind: -3 }],
      ['“' + g + '。”他把屏幕转过来，“我争取的，你心里有数就行。下半年要扛更多事。”你走出办公室，走廊好像亮了一点。', { mind: 16, boss: 3 }],
      ['“' + g + '。整个部门只有两个。”他站起来跟你握手。你的第一反应是，下个周期的目标会有多高。', { mind: 24, boss: 5, vis: 10 }]][gi];
    const bonus = +(L * [0, 0, 1.4, 3.2, 5.5][gi]).toFixed(1), save = +((L - BGS[S.bg].exp - S.lvl * 0.35) * 6).toFixed(1);
    if (gi <= 1) { S.pip++; ach('minus'); S.mp = Math.max(0, S.mp); } else S.pip = 0;
    if (gi === 3) { S.mp++; ach('plus'); } if (gi === 4) { S.mp += 2; ach('plus'); }
    const opt = gi <= 1 ? [
      { t: '“我接受，下半年证明自己。”', f: () => fin('“好，我就喜欢你这个态度。”他合上电脑，这件事对他来说结束了。', { boss: 5, mind: -4 }) },
      { t: '“请告诉我具体差在哪里，写下来。”', f: () => fin('他打了一段话，又删掉，最后写：“综合考虑。”', { boss: -3, mind: 3 }) },
      { t: '“是不是因为名额必须给到一个人？”', f: () => fin('他没有回答，看向窗外。这是你听过最诚实的回答。', { boss: -4, mind: 4, rep: 2 }) }]
      : [{ t: '“谢谢老板。”', f: () => fin(gi === 2 ? '走出来碰到阿杰，他也是这个。你们去楼下吃了麻辣烫。' : '你给家里打了电话，说得很平静，挂掉之后在楼梯间挥了一下拳头。', { boss: 2 }) },
        { t: '“那调薪呢？”', f: () => fin(gi >= 3 ? '“会体现的。”体现了，3%。' : '“今年大环境不好。”大环境从你入职那年开始就不好。', { boss: -1, cash: gi >= 3 ? 1.2 : 0 }) }];
    return { who: 'boss', mood: gi > 2 ? 1 : gi < 2 ? -1 : 0, tag: '绩效沟通', title: `你的绩效：${g}` + (S.co === 'zt' ? '' : `（相当于 ${COS.zt.g[gi]}）`), text: fmt(T[0]), chips: apply(T[1]), ch: opt };
    function fin(t, e) {
      const r = res(t, { ...e, cash: +((e.cash || 0) + save + bonus).toFixed(2) }, { who: 'boss', title: '半年结算' });
      r.text += `\n\n这半年工资扣掉房租房贷和吃喝，存下 ${save} 万；奖金 ${bonus} 万。` + (gi >= 3 ? `晋升进度：${Math.min(2, S.mp)}/2。` : S.pip === 1 ? '再来一次低绩效，就要谈“下一步安排”了。' : `晋升还需要 ${Math.max(0, 2 - S.mp)} 次${gradeName(3)}。`);
      if (S.cash > 100) ach('rich');
      return r;
    }
  },
  quota() {
    if (S.team.length < 2) return null;
    const M = S.team, low = i => () => {
      ach('lead'); const m = M[i]; m.mo = clamp(m.mo - 45); M.forEach(x => x !== m && (x.mo = clamp(x.mo + 6)));
      return res(`你约了${m.n}单独谈。你说：“不是你不努力，是大家都很优秀。”话出口的时候你愣了一下，这句话你听过。${m.n}说：“好的，明白。”`, { mind: -12, boss: 3, hum: -10 }, { who: 'lu', mood: -1, title: '你成了那个说话的人' });
    };
    return {
      who: 'hr', mood: 0, tag: '你的团队', title: '轮到你打分了', text: `“你们组分到一个${gradeName(3)}，但必须有一个${gradeName(1)}。今天六点前提交。”名单上每个名字你都认识，你知道谁刚生了孩子，谁背着房贷。`,
      ch: [...M.slice(0, 4).map((m, i) => ({ t: `${m.n}背${gradeName(1)}`, sub: `${m.tr}，能力 ${Math.round(m.sk * 100)}，士气 ${m.mo}`, f: low(i) })),
        { t: '“我们组不出低绩效，要给就给我。”', f: () => Math.random() < 0.4 ? res('会议室安静了。隔壁组长说他可以多出一个。你不知道该谢谢他，还是替他的组员难过。', { boss: -10, team: 25, mind: 8 }, { who: 'boss', title: '你顶住了' }) : (() => { S.team.forEach(m => m.mo = clamp(m.mo + 25)); return res(`${bossName()}看着你：“这是管理者的基本功，你要是做不到，说明还没准备好。”最后系统随机选了一个人。`, { boss: -14, mind: -8 }, { who: 'boss', mood: -1, title: '没顶住' }); })() }]
    };
  },
  promo() {
    if (S.mp < 2 || S.lvl >= 5) return null;
    let v = 22 + S.vis * 0.14 + S.boss * 0.12, i = 0; const qs = shuf(DEF).slice(0, 5);
    const judge = () => pick(['big', 'sun', 'kevin', 'qin']);
    const q = chips => ({ kind: 'battle', who: judge(), title: '晋升答辩', tag: `第 ${i + 1} / 5 问`, chips, text: qs[i].q, meter: { l: '评委认可', v: clamp(v), g: 100 }, know: `认可度到 100 即通过，晋升到 ${lvName(S.lvl + 1)}（${TITLES[S.lvl + 1]}）`, ch: shuf(qs[i].o).map(o => ({ t: '“' + o[0] + '”', f: () => { v += o[1]; i++; return { who: judge(), mood: o[1] > 15 ? 1 : o[1] < 6 ? -1 : 0, title: '晋升答辩', text: fmt(o[2]), chips: [{ l: '评委认可', s: '+' + o[1], good: o[1] > 10 }], meter: { l: '评委认可', v: clamp(v), g: 100 }, ch: cont(i < 5 ? '下一问' : '等待评议', () => i < 5 ? q() : end()) }; } })) });
    const end = () => {
      if (v >= 100) {
        S.lvl++; S.mp = 0; ach('up'); if (S.lvl === 5) { S.over = 'vp'; ach('vp'); }
        const n = S.lvl === 1 ? 2 : S.lvl === 2 ? 2 : 1; for (let k = 0; k < n; k++) addMember();
        return res(`邮件标题：《恭喜您通过晋升评审》。你从${lvName(S.lvl - 1)}升到了${lvName(S.lvl)}，新的头衔是${TITLES[S.lvl]}，月薪涨到 ${salary()} 万。` + (S.lvl === 1 ? `从今天起你要带人了：${S.team.map(m => m.n).join('、')}。他们叫你“老板”，你回头看了一眼，才发现是在叫你。` : `团队现在有 ${S.team.length} 个人。会议也会更多。`), { mind: 20, boss: 6 }, { who: 'boss', mood: 1, title: '晋升通过' });
      }
      S.mp = 1; return res('“本次未能通过，建议在影响力和方法论沉淀上进一步提升。”你问差多少，对方说不方便透露。之前攒的资格保留一次。', { mind: -20 }, { who: 'hr', mood: -1, title: '晋升未通过' });
    };
    return { who: 'hr', mood: 1, tag: '晋升季', title: '你有答辩资格了', text: `“恭喜，你攒够了两次${gradeName(3)}，可以参加晋升答辩。五位评委，五个问题，每人都看过你的材料，至少看过标题。”`, ch: [{ t: '准备好了，进去', f: () => q() }, { t: '请阿杰模拟答辩一轮', sub: '精力换一点把握', f: () => { v += 7; return { who: 'jie', title: '模拟答辩', text: '阿杰扮演评委，问了你一个问题：“你为什么不早点睡？”你答不上来，但是不紧张了。', chips: [{ l: '评委认可', s: '+7', good: true }], ch: cont('进去吧', () => q()) }; } }] };
  },
  cycleEnd() {
    if (S.gi === 0 || S.pip >= 2) return layoff('pip');
    if (S.flags.risk && S.cyc > 0 && S.gi < 3 && S.boss < 40 && Math.random() < 0.5) return layoff('cut');
    S.flags.risk = 0;
    if (age() >= 34 && S.cyc % 2 === 1) {
      ach('old');
      if (S.lvl < 3 && Math.random() < 0.55) return layoff('old');
      if (!S.flags.old) { S.flags.old = 1; const r = { who: 'hr', title: '35 岁', text: `“祝你生日快乐！系统提示我来关心一下你的长期规划。”${CO().hr}笑着递来一块蛋糕，“没有别的意思。”你活过了这道坎，至少今年是。`, ch: cont('吃蛋糕') }; S.q.unshift({ k: 'fn', n: 'newCycle' }); return r; }
    }
    return F.newCycle();
  },
  newCycle() {
    S.cyc++; S.day = 0; S.enNext = 100;
    apply({ mind: 14, hair: 6 });
    startDay();
    return { who: 'me', title: cycLabel(), tag: '新的半年', text: `你休了三天年假，回复了 40 条工作消息。新的半年开始了，所有进度清零，只有发际线不会回来。`, chips: [{ l: '心态', s: '+14', good: true }, { l: '发量', s: '+6', good: true }], ch: cont('回去上班') };
  },

  breakdown() {
    if (S.flags.b1) { S.over = 'burn'; return endScene(); }
    S.flags.b1 = 1; S.mind = 38; skipDay();
    return { who: 'fang', mood: -1, title: '撑不住了', text: '你在工位上坐着，屏幕上的字一个都读不进去。老方走过来，什么也没说，把你的电脑合上了。你请了三周病假，关掉所有通知，睡了很多觉，去了一次海边。医生说：下次别等到这一步才来。', chips: apply({ boss: -10 }), ch: cont('慢慢回来') };
  },
  hospital() {
    if (S.flags.h1) { S.over = 'hosp'; return endScene(); }
    S.flags.h1 = 1; S.hair = 35; skipDay();
    return { who: 'adm', mood: -1, title: '急诊', text: `你在会议室站起来的时候眼前一黑。醒来是白色的天花板，手上扎着针。${bossName()}发来消息：“好好休息，不用担心工作。对了，那个文档的权限你开一下。”`, chips: apply({ mind: -5, cash: -0.6 }), ch: cont('出院') };
  }
};
function skipDay() { S.q = []; S.day++; S.enNext = 100; if (S.day > 7) S.q = cycleQueue(); else startDay(); }
const cycleQueue = () => ['calib', 'talk', 'quota', 'promo', 'cycleEnd'].map(n => ({ k: 'fn', n }));

function progress() {
  const g = S.goal, k1 = S.ship / g.k1 * 100, k3 = S.val / g.k3 * 100, part = Math.max(0, ...live().map(p => p.stage)) * 0.12 / g.k1 * 100;
  return { k1, k2: S.kr2, k3, tot: Math.min(125, Math.max(k1, Math.min(k1 + part, 95))) * 0.34 + Math.min(120, S.kr2) * 0.32 + Math.min(130, k3) * 0.34 };
}

// ————— 团队 —————
const MEM = [['小鹿', '00 后，准点下班'], ['麦麦', '应届生，眼里有光'], ['大壮', '社恐高手'], ['可乐', '摸鱼有天赋'], ['阿桃', '卷，谁也拦不住'], ['老梁', '比你大五岁'], ['小雨', '某位总的亲戚'], ['十三', '只在凌晨有灵感'], ['咚咚', '什么都会一点']];
function addMember() { const a = MEM.filter(m => !S.team.some(t => t.n === m[0])); if (!a.length) return; const m = pick(a); S.team.push({ n: m[0], tr: m[1], sk: +rr(0.45, 0.95).toFixed(2), mo: ri(62, 82) }); }
function tickTeam() {
  for (const m of [...S.team]) {
    const f = m.sk * m.mo / 100; S.kr2 += f * 2.6; const p = S.proj.find(p => p.stage === 3); if (p) p.work += f * 8;
    m.mo = clamp(m.mo - 2);
    if (m.mo <= 8) { S.team.splice(S.team.indexOf(m), 1); S.q.push({ k: 'note', x: `${m.n}提交了离职申请，理由写的是“个人原因”。你点开他的文档记录，最后一次编辑是昨晚 1:40。` }); }
  }
  S.kr2 = Math.round(S.kr2);
}
function teamScene() {
  S.did.team = 1; const lo = [...S.team].sort((a, b) => a.mo - b.mo)[0];
  return {
    who: 'lu', title: '带团队', text: S.team.map(m => `${m.n}（${m.tr}）士气 ${m.mo}`).join('；') + '。',
    ch: [
      { t: `找${lo.n}做一次 1:1`, sub: '30 分钟', f: () => { lo.mo = clamp(lo.mo + 22); return res(pick([`${lo.n}聊了半小时家里的猫，最后说：“其实我就是想有人听我说说。”`, `${lo.n}问：“你觉得我们做的这个有意义吗？”你们一起想了五分钟。`]), { t: 30, en: -5, mind: 2 }, { who: 'lu', mood: 1, title: `${lo.n}士气 +22` }); } },
      { t: '加压：这周冲一把', f: () => res('群里一排“收到”，整齐得让你心里发毛。产出确实上去了。', { kr2: 11, team: -13, t: 15 }, { who: 'chen', title: '冲刺' }) },
      { t: '画个饼', f: () => { const k = count('pie'); return res(k < 3 ? '“下半年有晋升名额。”大家的眼睛亮了一下，像便利店的感应灯。' : '“下半年……”小鹿在本子上画了一个圆，涂满，又咬了一口。', { team: k < 3 ? 9 : -4, t: 10 }, { who: 'lu', title: '管理的艺术' }); } },
      { t: '替他们挡掉一个不合理的需求', f: () => res(`你在群里回复业务方：“这个我们不做。”三秒后${bossName()}私聊你：“？”`, { team: 13, boss: -5, rep: -2, mind: 3 }, { who: 'boss', title: '挡在前面' }) }]
  };
}

// ————— 地点与行动 —————
const PLACES = { desk: '工位', room: '会议室', boss: '老板办公室', biz: '业务方区', dev: '研发区', sec: '安全合规', tea: '茶水间', food: '食堂', wc: '厕所', stair: '楼梯间', gym: '健身房', hr: 'HR', gate: '大门' };
const bossIn = () => !S.bossAway.includes(Math.floor(S.min / 60)) && S.min < 1290;

function actions(loc) {
  const A = [], eff = (S.en < 22 ? 0.55 : 1) * (S.mind < 28 ? 0.75 : 1), did = S.did;
  const add = (t, d, cost, f, no) => A.push({ t, d, cost, f, no: no || '' });
  const use = (k, n = 1) => (did[k] || 0) >= n, mark = k => { did[k] = (did[k] || 0) + 1; };
  const tired = S.en < 10 ? '精力见底，先去吃点喝点或下班' : '';
  if (loc === 'desk') {
    for (const p of S.proj.filter(p => p.stage === 3)) add(`推进「${p.short}」`, `开发进度 ${Math.round(p.work)}%` + (p.debt ? '，代码是 AI 写的' : ''), '90 分钟，精力 -15', () => {
      const v = Math.round(rr(22, 30) * eff * (S.role === 'rd' ? 1.35 : 1) * (p.debt ? 0.85 : 1)); p.work += v;
      const done = p.work >= 100; if (done) { p.stage = 4; p.wait = 2; }
      return done ? res(`「${p.short}」开发完成，开始灰度放量。过两个工作日见分晓。`, { en: -15, t: 90, mind: 6 }, { who: 'bai', mood: 1, title: '上线了' })
        : light(pick(['联调的时候发现对方文档里的字段叫 id，实际返回的是 ID。', '你往前推了一截，中途被拉进三个群。', '测试提了 14 个 Bug，其中 9 个是需求没写清楚。', '进度条动了，你的肩膀没动。']) + `（进度 +${v}%）`, { en: -15, t: 90 });
    }, tired);
    add('埋头干活', ROLES[S.role].kr2 + `，已完成 ${S.kr2}%`, '70 分钟，精力 -13', () => light(pick(ROLES[S.role].work) + '。', { kr2: Math.round(rr(5, 7.4) * eff * 1), en: -13, t: 70, mind: -2 }), tired);
    add('憋一个增量点', '发起新的合作项目', '40 分钟，精力 -9', () => { apply({ t: 40, en: -9 }); return ideaScene(); }, live().length >= 3 ? '手上已经有 3 个项目了' : tired);
    add('写汇报材料', '让别人知道你干了活', '45 分钟，精力 -8', () => { mark('ppt'); return light(pick(['你把三行进展写成了六页，每页都有箭头。', '你花 20 分钟写内容，花 25 分钟对齐文本框。', '标题从“进展”改成“阶段性突破”。']), { vis: use('ppt', 2) ? 4 : 9, en: -8, t: 45 }); }, use('ppt', 2) ? '今天写得够多了' : tired);
    if (S.team.length) add('带团队', S.team.map(m => m.n).join('、') + `，平均士气 ${Math.round(S.team.reduce((a, m) => a + m.mo, 0) / S.team.length)}`, '按选择耗时', teamScene, did.team ? '今天已经关心过了' : '');
    if (S.flags.side) add('偷偷剪副业视频', '《大厂打工人的一天》系列', '30 分钟', () => { mark('side'); const v = +rr(0.02, 0.35).toFixed(2); return Math.random() < 0.12 ? res('{boss} 刷到了你的视频，还点了收藏。他问你：“这个背景，是不是我们茶水间？”', { boss: -12, cash: v, t: 30 }, { who: 'boss', mood: -1, title: '算法推荐' }) : light('新视频发出去了，评论区都在问哪个公司、还招不招人。', { cash: v, mind: 3, t: 30, en: -5 }); }, did.side ? '今天更新过了' : '');
    add('摸鱼', '看看新闻，刷刷论坛', '20 分钟', () => { mark('slack'); return Math.random() < 0.08 * did.slack ? res('你感觉背后有人。{boss} 站着看了一会儿，说：“这个帖子挺有意思，发我一下。”', { boss: -6, mind: -2, t: 20 }, { who: 'boss', title: '被抓' }) : light(pick(['你看完了一篇《如何高效管理时间》，用时 20 分钟。', '匿名区在讨论谁是全公司最会讲废话的人，投票很激烈。', '你把购物车加满，然后清空。']), { mind: 5, en: 4, t: 20 }); }, use('slack', 4) ? '再摸就要长鳞了' : '');
  }
  if (loc === 'room') {
    for (const p of S.proj.filter(p => p.stage === 1 || p.stage === 2)) add(`为「${p.short}」拉个对齐会`, '把卡点的人关进一个房间', '45 分钟，精力 -10', () => {
      mark('al' + p.id); const ok = Math.random() < 0.35 + S.rep / 220;
      if (!ok) return res('到了 9 个人，关键的那个没来。大家一致认为，应该等他来了再对一次。', { t: 45, en: -10, mind: -5 }, { who: 'lin', title: '对齐了，但没完全对齐' });
      if (p.stage === 1) { const n = p.nodes.find(n => n.s !== 1); n.s = 1; n.m = '会上当面点的'; if (p.nodes.every(n => n.s === 1)) p.stage = 2; } else { p.stage = 3; }
      return res('你把门关上说：“今天对不出来，谁也别吃饭。”11:50，所有人达成了一致。', { t: 45, en: -10, rep: 2, mind: 5 }, { who: 'bai', mood: 1, title: p.stage === 3 ? '当场拿到排期' : '推进了一个节点' });
    }, did['al' + p.id] ? '今天已经拉过一次会' : tired);
    add('趴着睡 20 分钟', '赌没人来', '20 分钟', () => { mark('nap'); return Math.random() < 0.22 ? res('门开了，十二个人看着你脸上的键盘印。你站起来说：“你们用吧，我刚开完。”', { en: 8, t: 12, mind: -3 }, { who: 'adm', title: '被发现了' }) : light('你做了个梦，梦里也在开会，但是会议有结论。', { en: 12, mind: 3, t: 20 }); }, did.nap ? '今天已经睡过了' : '');
  }
  if (loc === 'boss') {
    const no = bossIn() ? '' : `${bossName()}在开会`;
    add('汇报进展', '有进展是加分，没进展是送上门挨骂', '25 分钟', () => {
      mark('rep'); const g = progress().tot, was = S.flags.last || 0, exp = (S.day + 0.5) / 8 * 80; S.flags.last = g;
      if (g < 6 && S.day > 0 || g < exp * 0.55) return res(pick(SCOLD.low), { boss: -4, mind: -8, t: 25 }, { who: 'boss', mood: -1, title: '送上门挨骂' });
      if (g - was < 3 && S.day > 0) return res('“这个上次不是说过了吗？”他把你的话打断在第二句。', { boss: -1, mind: -4, t: 15 }, { who: 'boss', title: '没有新东西' });
      return g >= exp ? res(pick(SCOLD.high), { boss: 7, vis: 5, mind: 3, t: 25 }, { who: 'boss', mood: 1, title: '今天运气不错' }) : res(pick(SCOLD.mid), { boss: 3, vis: 3, mind: -4, t: 25 }, { who: 'boss', title: '一般般' });
    }, no || (did.rep ? '今天已经汇报过了' : ''));
    for (const p of S.proj.filter(p => p.stage < 3)) add(`求他推一下「${p.short}」`, `卡在【${STAGES[p.stage]}】`, '15 分钟，信任 -6', () => {
      mark('esc'); if (Math.random() > S.boss / 95) return res('“这点小事也要我来推？那我要你干什么？”', { boss: -5, mind: -7, t: 15 }, { who: 'boss', mood: -1, title: '求助失败' });
      if (p.stage === 0) { p.carry = (p.carry || 0) + 35; return res('他打了个招呼：“对方会见你，但人家不欠我的，你好好讲。”下次说服起点大幅提高。', { boss: -6, t: 15 }, { who: 'boss', title: '借到一点力' }); }
      p.stage++; return res('他在群里 @ 了三个人，每人一个字：“推。”二十分钟后，推动了。你花三天没做到的事，他用了一个字。', { boss: -6, mind: -2, t: 15 }, { who: 'boss', title: '这就是权力' });
    }, no || (did.esc ? '今天已经求过一次' : ''));
    add('表忠心', '“您昨晚转的那篇文章，我读了三遍。”', '10 分钟', () => { mark('kiss'); return light(pick(['“哪篇？”他忘了。但他很受用。', '你夸了他的新杯子。杯子是公司发的，你也有一个。', '他让你坐下，跟你聊了聊他对行业终局的判断。']), { hum: -2, boss: 4, mind: -4, t: 10 }); }, no || (did.kiss ? '今天已经说过了' : ''));
    add('自由聊聊', '自己打字，由 Claude 扮演你的老板', '15 分钟', () => { mark('chat'); S.min += 15; return { kind: 'chat', who: 'boss', title: `和${bossName()}聊聊`, text: '他从屏幕后面抬起头：“有事？”', ch: cont('没事了'), free: { npc: 'boss', chat: 1, hist: [], apply: (line, reply, sc) => { const v = clamp(Math.round(sc / 6), -5, 5); return { boss: v, mind: v < 0 ? -3 : 2 }; } } }; }, no || (did.chat ? '今天聊过了' : ''));
    A.at(-1).ai = 1;
  }
  if (loc === 'biz') {
    for (const p of S.proj.filter(p => p.stage === 0)) add(`找${NPC[p.npc].n}谈「${p.short}」`, `${'★'.repeat(p.st)}　${NPC[p.npc].t}` + (p.tries ? `，已被拒 ${p.tries} 次` : ''), '40 分钟，精力 -11', () => battle(p), did['talk' + p.id] ? '今天已经见过，明天再约' : tired);
    for (const p of S.proj.filter(p => p.stage > 0 && p.stage < 5)) add(`找${NPC[p.npc].n}刷个脸`, `维护「${p.short}」的关系，降低跑路概率`, '20 分钟', () => { mark('rel' + p.id); p.rel++; learn(0, p.npc); return light(pick([`你们聊了会儿天。${NPC[p.npc].n}说：“最近在看机会，你可别说出去。”`, `${NPC[p.npc].n}问你周末干嘛，你们都笑了，因为都要加班。`, `${NPC[p.npc].n}说：“我们这边也在调，但你这个项目我会写进交接文档。”`]), { t: 20, rep: 2, en: -3 }); }, did['rel' + p.id] ? '今天刷过脸了' : '');
    if (!live().length) add('转一圈', '听听他们最近在烦什么', '20 分钟', () => { mark('walk'); return light('你在业务方区转了一圈，没有项目在手，看起来像走错了楼层。但你听到了一些抱怨，记了下来。', { t: 20, know: 1 }); }, did.walk ? '再转保安要来了' : '');
  }
  if (loc === 'dev') {
    for (const p of S.proj.filter(p => p.stage === 2)) add(`为「${p.short}」${S.role === 'rd' ? '抢测试环境' : '抢排期'}`, p.stry ? `已经被拒 ${p.stry} 次，他快心软了` : '老白掌管一切', '30 分钟，精力 -6', () => schedule(p), did['sch' + p.id] ? '今天已经磨过了' : '');
    add('给老白带罐红牛', '感情投资', '10 分钟，15 元', () => { mark('bull'); return light('他把红牛放进抽屉，里面已经有二十几罐，码得像个弹药库。', { bai: 1, t: 10 }); }, did.bull ? '他今天心跳够快了' : '');
  }
  if (loc === 'sec') {
    for (const p of S.proj.filter(p => p.stage === 1)) { const n = p.nodes.find(n => n.s !== 1); add(`当面催「${p.short}」`, `卡在【${n.n}】${n.m ? '：' + n.m : ''}`, '25 分钟，精力 -6', () => { mark('perm' + p.id); const t = tickPerm(p, 0.22), ok = p.stage === 2; return res((ok ? '' : '秦工推了推眼镜，打开了你的单子。') + t, { t: 25, en: -6, mind: ok ? 7 : -3 }, { who: 'qin', mood: ok ? 1 : 0, title: ok ? '批下来了' : '催审批' }); }, did['perm' + p.id] >= 2 ? '再催他要拉黑你了' : ''); }
    if (!S.proj.some(p => p.stage === 1)) add('预防性走动', '混个脸熟', '15 分钟', () => { mark('sw'); return light('你没有单子要批，只是来看看他。秦工很警惕：“你想干什么？”', { rep: 1, t: 15, mind: 1 }); }, did.sw ? '他开始怀疑你了' : '');
  }
  if (loc === 'tea') {
    add('打听八卦', '业务方喜好、战略风向、谁要走', '20 分钟', () => {
      mark('gos'); const o = [];
      if (!S.windKnown) o.push(['阿杰压低声音：“最近上面开会，三句不离那个词。”', { wind: 1, mind: 3, t: 20 }]);
      if (BIZ.some(x => !S.know.includes(x))) o.push(['老方慢悠悠地说：“我跟你讲讲那几位业务方，各有各的脾气。”', { know: 1, mind: 3, t: 20 }], ['行政小张什么都知道，因为会议室都是她订的。', { know: 1, mind: 2, t: 20 }]);
      if (!o.length) o.push(['今天的瓜：某某和某某在一起了，某某和某某都是已婚。信息量很大，对工作没有帮助。', { mind: 6, t: 20 }], ['“听说四楼那个组，整组都没了。”大家沉默着喝完了各自的水。', { mind: -2, rep: 1, t: 20 }]);
      return light(...pick(o));
    }, use('gos', 2) ? '今天的瓜吃完了' : '');
    add('来杯咖啡', '第 ' + ((did.cof || 0) + 1) + ' 杯', '8 分钟', () => { mark('cof'); if (count('coffee') >= 15) ach('coffee'); return light(did.cof > 2 ? '手有点抖，但是思路很快，快到你跟不上。' : '黑色的，苦的，和今天的日程一样满。', { en: [0, 15, 10, 6, 4][did.cof] || 4, hair: did.cof > 1 ? -2 : 0, mind: did.cof > 2 ? -2 : 1, t: 8 }); }, use('cof', 4) ? '心脏提出抗议' : '');
  }
  if (loc === 'food') {
    const l = S.min >= 690 && S.min < 840, d = S.min >= 1050 && S.min < 1230, n = S.min >= 1260, k = l ? 'lunch' : d ? 'dinner' : 'night';
    const no = !(l || d || n) ? '还没到饭点（11:30、17:30、21:00）' : did[k] ? '这顿吃过了' : '';
    add(n ? '领夜宵' : l ? '吃午饭' : '吃晚饭', n ? '免费的，代价是你还在这儿' : '一个人安静地吃', '40 分钟', () => { mark(k); return light(n ? '炒粉，加了蛋。食堂里坐满了人，像一场没有人想参加的聚会。' : pick(['番茄炒蛋，番茄是主角，蛋是友情出演。', '你一边吃一边回消息，吃完才发现没尝出味道。', '减脂餐排队 3 分钟，红烧肉排队 25 分钟。你选了红烧肉。']), { en: 18, mind: 3, t: 40, hair: n ? -1 : 1 }); }, no);
    add('约人一起吃', '拼桌社交，顺便套话', '50 分钟，60 元', () => { mark(k); return light(pick(['饭桌上没聊工作，聊的是哪家医院看颈椎好。交情就是这么来的。', '对方吃到一半接了个电话，回来说：“刚说到哪了？”你们都忘了。']), { en: 17, rep: 5, know: Math.random() < 0.6 ? 1 : 0, mind: 3, cash: -0.01, t: 50 }); }, no);
  }
  if (loc === 'wc') add('带薪如厕', '全公司唯一没有会议的房间', '15 分钟', () => { mark('wc'); if (count('wc') >= 8) ach('toilet'); return light(did.wc > 2 ? '腿麻了。隔壁那位从你来之前就在，还在刷短视频，外放。' : pick(['你算了一下，这 15 分钟值 38 块钱。', '门板上有人刻了四个字：“快跑，真的。”日期是 2019 年。', '你在这里想出了今天最好的点子，出去之后忘了。']), { mind: did.wc > 2 ? 1 : 5, en: 4, t: 15 }); }, use('wc', 4) ? '建议去看医生' : '');
  if (loc === 'stair') {
    add('给家里打个电话', '不说工作的事', '15 分钟', () => { mark('call'); return light(pick(['“吃了没？”“吃了。”“累不累？”“不累。”四句话，三句是假的。', '你爸接的电话，说了三句就喊你妈。背景里有炒菜的声音。']), { mind: 9, hum: 1, t: 15 }); }, did.call ? '今天打过了' : '');
    add('坐一会儿', '什么都不想', '20 分钟', () => { mark('sit'); return light('声控灯灭了，你没有动，就在黑暗里坐着。过了一会儿楼上有人咳嗽，灯又亮了。', { mind: S.mind < 45 ? 9 : 4, en: 5, t: 20 }); }, use('sit', 2) ? '再坐就要被当成家具了' : '');
    if (S.hunt) add('电话面试', `跳槽进度 ${S.hunt}/4`, '45 分钟，精力 -10', () => {
      mark('itv'); if (Math.random() < 0.3) return res('面试官问：“你为什么想离开现在的公司？”你说想寻求更大的平台。头顶的声控灯灭了。对方说：“信号不太好？”', { t: 45, en: -10, mind: -3 }, { who: 'hunt', title: '这轮没过' });
      S.hunt++; if (S.hunt >= 4) return offer(); return res('这一轮过了。面试官的声音听起来和你一样疲惫。', { t: 45, en: -10, mind: 5 }, { who: 'hunt', mood: 1, title: `进入下一轮（${S.hunt}/4）` });
    }, did.itv ? '今天面过了' : tired);
  }
  if (loc === 'gym') add('跑三公里', '全公司最空的地方', '40 分钟，精力 -8', () => { mark('gym'); return light('跑步机对着落地窗，窗外是写字楼，写字楼里也有人在跑步机上，对着你。', { hair: 7, mind: 7, en: -8, t: 40 }); }, did.gym ? '膝盖说今天够了' : '');
  if (loc === 'hr') {
    add('问问晋升标准', `目前 ${S.mp}/2 次${gradeName(3)}`, '10 分钟', () => light(`“累计两次${gradeName(3)}就可以参加答辩，一次${gradeName(4)}顶两次。连续两次${gradeName(1)}的话……我们就要聊聊别的了。”`, { t: 10 }));
    add('活水转岗', '换个老板，信任重置，项目清零', '30 分钟', () => { S.flags.move = S.cyc; return { who: 'hr', title: '内部活水', text: '“转岗需要现老板同意。你确定要让他知道吗？”', ch: [{ t: '确定', f: () => { S.bossI++; S.boss = 52; S.proj = []; S.team.forEach(m => m.mo = clamp(m.mo - 10)); return res('老老板说：“理解，祝好。”新老板说：“你来得正好，这里有个坑。”', { mind: 8, t: 30 }, { who: 'boss', title: '新团队，新的开始' }); } }, { t: '再想想', f: () => null }] }; }, S.cyc < 1 ? '入职满半年才能申请' : S.flags.move === S.cyc ? '这个周期已经转过' : '');
    add('提离职', '想好了再点', '', resign);
  }
  if (loc === 'gate') {
    add('下班', S.min < 1080 ? '现在走，全公司都会看见' : S.min < CO().leave ? '老板还没走' : '今天就到这儿吧', '结束今天', () => goHome());
    add('给大家买奶茶', '收买人心，明码标价', '15 分钟，260 元', () => { mark('milk'); return light('你拎着 14 杯奶茶上楼，今天所有人都记得你的名字。明天不一定。', { rep: 6, cash: -0.03, mind: 2, t: 15 }); }, did.milk ? '今天请过了' : '');
  }
  if (loc !== 'hr') add('不干了，今天就离职', `你已经坚持了 ${dayNo()} 天`, '随时可以', resign);
  return A;
}

const WHY = [['太累了，想先睡一觉', '离职原因填的是“个人发展”，系统里没有“累了”这个选项。'], ['看不到这件事的意义', '离职面谈时你说了实话。对方在备注里写：缺乏驱动力。'], ['不想变成自己讨厌的样子', '你把工位收拾干净，只带走一盆绿萝。它在这里也没怎么长。'], ['有真正想做的事', '你在备忘录里翻到入职前写的那行字，它还在。']];
function resign() {
  return { who: 'hr', title: '确定要离职吗', text: `“这么突然呀，是有什么不开心吗？”${CO().hr}一边说一边已经打开了离职流程，填到了第三步。今天是你入职第 ${dayNo()} 天。`, ch: [
    { t: '“确定。世界那么大。”', f: () => ({ who: 'hr', tag: '离职面谈', title: '为什么走', text: '“方便说一下原因吗？我们会认真改进的。”她的光标停在下拉菜单上。', ch: WHY.map(([t, r]) => ({ t, f: () => { S.why = r; S.over = S.cash >= 200 ? 'free' : 'quit'; return endScene(); } })) }) },
    { t: '“……我开玩笑的。”', f: () => res('“吓死我了。”她把流程存为了草稿。', { boss: S.flags.joke === S.cyc ? 0 : (S.flags.joke = S.cyc, -4) }, { who: 'hr', title: '存为草稿' }) }] };
}

function offer() {
  S.hunt = 0; const to = pick(Object.keys(COS).filter(k => k !== S.co)), c = COS[to];
  return {
    who: 'hunt', mood: 1, title: `${c.n}发来 offer`, text: `“恭喜！${c.n}给到平级，总包涨 18%。对方希望尽快到岗，最好是昨天。”${c.d}`,
    ch: [
      { t: `接，去${c.n}`, sub: '职级保留，其他从头来', f: () => { ach('hop'); S.flags.hop = 1; S.co = to; S.mul *= 1.18; Object.assign(S, { boss: 50, rep: 40, vis: 10, mp: 0, pip: 0, proj: [], team: [], fav: {}, bai: 0, bossI: 0, meet: [], evAt: [], spots: [] }); if (S.lvl) for (let i = 0; i < S.lvl + 1; i++) addMember(); S.q = [{ k: 'fn', n: 'newCycle' }]; return res(`你交还了工牌，走出大门的时候回头看了一眼。两周后，你在${c.n}领到了新工牌，照片一样丑，会议一样多。`, { mind: 20, cash: 2 }, { who: 'me', title: '换个坑蹲' }); } },
      { t: `拿着 offer 去找${bossName()}谈`, f: () => Math.random() < S.boss / 110 ? (S.mul *= 1.1, res('他沉默良久：“我去给你争取。”一周后涨了 10%。从此你在他眼里，是一个会走的人。', { boss: -6, mind: 8 }, { who: 'boss', title: '涨薪了' })) : res('“那挺好的，恭喜你。”他站起来跟你握手。你说你还没决定，他说：“别耽误自己。”', { boss: -16, mind: -8 }, { who: 'boss', mood: -1, title: '玩脱了' }) },
      { t: '拒掉', f: () => res('“太可惜了，那我过两周再联系您。”她会的，每两周。', { mind: -2 }, { who: 'hunt', title: '下次一定' }) }]
  };
}

// ————— 下班 —————
function goHome(forced) {
  const m = Math.min(S.min, 1440), lv = CO().leave, un = S.im.filter(i => !i.done && i.at <= m).length, e = {}; let t;
  if (forced) { t = '保安过来关灯，手电筒照到你：“还没走啊？”你合上电脑，电脑是烫的。'; Object.assign(e, { hair: -5, mind: -6, boss: 2, hum: -5 }); }
  else if (m < 1080) { t = `你背着包走过${bossName()}的门口，他抬头看了一眼墙上的钟。`; Object.assign(e, { boss: -7, mind: 6, hair: 2, hum: 3 }); }
  else if (m < 1140) { t = '天还没黑。你站在路边，一时不知道该去哪儿，你已经很久没有在这个时间下过班了。'; Object.assign(e, { boss: m < lv - 60 ? -4 : -2, mind: 7, hair: 2, hum: 2 }); ach('early'); }
  else if (m < lv) { t = '你趁老板去开会的时候溜了，走的是消防通道。'; Object.assign(e, { boss: -1, mind: 4, hum: 0 }); }
  else if (m < 1320) { t = '地铁上没有座位，一整车厢的人都低着头。你在玻璃里看见自己的脸。'; Object.assign(e, { mind: 1, hair: -1, hum: -2 }); }
  else { t = '22 点后打车可以报销。司机问你：“今天这么早啊？”他昨天也接过你。'; Object.assign(e, { boss: 2, mind: -4, hair: -4, hum: -4 }); }
  if (m >= 1320 && count('night') >= 6) ach('night');
  if (un) { t += `你有 ${un} 条消息没回，对方会记住的。`; e.rep = -un; }
  if (S.co === 'px') e.mind = (e.mind || 0) - 2;
  const chips = apply({ ...e, mind: (e.mind || 0) - 2 });
  S.enNext = 100 - Math.max(0, (m - 1260) / 60 * 9) - (S.hair < 30 ? 14 : 0) - (S.mind < 25 ? 10 : 0) + (S.co === 'ec' ? 8 : 0);
  const sn = S.snap, D = k => +(S[k] - sn[k]).toFixed(2);
  log('下班');
  return {
    kind: 'report', who: 'me', title: `${dateLabel()} 日报`, tag: hm(m) + ' 下班', text: t, chips,
    rows: [['本职进度', D('kr2'), '%'], ['增量价值', D('val'), ' 万'], ['心态', D('mind'), ''], ['发量', D('hair'), ''], ['老板信任', D('boss'), ''], ['口碑', D('rep'), ''], ['曝光', D('vis'), ''], ['人味', +(S.hum - (sn.hum == null ? S.hum : sn.hum)), '']],
    ch: cont(S.day >= 7 ? '睡觉，等绩效' : '睡觉', () => { S.day++; if (S.day > 7) { S.day = 7; S.q = cycleQueue(); } else startDay(); return null; })
  };
}

// ————— 消息 —————
const imList = () => S.im.filter(i => i.at <= S.min).map(i => ({ ...i, e: EV.im.find(e => e.id === i.id) }));
function imReply(id, ci) {
  const i = S.im.find(i => i.id === id); if (!i || i.done) return null;
  const c = EV.im.find(e => e.id === id).c[ci]; let [, r, eff] = c;
  if (Array.isArray(r)) { let x = Math.random(); const o = r.find(o => (x -= o[0]) < 0) || r.at(-1); r = o[1]; eff = o[2]; }
  if (S.role === 'op' && eff.t) eff = { ...eff, t: Math.round(eff.t * 0.6) };
  i.done = 1; i.a = ci; i.r = fmt(r);
  return light(r, { t: 4, ...eff });
}

// ————— 离开 —————
function layoff(why) {
  const n = Math.max(1, Math.round(S.cyc / 2 + 0.6)), L = salary();
  const end = (m, t) => () => { S.cash = +(S.cash + m * L).toFixed(1); S.over = why === 'old' ? 'old' : 'laid'; S.n1 = m; const r = res(t, {}, { who: 'hr', title: `到手 ${(m * L).toFixed(1)} 万`, btn: '抱着纸箱下楼' }); return r; };
  return {
    who: 'hr', mood: -1, tag: '非常遗憾', title: '小会议室', text: { pip: '“根据连续两次的绩效结果，公司认为你与岗位的匹配度需要重新评估。”', cut: '“这次业务调整，你的岗位不在新的架构里。”', old: '“公司希望团队保持年轻化的活力。这跟你个人的能力没有关系。”' }[why] + `${CO().hr}把纸巾推过来，“今天能签的话，流程会快一点。你的账号会在 30 分钟后关闭。”`,
    ch: [
      { t: '签了吧，累了', sub: `${n} 个月工资`, f: end(n, '签字的笔没水了，她又递过来一支。整个过程 11 分钟，比你开过的任何一个会都高效。') },
      { t: '“请按 N+1，外加未休年假折算。”', sub: `争取 ${n + 1} 个月以上`, f: () => Math.random() < 0.8 ? end(n + 1.4, '“我去申请一下。”她出去了五分钟，回来说批了。原来有些审批可以这么快。')() : end(n, '“这个已经是最优方案了。”你盯着“最优方案”四个字，签了。')() },
      { t: '“我不签。请给我书面理由，我会咨询仲裁。”', sub: '风险更高，可能拿到 2N', f: () => Math.random() < 0.55 ? end(n * 2, '拉锯了三周。期间你每天准点上下班，坐在工位上看完了四本书。最后他们给了 2N。')() : end(n + 1, '拉锯了一个月，心力交瘁，最后按 N+1 结束。你把录音删了，把聊天记录存了。')() }]
  };
}
const ENDS = {
  nolan: ['没能落地', '你把工牌放在桌上，绳子还是新的。楼下的面试等候区坐满了人，有个应届生在小声背自我介绍，和你当时背的差不多。', '不匹配是双向的，只是通知是单向的。'],
  laid: ['毕业', '你抱着纸箱走出大门，阳光很好，是周三下午两点的阳光，你已经好几年没见过了。阿杰在群里发了一个拥抱的表情，然后你被移出了群聊。', '电脑屏幕上的最后一条通知是：您有 1 条审批已通过。'],
  old: ['35 岁毕业典礼', '你把工牌放进抽屉，照片上的人眼里还有光。回家路上你打开招聘软件，年龄筛选的最后一档是“35 岁以下”。你关掉手机，先去菜市场买了条鱼。', '人的价值不由筛选框决定，只是筛选框还不知道。'],
  burn: ['我不干了', '某个普通的周二，会议开到一半，你站起来说：“我先走了。”大家以为你去接水。你坐地铁到了终点站，那里有一条河。你在河边坐到天黑，第二天交了离职。', '后来睡眠慢慢回来了。医生说，来得还不算晚。'],
  hosp: ['身体先辞职了', '第二次躺在病床上，医生翻着你的片子说：“工作再要紧，也得有人在才行。”你把手机关机，放进抽屉。出院那天你递了辞呈，走路很慢，但是没有人在催。', '公司给你的工位换了一个新人，用了四天。'],
  quit: ['裸辞', '最后一天，你一个个跟人告别，发现认识的人没有想象中多。门口的保安说：“走啦？”你说：“走了。”这是你在这里说过最干脆的两个字。', '存款还能撑一阵，之后的事，之后再对齐。'],
  free: ['提前上岸', '你算了三遍，房贷还清，存款够花很久。你把离职信写成一句话：“我想去过一点没有 OKR 的日子。”它是你写过最短、也最被认真阅读的文档。', '第一个没有闹钟的早上，你还是七点半醒了。'],
  vp: ['你成了他们', '你有了独立办公室。凌晨 2:13，你往群里转了一篇文章，附言：“写得很好，大家都说说感想。”三分钟后，第一条回复来了：“收到，很受启发。”你忽然想起很多年前的一个早上。', '你把消息撤回了。然后又发了一遍。']
};
// 结局最后的话：写给还没入职的人
function lesson() {
  const n = S.cnt, h = S.hum == null ? 100 : S.hum;
  return `你坚持了 ${dayNo()} 天，开了 ${n.meet || 0} 个会，被问了 ${n.value || 0} 次价值，22 点后下班 ${n.night || 0} 次。入职那天你是完整的自己，离开时还剩 ${h}%。\n` + (h >= 70 ? '你把自己带出来了。这比绩效难。' : h >= 40 ? '丢掉的那部分，要花一阵子才能找回来。' : '你适应得很好，好到差点认不出自己。') + '\n如果你正准备入职：先想清楚拿什么换什么，再给自己留一个随时能走的门。';
}
function endScene() {
  const e = ENDS[S.over]; if (S.hum >= 70 && dayNo() > 100) ach('self');
  return { kind: 'end', who: 'me', title: e[0], text: (S.why ? S.why + '\n' : '') + e[1], foot: e[2] + '\n\n' + lesson(), days: dayNo(), ch: cont('再活一次', () => 'restart') };
}

// ————— 存档：1 个自动位加 3 个手动位，两个版本共用。store 由界面层提供 —————
function okSave(s) {
  const num = ['lvl', 'cyc', 'day', 'min', 'en', 'mind', 'hair', 'boss', 'rep', 'vis', 'cash', 'kr2', 'val', 'ship', 'wind', 'age', 'mul'], arr = ['proj', 'team', 'q', 'meet', 'im', 'spots', 'evAt', 'seen', 'know', 'grades', 'log', 'ach', 'bossAway'], obj = ['goal', 'did', 'cnt', 'flags', 'fav'];
  return !!s && s.v === 1 && !s.over && typeof s.name === 'string' && Object.keys(COS).includes(s.co) && Object.keys(ROLES).includes(s.role) && num.every(k => Number.isFinite(s[k])) && arr.every(k => Array.isArray(s[k])) && obj.every(k => s[k] && typeof s[k] === 'object')
    && Number.isInteger(s.cyc) && s.cyc >= 0 && s.cyc < 200 && Number.isInteger(s.day) && s.day >= 0 && s.day <= 8 && !!SEX_OF[s.look || 0] && !!COS[s.co].lv[s.lvl] && !!WIND[s.wind];
}
function makeSaves(store) {
  const AUTO = 'duiqi_save_v1', SK = 'duiqi_slots_v1', ok = s => okSave(s) ? s : null, stamp = () => { S.savedAt = Date.now(); };
  const list = () => { const a = store.get(SK); return [0, 1, 2].map(i => ok(Array.isArray(a) ? a[i] : null)); };
  return {
    auto: () => ok(store.get(AUTO)), list,
    keep() { stamp(); return store.set(AUTO, S); },
    drop() { store.del(AUTO); },
    put(i) { stamp(); const a = list(); a[i] = S; return store.set(SK, a); },
    del(i) { const a = list(); a[i] = null; return store.set(SK, a); },
    line(s) {
      const d = Math.round((theDate(s.cyc, s.day) - theDate(0, 0)) / 864e5) + 1, t = s.savedAt && new Date(s.savedAt), z = n => String(n).padStart(2, '0');
      return [`${s.name}，${COS[s.co].n}${ROLES[s.role].n}`, `${COS[s.co].lv[s.lvl]}，坚持了 ${d} 天${t ? `，${t.getMonth() + 1}月${t.getDate()}日 ${z(t.getHours())}:${z(t.getMinutes())} 存` : ''}`];
    }
  };
}
