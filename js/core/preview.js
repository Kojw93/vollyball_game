// =====================================================================
//  시즌 전 팀 전력 예측 (계산만 해요. 화면은 js/view/league-more.js)
//  - 선발 6명 + 리베로(후보는 조금만)의 능력치로 부문별 점수를 내고, 합친 "전력"(100점 만점)으로 예상 순위를 매겨요.
//  - 새 시즌을 시작할 때 정해서 시즌에 같이 저장해요 (season.preview). 시즌이 끝나면 감독상이 이 예상과 비교해요 (js/core/awards.js).
//  - 능력치는 원래 명단(js/core/teams.js buildTeam)을 써요. 게임에서 직접 고친 능력치는 안 들어가요.
//  - 부문의 몫과 후보의 몫은 임시값이에요. 여러 시즌을 돌려 본 결과와 순위가 비슷한지 확인했어요 (2026-12-27)
// =====================================================================

const score10 = (v) => 5 + tierOf(v); // 능력치(1~20) → V-리그 안에서 본 10점 만점 점수
const PREVIEW_RULES = {
  // 부문: [이름, 전력에서 차지하는 몫, 선수 한 명의 점수(V-리그 보통 선수가 5인 10점 만점, score10), { 포지션: 한 명의 몫 }]
  PARTS: {
    attack: ['공격', 0.3, (p) => score10(ATK_SKILL.level(p)), { OH: 1, OP: 1, MB: 0.7 }],
    receive: ['리시브·수비', 0.35, (p) => score10((p.skill * 2 + p.step + p.reflex + p.agility + p.predict) / 6), { L: 1, OH: 1 }],
    block: ['블로킹', 0.15, (p) => score10(p.block), { MB: 1, OP: 0.7, OH: 0.5, S: 0.5 }],
    serve: ['서브', 0.1, (p) => servePct(serveScore(p)) / 10, { S: 1, OH: 1, OP: 1, MB: 1 }],
    toss: ['토스', 0.1, (p) => score10(TOSS_RULES.avgLevel(p)), { S: 1 }],
  },
  BENCH: 0.15, // 후보(포지션마다 선발 다음으로 좋은 한 명)를 선발의 몇 배로 볼지
};

// 선발 6명 + 리베로. 이적시장을 열기 전이라 계약한 선수가 모자라면, 빈자리는 약한 선수(empty)가 있는 것으로 쳐요
const STARTERS = { S: 1, OH: 2, OP: 1, MB: 2, L: 1 };
const EMPTY_LEVEL = 4; // 빈자리의 능력치 (1~20, 임시)
function startersOf(t) {
  const list = [...t.lineup, t.libero].map((i) => t.roster[i]).filter(Boolean);
  for (const pos of TEAM_POS_ORDER) {
    const n = STARTERS[pos] - list.filter((p) => p.pos === pos).length;
    for (let i = 0; i < n; i++) {
      const v = EMPTY_LEVEL;
      list.push({ pos, empty: true, height: pos === 'L' ? 168 : 178, spike: v, block: v, skill: v, step: v, reflex: v, agility: v, predict: v, teamwork: v, toss: v, acc: v, pow: v, str: v, burst: v, swing: v, flex: v });
    }
  }
  return list;
}
// 팀 하나의 부문별 점수와 전력 { id, score, parts: { attack, … } } (모두 100점 만점, 소수 한 자리)
function teamPower(id) {
  const t = buildTeam(id);
  const starters = startersOf(t);
  const bench = TEAM_POS_ORDER.map((pos) => t.roster.filter((p) => p.pos === pos && !p.injured && !starters.includes(p))
    .sort((a, b) => starterScore(b) - starterScore(a))[0]).filter(Boolean);
  const parts = {};
  let score = 0;
  for (const [key, [, share, val, weight]] of Object.entries(PREVIEW_RULES.PARTS)) {
    let sum = 0, w = 0;
    for (const [list, k] of [[starters, 1], [bench, PREVIEW_RULES.BENCH]]) {
      for (const p of list) { const x = (weight[p.pos] || 0) * k; sum += val(p) * x; w += x; }
    }
    parts[key] = Math.round((sum / w) * 100) / 10;
    score += parts[key] * share;
  }
  return { id, score: Math.round(score * 10) / 10, parts };
}
// 모든 팀의 예측, 전력이 센 순서 [{ rank: 예상 순위, id, score, parts }]
function makePreview(teamIds) {
  return teamIds.map(teamPower).sort((a, b) => b.score - a.score).map((r, i) => ({ rank: i + 1, ...r }));
}
// 이 팀의 예상 순위 (예측이 없는 예전 시즌이면 null)
function previewRank(s, id) {
  const r = s.preview && s.preview.find((x) => x.id === id);
  return r ? r.rank : null;
}
if (typeof module !== 'undefined') module.exports = { PREVIEW_RULES, teamPower, makePreview };
