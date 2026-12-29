// =====================================================================
//  이적시장 파일 (계산만 해요. 화면은 js/view/market.js, 연봉·샐러리캡 규칙은 js/core/contracts.js)
//  순서 (새 시즌을 시작할 때):
//   1) FA 협상 3번 (step 1 → 2 → 3): FA 선수에게 팀마다 금액을 제안하고, 선수가 가장 마음에 드는 팀과 계약해요.
//      실제 규정처럼 원래 팀의 우선권은 없고, 모든 팀이 한꺼번에 협상해요. 3번 안에 계약을 못 하면 그 시즌은 못 뛰어요.
//   2) 보상 (step 'comp'): 팀을 옮긴 선수의 등급(A·B·C)대로 보상금을 주고, A등급이면 원래 팀이 보상선수를 데려올 수 있어요.
//   3) 외국인·아시아쿼터 (step 'imp'): js/core/foreign.js. 명단(m.imp)은 처음부터 만들어 둬서 FA 협상을 하면서 미리 볼 수 있어요
//   4) 트레이드 (step 'trade'): 시즌 중에도 3라운드까지 할 수 있어요 (tradeProblem). 1·2라운드 신인 지명권도 바꿀 수 있어요.
//   5) 신인 드래프트 (step 'draft'): js/core/draft.js. 그다음 시즌을 시작해요.
//  - 실제 2026년 순서대로예요 (12/28 사용자 결정): FA 4월 8일부터 2주(세계일보 20260408511269) → 외국인 드래프트 5월 10일 → 아시아쿼터(4~5월에 팀마다) → 신인 드래프트 10월 28일
//    m.faFirst 가 없는 예전 저장은 그때 순서대로(외국인·아시아쿼터 → FA) 마저 해요
//  - 첫 시즌: "2026-27 오프시즌부터"(book.start 'first')면 이 순서를 모두 하고(js/core/offseason26.js), "바로 1라운드부터"('second')면 이적시장 없이 시작해요.
//  - 시즌 중(3라운드까지): 트레이드와 선수 등록(signPlayer)을 해요.
//  - 외국인·아시아쿼터 선수는 트레이드할 수 없어요.
//  - CPU 가 얼마를 부르고 선수가 어떤 팀을 좋아하는지는 임시값이에요 (MARKET_RULES).
//  - 구단 돈은 아직 없어서 보상금은 장부(book.cash)에 적기만 해요.
// =====================================================================

const MARKET_RULES = {
  ROUNDS: 3,
  ACCEPT: { 1: 1, 2: 0.9, 3: 0.75 }, // 협상 차수마다 원하는 금액의 몇 배부터 도장을 찍는지 (늦을수록 눈을 낮춰요)
  HOME: 1.08,       // 원래 팀이 부른 돈은 이만큼 더 좋게 봐요
  RIVAL: 0.1,       // 1순위: 같은 포지션 경쟁자가 약한 팀을 이만큼까지 더, 센 팀을 이만큼까지 덜 좋게 봐요 (12/28 사용자 결정. 크기는 임시)
  TOP: 0.04,        // 2순위: 이미 계약된 국내 선수 상위 TOP_N 명이 좋은 팀을 이만큼까지 더 좋게 봐요
  TOP_N: 5,         // 보호선수 6명 중 한 자리는 새로 온 FA 선수가 쓰니까, 보상선수로 안 나가고 확실히 같이 뛸 5명이에요
  NOISE: 0.06,      // 선수 마음의 흔들림 (±)
  MISSED: 0.7,      // 계약을 못 하고 한 시즌 쉬면 원하는 금액이 줄어요
  OPT_SHARE: 0.2,   // 새 계약에서 옵션이 차지하는 몫
  NEED: { S: 1, OH: 2, OP: 1, MB: 2, L: 1 }, // CPU 가 보는 주전 자리 수
  DEPTH: { S: 2, OH: 4, OP: 1, MB: 4, L: 2 }, // CPU 가 채우고 싶어 하는 선수 수
  TRADE_GAIN: 1.05, // CPU 는 받는 선수 가치가 주는 선수의 이만큼은 돼야 트레이드해요
  TRADE_MAX: 2,     // 한 번에 몇 명까지 바꿀지
  SIGN_PAY: 0.7,    // 시즌 중에 등록하는 선수의 연봉: 능력치로 본 몸값의 이만큼 (임시)
  TRADE_ROUNDS: 0.5, // 6라운드면 3라운드 끝까지 (KOVO 선수등록규정 7조 3항: 4라운드 시작일부터 챔피언결정전 끝까지 국내 선수 이적 금지). 짧은 시즌은 같은 비율로
};
const TEAM_IDS = TEAM_DATA.map((t) => t.id);
const pname0 = (id) => personOf(id).name;
const marketOpen = () => !!(book && book.market);

