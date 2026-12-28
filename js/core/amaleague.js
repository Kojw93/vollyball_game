// =====================================================================
//  고교 · 대학 · 실업 리그 파일 (명단 · 일정 · 순위 · 시상식 계산. 화면은 js/view/draft.js)
//  - 경기는 V-리그의 CPU 경기와 똑같은 랠리 시뮬레이션이에요 (js/sim-worker.js). 한 해에 174경기예요.
//    한꺼번에 돌리면 몇 분이 걸려서, V-리그가 진행된 만큼씩 나눠서 뒤에서 계산해요 (amaTarget).
//  - 언제 하는지: 2026-27 V-리그 동안 2027년 고교·대학·실업 리그를 해요. 그 결과를 보고 2027-28 시즌 직전에 드래프트를 해요.
//    "2026-27 오프시즌부터" 시작한 리그는 첫 이적시장 동안 2026년 것을 먼저 해요. 고3에 실제 2026년 신인들이 있어요 (js/core/offseason26.js).
//  - 한 해의 리그 하나(S.lv.H 등)는 V-리그 시즌과 같은 모양이라 순위표(standings)·선수 랭킹(rankList)을 그대로 써요.
//    다만 경기별 선수 기록은 남기지 않고 한 해 합계(stats)만 남겨요.
//  - 저장: 장부 book.ama = { year 지금 하는 해, clubs: { 대학·실업 팀: [{ id, y: 들어온 해 }] }, drafted: { 선수: { team, round, no } }, wait: 프로를 떠난 선수들 }
//      한 해 기록(amaSeasons)은 큰 저장소 "슬롯 번호/a/ama/2027" 에 따로 넣어요. 지난 해도 계속 볼 수 있어요.
//  - 해가 바뀌면(새 V-리그 시즌을 시작할 때) 안 뽑힌 고3은 대학·실업으로 가고(일부는 그만둬요), 대학 4학년은 졸업하고, 프로를 떠난 선수는 실업팀에 들어가요.
//  - 실제 고교 배구는 여러 대회(토너먼트)지만, 게임에서는 한눈에 보기 쉽게 리그로 해요. 경기 수는 임시값이에요.
// =====================================================================

const AMA_RULES = {
  ROUNDS: { H: 1, U: 2, C: 4 }, // 모든 팀과 몇 번씩 만나는지 (고교 15경기, 대학 10경기, 실업 12경기)
  SQUAD: { U: { S: 2, OH: 4, OP: 1, MB: 4, L: 2 }, C: { S: 2, OH: 4, OP: 1, MB: 3, L: 2 } }, // 대학·실업 팀 선수 수
  // 고교는 해마다 3명씩 꼭 들어오고(세 가지를 번갈아), EXTRA 확률로 한 명 더 와요. 그래서 세 학년을 합치면 늘 선발을 채울 수 있어요
  COHORT: [['S', 'OH', 'MB'], ['OH', 'L', 'MB'], ['OH', 'OP', 'MB']],
  EXTRA: 0.45, EXTRA_POS: ['OH', 'OH', 'OH', 'S', 'S', 'L', 'L', 'MB'],
  CORP_GAP: 0.3, // 실업팀은 제 평균 실력(corpLevel)보다 이만큼 아래인 선수까지 받아요
  LINEUP: { S: 1, OH: 2, OP: 1, MB: 2, L: 1 },
};
// 프로에서 뛰었던 선수인지 (실업팀이 데려온 지어낸 경력 선수도 프로 출신으로 봐요). 드래프트 신청과 실업 신인상은 못 하지만, 시즌 중에 바로 등록할 수 있어요
const wasPro = (id) => {
  if (amaSeasons.some((S) => S.drafted[id])) return true; // 드래프트에서 뽑혔던 선수
  if (isAmateur(id)) return amateurOf(id).club.lv === 'C' && !(id.endsWith('.real') && CORPS_NEVER_PRO.includes(personOf(id).name));
  return !(isRookie26(id) && amaSeasons.some((S) => S.year === FIRST_SEASON)); // 2026년 드래프트를 한 리그에서 안 뽑힌 실제 신인은 프로가 아니에요
};
// 이 선수가 처음 다니던 팀 (프로에서 시작한 선수는 undefined)
const homeClub = (id) => (isAmateur(id) ? amateurOf(id).club.id : OFF26.ROOKIES[id]);
const amaClubs = (lv) => AMATEUR.CLUBS.filter((c) => c.lv === lv);
const FIRST_AMA_YEAR = 2027;  // 게임에서 처음 하는 해
const amaNoBase = (year) => 200 + (year - FIRST_AMA_YEAR + 3) * 80; // 그해에 처음 나오는 선수들의 이름 순서 번호 (0~63 고1, 64~77 대학·실업 빈자리, 78~79 재외동포)

