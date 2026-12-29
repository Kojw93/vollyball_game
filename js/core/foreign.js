// =====================================================================
//  외국인 · 아시아쿼터 파일 (계산만 해요. 화면은 js/view/market.js, 새 선수 만들기는 js/core/newcomers.js)
//  실제 규정 (2026-12-28 기사 확인: 남도일보 842222·923375, 엑스포츠 2018338, MK스포츠 12152634)
//   - 자유계약: 아시아쿼터는 2026-27, 외국인은 2027-28 시즌부터. 계약은 한 시즌씩, 샐러리캡에는 안 들어가요.
//   - 연봉 상한: 외국인 30만 달러 (2026-27 새 선수는 25만), 아시아쿼터는 한국 1년차 15만, 2년차부터 17만 달러
//   - 한국에서 1년을 뛴 아시아쿼터 선수는 원래 팀이 먼저예요. 원래 팀의 제안을 거절하면 그 시즌에는 다른 팀과 계약하지 못해요.
//   - 보유: 2026-27은 외국인 1 + 아시아쿼터 1, 2027-28부터 외국인 1 + 아시아쿼터 2명
//   - 시즌 중 교체: 외국인·아시아쿼터 각각 2번, 5라운드까지. 개막 전 교체는 세지 않아요.
//   - 외국인·아시아쿼터는 트레이드할 수 없어요 (12/28 사용자 확인).
//   - 2026-27 시즌 외국인은 자유계약이 아니라 드래프트였어요 (아래 "2026년 외국인 드래프트"). "2026-27 오프시즌부터" 시작한 리그에서만 해요.
//  순서: 이적시장에서 FA 협상과 보상이 끝나면(step 'imp') (2026년이면 외국인 드래프트를 먼저 하고) 3번 협상해요. 남은 선수는 시즌 중 교체 후보(book.pool)가 돼요.
//  임시로 정한 것: 원하는 금액, CPU 가 고르는 기준, 해외로 떠날 확률, 교체를 결정하는 기준 (IMPORT_RULES)
// =====================================================================