// ---------- 시즌이 바뀔 때 ----------
// 장부가 없으면 만들어요 (새 리그, 또는 이적시장이 생기기 전에 저장한 리그)
function ensureBook(start) {
  if (!book) newBookFor(start);
  else if (start && !leagueHistory.length && !season) book.start = start; // 첫 시즌을 시작하기 전에는 바꿀 수 있어요
  return book;
}
function newBookFor(start) {
  book = newBook(FIRST_BOOK_YEAR, start);
  // 예전 저장: 지난 시즌이 있으면 그만큼 계약을 넘겨요
  for (const s of leagueHistory) rollBook(s);
  if (season && season.year > book.year) book.year = season.year;
  saveBook();
}
// 끝난 시즌 s(보관한 모양)를 보고 다음 시즌 장부로 넘기기: FA 까지 남은 시즌을 줄이고, 샐러리캡이 줄면 연봉도 같은 비율로 줄여요
function rollBook(s) {
  const year = seasonYear(s) + 1;
  if (!book || book.year >= year) return;
  const sets = {}; // 이름|포지션 → 뛴 세트 (시즌 중에 팀을 옮겼으면 더해요)
  for (const x of Object.values(seasonStats(s))) for (const L of Object.values(x.p)) sets[L.name + '|' + L.pos] = (sets[L.name + '|' + L.pos] || 0) + L.sets;
  const teamSets = {};
  for (const d of s.days) {
    if (d.post) continue;
    for (const g of d.games) for (const t of [g.home, g.away]) teamSets[t] = (teamSets[t] || 0) + g.res.sets.h + g.res.sets.a;
  }
  const cut = Math.min(1, capOf(year).base / capOf(book.year).base);
  const squads = {};
  for (const t of TEAM_IDS) {
    squads[t] = squadNow(t).map((c) => {
      if (c.k !== 'D') return c;
      const p = personOf(c.id), played = (sets[p.name + '|' + p.pos] || 0) >= teamSets[t] * CONTRACT_RULES.FA_SETS;
      const n = { ...c, pay: Math.floor(c.pay * cut / 100) * 100, need: played ? c.need - 1 : c.need };
      n.last = c.pay; // 직전 시즌 연봉 (FA 등급은 이걸로 정해요)
      delete n.fa26;
      return n;
    });
  }
  Object.assign(book, { year, squads, market: null, undo: null, pool: null, swaps: {} });
  saveBook();
}
// 게임을 열 때 (js/core/history.js loadLeague): 시즌은 보관됐는데 장부를 못 넘기고 창이 닫혔으면 지금 넘겨요
function catchUpBook() {
  if (book && !season && leagueHistory.length) rollBook(leagueHistory[leagueHistory.length - 1]);
  if (book && season && !book.market && !book.pool) { makePool(); saveBook(); } // 예전 저장: 첫 시즌에는 외국인 교체를 못 하던 리그
}
// 이번에 시작하는 시즌에 이적시장이 열리는지 (첫 시즌은 고른 대로, 그다음부터는 늘)
const marketThisYear = (start = book ? book.start : 'second') => nextSeasonYear() > FIRST_SEASON || start === 'first';

// 새 시즌 시작 버튼: 이적시장이 열리는 해면 이적시장부터, 아니면 바로 시즌을 시작해요. 돌려주는 값: 이적시장을 열었는지
function beginSeason(my, rounds, start) {
  ensureBook(start);
  if (!leagueHistory.length && !season) resetAma();
  ensureAma();
  book.picks ||= {};
  book.undo = clone({ squads: book.squads, out: book.out, cash: book.cash, log: book.log, pool: book.pool, made: book.made, ama: book.ama, picks: book.picks });
  book.swaps = {}; book.swapRound = 1;
  if (!marketThisYear()) { book.market = null; makePool(); saveBook(); startSeason(my, rounds); syncOurSquad(); return false; }
  openMarket(my, rounds);
  if (my) return true;
  while (!marketDone()) marketNext(); // CPU끼리 리그는 저절로 끝내요
  closeMarket();
  return false;
}
// 시즌을 처음부터 다시: 이적시장을 열기 전 명단으로
function undoBook() {
  if (!book) return;
  playLogMarket('undo', {}); // 이 앞의 이번 시즌 이적은 없던 일
  if (book.undo) Object.assign(book, clone(book.undo));
  book.market = null;
  undoAma();
  saveBook();
  syncOurSquad();
}

