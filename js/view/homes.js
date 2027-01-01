// =====================================================================
//  홈 경기장 8곳 파일: 이름 · 색 · 그림 파일, 그리고 지금 경기를 어느 경기장에서 하는지 (courtNow)
//  - 리그 = 홈팀 경기장, 시나리오 = 원더독스 경기장, 연습 경기 = 시작 화면에서 고른 경기장 (12/26 사용자 결정)
//  - 그림(img/arenas/)은 입체 도트 · 중계 시점의 배경이에요 (js/view/hd2d.js). 구장마다 네 장 + 바닥 광고 한 장:
//      <팀>-pixel.png 도트 / <팀>-art.webp 예쁜 그림, 뒤에 -crowd 가 붙은 것은 관중만 있는 투명한 그림, <팀>-ads.webp 위에서 본 바닥 광고
//  - 그림이 없는 시점(탑뷰 · 비스듬히)은 여기 색으로 바닥과 의자만 그 경기장처럼 칠해요.
//    <팀>-small.webp 는 코트 고르기 화면의 작은 그림
//  - 시작 화면(start.html)도 이 파일을 써요 (코트 고르기). 그래서 다른 화면 파일의 함수는 부를 때만 써요.
// =====================================================================

// id = 홈팀 (js/core/teams.js). floor = [앞 구역, 뒤 구역, 바깥], seats = [1층 의자, 2층 의자], word = 뒤쪽 광고판 글자색,
//  wordAt = 글자를 쓰는 판 (왼쪽부터 0~5, 없으면 0 · 2 · 4). 흰 판이 섞인 경기장은 그 판을 피해요
const HOME_COURTS = [
  { id: 'hk', name: '인천 삼산월드체육관', floor: ['#efe3cd', '#efe3cd', '#e8359c'], seats: ['#3a3d48', '#2f6a68'], word: '#ffffff' },
  { id: 'gs', name: '서울 장충체육관', floor: ['#ea7a42', '#ea7a42', '#1fb3ae'], seats: ['#1f7f7c', '#2a8f8a'], word: '#ffffff' },
  { id: 'ex', name: '김천실내체육관', floor: ['#f08a66', '#f08a66', '#7fd3e4'], seats: ['#2f63b0', '#5fa8dc'], word: '#1d3f8f' },
  { id: 'hd', name: '수원체육관', floor: ['#a9e24c', '#a9e24c', '#2453d6'], seats: ['#ee7d2b', '#2f58b8'], word: '#ffffff' },
  { id: 'ibk', name: '화성실내체육관', floor: ['#c98a4f', '#e6bd85', '#2246c8'], seats: ['#4a5262', '#39465f'], word: '#ffffff' },
  { id: 'kgc', name: '대전 충무체육관', floor: ['#ef8258', '#ef8258', '#62c4dd'], seats: ['#cf2233', '#6c4a9c'], word: '#ffffff' },
  { id: 'soop', name: '광주 SOOP 스타디움', floor: ['#ecd2a2', '#ecd2a2', '#2a5fdc'], seats: ['#e4572e', '#8d949c'], word: '#ffffff', wordAt: [0, 2, 5] },
  { id: 'wd', name: '안산 김연경체육관', floor: ['#e27a2c', '#eeb596', '#2bb3b0'], seats: ['#1f4d3a', '#b8324a'], word: '#ffffff' },
];
const SCENARIO_COURT = 'wd';
const homeCourt = (id) => HOME_COURTS.find((c) => c.id === baseTeam(id)) || null;

// 연습 경기에서 고른 경기장 (js/view/start.js playTeams 가 저장해요. 경기 중에는 안 바뀌어서 한 번만 읽어요)
let pickedCourt;
// 지금 경기장: HOME_COURTS 중 하나
function courtNow() {
  if (appMode === 'scenario') return homeCourt(SCENARIO_COURT);
  if (appMode === 'league') return homeCourt(leagueHome()) || HOME_COURTS[0];
  if (pickedCourt === undefined) pickedCourt = homeCourt(load('vb_court_v1', null));
  return pickedCourt || homeCourt(game.teams.our) || HOME_COURTS[0]; // 안 골랐으면(예전 저장) 우리 팀 홈
}
// 리그: 지금 하는 경기의 홈팀. 막 끝나서 결과를 보는 중이면 가장 최근에 한 우리 경기의 홈팀
function leagueHome() {
  if (!season) return null;
  const p = leaguePending();
  if (p) return season.days[p.day].games[p.gi].home;
  for (let i = season.days.length - 1; i >= 0; i--) {
    const g = season.days[i].games.find((o) => o.res && o.res.mine);
    if (g) return g.home;
  }
  return season.my;
}
// 지금 경기장의 홈팀이 'our' | 'opp' 중 어느 쪽인지. 둘 다 아니면(남의 경기장에서 하는 연습 경기) null
function homeSide() {
  if (appMode === 'scenario') return 'our'; // 시나리오의 원더독스는 시즌마다 팀 id 가 달라요
  const { id } = courtNow();
  return baseTeam(game.teams.our) === id ? 'our' : baseTeam(game.teams.opp) === id ? 'opp' : null;
}
// 그림 파일 이름. kind = '' 빈 경기장 | '-crowd' 관중 | '-ads' 바닥 광고
function courtFile(id, kind) {
  if (kind === '-ads') return `img/arenas/${id}-ads.webp`;
  return `img/arenas/${id}-${display.paint ? 'art' : 'pixel'}${kind}.${display.paint ? 'webp' : 'png'}`;
}