// ---------- 명단 ----------
// 그해에 고등학교에 들어온 선수들 { 학교: [id] }
const cohortCache = {};
function highCohort(year, seed) {
  return (cohortCache[year + seed] ||= (() => {
    const rand = textRandom(`cohort${year}${seed}`), R = AMA_RULES, out = {};
    let no = amaNoBase(year);
    amaClubs('H').forEach((c, i) => {
      const pos = [...R.COHORT[(year + i) % 3], ...(rand() < R.EXTRA ? [R.EXTRA_POS[Math.floor(rand() * R.EXTRA_POS.length)]] : [])];
      out[c.id] = pos.map((p) => amateurId(c.id, year, p, no++, seed));
      // 2026년 고3: 실제 신인이 다니던 학교면 같은 포지션의 지어낸 선수 자리에 넣어요 (없으면 한 명 더)
      if (year === FIRST_SEASON - 2) {
        for (const id of Object.keys(OFF26.ROOKIES).filter((x) => OFF26.ROOKIES[x] === c.id)) {
          const at = out[c.id].findIndex((x) => isAmateur(x) && amateurOf(x).pos === personOf(id).pos);
          if (at < 0) out[c.id].push(id); else out[c.id][at] = id;
        }
      }
    });
    return out;
  })());
}
// 실업 4팀의 실제 선수들 { 팀: [{ id, y }] }
const realCorps = () => Object.fromEntries(amaClubs('C').map((c) => [c.id, realIds(c.id).map((id) => ({ id, y: amateurOf(id).year }))]));
// 예전 저장: 실업팀이 지어낸 선수였던 리그. 아직 첫해이고 드래프트 전이면 실제 선수로 바꾸고, 그해 실업 경기만 처음부터 다시 해요 (고교·대학 결과는 그대로)
//  이미 해가 넘어간 리그는 지난 기록과 어긋나니 그대로 둬요
function useRealCorps(S) {
  const a = book.ama;
  if (a.real || amaSeasons.some((x) => x !== S && x.year < S.year) || Object.keys(a.drafted).length || (book.market && book.market.draft)) return;
  const fresh = newAmaSeason(a.year, { ...a.clubs, ...realCorps() }), isC = ([lv]) => lv === 'C', done = S.order.slice(0, S.at);
  Object.assign(a.clubs, realCorps());
  a.real = true;
  for (const c of amaClubs('C')) S.squads[c.id] = fresh.squads[c.id];
  S.lv.C = fresh.lv.C;
  S.order = [...done.filter((x) => !isC(x)), ...done.filter(isC), ...S.order.slice(S.at)];
  S.at = done.filter((x) => !isC(x)).length;
  S.awards = null; // 실업 경기가 끝나면 다시 뽑아요 (고교·대학은 똑같이 나와요)
  saveAma(S);
  saveBook();
}
// 장부에 아마추어 명단이 없으면 만들기 (새 리그, 또는 드래프트가 생기기 전에 저장한 리그)
function ensureAma() {
  if (!book.ama) {
    book.seed ||= Math.random().toString(36).slice(2, 6);
    const year = !season && (book.year >= DRAFT_RULES.FIRST || (book.start === 'first' && !leagueHistory.length)) ? book.year : book.year + 1; // 이번 이적시장에 드래프트가 있으면 그해 것부터
    const clubs = {};
    let no = 0;
    for (const c of amaClubs('U')) {
      clubs[c.id] = Object.entries(AMA_RULES.SQUAD.U).flatMap(([pos, n]) => Array(n).fill(pos)).map((pos, i) => {
        const y = year - (i % 4);
        return { id: amateurId(c.id, y, pos, no++, book.seed), y };
      });
    }
    book.ama = { year, clubs: { ...clubs, ...realCorps() }, real: true, drafted: {}, wait: [] };
  }
  return book.ama;
}
const gradeText = (lv, grade) => (lv === 'C' ? `${grade}년차` : `${grade}학년`);