// ---------- 이적시장 열기 ----------
function openMarket(my, rounds) {
  book.market = { year: book.year, my, rounds, step: 1, list: [], comps: [] };
  book.pool = [];
  if (book.year === FIRST_SEASON) { book.market.full = true; removeRookies26(); } // 첫 시즌은 실제 2026년 오프시즌처럼 (js/core/offseason26.js)
  openImports(); // 외국인·아시아쿼터 명단 만들기 (js/core/foreign.js). 협상은 FA와 보상이 끝난 다음에 해요
  startWithFA();
  saveBook();
}
function startWithFA() { book.market.faFirst = true; openFA(); }
// 아직 외국인을 안 뽑은 채로 FA 협상·보상을 하는 중인지
const beforeImports = (m = book.market) => !!(m && m.faFirst && (typeof m.step === 'number' || m.step === 'comp'));
// 이 해의 이적시장에서 FA 가 되는 국내 선수인지 (첫 시즌이면 실제 2026년 봄 FA 선수들)
const isFA = (c, year) => c.k === 'D' && (year === FIRST_SEASON ? !!c.fa26 : c.need <= 0);
const faFrom = (c, team) => (c.fa26 && OFF26.FA_FROM[c.id]) || team; // 지난 시즌 팀
// 이적시장을 열기 전 팀 고르기 화면용 (js/view/roster.js): 다음 시즌 계약이 이미 있는 선수만 남긴 명단.
//  외국인·아시아쿼터(한 시즌 계약), FA 선수, 아직 안 뽑힌 2026년 신인은 빼요
function signedSquads() {
  const all = book ? book.squads : originalSquads(), year = nextSeasonYear();
  return Object.fromEntries(TEAM_IDS.map((t) => [t, squadNow(t, all).filter((c) => c.k === 'D' && !isFA(c, year) && !(year === FIRST_SEASON && isRookie26(c.id)))]));
}
// 이번에 FA 가 되는 이 팀의 지난 시즌 선수들 (선수 고유 이름)
function teamFAs(team) {
  const all = book ? book.squads : originalSquads(), year = nextSeasonYear();
  return TEAM_IDS.flatMap((t) => squadNow(t, all).filter((c) => isFA(c, year) && !OFF26.FREE.includes(c.id) && faFrom(c, t) === team).map((c) => c.id));
}
// 국내 선수 FA 협상 열기
function openFA() {
  const m = book.market, year = book.year;
  const list = [], squads = {};
  for (const t of TEAM_IDS) {
    squads[t] = squadNow(t).filter((c) => !isFA(c, year));
    for (const c of squadNow(t)) if (isFA(c, year)) list.push({ c, from: faFrom(c, t), free: !!c.fa26 && OFF26.FREE.includes(c.id) });
  }
  for (const o of book.out) list.push({ c: o.c, from: o.from, missed: true, free: o.free }); // free = 방출된 선수라 보상이 없어요
  book.squads = squads;
  book.out = [];
  m.step = 1;
  m.list = list.map(({ c, from, missed = false, free = false }) => {
    const last = c.last != null ? c.last : c.pay;
    return { id: c.id, num: c.num, from, missed, free, last, grade: free ? 'C' : gradeOf(last).id, ask: askOf(c, missed), offer: 0, bids: 0, deal: null };
  }).sort((a, b) => b.ask - a.ask);
}
// 선수가 원하는 총 보수: 능력치로 본 몸값과 지금 보수의 중간. 개인 상한을 넘지 않아요
function askOf(c, missed) {
  const cap = capOf(book.year);
  const v = Math.sqrt(priceOf(c.id) * 1.2 * (c.pay + c.opt)) * (missed ? MARKET_RULES.MISSED : 1);
  return Math.max(CONTRACT_RULES.MIN_PAY, Math.min(cap.pBase + cap.pOpt, to100(v)));
}
// 총 보수를 연봉과 옵션으로 나누기. 팀에 남은 돈(room)에 안 들어가면 null
function splitPay(total, room) {
  const cap = capOf(book.year);
  let opt = Math.min(cap.pOpt, room.opt, to100(total * MARKET_RULES.OPT_SHARE));
  let pay = total - opt;
  const most = Math.min(cap.pBase, room.pay);
  if (pay > most) { pay = most; opt = total - pay; }
  return pay < 0 || opt < 0 || opt > Math.min(cap.pOpt, room.opt) ? null : { pay, opt };
}
// 팀에 남은 돈과 자리 (음수면 넘었어요)
function roomOf(team) {
  const cap = capOf(book.year), p = payroll(team);
  return { pay: cap.base - p.pay, opt: cap.opt - p.opt, spots: cap.roster - p.n };
}
// 우리가 이번 차수에 부른 돈까지 다 나간다고 치고 남는 돈. bad = 넘었는지
function ourPlan() {
  const m = book.market, room = roomOf(m.my);
  let bad = false;
  for (const x of m.list) {
    if (!x.offer || x.deal) continue;
    const s = room.spots > 0 && splitPay(x.offer, room);
    if (!s) { bad = true; room.pay -= x.offer; room.spots--; continue; }
    room.pay -= s.pay; room.opt -= s.opt; room.spots--;
  }
  return { ...room, bad };
}
function setOffer(id, total) {
  const m = book.market, x = m.list.find((y) => y.id === id), cap = capOf(m.year);
  if (!x || x.deal || typeof m.step !== 'number') return;
  x.offer = total <= 0 ? 0 : Math.max(CONTRACT_RULES.MIN_PAY, Math.min(cap.pBase + cap.pOpt, to100(total)));
  saveBook();
}

