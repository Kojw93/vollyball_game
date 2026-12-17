// =====================================================================
//  리그 파일 (정규리그: 일정 · 결과 · 순위, 계산만 해요. 화면은 js/view/league.js)
//  - 7개 팀, 6라운드. 라운드마다 모든 팀이 서로 한 번씩 붙어요 (한 팀 36경기, 리그 전체 126경기).
//  - 날짜 없이 "라운드 · 경기일"로만 세요. 경기일마다 3경기, 1팀은 쉬어요.
//    (실제 V-리그 경기 순서가 아니라 자동으로 만든 일정이에요)
//  - 홈·원정은 라운드마다 번갈아요 (1라운드 홈이면 2라운드는 원정).
//  - 승점: 3:0·3:1 승리 3점, 패배 0점 / 3:2 승리 2점, 패배 1점 (실제 V-리그)
//  - 순위: 승점 → 승수 → 세트 득실률 → 점수 득실률 (실제 V-리그)
//  - 경기 계산은 경기 화면과 똑같은 랠리 시뮬레이션이에요 (simMatchNow). 화면이 멈추지 않게
//    브라우저에서는 따로 도는 계산기(js/sim-worker.js)에서 불러요.
//  - 우리 팀(my)을 고르면 우리 경기는 경기 메뉴에서 해요 (직접 하기 / 자동 진행 / 결과만 보기).
//    우리 경기는 그날 마지막 경기로 두고, 다른 두 경기를 먼저 계산한 뒤 우리 경기 차례에서 멈춰요.
//    경기가 끝나면(match.matchOver) 결과와 선수별 기록이 리그에 들어가요 (leagueMatchDone).
//    우리 팀을 안 고르면(my = null) CPU끼리 리그예요.
//  - 시즌은 이 브라우저에 저장돼요 (vb_season_v1). 세이브 슬롯은 다음 작업에서.
// =====================================================================

const LEAGUE_RULES = {
  ROUNDS: 6,
  POINTS: { '3:0': [3, 0], '3:1': [3, 0], '3:2': [2, 1] }, // 세트 점수 → [이긴 팀 승점, 진 팀 승점]
};

// 섞기 (일정의 팀 순서)
function shuffled(a, rand = Math.random) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