const IMPORT_RULES = {
  CAP: { F: [25, 30], A: [15, 17] }, // [한국 1년차, 2년차부터] 연봉 상한 (만 달러)
  F_FREE: 2027,                      // 외국인 자유계약이 시작되는 시즌 (이때부터 1년차도 30만 달러까지)
  ROUNDS: 3,
  ACCEPT: { 1: 1, 2: 0.95, 3: 0.88 }, // 협상 차수마다 원하는 금액의 몇 배부터 받아들이는지
  SWAPS: 2,          // 시즌 중 교체 횟수 (외국인, 아시아쿼터 각각)
  SWAP_ROUNDS: 5 / 6, // 6라운드면 5라운드까지. 짧은 시즌은 같은 비율로 (4라운드 → 3, 2라운드 → 1)
  LEAVE: 0.35,       // 시즌이 끝나고 해외 리그로 떠날 확률
  NEW: { F: 9, A: 14 }, // 시즌마다 새로 오고 싶어 하는 선수 수
  POOL: { F: 5, A: 7 }, // 시즌 중 교체 후보를 적어도 이만큼
  STAR: { s: 0.2, l: 0.05 }, // 해마다 외국인·아시아쿼터 새 후보 중에 스타 / 레전드가 한 명 나올 확률 (종류마다 따로, 많아야 한 명). 12/29 사용자: 재미로 넣은 거라 나중에 없앨 예정 → 둘 다 0 으로 바꾸면 더는 안 나와요
  STAY: 0.5,         // 계약을 못 한 선수가 교체 후보로 남아 있을 확률
  // 원하는 금액: [보통 선수, 실력에 따라 더하기, 최저] (만 달러)
  ASK: { F: [24, 4, 14], A: [12.5, 2.5, 6] },
  // 보통 선수의 실력 (js/core/contracts.js skillZ 로 잰 값): [가운데, 퍼진 정도]
  MID: { F: { OP: [3.65, 0.8], OH: [2.25, 0.9], MB: [1.85, 0.7] }, A: { OP: [2.8, 1], OH: [1.8, 0.9], MB: [1.3, 0.8], S: [1.55, 0.6], L: [1.15, 0.7] } },
  WEIGHT: { OP: 1, OH: 1, MB: 0.9, S: 0.7, L: 0.5 }, // CPU 가 포지션마다 외국인 선수를 얼마나 쓰고 싶어 하는지
  CPU_SWAP: 0.1,     // CPU 팀이 라운드마다 교체를 생각해 볼 확률 (5~7위 팀은 2배)
};
const KIND_NAME = { F: '외국인', A: '아시아쿼터' };
const importSlots = (k, year = book.year) => (k === 'F' ? 1 : capOf(year).asia);
const importsOf = (team, k, squads) => squadNow(team, squads).filter((c) => c.k === k);
const openSlots = (team, k) => importSlots(k) - importsOf(team, k).length;
// 연봉 상한 (yr = 한국에서 몇 번째 시즌인지)
const usdCap = (k, yr, year = book.year) => (k === 'F' && year >= IMPORT_RULES.F_FREE ? IMPORT_RULES.CAP.F[1] : IMPORT_RULES.CAP[k][yr > 1 ? 1 : 0]);
// 외국인을 드래프트로 뽑던 마지막 해(2026)인지: 연봉이 정해져 있어요 (한국 1년차 25만, 2년차부터 30만)
const fixedPay = (k, year = book.year) => k === 'F' && year < IMPORT_RULES.F_FREE;
function usdAsk(id, k, yr) {
  if (fixedPay(k)) return usdCap(k, yr);
  const [mid, sd] = IMPORT_RULES.MID[k][personOf(id).pos] || [1.5, 1], [base, step, min] = IMPORT_RULES.ASK[k];
  return Math.max(min, Math.min(usdCap(k, yr), Math.round(base + step * ((skillZ(id) - mid) / sd))));
}
// 지금 리그에 있는 이름과 안 겹치는 새 선수 n명 (backup = 시즌 중 대체 선수, also = 이름을 더 피할 선수들)
function newImports(k, n, backup = false, also = []) {
  const r = backup ? 1 : Math.random(), S = IMPORT_RULES.STAR, star = r < S.l ? 'l' : r < S.l + S.s ? 's' : ''; // 이번에 나올 스타·레전드
  const names = new Set([...TEAM_IDS.flatMap((t) => book.squads[t]).map((c) => c.id), ...(book.pool || []).map((x) => x.id),
    ...also].map(pname0));
  const out = [];
  for (let guard = 0; out.length < n && guard < 300; guard++) {
    const id = `new:${k}${backup ? 'b' : out.length ? '' : star}${book.year % 100}-${book.made[k]++}-${book.seed}`;
    if (names.has(pname0(id))) continue;
    names.add(pname0(id));
    out.push(id);
  }
  return out;
}
// 이 팀에 얼마나 도움이 되는지: 같은 포지션 주전 중 가장 약한 선수보다 얼마나 좋은지. without = 내보낼 선수, extra = 같이 데려올 선수
function importGain(team, id, { without = null, extra = [] } = {}) {
  const pos = personOf(id).pos, k = MARKET_RULES.NEED[pos];
  const z = [...squadNow(team).map((c) => c.id), ...extra].filter((x) => x !== id && x !== without && personOf(x).pos === pos).map((x) => skillZ(x)).sort((a, b) => b - a);
  return (skillZ(id) - (z.length >= k ? z[k - 1] : -2)) * IMPORT_RULES.WEIGHT[pos];
}