// 같은 포지션에서 이 선수가 얼마나 도움이 되는지: 지금 주전 중 가장 약한 선수보다 얼마나 좋은지 (표준편차), 자리가 비면 크게
function gainOf(team, id) {
  const { rival, n } = rivalOf(team, id);
  return { gain: skillZ(id) - rival, short: n < MARKET_RULES.DEPTH[personOf(id).pos] };
}
// 이 선수가 그 팀에서 주전이 되려면 넘어야 하는 경쟁자(지금 주전 중 가장 약한 선수)의 실력. n = 같은 포지션 선수 수
function rivalOf(team, id) {
  const pos = personOf(id).pos;
  const z = squadNow(team).filter((c) => c.id !== id && personOf(c.id).pos === pos).map((c) => skillZ(c.id)).sort((a, b) => b - a);
  // 외국인을 아직 안 뽑았으면, 아포짓 한 자리는 외국인이 온다고 생각해요 (실제로도 거의 아포짓이에요)
  if (pos === 'OP' && beforeImports()) { z.push(IMPORT_RULES.MID.F.OP[0]); z.sort((a, b) => b - a); }
  const k = MARKET_RULES.NEED[pos];
  return { rival: z.length >= k ? z[k - 1] : -2, n: z.length };
}
// FA 선수가 돈 말고 보는 것 → { 팀: 금액에 곱할 값 }. 일곱 팀의 평균과 견줘요
function faTaste(id) {
  const R = MARKET_RULES, clamp1 = (v) => Math.max(-1, Math.min(1, v)), avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const rival = TEAM_IDS.map((t) => rivalOf(t, id).rival);
  const top = TEAM_IDS.map((t) => avg([...domestic(t).map((c) => skillZ(c.id)).sort((a, b) => b - a), ...Array(R.TOP_N).fill(-2)].slice(0, R.TOP_N))); // 5명이 안 되면 빈자리는 약한 선수로 쳐요
  const r0 = avg(rival), t0 = avg(top);
  return Object.fromEntries(TEAM_IDS.map((t, i) => [t, (1 + R.RIVAL * clamp1(r0 - rival[i])) * (1 + R.TOP * clamp1((top[i] - t0) * 2))]));
}
// CPU 팀이 이 선수에게 최대 얼마까지 부를지 (0 = 관심 없음)
function cpuLimit(team, x) {
  const { gain, short } = gainOf(team, x.id);
  if (team === x.from) return x.ask * (gain > 0 ? 1.1 : short ? 1 : 0.85);
  if (gain > 0.3) return x.ask * (1 + Math.min(0.2, gain * 0.1));
  if (short && x.grade !== 'A') return x.ask * 0.9; // 후보로 쓰려고 A등급 보상까지 하지는 않아요
  return 0;
}
// CPU 팀의 이번 제안 { 선수 id: 금액 } (모두 성사돼도 샐러리캡을 안 넘게, 가장 필요한 선수부터)
function cpuOffers(team) {
  const m = book.market, room = roomOf(team), out = {};
  const want = m.list.filter((x) => !x.deal).map((x) => ({ x, max: cpuLimit(team, x), g: gainOf(team, x.id).gain + (team === x.from ? 0.5 : 0) }))
    .filter((w) => w.max > 0).sort((a, b) => b.g - a.g);
  const filled = {}; // 같은 포지션을 너무 많이 데려오지 않게
  for (const { x, max } of want) {
    const pos = personOf(x.id).pos;
    if (room.spots <= 0 || (filled[pos] || 0) >= MARKET_RULES.NEED[pos] + 1) continue;
    const total = Math.max(CONTRACT_RULES.MIN_PAY, Math.min(max, x.ask * (0.94 + 0.05 * m.step + Math.random() * 0.12)));
    const cap = capOf(m.year), money = Math.min(cap.pBase + cap.pOpt, to100(total)), s = splitPay(money, room);
    if (!s) continue;
    room.pay -= s.pay; room.opt -= s.opt; room.spots--;
    filled[pos] = (filled[pos] || 0) + 1;
    out[x.id] = money;
  }
  return out;
}
// 새 팀에서 쓸 등번호: 쓰던 번호 → 원래 번호 → 남는 가장 작은 번호 (시즌 중에 떠난 선수 번호도 피해요. 기록이 섞이지 않게)
function freeNumber(team, c) {
  const used = new Set(book.squads[team].map((x) => x.num));
  for (const n of [c.num, personOf(c.id).num]) if (!used.has(n)) return n;
  for (let n = 1; n < 100; n++) if (!used.has(n)) return n;
  return 0;
}
function joinTeam(team, c) { book.squads[team] = [...book.squads[team], { ...c, num: freeNumber(team, c) }]; }
// 시즌 중에 팀에 들어오기: 같은 시즌에 떠났던 선수가 돌아오면 남겨 둔 자리를 다시 써요
function comeBack(team, c) {
  const i = book.squads[team].findIndex((x) => x.gone && x.id === c.id);
  if (i < 0) joinTeam(team, c);
  else book.squads[team] = book.squads[team].map((x, k) => (k === i ? { ...c, num: x.num } : x));
}
function signFA(x, team, s) {
  x.deal = { team, ...s };
  joinTeam(team, { id: x.id, num: x.num, k: 'D', ...s, need: CONTRACT_RULES.FA_AGAIN });
  addNews(x.from === team ? 'stay' : 'fa', { id: x.id, from: x.from, to: team, total: s.pay + s.opt });
}
const addNews = (type, o) => { book.log.push({ year: book.year, type, ...o }); if (book.log.length > 300) book.log.shift(); playLogMarket(type, o); };

