// =====================================================================
//  시나리오 모드 (계산만, 화면은 js/view/scenario.js)
//  - 정해진 상대들과 순서대로 한 경기씩 해요. 지금은 "신인감독 김연경" 시즌 1 · 시즌 2 두 개예요.
//  - 출처: 나무위키 "필승 원더독스" · "필승 원더독스/역대 전적/시즌 1" (2026-12-19에 확인)
//    · 원더독스 선수단 = 시즌 1 명단 14명 (번호·이름·포지션)
//    · 상대 팀 = 그 경기에 선발로 나온 7명만 알려져 있어서 7명뿐이에요 (교체 선수 없음)
//    · 경기마다 원더독스 선발도 실제 경기 선발로 시작해요 (선발 고르기 화면에서 바꿀 수 있어요)
//  - 키(cm): 원더독스는 나무위키 "필승 원더독스/선수단/2025-26 시즌" 표 (최수빈은 키가 안 나와 있어서 임시값).
//    상대 팀은 지금 프로 선수인 사람만 2026-27 선수 등록 현황의 키를 넣었어요 (IBK·정관장·흥국생명 전원,
//    근영여고 오은채·유다은·정솔민. 이호빈·안예림은 나무위키 선수 문서·기사).
//    슈지츠고는 2026 봄 고교배구(같은 학년도) 등록 명단의 키 (미츠모리 아이리는 명단에 없어서 임시값).
//    나머지 아마추어 선수(근영여고 4명, 광주여대, 수원시청)는 키를 찾을 수 없어서 포지션별 임시 키.
//  - 시즌 2 (2026-12-27 최종회): 나무위키 "필승 원더독스/선수단/2026-27 시즌" · "필승 원더독스/역대 전적/시즌 2"
//    (2026-12-15 저장본으로 확인). 방송된 경기까지만 실제 결과가 있어요 (아직 안 나온 경기는 real: null).
//    · 원더독스 선수단 = 시즌 2 명단 16명 + 키(cm). 중간에 합류한 선수(츠바키·윤결 등)도 처음부터 있어요 (임시).
//    · 상대 팀은 선발 7명만. 프로 선수는 2026-27 리그 명단의 번호·키, 슈지츠고는 2026 봄 고교배구 명단의 키.
//      번호를 모르는 선수(슈지츠고·포항시체육회·라오까이·경일대)는 1~7 임시 번호예요.
//    · 7번째 SOOP 경기는 선발이 아직 안 알려져서 리그 SOOP 팀(2026-27 명단 전체)을 그대로 써요.
//  - 능력치는 js/core/scenario-ratings.js 가 정해요 (프로·실업 선수와 연동, 나머지는 기록이나 팀 수준으로).
//  - 옷 색은 Claude가 임시로 고른 값이에요 (실제 색 아님).
//  - 진행: 경기를 이기든 지든 끝나면 다음 상대가 열려요 (실제 방송도 진 다음에 계속했어요).
//    결과는 실제 방송 결과와 나란히 보여줘요.
//  - 저장: 슬롯 종류 'scenario' (js/core/storage.js). 진행 상태는 vb_scenario_v1,
//    경기 데이터(두 팀·선수단·점수)는 연습 경기와 같은 저장 이름을 써요 (슬롯 하나에 한 종류만 있어서 안 겹쳐요).
// =====================================================================