// ---------- 시즌 사이: 자유계약 협상 (book.market.imp) ----------
//  한 줄 = { id, num, k, from: 지난 시즌 팀(새 선수는 null), yr: 다음 시즌이 한국 몇 번째 시즌인지, ask, offer: 우리 제안,
//    fixed: 협상하지 않고 드래프트로 뽑는 선수인지(2026년 외국인, 연봉이 정해져 있어요), lock: 이 팀만 협상할 수 있어요, held: 원래 팀 제안을 거절했는지, bids, deal: { team, usd } }  금액은 만 달러
function openImports() {
  const m = book.market, list = m.full ? takeImports26() : [];
  for (const t of TEAM_IDS) {
    for (const c of squadNow(t)) {
      if (c.k === 'D') continue;
      if (Math.random() < IMPORT_RULES.LEAVE) { addNews('left', { id: c.id, from: t }); continue; }
      const yr = (c.yr || 1) + 1;
      list.push({ id: c.id, num: c.num, k: c.k, from: t, yr, lock: c.k === 'A' && yr === 2 ? t : null });
    }
    book.squads[t] = squadNow(t).filter((c) => c.k === 'D');
  }
  for (const k of ['F', 'A']) for (const id of newImports(k, (m.full ? OFF26 : IMPORT_RULES).NEW[k], false, list.map((x) => x.id))) list.push({ id, num: personOf(id).num, k, from: null, yr: 1, lock: null });
  m.imp = list.map((x) => ({ ...x, fixed: fixedPay(x.k), ask: usdAsk(x.id, x.k, x.yr), offer: 0, held: false, bids: 0, deal: null })).sort((a, b) => b.ask - a.ask || (a.fixed && b.fixed ? skillZ(b.id) - skillZ(a.id) : 0));
  m.step = 'imp';
  m.impRound = 1;
  if (fixedPay('F')) startForeign();
}
// 숨은 재미 (12/28 사용자 결정): "2026-27 오프시즌부터" 시작한 첫 이적시장에서, 실제로 그 선수와 계약한 팀이 제안하면 금액과 상관없이 그 팀으로 가요
//  예: SOOP 이 이즈쉬에에게 제안하면 늘 SOOP. 선수 고유 이름의 앞부분이 실제 2026-27 팀이에요. 화면에는 알려 주지 않아요
//  자스티스는 지난 시즌 팀(현대건설)이 먼저 협상하고, 거기서 계약을 못 했을 때부터 실제 팀(흥국생명)이 우선이에요 (importRound)
const isRealMove = (x, team) => !!book.market.full && x.id.split(':')[0] === team;
// 스타·레전드는 자유계약에서 약한 팀부터 좋아해요 (12/29 사용자 결정). 국내 FA 와 보상이 끝났을 때의 국내 선수만으로 전력을 매겨요 → [가장 약한 팀, …, 가장 센 팀]
function weakOrder() {
  const old = leagueSquads;
  leagueSquads = Object.fromEntries(TEAM_IDS.map((t) => [t, domestic(t)]));
  try { return makePreview(TEAM_IDS).map((r) => r.id).reverse(); } finally { leagueSquads = old; }
}
const canBid = (x, team) => !x.deal && !x.fixed && (!x.lock || x.lock === team);
// 우리 제안 바꾸기. 안 되면 이유를 돌려줘요
function setImportOffer(id, usd) {
  const m = book.market, x = m.imp.find((y) => y.id === id);
  if (m.step !== 'imp' || !x || !canBid(x, m.my)) return '지금은 제안할 수 없는 선수예요.';
  const others = m.imp.filter((y) => y !== x && y.k === x.k && y.offer && !y.deal).length;
  if (usd > 0 && others >= openSlots(m.my, x.k)) return `${KIND_NAME[x.k]} 자리가 ${openSlots(m.my, x.k)}개 남아서 한 번에 그만큼만 제안할 수 있어요.`;
  x.offer = usd <= 0 ? 0 : Math.max(IMPORT_RULES.ASK[x.k][2], Math.min(usdCap(x.k, x.yr), Math.round(usd)));
  saveBook();
  return '';
}
// CPU 팀이 이번 차수에 부를 선수들: 빈자리만큼, 가장 도움이 되는 선수부터
function cpuImportPicks(team, list) {
  const left = { F: openSlots(team, 'F'), A: openSlots(team, 'A') }, extra = [];
  const taste = new Map(list.map((x) => [x, Math.random() * 1.2 + (x.from === team ? 0.4 : 0)])); // 팀마다 보는 눈이 달라요
  const out = [];
  while (left.F + left.A > 0) {
    const best = list.filter((x) => left[x.k] > 0 && !out.includes(x) && canBid(x, team))
      .map((x) => ({ x, v: importGain(team, x.id, { extra }) + taste.get(x) })).sort((a, b) => b.v - a.v)[0];
    if (!best) break;
    out.push(best.x); extra.push(best.x.id); left[best.x.k]--;
  }
  return out;
}
// no = 2026년 외국인 드래프트에서 몇 순위로 뽑혔는지
function signImport(x, team, usd, no) {
  x.deal = { team, usd };
  joinTeam(team, { id: x.id, num: x.num, k: x.k, usd, yr: x.yr });
  addNews(x.from === team && !no ? 'impstay' : 'imp', { id: x.id, from: x.from, to: team, usd, ...(no ? { no } : {}) });
}