// ---------- 한 해 리그 ----------
//  { year, squads: { 팀: [{ id, num, grade, gone: 시즌 중에 프로로 갔는지 }] }, lv: { H, U, C: { teams, rounds, days: [{ games: [{ home, away, res }] }], stats, power: 전력 순위 } },
//    order: 경기 순서 [[리그, 경기일, 번호]], at: 다음 경기, awards: { H, U, C } 시상 결과, drafted: 뽑힌 선수 }
let amaSeasons = []; // 오래된 해부터 (게임을 열 때 js/core/history.js loadLeague 가 불러와요)
const amaKey = (year) => `${bigId()}/a/ama/${year}`;
function amaNow() {
  const { year } = ensureAma();
  let S = amaSeasons.find((x) => x.year === year);
  if (!S) { S = newAmaSeason(year); amaSeasons.push(S); saveAma(S); }
  useRealCorps(S);
  return S;
}
const saveAma = (S) => (typeof savesOff !== 'undefined' && savesOff ? null : bigWrite([[amaKey(S.year), S]]));
function newAmaSeason(year, clubs = ensureAma().clubs) {
  const squads = {}, lvs = {}, order = [];
  for (const { id: club, lv } of AMATEUR.CLUBS) {
    if (lv === 'K') continue;
    const men = lv === 'H' ? [0, 1, 2].flatMap((k) => highCohort(year - k, book.seed)[club].map((id) => ({ id, y: year - k }))) : clubs[club];
    const used = new Set();
    squads[club] = men.map(({ id, y }) => {
      let { num } = personOf(id);
      while (used.has(num)) num = (num % 99) + 1;
      used.add(num);
      return { id, num, grade: year - y + 1 };
    });
  }
  for (const lv of Object.keys(AMATEUR.LEVELS)) {
    const teams = amaClubs(lv).map((c) => c.id), rounds = AMA_RULES.ROUNDS[lv];
    const days = makeSchedule(teams, rounds, textRandom(`days${lv}${year}${book.seed}`));
    const power = Object.fromEntries(teams.map((t) => [t, amaPower(squads[t])]).sort((x, y) => y[1] - x[1]).map(([t], i) => [t, i + 1]));
    lvs[lv] = { teams, rounds, days, power, stats: Object.fromEntries(teams.map((t) => [t, { games: 0, p: [] }])) };
    days.forEach((d, i) => d.games.forEach((_, g) => order.push([lv, i, g, (i + 0.5) / days.length])));
  }
  order.sort((x, y) => x[3] - y[3]); // 세 리그가 같은 빠르기로 나아가게
  return { year, squads, lv: lvs, order: order.map(([lv, d, g]) => [lv, d, g]), at: 0, awards: null, drafted: {} };
}
// 팀 전력: 선발 7명 실력의 평균 (감독상과 빠른 계산에 써요)
function amaPower(squad) {
  const by = Object.entries(AMA_RULES.LINEUP).flatMap(([pos, n]) => squad.filter((c) => personOf(c.id).pos === pos).map((c) => skillZ(c.id)).sort((x, y) => y - x).slice(0, n));
  return by.reduce((s, z) => s + z, 0) / by.length;
}
const amaLeft = (S = amaNow()) => S.order.length - S.at;
// 지금까지 몇 경기를 해 두면 되는지: V-리그 정규리그가 진행된 만큼. 정규리그가 끝났거나 이적시장이면 모두
function amaTarget() {
  const S = amaNow();
  if (!season || season.post || S.year !== book.year + 1) return S.order.length;
  return Math.ceil((S.order.length * gamesPlayed(season)) / gamesTotal(season));
}
const amaGameKey = (S) => `${book.seed}:${S.year}:${S.at}`; // 어느 리그(book.seed 는 리그마다 달라요)의 몇 번째 경기인지
// 지금 계산할 경기 (없으면 null)
function amaNext() {
  const S = amaNow();
  if (S.at >= amaTarget()) return null;
  const [lv, d, g] = S.order[S.at], { home, away } = S.lv[lv].days[d].games[g];
  const men = (t) => S.squads[t].filter((c) => !c.gone);
  return { key: amaGameKey(S), lv, home, away, squads: { [home]: men(home), [away]: men(away) } };
}
// 경기 결과 넣기 (res = simMatchNow 가 돌려준 값, key = amaNext 의 key)
function recordAma(key, res) {
  const S = amaNow();
  if (key !== amaGameKey(S)) return false; // 그사이 해가 바뀌었거나 다른 슬롯을 열었으면 버려요
  const [lv, d, g] = S.order[S.at], L = S.lv[lv], stats = unpackStats(L.stats), box = unpackBox(res.box, S.squads);
  L.days[d].games[g].res = { sets: res.sets, hist: res.hist };
  for (const side of ['our', 'opp']) {
    const team = stats[box.teams[side]];
    team.games++;
    for (const [num, line] of Object.entries(box.p[side])) team.p[num] = addLine(team.p[num] || {}, { ...line, g: 1 });
  }
  L.stats = packStats(stats);
  S.at++;
  if (S.at >= S.order.length) S.awards = Object.fromEntries(Object.keys(S.lv).map((k) => [k, makeAmaAwards(S, k)]));
  return true;
}
// 선수 랭킹에 쓰는 선수 줄 [{ team, L, tm }] (js/core/ranking.js)
const amaPlayers = (S, lv) => rankPlayers(seasonStats(S.lv[lv]), S.squads);
// 이 선수가 그해에 있던 팀과 번호 { club, num, grade }
function amaPlace(S, id) {
  for (const club of Object.keys(S.squads)) {
    const c = S.squads[club].find((x) => x.id === id);
    if (c) return { club, num: c.num, grade: c.grade };
  }
  return null;
}

