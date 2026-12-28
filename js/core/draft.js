// =====================================================================
//  신인 드래프트 파일 (계산만 해요. 화면은 js/view/draft.js)
//  실제 규정 (2026-12-28 기사 확인: 마이데일리 2026102811272345482, 머니투데이 2026090815460499854, 남도일보 842222, 나무위키 KOVO 신인선수 드래프트)
//   - 순서 추첨: 지난 시즌 최종 순위의 역순으로 구슬 100개 (7위 35, 6위 30, 5위 20, 4위 8, 3위 4, 2위 2, 1위 1개)
//   - 2라운드는 1라운드의 반대 순서. 4라운드까지 하고, 그다음에 수련선수를 뽑아요. 뽑을 선수가 없으면 건너뛸 수 있어요.
//   - 고3과 졸업한 선수(대학·실업)가 신청하고, 안 뽑힌 선수는 다음에 또 신청할 수 있어요.
//   - 연봉: 1라운드 4,500만~5,500만, 2라운드 3,500만~4,500만, 3라운드 3,500만, 4라운드 3,000만, 수련선수 2,300만원
//   - 지명권도 트레이드할 수 있어요.
//   - 재외동포(한국계 해외 선수)도 2026-27 드래프트부터 신청할 수 있고, 뽑히면 국내 선수로 쳐요. 한 팀이 한 시즌에 1명까지 뽑고 2명까지 보유해요.
//   - 실제 드래프트는 10월 말, 시즌 바로 전이에요. 2026년 드래프트는 "2026-27 오프시즌부터" 시작한 리그에서만 해요 (js/core/offseason26.js). 아니면 2027-28 시즌부터예요.
//  임시로 정한 것: 라운드 안에서 연봉이 순번대로 줄어드는 것, 3·4라운드와 수련선수의 순서(계속 번갈아 반대로), CPU 가 고르는 기준,
//    신인도 FA 까지 6시즌, 수련선수도 다른 선수처럼 경기에 나오고 정원·샐러리캡에 들어가는 것 (실제 규정을 못 찾았어요)
//    재외동포 신청자 수(해마다 0~2명)와 능력치
//  안 만든 것: 학교 지원금
// =====================================================================

const DRAFT_RULES = {
  FIRST: 2027,
  BALLS: [1, 2, 4, 8, 20, 30, 35], // 지난 시즌 1위 ~ 7위
  ROUNDS: 5,                       // 4라운드 + 수련선수(5)
  PAY: [[5500, 4500], [4500, 3500], [3500, 3500], [3000, 3000], [2300, 2300]], // 라운드마다 [첫 순번, 마지막 순번] 연봉 (만원)
  COLLEGE: 6, CORP: 1,             // 고3 말고 신청하는 대학·실업 선수 수 (2026년: 대학 6명, 2025년: 실업 1명)
  ABROAD: { MAX: 2, KEEP: 2, PICK: 1 }, // 재외동포: 해마다 신청하는 가장 많은 수, 한 팀 보유 한도, 한 시즌에 뽑을 수 있는 수
  SCOUT: 0.3,                      // 스카우트 평가가 실제 실력과 어긋나는 정도
  // CPU 가 라운드마다 뽑는 기준 (스카우트 평가가 이보다 좋아야 해요)와, 뽑을 마음이 있을 확률
  CPU: [[-9, 1], [-1.35, 0.92], [-1.1, 0.4], [-1, 0.2], [-1.5, 0.35]],
  OLDER: { H: 0, U: 0.6, C: 0.8, K: 0 },  // CPU 는 비슷하면 더 어린 고3을 골라요
  PICK_PRICE: { 1: [9200, 8400, 7600, 6800, 6200, 5700, 5200], 2: [4300, 4200, 4100, 4000, 3900, 3800, 3700] }, // 트레이드에서 보는 지명권 가치 (만원, 순위가 낮은 팀 것부터)
};
const roundName = (r) => (r > 4 ? '수련선수' : `${r}라운드`);
// 스카우트 평가: 실제 실력에 조금 어긋남을 더한 값. 모든 팀이 같이 봐요
const scoutOf = (id) => skillZ(id) + (isAmateur(id) || isRookie26(id) ? gauss(textRandom('scout' + id)) * DRAFT_RULES.SCOUT : 0);