// 시나리오에 나오는 팀 (teams.js 의 리그 팀과 같은 모양. 포지션 줄은 "번호 이름 키")
//  pickName = 연습 경기에서도 고를 수 있는 팀의 이름, club = 경기장·감독을 같이 쓰는 팀
const SCENARIO_TEAMS = [
  { id: 'wd', color: { home: '#f07c1e', libero: '#1d9ad6' }, name: '원더독스', pickName: '원더독스 시즌 1', full: '필승 원더독스', coach: '김연경',
    S: '6 이나연 173, 2 이진 173, 14 구솔 181',
    OH: '19 표승주(C) 182, 3 인쿠시 179, 8 백채림 173, 1 한송희 172, 10 타미라 175',
    OP: '9 윤영인 178',
    MB: '15 문명화 189, 7 김나희(VC) 178, 5 김현정 180',
    L: '23 구혜인 169, 17 최수빈' },
  { id: 'wd_gy', color: { home: '#2e7d32', libero: '#f2b705' }, name: '근영여고', full: '전주 근영여자고등학교',
    S: '3 반예빈', OH: '14 진수민, 7 김윤하', OP: '1 오은채 180', MB: '17 유다은 177, 4 이다온', L: '9 정솔민(C) 167' },
  { id: 'wd_ibk', color: { home: '#0a5cc2', libero: '#f2b705' }, name: 'IBK기업은행', full: '화성 IBK기업은행 알토스 (2025)',
    S: '5 김하경 174', OH: '15 황민경(C) 174, 10 고의정 181', OP: '22 전수민 176', MB: '12 김채연 184, 13 최정민 180', L: '14 김채원 167' },
  { id: 'wd_shu', color: { home: '#6a1b9a', libero: '#f2b705' }, name: '슈지츠고', full: '오카야마 슈지츠고등학교 (일본)',
    S: '5 카토 우타 162', OH: '6 요시모토 카나데 173, 7 미츠모리 아이리', OP: '2 우시다 오토하 180', MB: '3 이시다 메구미 173, 1 히루마 미하루 175', L: '4 센바 코코로(C) 160' },
  { id: 'wd_gwu', color: { home: '#00838f', libero: '#e5267b' }, name: '광주여대', full: '광주여자대학교',
    S: '3 손은진(C)', OH: '14 김아현, 13 차예진', OP: '12 김나현', MB: '7 김수빈, 17 김연화', L: '10 배은미' },
  { id: 'wd_sw', color: { home: '#1b3f8b', libero: '#f2b705' }, name: '수원시청', full: '수원시청 배구단',
    S: '23 강보민', OH: '19 최윤이(C), 22 이연재', OP: '11 박현주', MB: '12 이예담, 18 김보빈', L: '7 한수아' },
  { id: 'wd_kgc', color: { home: '#c8102e', libero: '#f2b705' }, name: '정관장', full: '대전 정관장 레드스파크스 (2025)',
    S: '19 최서현 176', OH: '11 곽선옥 176, 4 전다빈 175', OP: '16 신은지 177', MB: '12 이호빈 182, 2 안예림 182', L: '20 최효서 167' },
  { id: 'wd_hk', color: { home: '#e5267b', libero: '#1fa39a' }, name: '흥국생명', full: '인천 흥국생명 핑크스파이더스 (2025)',
    S: '18 김다솔 173', OH: '7 최은지(C) 182, 1 김다은 180', OP: '22 문지윤 181', MB: '21 임혜림 184, 9 변지수 181', L: '8 도수빈 165' },

  // ---------- 시즌 2 (2026) ----------
  { id: 'wd2', color: { home: '#f07c1e', libero: '#1d9ad6' }, name: '원더독스', pickName: '원더독스 시즌 2', club: 'wd', full: '필승 원더독스 (시즌 2)', coach: '김연경',
    S: '2 하효림 171, 18 김다솔(VC) 173, 15 츠바키 172',
    OH: '3 인쿠시 179, 8 백채림 173, 17 지민경 184, 21 이예은 176, 5 김윤하 177, 1 한송희 172',
    OP: '9 윤영인 178, 4 황연주 178',
    MB: '14 이호빈 182, 6 김보빈 180, 19 이예담 185, 13 윤결 185',
    L: '12 채선아(C) 176, 7 서유경 167' },
  { id: 'wd2_shu', color: { home: '#6a1b9a', libero: '#f2b705' }, name: '슈지츠고', full: '오카야마 슈지츠고등학교 (일본, 2026)',
    S: '1 카토 우타 162', OH: '2 요시모토 카나데 173, 3 오오니시 유키지', OP: '4 아베 메이 165', MB: '5 미야케 히나 173, 6 미야모토 리오', L: '7 한바라 스즈코 164' },
  { id: 'wd2_hk', color: { home: '#e5267b', libero: '#1fa39a' }, name: '흥국생명', full: '인천 흥국생명 핑크스파이더스 (2026)',
    S: '33 이나연 173', OH: '7 최은지 182, 19 표승주 182', OP: '1 김다은 180', MB: '9 변지수 181, 21 임혜림 184', L: '20 박수연 176' },
  { id: 'wd2_ph', color: { home: '#1565c0', libero: '#f2b705' }, name: '포항시체육회', full: '포항시체육회 배구단',
    S: '1 최영혜', OH: '2 이현지, 3 박경현', OP: '4 박현주', MB: '5 이호빈 182, 6 오나영', L: '7 채선아 176' },
  { id: 'wd2_lc', color: { home: '#d32f2f', libero: '#f2b705' }, name: '라오까이', full: 'HCDG 라오까이 (베트남)',
    S: '1 티차야 분럿', OH: '2 호앙 홍 하인, 3 부이 홍 늉', OP: '4 응우옌 티 끼에우 오아인', MB: '5 찐 티 후옌, 6 농 투이 아인', L: '7 팜 티 카인 런' },
  { id: 'wd2_hd', color: { home: '#11875d', libero: '#8e44ad' }, name: '현대건설', full: '수원 현대건설 힐스테이트 (2026)',
    S: '99 구솔 181', OH: '2 이채영 180, 28 이한비 178', OP: '20 이민영 173', MB: '10 배유나 182, 11 강서우 184', L: '8 김연견 163' },
  { id: 'wd2_ku', color: { home: '#00695c', libero: '#e5267b' }, name: '경일대', full: '경일대학교 배구부',
    S: '1 서윤아', OH: '2 고서현, 3 서가은', OP: '4 문선화', MB: '5 손채진, 6 김예원', L: '7 공영은' },
];
EXTRA_TEAMS.push(...SCENARIO_TEAMS.map((t) => ({ ...t, rate: (p) => scenarioRating(t.id, p) }))); // 능력치는 js/core/scenario-ratings.js