// ---------- 2026년 외국인 드래프트 (book.market.fd) ----------
//  실제 순서 (세계일보 20250509516421, 스타뉴스 2026051110125373478): 재계약할 팀이 먼저 알리고 → 일곱 팀이 모두 구슬 추첨을 하고 → 그 순서대로 한 팀씩 뽑아요.
//    재계약한 팀도 추첨에 들어가고, 그 팀 차례에는 재계약한 선수를 뽑은 것으로 쳐요 (2025년 1순위 IBK기업은행 = 빅토리아 재계약).
//  { step: 'keep' 재계약 정하기 → 'order' 추첨이 끝남 → 'pick' 지명 중 → 'done', ranks: 지난 시즌 순위, order: 추첨 순서, picks: [{ team, id | null 건너뜀, keep: 재계약 }] }
function startForeign() {
  const m = book.market, own = m.my && ownForeign(m.my);
  m.fd = { step: 'keep', ranks: [], order: [], picks: [] };
  if (own) own.offer = own.ask; // 처음에는 재계약으로 골라 둬요 (js/view/market.js 에서 바꿀 수 있어요)
}
const foreignOn = (m = book.market) => !!(m.fd && m.fd.step !== 'done');
const foreignLeft = () => book.market.imp.filter((x) => x.fixed && !x.deal);
const ownForeign = (team) => foreignLeft().find((x) => x.from === team); // 재계약할 수 있는 선수
const foreignTurn = () => { const d = book.market.fd; return d && d.step === 'pick' ? d.order[d.picks.length] : null; };
// CPU 가 보는 순서 (가장 데려오고 싶은 선수부터). 팀마다 보는 눈이 조금씩 달라요
const foreignTaste = (team) => foreignLeft().map((x) => ({ x, v: importGain(team, x.id) + Math.random() * 1.2 + (x.from === team ? 0.4 : 0) })).sort((a, b) => b.v - a.v).map(({ x }) => x);
// 우리 팀이 재계약할지 고르기
function setForeignKeep(on) {
  const m = book.market, x = m.fd && m.fd.step === 'keep' && m.my && ownForeign(m.my);
  if (!x) return false;
  x.offer = on ? x.ask : 0;
  saveBook();
  return true;
}
// 재계약 발표와 구슬 추첨
function drawForeign() {
  const m = book.market, d = m.fd;
  const keep = TEAM_IDS.map((t) => ({ t, x: ownForeign(t) })).filter(({ t, x }) => x && (t === m.my ? x.offer : foreignTaste(t).indexOf(x) < OFF26.KEEP_TOP));
  for (const { t, x } of keep) signImport(x, t, x.ask);
  for (const x of m.imp) if (x.fixed) x.offer = 0;
  d.ranks = finalRanks();
  d.order = drawOrder(d.ranks, OFF26.BALLS);
  d.step = 'order';
}
// 지금 차례 팀이 뽑기 (id 가 null 이면 건너뛰기)
function takeForeign(id) {
  const m = book.market, d = m.fd, team = foreignTurn(), own = importsOf(team, 'F')[0];
  if (own) d.picks.push({ team, id: own.id, keep: true });
  else {
    const x = id && foreignLeft().find((y) => y.id === id);
    if (id && !x) return false;
    if (x) signImport(x, team, x.ask, d.picks.length + 1);
    d.picks.push({ team, id: id || null });
  }
  if (d.picks.length >= d.order.length) d.step = 'done';
  return true;
}
// 우리가 고를 차례가 올 때까지 (또는 끝까지) CPU 가 뽑아요
function runForeign() {
  const m = book.market;
  while (foreignTurn() && (foreignTurn() !== m.my || importsOf(m.my, 'F').length)) takeForeign((foreignTaste(foreignTurn())[0] || { id: null }).id);
}
function ourForeign(id) {
  if (book.market.step !== 'imp' || !foreignTurn() || foreignTurn() !== book.market.my || !takeForeign(id)) return false;
  runForeign();
  saveBook();
  return true;
}
// "다음" 단추: 재계약 발표와 추첨 → 지명 시작. 우리 차례면 선수를 골라야 넘어가요
function nextForeign() {
  const d = book.market.fd;
  if (d.step === 'keep') drawForeign();
  else if (d.step === 'order') { d.step = 'pick'; runForeign(); }
  else return false;
  return true;
}
// 예전 저장: 순서 없이 한꺼번에 신청하던 때(12/28)의 협상 중이면, 외국인만 드래프트 처음으로 되돌려요 (아시아쿼터 계약은 그대로)
function fixOldForeign() {
  const m = book && book.market;
  if (!m || m.step !== 'imp' || m.fd || !fixedPay('F')) return;
  const ids = new Set(m.imp.filter((x) => x.fixed).map((x) => x.id));
  for (const t of TEAM_IDS) book.squads[t] = book.squads[t].filter((c) => !ids.has(c.id));
  for (const x of m.imp) if (x.fixed) Object.assign(x, { deal: null, offer: 0, bids: 0, held: false, lock: null });
  book.log = book.log.filter((n) => !(n.year === book.year && ids.has(n.id)));
  delete m.fOrder;
  startForeign();
  saveBook();
}
fixOldForeign();
// 예전 저장: 외국인부터 하던 순서로 막 연 첫 이적시장(아직 재계약도 안 정함)이면 FA 협상부터 하도록 바꿔요
function fixOldOrder() {
  const m = book && book.market;
  if (!m || m.faFirst || m.step !== 'imp' || !m.fd || m.fd.step !== 'keep' || m.imp.some((x) => x.deal)) return;
  startWithFA();
  saveBook();
}
fixOldOrder();