// ---------- 지명권 ('pk:1.hk' = 흥국생명의 1라운드 지명권) ----------
const isPick = (id) => id.startsWith('pk:');
const pickInfo = (id) => { const [round, team] = id.slice(3).split('.'); return { round: Number(round), team }; };
const pickOwner = (id) => (book.picks && book.picks[id]) || pickInfo(id).team; // book.picks = 다음 드래프트에서 주인이 바뀐 지명권만
const picksOf = (team) => [1, 2].flatMap((r) => TEAM_IDS.map((t) => `pk:${r}.${t}`)).filter((id) => pickOwner(id) === team);
// 이 해의 이적시장에 드래프트가 있는지
const draftThisYear = () => !!(book.market && (book.market.year >= DRAFT_RULES.FIRST || book.market.full));
// 지금 트레이드하는 지명권이 몇 년 드래프트 것인지
const nextDraftYear = () => (draftThisYear() && !(book.market.draft && book.market.draft.done) ? book.market.year : book.year + 1);
// 지난 시즌 최종 순위 (팀 id, 1위부터): 우승, 준우승, 그다음은 정규리그 순위. 첫 시즌이면 실제 2025-26 순위
function finalRanks() {
  const s = leagueHistory[leagueHistory.length - 1];
  if (!s && book.year === FIRST_SEASON) return [...OFF26.RANKS];
  if (!s || !s.post || !s.post.champion) { const p = makePreviewSafe(); return [...TEAM_IDS].sort((a, b) => p[b] - p[a]); }
  const f = postSeries(s, 'final'), top = [f.winner, f.winner === f.a ? f.b : f.a];
  return [...top, ...standings(s).map((r) => r.id).filter((t) => !top.includes(t))];
}
function pickPrice(id) {
  const { round, team } = pickInfo(id);
  const now = season && gamesPlayed(season) ? standings(season).map((r) => r.id) : finalRanks();
  return DRAFT_RULES.PICK_PRICE[round][TEAM_IDS.length - 1 - now.indexOf(team)];
}

