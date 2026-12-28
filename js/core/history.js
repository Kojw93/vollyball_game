// =====================================================================
//  리그 저장 파일: 지금 시즌과 지난 시즌들 (저장만 해요. 화면은 js/view/league-more.js)
//  - 큰 저장소(js/core/bigstore.js)에 세이브 슬롯마다 따로 넣어요. 저장 이름은 "슬롯 번호/…"
//      …/a/season      지금 시즌 (경기마다 선수별 기록표도 들어 있어요)
//      …/a/hist/0001   지난 시즌 (경기별 기록표 대신 선수별 시즌 합계 stats, 약 34KB). 게임을 열 때 모두 읽어요
//      …/a/ama/2027    고교·대학·실업 리그의 한 해 (js/core/amaleague.js)
//      …/box/0001      그 시즌 정규리그의 경기별 기록표 (약 150KB). 그 시즌 경기를 눌러 볼 때만 읽어요
//  - 지난 시즌은 시즌과 똑같은 모양이라 순위표·대진·랭킹 계산을 그대로 쓸 수 있어요.
//  - 시작 화면의 슬롯 목록에 보여줄 짧은 요약(vb_seasoninfo_v1)은 작은 저장소에 같이 적어요.
// =====================================================================

let leagueHistory = []; // 오래된 시즌부터
let leagueSaveFail = false; // 마지막 시즌 저장이 실패했는지 (공간 부족 등)
const seasonKey = () => `${bigId()}/a/season`;
const histKey = (no) => `${bigId()}/a/hist/${String(no).padStart(4, '0')}`;
const boxKey = (no) => `${bigId()}/box/${String(no).padStart(4, '0')}`;

// 지금 시즌 저장. 바로 다음 줄로 넘어가고, 저장은 잠깐 뒤에 끝나요
async function saveSeason() {
  if (savesOff) return;
  save('vb_seasoninfo_v1', season && seasonInfo(season));
  const ok = season ? await bigWrite([[seasonKey(), season]]) : await bigWrite([], [seasonKey()]);
  if (ok !== !leagueSaveFail) { leagueSaveFail = !ok; ui.league(); }
}
// 슬롯 목록에 보여줄 요약
function seasonInfo(s) {
  const row = s.my && standings(s).find((r) => r.id === s.my);
  return {
    name: s.name, my: s.my ? teamInfo(s.my).name : null, rank: row && row.played ? row.rank : null, // 아직 안 했으면 순위 없음
    played: gamesPlayed(s), total: gamesTotal(s), over: !nextGame(s), pending: !!s.pending,
    post: !!s.post, champion: s.post && s.post.champion ? teamInfo(s.post.champion).name : null,
  };
}
// 게임을 열 때 한 번: 저장된 시즌 불러오기 (js/main.js 가 끝날 때까지 기다렸다가 화면을 시작해요)
async function loadLeague() {
  // 예전 자리(작은 저장소)에 있던 시즌은 안 가져오고 지워요 (12/27 사용자 결정)
  for (let n = 1; n <= SLOT_COUNT; n++) rawDel(storeKey('vb_season_v1', n));
  if (slotType(activeSlot) !== 'league') return;
  try {
    [season = null] = await bigList(seasonKey());
    leagueHistory = await bigList(`${bigId()}/a/hist/`);
    amaSeasons = await bigList(`${bigId()}/a/ama/`); // 고교·대학·실업 리그 (js/core/amaleague.js)
  } catch (e) {
    bigError = '리그 저장을 불러오지 못했어요. 페이지를 새로 고쳐 주세요. (저장된 리그는 지워지지 않았어요)';
    return;
  }
  if (!book && (season || leagueHistory.length)) ensureBook('second'); // 이적시장이 생기기 전에 시작한 리그 (js/core/market.js)
  catchUpBook();
  // 우리 경기가 끝나자마자 창이 닫혀서 결과가 시즌에 못 들어갔으면 지금 넣어요 (경기는 작은 저장소에 바로 저장돼요)
  const p = leaguePending();
  if (p && match.matchOver) {
    const g = season.days[p.day].games[p.gi];
    const other = g.home === season.my ? g.away : g.home;
    if (game.teams.our === season.my && game.teams.opp === other) leagueMatchDone();
  }
  bigClean().catch(() => { /* 다음에 다시 */ });
}

// 시즌을 작게 만들기
function packSeason(s, no) {
  return {
    no, name: s.name, year: seasonYear(s), teams: s.teams, my: s.my, rounds: s.rounds, pending: null, post: s.post, awards: s.awards, preview: s.preview,
    days: s.days.map((d) => (d.post ? d : { ...d, games: d.games.map((g) => ({ ...g, res: { ...g.res, box: null } })) })),
    stats: packStats(seasonStats(s)), squads: leagueSquads, // squads = 그 시즌의 팀별 명단과 계약 (js/core/contracts.js)
  };
}
// 끝난 시즌을 보관하고 지금 시즌 자리를 비워요. 저장에 실패하면 아무것도 안 바꾸고 false
let archiving = false;
async function archiveSeason() {
  if (archiving || !season || !season.post || !season.post.champion) return false;
  archiving = true;
  const no = leagueHistory.length ? leagueHistory[leagueHistory.length - 1].no + 1 : 1;
  const old = packSeason(season, no);
  const boxes = season.days.map((d) => (d.post ? null : d.games.map((g) => g.res.box)));
  const ok = await bigWrite([[histKey(no), old], [boxKey(no), boxes]], [seasonKey()]);
  archiving = false;
  if (!ok) return false;
  leagueHistory.push(old);
  season = null;
  saveSeason();
  if (book) rollBook(old); // 계약도 다음 시즌으로 (js/core/market.js)
  return true;
}
// 지난 시즌 정규리그의 경기별 기록표 [경기일][경기] (없으면 null)
const loadSeasonBoxes = (s) => bigGet(boxKey(s.no)).then((x) => x || null, () => null);
// 새 시즌은 몇 년도 시즌인지 (지난 시즌 다음 해)
const nextSeasonYear = () => (leagueHistory.length ? seasonYear(leagueHistory[leagueHistory.length - 1]) + 1 : FIRST_SEASON);