// ---------- 다음 단계로 ----------
function marketNext() {
  const m = book.market;
  if (m.step === 'imp' && foreignOn()) { if (!nextForeign()) return false; }
  else if (m.step === 'imp') importRound();
  else if (typeof m.step === 'number') {
    if (m.my && ourPlan().bad) return false;
    faRound();
    if (m.step < MARKET_RULES.ROUNDS && m.list.some((x) => !x.deal)) m.step++;
    else { endFA(); m.step = 'comp'; if (!compsLeft()) finishComps(); }
  } else if (m.step === 'comp') finishComps();
  else if (m.step === 'trade' && draftThisYear()) {
    if (!m.my) finishAmaQuick(); // CPU끼리 리그는 기다리지 않아요
    if (amaLeft()) return false; // 고교·대학·실업 리그가 끝나야 드래프트를 해요 (js/view/draft.js 가 마저 돌려요)
    openDraft();
  }
  else if (m.step === 'draft' && !m.draft.on) runDraft();
  else return false;
  saveBook();
  return true;
}
// 할 일이 다 끝나서 시즌을 시작할 수 있는지
const marketDone = () => { const m = book.market; return m.step === 'draft' ? m.draft.done : m.step === 'trade' && !draftThisYear(); };
// 협상 한 차수: 모든 팀의 제안을 모아서 선수마다 고르게 해요 (원하는 금액이 큰 선수부터)
function faRound() {
  const m = book.market;
  if (m.my) for (const x of m.list) if (x.offer && !x.deal) playLogMarket('offer', { id: x.id, from: x.from, round: m.step, ask: x.ask, total: x.offer }); // 우리가 부른 금액
  const offers = Object.fromEntries(TEAM_IDS.map((t) => [t, t === m.my ? Object.fromEntries(m.list.filter((x) => x.offer && !x.deal).map((x) => [x.id, x.offer])) : cpuOffers(t)]));
  const taste = new Map(m.list.filter((x) => !x.deal).map((x) => [x, faTaste(x.id)])); // 이번 차수를 시작할 때의 선수단을 봐요
  for (const x of m.list) {
    if (x.deal) continue;
    const bids = TEAM_IDS.filter((t) => offers[t][x.id]).map((t) => {
      const total = offers[t][x.id];
      const like = (t === x.from ? MARKET_RULES.HOME : 1) * taste.get(x)[t] * (1 + MARKET_RULES.NOISE * (Math.random() * 2 - 1));
      return { t, total, v: total * like };
    }).sort((a, b) => b.v - a.v);
    x.bids = bids.length;
    for (const b of bids) {
      if (b.total < x.ask * MARKET_RULES.ACCEPT[m.step] || abroadFull(b.t, x.id)) continue;
      const room = roomOf(b.t), s = room.spots > 0 && splitPay(b.total, room);
      if (s) { signFA(x, b.t, s); break; }
    }
    x.offer = 0;
  }
}
// 팀마다 전력 순위 → 1(1위) ~ -1(꼴찌). FA 선수가 빠져 있어서 선발이 모자란 팀은 꼴찌로 봐요
function makePreviewSafe() {
  leagueSquads = book.squads;
  const ok = TEAM_IDS.filter((t) => !teamShort(t));
  const rank = makePreview(ok);
  return Object.fromEntries(TEAM_IDS.map((t) => { const i = rank.findIndex((r) => r.id === t); return [t, i < 0 ? -1 : 1 - (2 * i) / (TEAM_IDS.length - 1)]; }));
}
// 협상이 끝났을 때: 남은 선수는 원래 팀이 CPU 이고 돈이 있으면 싸게 붙잡고, 아니면 이번 시즌은 못 뛰어요
function endFA() {
  const m = book.market;
  for (const x of m.list) {
    if (x.deal) continue;
    const room = roomOf(x.from), s = x.from !== m.my && !x.free && room.spots > 0 && gainOf(x.from, x.id).short
      && splitPay(Math.max(CONTRACT_RULES.MIN_PAY, to100(x.ask * 0.6)), room);
    if (s) { signFA(x, x.from, s); continue; }
    if (x.missed) { // 두 해 연속 계약을 못 하면 프로를 떠나요 (다음 해에 실업팀에 들어갈 수 있어요)
      ensureAma().wait.push(x.id);
      addNews('leave', { id: x.id, from: x.from });
      continue;
    }
    const c = { id: x.id, num: x.num, k: 'D', pay: x.ask, opt: 0, need: 0, last: x.last };
    book.out.push({ c, from: x.from });
    addNews('out', { id: x.id, from: x.from });
  }
  // 보상할 것 모으기
  for (const x of m.list) {
    if (!x.deal || x.deal.team === x.from || x.free) continue;
    m.comps.push({ id: x.id, from: x.from, to: x.deal.team, last: x.last, grade: x.grade, pick: null, done: false });
  }
  for (const k of m.comps) if (k.grade !== 'A') payComp(k);
  // CPU 팀이 A등급 선수를 데려왔으면 바로 보호선수를 묶어요. 우리가 데려왔으면 우리가 골라요 (처음에는 좋은 선수 순)
  m.protect = {};
  for (const k of m.comps) if (!k.done && !m.protect[k.to]) m.protect[k.to] = bestToProtect(k.to);
}
const compsLeft = () => book.market.my && book.market.comps.some((k) => !k.done && (k.from === book.market.my || k.to === book.market.my));
const bestToProtect = (team) => domestic(team).sort((a, b) => priceOf(b.id) - priceOf(a.id)).slice(0, CONTRACT_RULES.PROTECT).map((c) => c.id);
// 보상선수로 데려올 수 있는 선수들 (받는 팀의 샐러리캡과 정원에 들어가야 해요)
function compChoices(k) {
  const m = book.market, taken = m.comps.filter((o) => o !== k && !o.done).map((o) => o.pick), room = roomOf(k.from);
  if (room.spots <= 0) return [];
  const rookie = (c) => m.year === FIRST_SEASON && draftYear(k.to, c.num) === FIRST_SEASON; // 2026년 봄에는 아직 안 뽑힌 신인
  return domestic(k.to).filter((c) => !rookie(c) && !m.protect[k.to].includes(c.id) && !taken.includes(c.id) && c.pay <= room.pay && c.opt <= room.opt)
    .sort((a, b) => priceOf(b.id) - priceOf(a.id));
}
function payComp(k) {
  const g = CONTRACT_RULES.GRADES.find((x) => x.id === k.grade), c = k.pick && domestic(k.to).find((x) => x.id === k.pick);
  const cash = Math.round(k.last * (c ? g.player : g.cash));
  book.cash[k.from] = (book.cash[k.from] || 0) + cash;
  book.cash[k.to] = (book.cash[k.to] || 0) - cash;
  if (c) {
    book.squads[k.to] = book.squads[k.to].filter((x) => x !== c);
    joinTeam(k.from, c);
  }
  k.done = true; k.cash = cash; if (!c) k.pick = null;
  addNews('comp', { id: k.id, from: k.to, to: k.from, pick: k.pick, cash });
}
// 남은 보상 모두 끝내기. 우리가 고른 것은 그대로, CPU 는 쓸 만한 선수가 있으면 데려가고 아니면 돈으로 받아요
function finishComps() {
  const m = book.market;
  for (const k of m.comps) {
    if (k.done) continue;
    const list = compChoices(k);
    if (k.from === m.my) { if (k.pick && !list.some((c) => c.id === k.pick)) k.pick = null; } else {
      const best = list.map((c) => ({ c, g: gainOf(k.from, c.id) })).filter(({ g }) => g.gain > -0.3 || g.short).map(({ c }) => c)[0];
      k.pick = best ? best.id : null;
    }
    payComp(k);
  }
  m.step = m.faFirst ? 'imp' : 'trade';
}