// ---------- 빠른 계산 ----------
//  랠리를 돌리지 않고 전력과 확률로 한 경기 결과를 만들어요. 기다리지 않겠다고 했을 때, 계산기가 고장 났을 때, CPU끼리 리그에서 시간이 모자랄 때만 써요.
//  세트당 평균은 랠리 시뮬레이션을 돌려서 잰 값이에요 (2026-12-28)
const AMA_QUICK = {
  EDGE: 1.3, // 전력 차이가 세트 승률에 주는 힘
  ATK: { OH: 9, OP: 4.8, MB: 2.8, S: 0.9, L: 0 }, KILL: { OH: 0.37, OP: 0.37, MB: 0.5, S: 0.48, L: 0 }, ATK_E: 0.17, ATK_B: 0.11, // 범실·차단은 안 들어간 공격 중에서의 비율
  BLK: { MB: 0.19, OP: 0.6, OH: 0.22, S: 0.42, L: 0 }, BLK_TRY: { MB: 12, OP: 9.5, OH: 4.7, S: 7.8, L: 0 }, SV: 3.6, ACE: 0.08, SV_E: 0.08,
  DIG: { L: 1.6, OH: 1.4, S: 1.75, OP: 1.65, MB: 2.4 }, REC: { L: 6.8, OH: 4.7, OP: 1, MB: 1.3, S: 0 }, REC_OK: { L: 0.3, OH: 0.13, OP: 0.06, MB: 0.05, S: 0 }, REC_E: 0.1, SET: 8.4,
};
function quickMatch(home, away, squads, rand = Math.random) {
  const Q = AMA_QUICK, p = 1 / (1 + Math.exp(-(amaPower(squads[home]) - amaPower(squads[away])) * Q.EDGE)), hist = [];
  let h = 0, a = 0;
  while (h < 3 && a < 3) {
    const win = rand() < p, goal = h + a === 4 ? 15 : 25, low = Math.floor(goal * (0.55 + rand() * 0.42));
    hist.push(win ? [goal, low] : [low, goal]);
    if (win) h++; else a++;
  }
  const n = hist.length, some = (v) => Math.max(0, Math.round(v * n * (0.7 + rand() * 0.6)));
  const lines = (club) => {
    const out = {};
    for (const [pos, k] of Object.entries(AMA_RULES.LINEUP)) {
      for (const c of squads[club].filter((x) => personOf(x.id).pos === pos).sort((x, y) => skillZ(y.id) - skillZ(x.id)).slice(0, k)) {
        const L = emptyLine({ ...personOf(c.id), num: c.num }), up = 1 + (skillZ(c.id) + 1.5) * 0.12, part = (v, r) => Math.min(v, Math.round(v * r * (0.8 + rand() * 0.4)));
        L.sets = Array.from({ length: n }, (_, i) => i + 1);
        L.atk = some(Q.ATK[pos] * up); L.kill = part(L.atk, Q.KILL[pos] * up); L.atkE = part(L.atk - L.kill, Q.ATK_E); L.atkB = part(L.atk - L.kill - L.atkE, Q.ATK_B);
        L.t.open = { a: L.atk, k: L.kill };
        L.blk = some(Q.BLK[pos] * up); L.blkA = Math.max(L.blk, some(Q.BLK_TRY[pos]));
        if (pos !== 'L') { L.sv = some(Q.SV); L.ace = part(L.sv, Q.ACE * up); L.svE = part(L.sv - L.ace, Q.SV_E); }
        L.dig = some(Q.DIG[pos] * up); L.digA = Math.round(L.dig * 1.25);
        L.rec = some(Q.REC[pos]); L.recOk = part(L.rec, Q.REC_OK[pos] * up); L.recE = part(L.rec - L.recOk, Q.REC_E);
        if (pos === 'S') { L.set = some(Q.SET * up); L.setA = Math.round(L.set * 3); }
        out[c.num] = L;
      }
    }
    return out;
  };
  return { sets: { h, a }, hist, box: packBox({ teams: { our: home, opp: away }, p: { our: lines(home), opp: lines(away) } }) };
}
function finishAmaQuick() {
  for (let n = amaNext(); n; n = amaNext()) if (!recordAma(n.key, quickMatch(n.home, n.away, n.squads))) break;
  saveAma(amaNow());
}

