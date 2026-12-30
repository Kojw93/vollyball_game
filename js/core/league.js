// =====================================================================
//  리그 파일 (정규리그: 일정 · 결과 · 순위, 계산만 해요. 화면은 js/view/league.js)
//  - 7개 팀. 라운드마다 모든 팀이 서로 한 번씩 붙어요. 시즌을 시작할 때 2·4·6라운드 중에 골라요
//    (6라운드 = 실제 V-리그: 한 팀 36경기, 리그 전체 126경기).
//  - 날짜 없이 "라운드 · 경기일"로만 세요. 경기일마다 3경기, 1팀은 쉬어요.
//    (실제 V-리그 경기 순서가 아니라 자동으로 만든 일정이에요)
//  - 홈·원정은 라운드마다 번갈아요 (1라운드 홈이면 2라운드는 원정).
//  - 승점: 3:0·3:1 승리 3점, 패배 0점 / 3:2 승리 2점, 패배 1점 (실제 V-리그)
//          스피드 매치는 2:0 승리 3점, 2:1 승리 2점·패배 1점 (임시)
//  - 순위: 승점 → 승수 → 세트 득실률 → 점수 득실률 (실제 V-리그)
//  - 경기 계산은 경기 화면과 똑같은 랠리 시뮬레이션이에요 (simMatchNow). 화면이 멈추지 않게
//    브라우저에서는 따로 도는 계산기(js/sim-worker.js)에서 불러요.
//  - 우리 팀(my)을 고르면 우리 경기는 경기 메뉴에서 해요 (직접 하기 / 자동 진행 / 결과만 보기).
//    우리 경기는 그날 마지막 경기로 두고, 다른 두 경기를 먼저 계산한 뒤 우리 경기 차례에서 멈춰요.
//    경기가 끝나면(match.matchOver) 결과와 선수별 기록이 리그에 들어가요 (leagueMatchDone).
//    우리 팀을 안 고르면(my = null) CPU끼리 리그예요.
//  - 항목별 선수 랭킹은 ranking.js, 시상식은 awards.js, 시즌 저장과 지난 시즌 보관은 history.js
// =====================================================================