// ---------- 팀 채우기와 시즌 시작 ----------
// 선발을 채울 수 없는 포지션 (없으면 null)
function teamShort(team, squads = book.squads) {
  const n = {};
  for (const c of squadNow(team, squads)) { const pos = personOf(c.id).pos; n[pos] = (n[pos] || 0) + 1; }
  return TEAM_POS_ORDER.find((pos) => (n[pos] || 0) < CONTRACT_RULES.MIN_POS[pos])
    || (squadNow(team, squads).length < CONTRACT_RULES.MIN_TEAM ? 'any' : null);
}
// 모자란 자리 급하게 채우기: 계약 못 한 선수 → 다른 팀에서 그 포지션이 가장 많은 팀의 후보. 샐러리캡이 모자라도 최저 금액으로 와요
function fillTeam(team) {
  for (let pos = teamShort(team), guard = 0; pos && guard < 20; pos = teamShort(team), guard++) {
    const ok = (id) => pos === 'any' || personOf(id).pos === pos;
    const deal = { pay: CONTRACT_RULES.MIN_PAY, opt: 0 };
    if (roomOf(team).spots <= 0) { // 정원이 찼으면 CPU 는 가장 약한 선수를 내보내요. 우리 팀은 직접 골라서 방출해야 해요
      if (team === (book.market && book.market.my)) return false;
      makeRoom(team, 1);
    }
    const o = book.out.filter((x) => ok(x.c.id)).sort((a, b) => skillZ(b.c.id) - skillZ(a.c.id))[0];
    if (o) {
      book.out = book.out.filter((x) => x !== o);
      joinTeam(team, { id: o.c.id, num: o.c.num, k: 'D', ...deal, need: CONTRACT_RULES.FA_AGAIN });
      addNews('fill', { id: o.c.id, from: o.from, to: team });
      continue;
    }
    const spare = TEAM_IDS.filter((t) => t !== team && t !== (book.market && book.market.my)).map((t) => ({ t, l: domestic(t).filter((c) => ok(c.id)).sort((a, b) => skillZ(a.id) - skillZ(b.id)) }))
      .filter(({ t, l }) => l.length && !teamShort(t, { ...book.squads, [t]: book.squads[t].filter((c) => c !== l[0]) })).sort((a, b) => b.l.length - a.l.length)[0];
    if (!spare) return false;
    book.squads[spare.t] = book.squads[spare.t].filter((c) => c !== spare.l[0]);
    joinTeam(team, spare.l[0]);
    addNews('fill', { id: spare.l[0].id, from: spare.t, to: team });
  }
  return !teamShort(team);
}
// 이적시장을 닫고 시즌 시작 (트레이드와 드래프트까지 끝났을 때만). 우리 팀이 모자라면 안 닫고 false
function closeMarket() {
  const m = book.market;
  if (!m || !marketDone() || (m.my && teamShort(m.my))) return false;
  for (const t of TEAM_IDS) if (t !== m.my) fillTeam(t);
  if (ensureAma().year === book.year) rollAma(); // 고교·대학·실업 선수도 한 학년씩 (js/core/amaleague.js)
  makePool(); // 시즌 중 외국인 교체 후보 (js/core/foreign.js)
  book.market = null;
  saveBook();
  startSeason(m.my, m.rounds);
  syncOurSquad();
  return true;
}