// ---------- 협상 한 차수 ----------
function importRound() {
  const m = book.market;
  m.weak ||= weakOrder(); // 이 규칙이 생기기 전에 연 이적시장
  const bids = new Map(m.imp.map((x) => [x, []]));
  for (const t of TEAM_IDS) {
    if (t === m.my) { for (const x of m.imp) if (x.offer && canBid(x, t)) bids.get(x).push({ t, usd: x.offer }); continue; }
    for (const x of cpuImportPicks(t, m.imp)) bids.get(x).push({ t, usd: Math.min(usdCap(x.k, x.yr), Math.round(x.ask * (0.96 + 0.04 * m.impRound + Math.random() * 0.12))) });
  }
  for (const x of m.imp) {
    if (x.deal) continue;
    const R = MARKET_RULES, list = bids.get(x);
    // 국내 선수와 다르게 팀 전력은 안 봐요. 연봉 상한 때문에 제안이 같아지면 강한 팀만 좋은 선수를 데려가서요 (12/28 사용자 결정)
    for (const b of list) b.v = b.usd * (b.t === x.from ? R.HOME : 1) * (1 + R.NOISE * (Math.random() * 2 - 1));
    list.sort((a, b) => b.v - a.v);
    if (starOf(x.id)) list.sort((a, b) => m.weak.indexOf(a.t) - m.weak.indexOf(b.t)); // 원하는 연봉만 맞으면 약한 팀부터
    x.bids = list.length;
    const ok = list.find((b) => isRealMove(x, b.t) && openSlots(b.t, x.k) > 0)
      || list.find((b) => b.usd >= x.ask * IMPORT_RULES.ACCEPT[m.impRound] && openSlots(b.t, x.k) > 0);
    if (ok) signImport(x, ok.t, ok.usd);
    else if (x.lock && list.length && !m.full) x.held = true; // 첫 이적시장의 자스티스는 제안을 거절해도 다른 팀과 협상해요 (실제로 흥국생명으로 갔어요)
    else if (x.lock && !x.held) x.lock = null; // 원래 팀이 안 불렀으면 다음 차수부터 다른 팀과도 협상해요
    x.offer = 0;
  }
  if (m.impRound < IMPORT_RULES.ROUNDS) m.impRound++;
  else endImports();
}
// 협상 끝: CPU 팀의 빈자리는 남은 선수로 채우고, 나머지는 교체 후보로. 그다음은 트레이드예요 (예전 순서로 하던 저장이면 FA 협상)
function endImports() {
  const m = book.market, power = makePreviewSafe();
  for (const t of TEAM_IDS.filter((x) => x !== m.my).sort((a, b) => power[a] - power[b])) {
    for (const x of cpuImportPicks(t, m.imp)) signImport(x, t, x.ask);
  }
  for (const x of m.imp) if (!x.deal && x.held) addNews('left', { id: x.id, from: x.from });
  book.pool = m.imp.filter((x) => !x.deal && !x.held).map(({ id, k, ask, yr }) => ({ id, k, ask, yr }));
  if (m.faFirst) m.step = 'trade';
  else openFA();
}