// 시나리오 목록. stages = 순서대로 할 경기
//  starters = 그 경기 원더독스 실제 선발 (S 세터, OH 두 명, OP, MB 두 명, L 리베로)
//  starters = null 이면 아직 모르는 경기 → 원더독스 기본 선발 (능력치 좋은 순)
//  real = 실제 방송 결과 (원더독스 쪽이 앞 숫자). null 이면 실제 결과를 아직 몰라요
//  source = 시나리오 메뉴 맨 아래에 보여줄 출처·안내
const SCENARIOS = [
  {
    id: 'wonder1', our: 'wd',
    title: '신인감독 김연경', sub: '시즌 1 · 필승 원더독스',
    desc: '김연경 감독이 이끄는 필승 원더독스. 방출·은퇴 선수들이 모인 팀으로 고등학교부터 프로 팀까지 7번의 경기를 차례로 치러요.',
    source: '출처: 나무위키 "필승 원더독스" 시즌 1 명단·전적. 상대 팀은 그 경기 선발 7명만 알려져 있어서 교체 선수가 없어요.',
    stages: [
      { opp: 'wd_gy', starters: { S: '이나연', OH: ['백채림', '인쿠시'], OP: '윤영인', MB: ['문명화', '김나희'], L: '구혜인' },
        real: [[25, 19], [20, 25], [25, 22], [25, 22]] },
      { opp: 'wd_ibk', starters: { S: '이진', OH: ['표승주', '인쿠시'], OP: '윤영인', MB: ['김나희', '김현정'], L: '구혜인' },
        real: [[17, 25], [28, 26], [21, 25], [18, 25]] },
      { opp: 'wd_shu', starters: { S: '이나연', OH: ['표승주', '백채림'], OP: '윤영인', MB: ['문명화', '김현정'], L: '구혜인' },
        real: [[25, 23], [25, 22], [22, 25], [23, 25], [11, 15]] },
      { opp: 'wd_gwu', starters: { S: '이나연', OH: ['표승주', '인쿠시'], OP: '백채림', MB: ['문명화', '김나희'], L: '구혜인' },
        real: [[25, 20], [25, 9], [25, 21]] },
      { opp: 'wd_sw', starters: { S: '구솔', OH: ['표승주', '인쿠시'], OP: '한송희', MB: ['문명화', '김나희'], L: '구혜인' },
        real: [[25, 19], [25, 18], [25, 16]] },
      { opp: 'wd_kgc', starters: { S: '구솔', OH: ['표승주', '인쿠시'], OP: '한송희', MB: ['문명화', '김현정'], L: '구혜인' },
        real: [[23, 25], [25, 20], [25, 17], [25, 19]] },
      { opp: 'wd_hk', starters: { S: '이나연', OH: ['표승주', '인쿠시'], OP: '한송희', MB: ['문명화', '김현정'], L: '구혜인' },
        real: [[25, 23], [25, 19], [25, 23]] },
    ],
  },
  {
    id: 'wonder2', our: 'wd2',
    title: '신인감독 김연경', sub: '시즌 2 · 필승 원더독스 (2026)',
    desc: '다시 모인 필승 원더독스. 일본 고교 강호 슈지츠고와 다시 붙고, 프로 팀·실업 팀·베트남 원정·대학 팀까지 차례로 치러요. 모두 7경기예요.',
    source: '출처: 나무위키 "필승 원더독스" 시즌 2 명단·전적 (2026-12-15 확인), 경일대 경기 결과는 방송 정리 글 (2026-12-28 확인). 7번째 경기는 실제 결과를 아직 못 찾았어요. '
      + '상대 팀은 선발 7명만 알려져 있어서 교체 선수가 없고, 번호를 모르는 선수는 임시 번호예요. '
      + '포항시체육회 경기에서 채선아·이호빈은 실제로 포항 쪽으로 뛰었어요 (원더독스 후보에는 그대로 있어요). '
      + 'SOOP 경기는 선발이 아직 안 알려져서 리그 SOOP 팀 명단을 그대로 써요.',
    stages: [
      { opp: 'wd2_shu', starters: { S: '하효림', OH: ['백채림', '인쿠시'], OP: '윤영인', MB: ['이호빈', '김보빈'], L: '채선아' },
        real: [[18, 25], [14, 25], [25, 21], [25, 22], [18, 16]] },
      { opp: 'wd2_hk', starters: { S: '하효림', OH: ['인쿠시', '백채림'], OP: '윤영인', MB: ['이호빈', '김보빈'], L: '채선아' },
        real: [[21, 25], [16, 25], [25, 15], [25, 22], [15, 13]] },
      { opp: 'wd2_ph', starters: { S: '김다솔', OH: ['인쿠시', '백채림'], OP: '윤영인', MB: ['김보빈', '이예담'], L: '서유경' },
        real: [[25, 19], [25, 16], [22, 25], [25, 21]] },
      { opp: 'wd2_lc', starters: { S: '하효림', OH: ['지민경', '백채림'], OP: '황연주', MB: ['이예담', '이호빈'], L: '채선아' },
        real: [[25, 19], [25, 14], [23, 25], [25, 23]] },
      { opp: 'wd2_hd', starters: { S: '하효림', OH: ['인쿠시', '백채림'], OP: '황연주', MB: ['이예담', '이호빈'], L: '채선아' },
        real: [[25, 27], [22, 25], [22, 25]] },
      { opp: 'wd2_ku', starters: { S: '김다솔', OH: ['인쿠시', '이예은'], OP: '윤영인', MB: ['이예담', '김보빈'], L: '채선아' },
        real: [[25, 11], [25, 16], [25, 18]] },
      { opp: 'soop', starters: null, real: null },
    ],
  },
];
const scenarioInfo = (id) => SCENARIOS.find((s) => s.id === id) || null;