// ---------- 드래프트 열기 ----------
// 재외동포 선수들: 올해 신청한 사람 (해마다 0~2명, 이름 순서 번호는 js/core/amaleague.js amaNoBase)
function abroadPool(year) {
  if (year === FIRST_SEASON) return Object.keys(OFF26.ROOKIES).filter(isAbroad); // 2026년에는 실제로 신청한 선수
  const n = Math.floor(textRandom(`abroad${year}${book.seed}`)() * (DRAFT_RULES.ABROAD.MAX + 1));
  return Array.from({ length: n }, (_, i) => amateurId('overseas', year, AMA_RULES.EXTRA_POS[Math.floor(textRandom(`abroad${i}${year}${book.seed}`)() * AMA_RULES.EXTRA_POS.length)], amaNoBase(year) + 79 - i, book.seed));
}
const isAbroad = (id) => homeClub(id) === 'overseas';
// 재외동포 선수를 더 데려올 수 없는지 (한 팀에 2명까지)
const abroadFull = (team, id) => isAbroad(id) && squadNow(team).filter((c) => c.id !== id && isAbroad(c.id)).length >= DRAFT_RULES.ABROAD.KEEP;
// 신청한 선수들 (스카우트 평가가 좋은 순서)
function draftPool() {
  const a = ensureAma(), byScout = (x, y) => scoutOf(y) - scoutOf(x);
  const from = (lv, n) => amaClubs(lv).flatMap((c) => a.clubs[c.id]).map((x) => x.id).filter((id) => !wasPro(id)).sort(byScout).slice(0, n); // 프로에서 뛰었던 선수는 신청 못 해요
  return [...Object.values(highCohort(a.year - 2, book.seed)).flat(), ...from('U', DRAFT_RULES.COLLEGE), ...from('C', DRAFT_RULES.CORP), ...abroadPool(a.year)].sort(byScout);
}
// 구슬 추첨: 지난 시즌 순위(ranks)가 낮을수록 구슬이 많아요. 돌려주는 값 = 뽑는 순서. count = 1위부터 7위까지 구슬 수
function drawOrder(ranks, count = DRAFT_RULES.BALLS) {
  const balls = Object.fromEntries(ranks.map((t, i) => [t, count[i]])), order = [];
  while (order.length < ranks.length) {
    const left = ranks.filter((t) => !order.includes(t));
    let x = Math.random() * left.reduce((s, t) => s + balls[t], 0);
    order.push(left.find((t) => (x -= balls[t]) < 0) || left[left.length - 1]);
  }
  return order;
}
//  market.draft = { ranks: 지난 시즌 순위, order: 추첨으로 나온 1라운드 순서, list: 신청한 선수, seq: [{ r, no 라운드 안의 순번, from 원래 주인, team, id 뽑은 선수 | null 건너뜀 }], at: 지금 차례, on: 지명을 시작했는지, done }
function openDraft() {
  const m = book.market, ranks = finalRanks(), order = drawOrder(ranks);
  const seq = [];
  for (let r = 1; r <= DRAFT_RULES.ROUNDS; r++) {
    (r % 2 ? order : [...order].reverse()).forEach((t, i) => seq.push({ r, no: i + 1, from: t, team: r <= 2 ? pickOwner(`pk:${r}.${t}`) : t }));
  }
  for (const t of TEAM_IDS) if (t !== m.my) makeRoom(t, seq.filter((s) => s.team === t && s.r <= 2).length + (Math.random() < 0.4 ? 1 : 0));
  m.draft = { ranks, order, list: draftPool(), seq, at: 0, on: false, done: false };
  m.step = 'draft';
}
const rookiePay = (s) => { const [a, b] = DRAFT_RULES.PAY[s.r - 1]; return to100(a + ((b - a) * (s.no - 1)) / (TEAM_IDS.length - 1)); };
const draftTurn = () => { const d = book.market && book.market.draft; return d && !d.done ? d.seq[d.at] : null; };
const draftLeft = () => { const d = book.market.draft, gone = new Set(d.seq.map((s) => s.id)); return d.list.filter((id) => !gone.has(id)); };
// 지금 차례에 이 팀이 뽑을 수 없는 이유 (되면 '')
function pickProblem(s) {
  const room = roomOf(s.team);
  if (room.spots <= 0) return '국내 선수 정원이 다 찼어요.';
  if (room.pay < rookiePay(s)) return '샐러리캡이 모자라요.';
  return '';
}
// 이 재외동포 선수를 뽑을 수 없는 이유 (되면 '')
function abroadProblem(team, id) {
  if (!isAbroad(id)) return '';
  if (book.market.draft.seq.filter((s) => s.team === team && s.id && isAbroad(s.id)).length >= DRAFT_RULES.ABROAD.PICK) return '재외동포 선수는 한 시즌에 1명만 뽑을 수 있어요.';
  return abroadFull(team, id) ? '재외동포 선수는 한 팀에 2명까지예요.' : '';
}
// 한 명 뽑기 (id 가 null 이면 건너뛰기)
function takePick(id) {
  const d = book.market.draft, s = d.seq[d.at];
  if (id && (pickProblem(s) || abroadProblem(s.team, id) || !draftLeft().includes(id))) return false;
  s.id = id;
  if (id) {
    const club = clubOf(id);
    joinTeam(s.team, { id, num: personOf(id).num, k: 'D', pay: rookiePay(s), opt: 0, need: CONTRACT_RULES.FA_FIRST, dy: book.year });
    ensureAma().drafted[id] = { team: s.team, round: s.r, no: s.no };
    addNews('draft', { id, from: club, to: s.team, round: s.r, no: s.no });
  }
  d.at++;
  if (d.at >= d.seq.length) endDraft();
  return true;
}
// 지금 있는 아마추어 팀 (재외동포는 'overseas')
const clubOf = (id) => { const at = amaPlace(amaNow(), id); return at ? at.club : homeClub(id); };
// CPU 가 고르기: 스카우트 평가 + 우리 팀에 필요한 포지션인지
function cpuPick(s) {
  if (pickProblem(s)) return null;
  const [least, will] = DRAFT_RULES.CPU[s.r - 1], mine = book.market.draft.seq.filter((x) => x.id && x.team === s.team).map((x) => personOf(x.id).pos);
  if (Math.random() > will) return null;
  const best = draftLeft().filter((id) => !abroadProblem(s.team, id)).slice(0, 25).map((id) => {
    const { gain, short } = gainOf(s.team, id), pos = personOf(id).pos;
    return { id, v: scoutOf(id) - DRAFT_RULES.OLDER[clubInfo(clubOf(id)).lv] + Math.max(0, Math.min(1, gain)) * 0.4 + (short ? 0.35 : 0) - mine.filter((p) => p === pos).length * 0.5 + (Math.random() - 0.5) * 0.4 };
  }).sort((a, b) => b.v - a.v)[0];
  return best && scoutOf(best.id) >= least ? best.id : null;
}
// 우리 차례가 올 때까지 (또는 끝까지) CPU 가 뽑아요
function runDraft() {
  const m = book.market;
  m.draft.on = true;
  while (!m.draft.done && draftTurn().team !== m.my) takePick(cpuPick(draftTurn()));
}
// 우리가 고르기. id = null 이면 이번 차례만, skipAll 이면 남은 차례를 모두 건너뛰어요
function ourPick(id, skipAll = false) {
  const m = book.market, s = draftTurn();
  if (m.step !== 'draft' || !m.draft.on || !s || s.team !== m.my || !takePick(id)) return false;
  runDraft();
  while (skipAll && !m.draft.done) { takePick(null); if (!m.draft.done) runDraft(); }
  saveBook();
  return true;
}
function endDraft() {
  book.market.draft.done = true;
  book.picks = {}; // 다음 드래프트 지명권은 다시 원래 주인에게
}