const LEAGUE_RULES = {
  ROUNDS: 6,                 // 기본 라운드 수 (실제 V-리그)
  ROUND_CHOICES: [2, 4, 6],  // 시즌 전에 고를 수 있는 라운드 수 (짝수라야 홈·원정이 똑같아요)
  POINTS: { '3:0': [3, 0], '3:1': [3, 0], '3:2': [2, 1], '2:0': [3, 0], '2:1': [2, 1] }, // 세트 점수 → [이긴 팀 승점, 진 팀 승점]
};
// 봄배구 (포스트시즌, 2026-27 V-리그 여자부 규칙)
//  1위는 챔피언결정전 직행. 3위와 4위가 승점 3점 차 이내면 준플레이오프 단판 (3위 홈).
//  플레이오프: 2위 vs 3위(또는 준PO 승자) 3판 2선승. 챔피언결정전: 1위 vs PO 승자 5판 3선승.
//  home: 몇 차전을 누구 홈에서 하는지 (a = 순위가 높은 팀, b = 낮은 팀)
const POST_RULES = {
  SEMI_GAP: 3,
  STAGES: {
    semi: { name: '준플레이오프', short: '준PO', wins: 1, home: ['a'] },
    po: { name: '플레이오프', short: 'PO', wins: 2, home: ['a', 'b', 'a'] },
    final: { name: '챔피언결정전', short: '챔프전', wins: 3, home: ['a', 'a', 'b', 'b', 'a'] },
  },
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

// 시즌이 시작하는 해 (2026 = 2026-27 시즌). 예전 저장에는 year 가 없어요
const FIRST_SEASON = 2026;
const seasonYear = (s) => s.year || FIRST_SEASON;
const seasonName = (year) => `${year}-${String((year + 1) % 100).padStart(2, '0')} 시즌`;
// 새 시즌. my = 우리 팀 id (null 이면 CPU끼리), rounds = 정규리그 라운드 수
function newSeason(my = null, rand = Math.random, year = FIRST_SEASON, rounds = LEAGUE_RULES.ROUNDS) {
  const teams = TEAM_DATA.map((t) => t.id);
  const days = makeSchedule(teams, rounds, rand);
  // 우리 경기는 그날 마지막에 (다른 경기를 먼저 계산하고 우리 차례에서 멈추게)
  if (my) for (const d of days) d.games.sort((a, b) => isMine(a, my) - isMine(b, my));
  return { name: seasonName(year), year, teams, my, rounds, days, pending: null };
}
const isMine = (g, my) => (g.home === my || g.away === my ? 1 : 0);
let season = null; // 지금 시즌. 게임을 열 때 js/core/history.js loadLeague 가 불러와요 (저장은 saveSeason)
function startSeason(my = null, rounds = LEAGUE_RULES.ROUNDS) {
  season = newSeason(my, Math.random, nextSeasonYear(), rounds);
  season.preview = makePreview(season.teams); // 시즌 전 전력 예측 (js/core/preview.js)
  saveSeason();
  return season;
}
// 다음 경기가 우리 경기인지 (우리가 직접 해야 하는 경기)
const isOurGame = (n, s = season) => !!(n && s && s.my && isMine(n.game, s.my));
// 지금 경기 메뉴에서 하고 있는 리그 경기 { day, gi } (없으면 null)
const leaguePending = () => (season && season.pending) || null;
// 경기 메뉴가 리그 경기 쪽인지 (js/core/storage.js storeCtx)
const inLeagueCtx = () => storeCtx === 'league';

// 우리 경기를 경기 메뉴에 열기: 우리 팀 vs 상대 팀, 1세트 0:0 부터 (두 팀 다 체력 다 회복)
//  우리 팀은 능력치를 고친 게 있으면 그대로 써요 (이적으로 바뀐 명단만 새로 맞춰요)
let leagueSetup = false; // 리그 경기를 여는 중 (이때만 팀을 바꿀 수 있어요)
function openLeagueGame() {
  const n = nextGame();
  if (!isOurGame(n) || !canChangeMode()) return false;
  if (!setGameCtx('league')) return false; // 연습 경기는 그대로 두고 리그 경기 쪽으로
  const other = n.game.home === season.my ? n.game.away : n.game.home;
  leagueSetup = true;
  try {
    chooseTeam('our', season.my, game.teams.our === season.my);
    chooseTeam('opp', other); // 경기도 1세트 0:0 으로 새로
  } finally { leagueSetup = false; }
  season.pending = { day: n.day, gi: n.gi };
  match.leagueDone = false;
  saveSeason();
  ui.score();
  ui.league();
  return true;
}
// 리그 경기 쪽에서는 팀을 리그가 정해요 (js/core/game.js chooseTeam). 연습 경기에서는 언제든 골라요
const teamLocked = () => inLeagueCtx() && !leagueSetup;

// 경기 메뉴의 경기가 끝났을 때 (js/core/game.js endPoint). 리그 경기였으면 결과를 넣어요
function leagueMatchDone() {
  const p = leaguePending();
  if (!p || !match.matchOver || !inLeagueCtx()) return; // 연습 경기는 리그에 안 들어가요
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
  mergeSeen(season, match.seen);
  advancePost(season);
  if (typeof cpuSwaps === 'function') cpuSwaps();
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
// 정규리그 경기 수 (봄배구는 빼요)
const regularDays = (s) => s.days.filter((d) => !d.post);
const gamesPlayed = (s = season) => regularDays(s).reduce((n, d) => n + d.games.filter((g) => g.res).length, 0);
const gamesTotal = (s = season) => regularDays(s).reduce((n, d) => n + d.games.length, 0);
const regularDone = (s = season) => regularDays(s).every((d) => d.games.every((g) => g.res));
// 라운드 안에서 몇 번째 경기일인지 (1부터)
function dayInRound(s, d) {
  let k = 0;
  for (let i = 0; i <= d; i++) if (s.days[i].round === s.days[d].round) k++;
  return k;
}

// 경기 결과 넣기. res = simMatchNow 가 돌려준 값
function recordGame(s, day, gi, res) {
  const { seen, ...rest } = res;
  mergeSeen(s, seen); // 처음 보는 서브에 익숙해진 것 (js/core/adapt.js)
  s.days[day].games[gi].res = rest;
  advancePost(s);
  if (typeof cpuSwaps === 'function') cpuSwaps(); // 라운드가 바뀌면 CPU 팀의 외국인 선수 교체 (js/core/foreign.js, 계산기에는 없어요)
  saveSeason();
}

// ---------- 봄배구 ----------
//  봄배구 경기는 경기일(days) 뒤에 한 경기씩 붙여요: { round, post: 'semi'|'po'|'final', no: 몇 차전, games: [한 경기], bye: null }
//  그래서 다음 경기 찾기·계산·우리 경기 열기는 정규리그와 똑같이 돌아가요.
// 시리즈 상태 { stage, a, b, win: { 팀 id: 이긴 수 }, played, winner }
function postSeries(s, stage) {
  const P = s.post, R = POST_RULES.STAGES[stage];
  if (!P || (stage === 'semi' && !P.semi)) return null;
  const [s1, s2, s3, s4] = P.seeds;
  let a, b;
  if (stage === 'semi') { a = s3; b = s4; }
  else if (stage === 'po') { a = s2; b = P.semi ? postWinner(s, 'semi') : s3; }
  else { a = s1; b = postWinner(s, 'po'); }
  const win = { [a]: 0 }; if (b) win[b] = 0;
  let played = 0;
  for (const d of s.days) {
    if (d.post !== stage) continue;
    const g = d.games[0];
    if (!g.res) continue;
    played++;
    const w = g.res.sets.h > g.res.sets.a ? g.home : g.away;
    win[w] = (win[w] || 0) + 1;
  }
  const winner = b ? [a, b].find((t) => win[t] >= R.wins) || null : null;
  return { stage, a, b, win, played, winner };
}
const postWinner = (s, stage) => { const x = postSeries(s, stage); return x ? x.winner : null; };
const postStages = (s) => (s.post && s.post.semi ? ['semi', 'po', 'final'] : ['po', 'final']);
// 정규리그가 끝났으면 봄배구 대진을 정하고, 끝난 경기가 있으면 다음 경기를 붙여요
function advancePost(s) {
  if (!s || !regularDone(s)) return;
  if (!s.post) {
    const st = standings(s);
    s.post = { seeds: st.slice(0, 4).map((r) => r.id), semi: st[2].pts - st[3].pts <= POST_RULES.SEMI_GAP, champion: null };
  }
  if (s.post.champion || nextGame(s)) return; // 우승 팀이 나왔거나 아직 안 한 경기가 있어요
  for (const stage of postStages(s)) {
    const x = postSeries(s, stage);
    if (x.winner) continue;
    const R = POST_RULES.STAGES[stage];
    const home = R.home[x.played] === 'a' ? x.a : x.b;
    s.days.push({ round: s.rounds + 1, post: stage, no: x.played + 1, bye: null,
      games: [{ home, away: home === x.a ? x.b : x.a, res: null }] });
    return;
  }
  s.post.champion = postWinner(s, 'final');
  if (typeof ensureAwards === 'function') ensureAwards(s); // 시상식 (js/core/awards.js, 시작 화면에는 없어요)
}
// 경기일 이름 (정규리그: "1라운드 2번째 경기일", 봄배구: "플레이오프 2차전")
function dayName(s, d) {
  const day = s.days[d];
  if (day.post) return `${POST_RULES.STAGES[day.post].name} ${day.no}차전`;
  return `${day.round}라운드 ${dayInRound(s, d)}번째 경기일`;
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
    if (d.post) continue; // 봄배구는 순위에 안 들어가요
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

// 시즌 선수별 기록: { 팀 id: { games: 경기 수, p: { 등번호: 기록 줄 } } } (정규리그에서 끝난 경기를 모두 더해요)
//  기록 줄에는 뛴 경기 수(g)도 들어가요. 지난 시즌은 미리 더해 둔 합계(stats)를 써요 (js/core/history.js)
function seasonStats(s = season) {
  if (s && s.stats) return unpackStats(s.stats);
  return statsOfDays(s, (d) => !d.post); // 봄배구 기록은 따로 (정규리그만 더해요)
}
// 고른 경기일만 더하기 (pick(경기일) 이 true 인 날)
function statsOfDays(s, pick) {
  const out = {};
  if (!s) return out;
  for (const d of s.days) {
    if (!pick(d)) continue;
    for (const g of d.games) {
      if (!g.res) continue;
      const box = unpackBox(g.res.box);
      for (const side of ['our', 'opp']) {
        const team = (out[box.teams[side]] ||= { games: 0, p: {} });
        team.games++;
        for (const [num, L] of Object.entries(box.p[side])) team.p[num] = addLine(team.p[num] || {}, { ...L, g: 1 });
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
//  선수가 팀을 옮긴 리그면 먼저 leagueSquads (js/core/teams.js) 에 지금 명단을 넣어 줘요.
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
    ...(adaptGiven ? { seen: match.seen } : {}),
  };
}

if (typeof module !== 'undefined') module.exports = { LEAGUE_RULES, makeSchedule, standings, matchPoints };