// ---------- 트레이드 ----------
// 지금 우리 팀이 트레이드할 수 있는지. 안 되면 이유(글자), 되면 ''
function tradeProblem() {
  if (!book) return '아직 시즌을 시작하지 않았어요.';
  if (book.market) return book.market.step === 'trade' ? '' : book.market.step === 'draft' ? '이적시장 트레이드는 끝났어요. 시즌을 시작하면 다시 할 수 있어요.' : 'FA·외국인·아시아쿼터 계약이 모두 끝나면 할 수 있어요.';
  return seasonMoveProblem('트레이드는', lastTradeRound);
}
// 시즌 중에 선수를 옮길 수 있는지 (트레이드와 외국인 선수 교체 js/core/foreign.js 가 같이 써요). lastRound(라운드 수) = 몇 라운드까지 되는지
function seasonMoveProblem(what, lastRound) {
  if (!season) return '새 시즌을 시작하면 할 수 있어요.';
  if (!season.my) return '우리 팀을 고른 리그에서만 할 수 있어요.';
  if (leaguePending()) return '하고 있는 우리 경기가 끝나면 할 수 있어요.';
  const n = nextGame(), last = lastRound(season.rounds);
  if (season.post || !n || season.days[n.day].round > last) return `이번 시즌 ${what} 끝났어요 (${last}라운드까지).`;
  return '';
}
const lastTradeRound = (rounds) => Math.max(1, Math.floor(rounds * MARKET_RULES.TRADE_ROUNDS));
const tradeTeam = () => (book && book.market ? book.market.my : season && season.my);
// 트레이드에서 보는 가치: 좋은 선수일수록 훨씬 크게 쳐요 (후보 둘로 에이스 하나를 못 데려오게)
const tradeValue = (list) => list.reduce((s, id) => s + ((isPick(id) ? pickPrice(id) : priceOf(id)) / 1000) ** 1.4, 0);
// give = 우리가 주는 선수와 지명권, get = 받는 것. 돌려주는 값 { ok, why: 규정에 걸린 이유, mood: 상대 마음(1 이상이면 좋아요) }
function checkTrade(my, other, give, get) {
  const max = MARKET_RULES.TRADE_MAX;
  if (!give.length || !get.length) return { ok: false, why: '주는 쪽과 받는 쪽에서 하나 이상 골라 주세요.' };
  if (give.length > max || get.length > max) return { ok: false, why: `한 번에 ${max}개(선수와 지명권을 합쳐서)까지 바꿀 수 있어요.` };
  const has = (team, id) => (isPick(id) ? pickOwner(id) === team : domestic(team).some((c) => c.id === id));
  if (give.some((id) => !has(my, id)) || get.some((id) => !has(other, id))) return { ok: false, why: '외국인·아시아쿼터 선수는 트레이드할 수 없어요.' };
  const move = (team, out, from, into) => ({ ...book.squads, [team]: [...book.squads[team].filter((c) => c.gone || !out.includes(c.id)), ...book.squads[from].filter((c) => !c.gone && into.includes(c.id))] });
  const cap = capOf(book.year);
  for (const [t, out, from, into] of [[my, give, other, get], [other, get, my, give]]) {
    const next = move(t, out, from, into), p = payroll(t, next), old = payroll(t), who = teamInfo(t).name;
    if ((p.pay > cap.base && p.pay > old.pay) || (p.opt > cap.opt && p.opt > old.opt)) return { ok: false, why: `${who}의 샐러리캡(또는 옵션캡)을 넘어요.` };
    if (p.n > cap.roster && p.n > old.n) return { ok: false, why: `${who}의 국내 선수가 ${cap.roster}명을 넘어요.` };
    if (squadNow(t, next).filter((c) => isAbroad(c.id)).length > DRAFT_RULES.ABROAD.KEEP) return { ok: false, why: `재외동포 선수는 한 팀에 ${DRAFT_RULES.ABROAD.KEEP}명까지예요.` };
    const s = teamShort(t, next);
    if (s) return { ok: false, why: `${who}에 ${s === 'any' ? '선수가' : POS_LABEL[s] + ' 자리가'} 모자라게 돼요.` };
  }
  // 상대는 자기 팀에 필요한 포지션이면 조금 더 좋게 봐요
  const need = give.filter((id) => !isPick(id)).reduce((s, id) => s + Math.max(0, Math.min(1, gainOf(other, id).gain)), 0) * 0.08;
  const mood = (tradeValue(give) * (1 + need)) / (tradeValue(get) * MARKET_RULES.TRADE_GAIN);
  return { ok: mood >= 1, why: '', mood };
}
function doTrade(other, give, get) {
  const my = tradeTeam();
  if (tradeProblem() || !checkTrade(my, other, give, get).ok) return false;
  const inSeason = !book.market; // 시즌 중이면 떠난 선수의 자리를 남겨 둬요 (기록표에 이름이 나오게)
  const take = (team, ids) => {
    const out = book.squads[team].filter((c) => !c.gone && ids.includes(c.id));
    book.squads[team] = inSeason ? book.squads[team].map((c) => (out.includes(c) ? { ...c, gone: true } : c)) : book.squads[team].filter((c) => !out.includes(c));
    return out;
  };
  const a = take(my, give), b = take(other, get);
  a.forEach((c) => comeBack(other, c)); b.forEach((c) => comeBack(my, c));
  for (const id of give) if (isPick(id)) (book.picks ||= {})[id] = other;
  for (const id of get) if (isPick(id)) (book.picks ||= {})[id] = my;
  addNews('trade', { from: my, to: other, give, get });
  saveBook();
  if (inSeason) syncOurSquad();
  return true;
}