// ---------- 교체 ----------
// 시즌을 시작할 때 교체 후보 정하기: 계약을 못 한 선수 일부 + 대체 선수
function makePool() {
  const kept = (book.pool || []).filter(() => Math.random() < IMPORT_RULES.STAY);
  book.pool = kept;
  for (const k of ['F', 'A']) {
    const enough = () => book.pool.filter((x) => x.k === k).length >= IMPORT_RULES.POOL[k] && book.pool.some((x) => x.k === k && personOf(x.id).pos === 'OP');
    for (let guard = 0; !enough() && guard < 30; guard++) {
      for (const id of newImports(k, 1, true)) book.pool.push({ id, k, ask: usdAsk(id, k, 1), yr: 1 });
    }
  }
  book.swaps = {};
  book.swapRound = 1;
}
const lastSwapRound = (rounds) => Math.max(1, Math.floor(rounds * IMPORT_RULES.SWAP_ROUNDS));
// 지금 우리 팀이 외국인 선수를 바꿀 수 있는지. 안 되면 이유(글자), 되면 ''
function swapProblem() {
  if (!book) return '아직 시즌을 시작하지 않았어요.';
  if (book.market) return ['trade', 'draft'].includes(book.market.step) ? '' : '외국인·FA 협상과 보상이 끝나면 할 수 있어요.';
  return seasonMoveProblem('외국인 선수 교체는', lastSwapRound);
}
// 남은 교체 횟수 (개막 전에는 세지 않아요)
const swapsLeft = (team, k) => (book.market ? Infinity : IMPORT_RULES.SWAPS - (((book.swaps || {})[team] || {})[k] || 0));
// 바꿀 수 없는 이유 (되면 ''). outId 가 없으면 빈자리에 데려와요
function checkSwap(team, k, outId, inId) {
  const x = (book.pool || []).find((y) => y.id === inId && y.k === k);
  if (!x) return '데려올 수 없는 선수예요.';
  if (outId ? !importsOf(team, k).some((c) => c.id === outId) : openSlots(team, k) <= 0) return '내보낼 선수를 골라 주세요.';
  if (swapsLeft(team, k) <= 0) return `이번 시즌 ${KIND_NAME[k]} 교체 ${IMPORT_RULES.SWAPS}번을 다 썼어요.`;
  if (!book.market) {
    const s = teamShort(team, { ...book.squads, [team]: [...book.squads[team].filter((c) => c.id !== outId), { id: inId, k }] });
    if (s) return s === 'any' ? '선수가 모자라게 돼요.' : `${POS_LABEL[s]} 자리가 모자라게 돼요.`;
  }
  return '';
}
function doSwap(team, k, outId, inId) {
  if (checkSwap(team, k, outId, inId)) return false;
  const x = book.pool.find((y) => y.id === inId), out = outId && importsOf(team, k).find((c) => c.id === outId);
  book.pool = book.pool.filter((y) => y !== x);
  if (out && book.market) { // 개막 전: 내보낸 선수도 다시 후보로
    book.squads[team] = book.squads[team].filter((c) => c !== out);
    book.pool.push({ id: out.id, k, ask: out.usd, yr: out.yr });
  } else if (out) book.squads[team] = book.squads[team].map((c) => (c === out ? { ...c, gone: true } : c)); // 시즌 중: 기록표에 이름이 남게
  if (!book.market) {
    const used = (book.swaps ||= {})[team] ||= {};
    used[k] = (used[k] || 0) + 1;
  }
  joinTeam(team, { id: x.id, num: personOf(x.id).num, k, usd: x.ask, yr: x.yr });
  addNews('swap', { id: x.id, from: team, to: team, out: outId || null, usd: x.ask });
  saveBook();
  if (!book.market && season && team === season.my) syncOurSquad();
  return true;
}
// 라운드가 바뀔 때마다 CPU 팀도 교체를 생각해 봐요 (js/core/league.js 가 경기 결과를 넣은 뒤에 불러요)
function cpuSwaps() {
  if (!book || !season || book.market || season.post || !book.pool) return;
  const n = nextGame();
  if (!n) return;
  const round = season.days[n.day].round;
  if (round <= (book.swapRound || 1)) return;
  book.swapRound = round;
  if (round <= lastSwapRound(season.rounds)) {
    for (const r of standings(season)) {
      const t = r.id;
      if (t === season.my || Math.random() >= IMPORT_RULES.CPU_SWAP * (r.rank >= 5 ? 2 : 1)) continue;
      const out = ['F', 'A'].filter((k) => swapsLeft(t, k) > 0).flatMap((k) => importsOf(t, k)).map((c) => ({ c, v: importGain(t, c.id) })).sort((a, b) => a.v - b.v)[0];
      if (!out) continue;
      const best = book.pool.filter((x) => x.k === out.c.k && !checkSwap(t, x.k, out.c.id, x.id))
        .map((x) => ({ x, v: importGain(t, x.id, { without: out.c.id }) + Math.random() * 0.8 })).sort((a, b) => b.v - a.v)[0];
      if (best && best.v > out.v + 0.3) doSwap(t, out.c.k, out.c.id, best.x.id);
    }
  }
  saveBook();
}
if (typeof module !== 'undefined') module.exports = { IMPORT_RULES };
