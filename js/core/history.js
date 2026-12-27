// =====================================================================
//  지난 시즌 보관 파일 (저장만 해요. 화면은 js/view/league-more.js)
//  - 시즌이 끝나고 다음 시즌으로 넘어가면 그 시즌을 여기에 넣어요 (세이브 슬롯마다 따로, vb_history_v1).
//  - 시즌과 똑같은 모양이라 순위표·대진·랭킹 계산을 그대로 쓸 수 있어요.
//  - 브라우저 저장 공간(약 5MB)이 넉넉하지 않아서, 정규리그 경기별 선수 기록표(시즌 저장의 대부분)만 빼고
//    선수별 시즌 합계(stats)로 바꿔서 넣어요. 봄배구 경기 기록표는 그대로 남겨요.
// =====================================================================

let leagueHistory = load('vb_history_v1', []); // 오래된 시즌부터
if (!Array.isArray(leagueHistory)) leagueHistory = [];

// 시즌을 작게 만들기
function packSeason(s) {
  return {
    name: s.name, year: seasonYear(s), teams: s.teams, my: s.my, rounds: s.rounds, pending: null, post: s.post, awards: s.awards,
    days: s.days.map((d) => (d.post ? d : { ...d, games: d.games.map((g) => ({ ...g, res: { ...g.res, box: undefined } })) })),
    stats: packStats(seasonStats(s)),
  };
}
// 끝난 시즌을 보관하고 지금 시즌 자리를 비워요. 저장 공간이 모자라면 아무것도 안 바꾸고 false
function archiveSeason() {
  if (!season || !season.post || !season.post.champion) return false;
  const next = [...leagueHistory, packSeason(season)];
  save('vb_history_v1', next);
  if (load('vb_history_v1', []).length !== next.length) return false;
  leagueHistory = next;
  season = null;
  saveSeason();
  return true;
}
// 새 시즌은 몇 년도 시즌인지 (지난 시즌 다음 해)
const nextSeasonYear = () => (leagueHistory.length ? seasonYear(leagueHistory[leagueHistory.length - 1]) + 1 : FIRST_SEASON);