// ---------- 시상식 ----------
//  V-리그 시상식(js/core/awards.js)과 같은 방식: 기자단 투표로 MVP·신인상·감독상, 베스트7 은 기록 60점 + 투표 40점.
//  챔피언결정전이 없어서 챔프전 MVP 는 없고, 신인상은 올해 들어온 선수(고1·대학 1학년·실업 1년차, 프로 출신 빼고)가 받아요.
//  감독상 = 승점 비율 + 전력 순위보다 올린 순위. 감독 이름은 없어서 팀만 적어요
//  돌려주는 값 { mvp, young: [{ id, club, votes }], coach: [{ club, rank, pred, votes }], best7: [{ id, club, pos, votes, total }] }
function makeAmaAwards(S, lv) {
  const R = AWARD_RULES, rand = textRandom(`awards${lv}${S.year}${book.seed}`), table = standings(S.lv[lv]), last = table.length - 1;
  const players = amaPlayers(S, lv), rank = Object.fromEntries(table.map((r) => [r.id, r.rank]));
  const mul = (club) => R.TEAM[0] - ((R.TEAM[0] - R.TEAM[6]) * (rank[club] - 1)) / last; // 1위 팀 1.2 ~ 꼴찌 0.85 (V-리그와 같아요)
  const manOf = (p) => S.squads[p.team].find((c) => c.num === p.L.num);
  const who = (p) => ({ id: manOf(p).id, club: p.team });
  const vote = (list) => pressVote(list, 1, rand).filter((c) => c.votes).slice(0, 3).map((c) => ({ ...c.who, votes: c.votes }));
  const best7 = R.BEST7.flatMap(([pos, n, cats]) => {
    const rec = new Map();
    for (const id of cats) for (const x of rankList(players, id, pos)) rec.set(x.L, (rec.get(x.L) || 0) + (R.BEST7_REC / cats.length) * best7Step(x.rank));
    return voteBest(players.filter((p) => rec.get(p.L) > 0).map((p) => ({ who: { ...who(p), pos }, rec: rec.get(p.L), score: rec.get(p.L) * mul(p.team) })), n, rand);
  });
  return {
    mvp: vote(players.map((p) => ({ who: who(p), score: playerValue(p.L) * mul(p.team) }))),
    young: vote(players.filter((p) => manOf(p).grade === 1 && !wasPro(manOf(p).id)).map((p) => ({ who: who(p), score: playerValue(p.L) }))),
    coach: vote(table.map((r) => ({ who: { club: r.id, rank: r.rank, pred: S.lv[lv].power[r.id] }, score: (r.pts / (r.played * 3)) * 100 + ((S.lv[lv].power[r.id] - r.rank) / last) * 60 }))),
    best7,
  };
}
// 이 선수가 그해에 받은 상 이름들
function amaPrizes(S, id) {
  const at = amaPlace(S, id), A = at && S.awards && S.awards[clubInfo(at.club).lv], first = (list) => list[0] && list[0].id === id;
  return A ? [first(A.mvp) && 'MVP', first(A.young) && '신인상', A.best7.some((x) => x.id === id) && '베스트7'].filter(Boolean) : [];
}