// 일정 만들기 (원형 돌리기 방식: 한 팀을 고정하고 나머지를 한 칸씩 돌려요)
//  돌려주는 값: [{ round, games: [{ home, away, res: null }], bye: 쉬는 팀 }] (경기일 순서)
function makeSchedule(teamIds, rounds = LEAGUE_RULES.ROUNDS, rand = Math.random) {
  const ids = shuffled(teamIds, rand);
  if (ids.length % 2) ids.push(null); // 홀수 팀이면 "쉬는 자리"
  const n = ids.length;
  const base = []; // 한 라운드 (경기일 n-1개)
  const homes = {};  // 이번 라운드 홈 경기 수 (홈이 적은 팀이 홈을 해요 → 라운드마다 홈·원정이 거의 반반)
  let arr = ids.slice();
  for (let d = 0; d < n - 1; d++) {
    const games = [];
    let bye = null;
    for (let i = 0; i < n / 2; i++) {
      let a = arr[i], b = arr[n - 1 - i];
      if (a === null || b === null) { bye = a === null ? b : a; continue; }
      if ((homes[a] || 0) > (homes[b] || 0) || ((homes[a] || 0) === (homes[b] || 0) && (d + i) % 2)) [a, b] = [b, a];
      homes[a] = (homes[a] || 0) + 1;
      games.push({ home: a, away: b });
    }
    base.push({ games, bye });
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  const days = [];
  for (let r = 1; r <= rounds; r++) {
    const swap = r % 2 === 0; // 짝수 라운드는 홈·원정 바꾸기
    for (const d of base) {
      days.push({ round: r, bye: d.bye, games: d.games.map((g) => ({ home: swap ? g.away : g.home, away: swap ? g.home : g.away, res: null })) });
    }
  }
  return days;
}

// 새 시즌. my = 우리 팀 id (null 이면 CPU끼리)
function newSeason(my = null, rand = Math.random) {
  const teams = TEAM_DATA.map((t) => t.id);
  const days = makeSchedule(teams, LEAGUE_RULES.ROUNDS, rand);
  // 우리 경기는 그날 마지막에 (다른 경기를 먼저 계산하고 우리 차례에서 멈추게)
  if (my) for (const d of days) d.games.sort((a, b) => isMine(a, my) - isMine(b, my));
  return { name: '2026-27 시즌', teams, my, rounds: LEAGUE_RULES.ROUNDS, days, pending: null };
}
const isMine = (g, my) => (g.home === my || g.away === my ? 1 : 0);
let season = load('vb_season_v1', null);
const saveSeason = () => save('vb_season_v1', season);
function startSeason(my = null) { season = newSeason(my); saveSeason(); return season; }
// 다음 경기가 우리 경기인지 (우리가 직접 해야 하는 경기)
const isOurGame = (n, s = season) => !!(n && s && s.my && isMine(n.game, s.my));
// 지금 경기 메뉴에서 하고 있는 리그 경기 { day, gi } (없으면 null)
const leaguePending = () => (season && season.pending) || null;

// 우리 경기를 경기 메뉴에 열기: 우리 팀 vs 상대 팀, 1세트 0:0 부터 (두 팀 다 체력 다 회복)
//  우리 팀은 능력치를 고친 게 있으면 그대로 써요 (같은 팀이면 다시 불러오지 않아요)
let leagueSetup = false; // 리그 경기를 여는 중 (이때만 팀을 바꿀 수 있어요)
function openLeagueGame() {
  const n = nextGame();
  if (!isOurGame(n) || !canChangeMode()) return false;
  const other = n.game.home === season.my ? n.game.away : n.game.home;
  leagueSetup = true;
  try {
    if (game.teams.our !== season.my) chooseTeam('our', season.my);
    else restAll('our', 1e9);
    chooseTeam('opp', other); // 경기도 1세트 0:0 으로 새로
  } finally { leagueSetup = false; }
  season.pending = { day: n.day, gi: n.gi };
  match.leagueDone = false;
  saveSeason();
  ui.score();
  ui.league();
  return true;
}
// 리그 경기 중에는 팀을 못 바꿔요 (js/core/game.js chooseTeam)
const teamLocked = () => !!leaguePending() && !leagueSetup;

// 경기 메뉴의 경기가 끝났을 때 (js/core/game.js endPoint). 리그 경기였으면 결과를 넣어요
function leagueMatchDone() {
  const p = leaguePending();
  if (!p || !match.matchOver) return;
  const g = season.days[p.day].games[p.gi];
  const home = g.home === season.my ? 'our' : 'opp'; // 화면의 우리 쪽이 홈인지
  const away = otherTeam(home);
  const box = packBox(match.box);
  g.res = {
    sets: { h: match.sets[home], a: match.sets[away] },
    hist: match.history.map((s) => [s[home], s[away]]),
    box: { teams: { our: g.home, opp: g.away }, p: { our: box.p[home], opp: box.p[away] } }, // 홈 = our 쪽
    mine: true,
  };
  season.pending = null;
  match.leagueDone = true; // 경기 화면의 "다음" 버튼이 새 연습 경기 대신 리그로 돌아가요
  saveMatch();
  saveSeason();
  ui.league();
}

// 아직 안 한 다음 경기 { day(경기일 번호), gi(그날 몇 번째 경기), game } (없으면 null = 시즌 끝)
function nextGame(s = season) {
  if (!s) return null;
  for (let d = 0; d < s.days.length; d++) {
    const gi = s.days[d].games.findIndex((g) => !g.res);
    if (gi >= 0) return { day: d, gi, game: s.days[d].games[gi] };
  }
  return null;
}
const gamesPlayed = (s = season) => s.days.reduce((n, d) => n + d.games.filter((g) => g.res).length, 0);
const gamesTotal = (s = season) => s.days.reduce((n, d) => n + d.games.length, 0);
// 라운드 안에서 몇 번째 경기일인지 (1부터)
function dayInRound(s, d) {
  let k = 0;
  for (let i = 0; i <= d; i++) if (s.days[i].round === s.days[d].round) k++;
  return k;
}

// 경기 결과 넣기. res = simMatchNow 가 돌려준 값
function recordGame(s, day, gi, res) {
  s.days[day].games[gi].res = res;
  saveSeason();
}

// 승점 (이긴 팀, 진 팀)
function matchPoints(w, l) {
  const [win, lose] = LEAGUE_RULES.POINTS[`${w}:${l}`] || [3, 0];
  return { win, lose };
}
// 순위표 [{ id, name, played, pts, w, l, setW, setL, ptW, ptL, setRate, ptRate, rank }]
function standings(s = season) {
  const row = {};
  for (const id of s.teams) row[id] = { id, name: teamInfo(id).name, played: 0, pts: 0, w: 0, l: 0, setW: 0, setL: 0, ptW: 0, ptL: 0 };
  for (const d of s.days) {
    for (const g of d.games) {
      if (!g.res) continue;
      const H = row[g.home], A = row[g.away];
      const hs = g.res.sets.h, as = g.res.sets.a;
      H.played++; A.played++;
      H.setW += hs; H.setL += as; A.setW += as; A.setL += hs;
      for (const [ph, pa] of g.res.hist) { H.ptW += ph; H.ptL += pa; A.ptW += pa; A.ptL += ph; }
      const [W, L, ws, ls] = hs > as ? [H, A, hs, as] : [A, H, as, hs];
      const mp = matchPoints(ws, ls);
      W.w++; L.l++; W.pts += mp.win; L.pts += mp.lose;
    }
  }
  const rate = (a, b) => (b ? a / b : a ? Infinity : 0);
  const list = Object.values(row).map((r) => ({ ...r, setRate: rate(r.setW, r.setL), ptRate: rate(r.ptW, r.ptL) }));
  list.sort((a, b) => b.pts - a.pts || b.w - a.w || b.setRate - a.setRate || b.ptRate - a.ptRate);
  list.forEach((r, i) => { r.rank = i + 1; });
  return list;
}

// 시즌 선수별 기록: { 팀 id: { games: 경기 수, p: { 등번호: 기록 줄 } } } (끝난 경기를 모두 더해요)
function seasonStats(s = season) {
  const out = {};
  if (!s) return out;
  for (const d of s.days) {
    for (const g of d.games) {
      if (!g.res) continue;
      const box = unpackBox(g.res.box);
      for (const side of ['our', 'opp']) {
        const team = (out[box.teams[side]] ||= { games: 0, p: {} });
        team.games++;
        for (const [num, L] of Object.entries(box.p[side])) team.p[num] = addLine(team.p[num] || {}, L);
      }
    }
  }
  return out;
}

// ---------- 경기 하나 계산 (경기 화면과 같은 랠리 시뮬레이션) ----------
//  지금 불러온 게임 상태(game, match)를 그대로 써서 계산하므로, 화면이 있는 페이지에서는 부르지 마세요.
//  js/sim-worker.js(따로 도는 계산기)나 tools/ 의 Node 시뮬레이터에서만 불러요.
//  홈 팀이 화면의 "우리 팀" 쪽, 원정 팀이 "상대 팀" 쪽이에요. 두 팀 다 CPU 규칙(선발·선수 자율 서브·교체·작전타임)으로 해요.
//  선수 체력은 경기마다 다 회복한 채로 시작해요 (팀을 새로 불러와서).
function simMatchNow(home, away) {
  game.play = 'coach';
  game.autoNext = false;
  if (game.autoPlay) game.autoPlay = null;
  if (!chooseTeam('our', home) || !chooseTeam('opp', away)) throw new Error('팀을 불러올 수 없어요');
  if (!startAutoPlay('match', true)) throw new Error('자동 진행을 시작할 수 없어요');
  let guard = 0;
  while (game.autoPlay) {
    autoFastForward(1000);
    if (++guard > 2000) throw new Error('경기가 끝나지 않아요');
  }
  return {
    sets: { h: match.sets.our, a: match.sets.opp },
    hist: match.history.map((s) => [s.our, s.opp]),
    box: packBox(match.box),
  };
}

if (typeof module !== 'undefined') module.exports = { LEAGUE_RULES, makeSchedule, standings, matchPoints };