// 세트 결과 [[우리, 상대], ...] → { our, opp } 이긴 세트 수
const setsWon = (hist) => hist.reduce((a, [o, p]) => (o > p ? { ...a, our: a.our + 1 } : { ...a, opp: a.opp + 1 }), { our: 0, opp: 0 });

// ---------- 진행 상태 ----------
//  { id, stage: 다음에 할 경기 번호(0부터, 다 끝나면 stages.length), results: [{ hist, box }], pending: 진행 중인 경기 번호 | null }
let scenario = load('vb_scenario_v1', null);
if (scenario && !scenarioInfo(scenario.id)) scenario = null;
const saveScenario = () => save('vb_scenario_v1', scenario);
function newScenario(id) {
  if (!scenarioInfo(id)) return null;
  scenario = { id, stage: 0, results: [], pending: null };
  saveScenario();
  return scenario;
}
const scenarioPending = () => (scenario && scenario.pending != null ? scenario.pending : null);
const scenarioOver = () => !!scenario && scenario.stage >= scenarioInfo(scenario.id).stages.length;

// 그 경기 원더독스 선발 → 6자리 명단 순서 번호 · 리베로 (이름이 없으면 그 팀 기본 선발로)
function stageLineup(roster, st) {
  const find = (name) => roster.findIndex((p) => p.name === name);
  const byRotPos = [st.S, st.OH[0], st.MB[0], st.OP, st.OH[1], st.MB[1]].map(find);
  const libero = find(st.L);
  if (byRotPos.some((i) => i < 0) || new Set(byRotPos).size !== 6) return null;
  const lineup = [];
  START_ROT.forEach((slot, k) => { lineup[slot] = byRotPos[k]; });
  return { lineup, libero: libero >= 0 ? libero : null };
}
// 진행 중인 경기가 있으면 그 경기 원더독스 선발을 기본 선발로 (페이지를 다시 열 때도, js/core/game.js loadGameState)
function applyStageLineup() {
  if (!scenario || game.teams.our !== scenarioInfo(scenario.id).our) return;
  const i = scenario.pending != null ? scenario.pending : scenario.stage;
  const st = scenarioInfo(scenario.id).stages[i];
  if (!st) return;
  const lu = (st.starters && stageLineup(game.roster.our, st.starters)) || buildTeam(scenarioInfo(scenario.id).our); // 선발을 모르면 기본 선발
  if (!lu) return;
  DEFAULT_LINEUP.our = lu.lineup;
  if (lu.libero != null) DEFAULT_LIBERO.our = lu.libero;
}