// 실업팀의 포지션별 평균 실력 (js/core/contracts.js skillZ 와 같은 자): 그 팀에 처음부터 있던 선수 12명쯤의 평균
const corpLevels = {};
const corpLevel = (club, pos) => (corpLevels[club + pos] ??= Array.from({ length: 12 }, (_, i) => skillZ(amateurId(club, FIRST_AMA_YEAR, pos, i, 'level'))).reduce((a, b) => a + b, 0) / 12);
// ---------- 해가 바뀔 때 (드래프트가 끝나고 새 V-리그 시즌을 시작할 때, js/core/market.js closeMarket) ----------
function rollAma() {
  const a = ensureAma(), old = amaNow(), { year } = a, rand = textRandom(`roll${year}${book.seed}`);
  old.drafted = a.drafted;
  saveAma(old);
  const free = (list) => list.filter((x) => !a.drafted[x.id]);
  const best = (list) => list.sort((x, y) => scoutOf(y.id) - scoutOf(x.id));
  const clubs = {}, grads = [];
  for (const c of amaClubs('U')) {
    const list = free(a.clubs[c.id]);
    clubs[c.id] = list.filter((x) => year - x.y < 3);
    grads.push(...list.filter((x) => year - x.y >= 3));
  }
  for (const c of amaClubs('C')) clubs[c.id] = free(a.clubs[c.id]).filter((x) => rand() > (year - x.y >= 6 ? 0.45 : 0.15)); // 은퇴하거나 그만둬요
  const count = (club, pos) => clubs[club].filter((x) => personOf(x.id).pos === pos).length;
  // 같은 포지션 자리가 가장 많이 빈 팀으로. 실업은 제 실력에 맞는 선수만 받고, 여러 팀이 받아 주면 센 팀으로 가요
  const level = (lv, club, pos) => (lv === 'C' ? corpLevel(club, pos) : 0);
  const enter = (lv, x) => {
    const { pos } = personOf(x.id), c = amaClubs(lv).map((k) => ({ k, lack: AMA_RULES.SQUAD[lv][pos] - count(k.id, pos), lvl: level(lv, k.id, pos) }))
      .filter((q) => q.lack > 0 && (lv !== 'C' || scoutOf(x.id) >= q.lvl - AMA_RULES.CORP_GAP)).sort((p, q) => q.lvl - p.lvl || q.lack - p.lack)[0];
    if (c) clubs[c.k.id].push({ id: x.id, y: year + 1 });
    return !!c;
  };
  for (const x of best(a.wait.map((id) => ({ id })))) enter('C', x); // 프로를 떠난 선수가 먼저
  const seniors = best(free(Object.values(highCohort(year - 2, book.seed)).flat().map((id) => ({ id }))));
  const rest = seniors.filter((x, i) => !(i < 8 && rand() < 0.35 && enter('C', x))); // 고3 몇 명은 바로 실업팀으로
  for (const x of best(grads)) enter('C', x);
  for (const x of rest) enter('U', x);
  // 실업팀은 남은 자리를 프로나 다른 팀에서 뛰던 새 경력 선수로 채워요 (안 그러면 몇 해 만에 네 팀 실력이 똑같아져요). 대학은 선발을 못 채울 때만 한 명씩 받아요 (드문 일이에요)
  let corpNo = 3000 + (year + 1 - FIRST_AMA_YEAR) * 40, no = amaNoBase(year + 1) + 64;
  for (const club of Object.keys(clubs)) {
    const corp = clubInfo(club).lv === 'C';
    for (const [pos, n] of Object.entries(corp ? AMA_RULES.SQUAD.C : AMA_RULES.LINEUP)) {
      while (count(club, pos) < n) clubs[club].push({ id: amateurId(club, year + 1, pos, corp ? corpNo++ : no++, book.seed), y: year + 1 });
    }
  }
  book.ama = { year: year + 1, clubs, real: a.real, drafted: {}, wait: [] };
}
// 시즌을 처음부터 다시 할 때 (js/core/market.js undoBook): 그 시즌과 같이 하던 해는 지우고 처음부터 다시 해요
function undoAma() {
  dropAma((S) => S.year > book.year);
  const S = book.ama && amaSeasons.find((x) => x.year === book.ama.year);
  if (S) { S.drafted = {}; saveAma(S); }
}
function dropAma(test) {
  const gone = amaSeasons.filter(test);
  amaSeasons = amaSeasons.filter((S) => !test(S));
  if (gone.length) bigWrite([], gone.map((S) => amaKey(S.year)));
}
// 첫 시즌을 시작하기 전에 시작 방법을 바꿨으면, 그에 맞는 해부터 다시 만들어요
function resetAma() {
  const old = book.ama;
  book.ama = null;
  if (old && ensureAma().year === old.year) { book.ama = old; return; }
  dropAma(() => true);
  ensureAma();
}

// ---------- 시즌 중에 실업 선수가 프로로 갈 때 (js/core/market.js signPlayer) ----------
// 이 선수가 빠져도 실업팀이 선발을 채울 수 있는지
const corpCanSpare = (club, id) => Object.entries(AMA_RULES.LINEUP).every(([pos, n]) => amaNow().squads[club].filter((c) => !c.gone && c.id !== id && personOf(c.id).pos === pos).length >= n);
function leaveCorp(club, id) {
  const S = amaNow(), a = ensureAma();
  S.squads[club] = S.squads[club].map((c) => (c.id === id ? { ...c, gone: true } : c)); // 그해 기록표에는 남아요
  a.clubs[club] = a.clubs[club].filter((x) => x.id !== id);
  saveAma(S);
}