// ---------- 방출 (신인이 들어올 자리 만들기) ----------
// 이적시장에서도, 시즌 중(3라운드까지)에도 할 수 있어요. 방출한 선수는 시즌 중에 다시 등록하거나(js/core/market.js signPlayer), 다음 이적시장에서 보상 없이 어느 팀과도 계약할 수 있어요
function releaseProblem(team, id) {
  const c = domestic(team).find((x) => x.id === id), m = book.market;
  if (m ? m.step !== 'trade' && m.step !== 'draft' : seasonMoveProblem('방출은', lastTradeRound)) return '지금은 방출할 수 없어요.';
  if (!c) return '우리 팀 국내 선수가 아니에요.';
  if (!m && teamShort(team, { ...book.squads, [team]: book.squads[team].filter((x) => x !== c) })) return '선수가 모자라게 돼요.';
  return c.dy === book.year ? '이번에 뽑은 신인은 방출할 수 없어요.' : '';
}
function release(team, id) {
  const c = domestic(team).find((x) => x.id === id);
  book.squads[team] = book.market ? book.squads[team].filter((x) => x !== c) : book.squads[team].map((x) => (x === c ? { ...c, gone: true, cut: true } : x)); // 시즌 중이면 기록표에 이름이 남게
  book.out.push({ c: { ...c, last: c.last != null ? c.last : c.pay }, from: team, free: true });
  addNews('release', { id, from: team });
}
// CPU: 1·2라운드에서 뽑을 자리와 돈이 모자라면 가장 약한 선수부터 내보내요 (주전과 2년 안에 뽑은 신인은 빼요)
function makeRoom(team, n) {
  for (let guard = 0; guard < 6; guard++) {
    const room = roomOf(team);
    if (room.spots >= n && room.pay >= n * 4500) return;
    const c = domestic(team).filter((x) => !(x.dy > book.year - 2) && skillZ(x.id) < 0.3 && domestic(team).filter((y) => personOf(y.id).pos === personOf(x.id).pos).length > CONTRACT_RULES.MIN_POS[personOf(x.id).pos])
      .sort((a, b) => skillZ(a.id) - skillZ(b.id))[0];
    if (!c) return;
    release(team, c.id);
  }
}
if (typeof module !== 'undefined') module.exports = { DRAFT_RULES };
