// =====================================================================
//  시나리오 팀 선수의 능력치 (팀 명단은 js/core/scenario.js). 2026-12-28 사용자 요청: 프로·실업 선수와 연동
//  1) 게임의 프로 7팀·실업 4팀에 있는 선수 → 그 능력치를 그대로 써요 (js/core/ratings.js · js/core/corps.js 를 고치면 여기도 같이 바뀌어요)
//  2) 지금은 그 팀들에 없지만 기록이 있는 선수 → SCENARIO_PEOPLE
//  3) 개인 기록이 없는 고교·대학·베트남 선수 → 팀 수준 하나로 (SCENARIO_LEVEL). 같은 팀이면 포지션별로 능력치가 같아요
//  시나리오 명단에 키가 없는 선수는 1)·2) 의 키도 써요
// =====================================================================
// 능력치 순서는 js/core/ratings.js RATING_KEYS (서브 정확도, 서브 파워, 리시브 기술, 스텝, 반사신경, 민첩성, 궤적 예측, 토스, 공격, 블로킹)
//  기록은 KOVO 공식 기록이고, 프로 선수와 같은 식(tools/make-ratings.js)으로 바꿨어요
const SCENARIO_PEOPLE = {
  인쿠시: { r: [9, 6, 6, 7, 5, 7, 7, 5, 6, 3] },   // 정관장 2025-26 시즌 (43세트, 공격 294번)
  황연주: { r: [7, 8, 5, 3, 6, 4, 4, 5, 7, 4] },   // 도로공사 2025-26 시즌 (29세트)에 그 전 시즌을 절반만 섞음
  이예담: { r: [3, 6, 3, 3, 5, 3, 2, 3, 4, 7] },   // 2022~25 프로 기록과 2025 단양 대회 (뛴 세트가 적어요)
  최수빈: { r: [2, 1, 9, 10, 9, 11, 10, 7, 1, 1] }, // 리베로로 뛴 2021~23 두 시즌
  구혜인: { r: [1, 1, 11, 10, 9, 10, 10, 7, 1, 1], pos: 'L' }, // 수원에서는 아웃사이드 히터지만 여기서는 리베로. 단양 대회 리시브 88번·디그 123번으로 계산
  안예림: { r: [5, 6, 3, 2, 6, 3, 1, 3, 4, 5], pos: 'MB' },    // 양산에서는 세터지만 정관장 때는 미들 블로커로 나왔어요 (단양 대회 기록)
  손은진: { r: [8, 2, 5, 4, 4, 4, 5, 7, 3, 1], height: 170 },  // 대구시청 때 단양 대회 (10세트)
  츠바키: { r: [9, 6, 5, 6, 6, 6, 6, 9, 3, 2] },   // 임시: 프로 기록 없음. 2024 U18 아시아선수권 베스트 세터 → 프로 후보 세터 수준
  타미라: { r: [8, 7, 6, 6, 5, 6, 6, 5, 5, 2] },   // 임시: 기록을 못 찾아서 실업팀 아웃사이드 히터 평균쯤
};
// 이름이 같은 선수가 둘일 때: 어느 팀 선수인지 (null = 게임에 있는 선수와 다른 사람)
const SCENARIO_SAME_NAME = { 김다은: 'hk', 'wd_gwu:김수빈': null };
// 팀 수준. 0 = 지금 프로 국내 선수의 평균, -2 ≒ 보통 대학팀 (js/core/amateur.js RATE 와 같은 자)
//  방송에서 원더독스와 붙은 경기의 점수 비율과 비슷하게 나오도록 정했어요 (경기마다 48번씩 돌려서 비교, 2026-12-28)
const SCENARIO_LEVEL = {
  wd_gy: -0.6,                 // 근영여고. 오은채·유다은·정솔민·김윤하는 지금 프로·실업 능력치
  wd_shu: 0.1, wd2_shu: 0.1,   // 슈지츠고 (일본 고교 강호. 원더독스와 두 번 다 5세트까지 갔어요)
  wd_gwu: -2.3, wd2_ku: -2.8,  // 광주여대, 경일대
  wd2_lc: -1.3,                // 라오까이 (베트남)
};

// 시나리오 팀 선수 한 명의 { linked, ratings, height } (teams.js originalPeople 이 불러요). linked = 능력치를 따로 정한 선수 (예전 저장을 바꿀 때 봐요)
function scenarioRating(team, { name, pos, height }) {
  const own = SCENARIO_PEOPLE[name], key = `${team}:${name}`;
  const toMap = (r) => Object.fromEntries(RATING_KEYS.map((k, i) => [k, r[i]]));
  if (own && (!own.pos || own.pos === pos)) return { linked: true, ratings: toMap(own.r), height: height || own.height || null };
  const at = key in SCENARIO_SAME_NAME ? SCENARIO_SAME_NAME[key] : SCENARIO_SAME_NAME[name];
  if (at !== null) {
    for (const t of TEAM_DATA) {
      if (at && at !== t.id) continue;
      const p = originalPeople(t.id).find((q) => q.name === name);
      if (p) return { linked: true, ratings: ratingOf(t.id, name), height: height || p.height };
    }
    for (const list of Object.values(CORPS)) {
      const p = list.find((q) => q[0] === name);
      if (p) return { linked: true, ratings: toMap(p[5]), height: height || p[3] };
    }
  }
  const q = SCENARIO_LEVEL[team];
  return q == null ? {} : { linked: true, ratings: toMap(AMATEUR.RATE[pos].map(([mean, up]) => toAbility(mean + up * q))) };
}