// 다음 경기를 경기 메뉴에 열기: 우리 팀 vs 이번 상대, 1세트 0:0 부터 (체력 다 회복)
//  우리 팀 선수단(능력치 고친 것)은 경기마다 그대로 이어져요
function openScenarioGame() {
  if (!scenario || scenarioOver() || !canChangeMode()) return false;
  if (scenario.pending != null) return true; // 이미 열려 있어요
  const sc = scenarioInfo(scenario.id);
  const st = sc.stages[scenario.stage];
  if (game.teams.our !== sc.our) chooseTeam('our', sc.our);
  else restAll('our', 1e9);
  scenario.pending = scenario.stage;
  applyStageLineup();
  chooseTeam('opp', st.opp); // 경기도 1세트 0:0 으로 새로 (우리 선발은 위에서 정한 실제 선발)
  match.scenarioDone = false;
  saveMatch();
  saveScenario();
  ui.score();
  ui.scenario();
  return true;
}

// 경기 메뉴의 경기가 끝났을 때 (js/core/game.js endPoint)
function scenarioMatchDone() {
  if (!scenario || scenario.pending == null || !match.matchOver) return;
  scenario.results[scenario.pending] = { hist: match.history.map((s) => [s.our, s.opp]), box: packBox(match.box) };
  scenario.stage = scenario.pending + 1;
  scenario.pending = null;
  match.scenarioDone = true; // 경기 화면의 "다음" 버튼이 새 경기 대신 시나리오 메뉴로 가요
  saveMatch();
  saveScenario();
  ui.scenario();
}

// 처음부터 다시 (우리 팀 선수단도 새로)
function restartScenario() {
  if (!scenario || !canChangeMode()) return false;
  const id = scenario.id;
  newScenario(id);
  save('vb_our_v2', null);
  const sc = scenarioInfo(id);
  chooseTeam('our', sc.our);
  ui.scenario();
  return true;
}

if (typeof module !== 'undefined') module.exports = { SCENARIOS, SCENARIO_TEAMS, setsWon, stageLineup };