// ---------- 시즌 중 선수 등록 ----------
//  소속 팀이 없는 선수(방출된 선수)와 프로에서 뛴 적이 있는 실업팀 선수를 시즌 중에 데려와요. 3라운드가 끝날 때까지예요.
//  실제 규정: 4라운드 시작일부터 FA 협상이 끝날 때까지는 선수 등록을 못 해요 (SBS N1006572998, 2021년 조송화 선수 때).
//  프로에 처음 오는 선수(대학 선수, 프로 경험이 없는 실업 선수)는 드래프트로만 와요 (12/28 사용자 결정, 실제와 같게).
//  FA 협상에서 계약을 못 한 선수는 그 시즌에 못 뛰어서 여기에 안 나와요. CPU 팀은 아직 안 해요.
const signProblem = () => (book && book.market ? '시즌을 시작하면 할 수 있어요.' : !book ? '아직 시즌을 시작하지 않았어요.' : seasonMoveProblem('선수 등록은', lastTradeRound));
const signPay = (id) => Math.max(CONTRACT_RULES.MIN_PAY, to100(priceOf(id) * MARKET_RULES.SIGN_PAY));
// 데려올 수 있는 선수들 [{ id, from: 원래 프로 팀이나 실업팀, corp: 실업팀 선수인지, pay }] (좋은 선수부터)
function signList() {
  const banned = (id) => book.year === FIRST_SEASON && id.endsWith('.real') && CORPS_UNSIGNED_2026.includes(pname0(id));
  const corps = amaClubs('C').flatMap((c) => ensureAma().clubs[c.id].filter((x) => wasPro(x.id) && !banned(x.id)).map((x) => ({ id: x.id, from: c.id, corp: true })));
  return [...book.out.filter((o) => o.free).map((o) => ({ id: o.c.id, from: o.from, corp: false })), ...corps]
    .map((x) => ({ ...x, pay: signPay(x.id) })).sort((a, b) => skillZ(b.id) - skillZ(a.id));
}
// 등록할 수 없는 이유 (되면 '')
function checkSign(team, x) {
  const room = roomOf(team);
  if (room.spots <= 0) return '국내 선수 정원이 다 찼어요.';
  if (room.pay < x.pay) return '샐러리캡이 모자라요.';
  return x.corp && !corpCanSpare(x.from, x.id) ? '실업팀에 이 자리 선수가 모자라서 못 와요.' : '';
}
function signPlayer(id) {
  const my = tradeTeam();
  if (signProblem()) return false;
  const x = signList().find((y) => y.id === id);
  if (!x || checkSign(my, x)) return false;
  if (x.corp) leaveCorp(x.from, id);
  else book.out = book.out.filter((o) => o.c.id !== id);
  comeBack(my, { id, num: personOf(id).num, k: 'D', pay: x.pay, opt: 0, need: CONTRACT_RULES.FA_AGAIN });
  addNews('sign', { id, from: x.from, to: my, pay: x.pay });
  saveBook();
  syncOurSquad();
  return true;
}

// 우리 팀 명단이 바뀌었을 때 경기 메뉴의 우리 선수단도 새로 (능력치를 고친 선수는 그대로 둬요)
function syncOurSquad() {
  if (!season || !season.my || !inLeagueCtx() || leaguePending() || !canChangeMode()) return;
  leagueSetup = true;
  try { chooseTeam('our', season.my, game.teams.our === season.my); } finally { leagueSetup = false; }
}
if (typeof module !== 'undefined') module.exports = { MARKET_RULES };
