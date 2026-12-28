// =====================================================================
//  시상식 파일 (시즌이 끝나면 상 주기, 계산만 해요. 화면은 js/view/league-more.js)
//  - 실제 V-리그 여자부 시상식처럼 챔피언결정전까지 다 끝나면 한 번 정하고 시즌에 같이 저장해요 (season.awards).
//    정규리그 MVP · 챔피언결정전 MVP · 베스트7 · 영플레이어상 · 감독상
//    (페어플레이상·인기상 등은 게임에 근거가 될 기록이 없어서 뺐어요)
//  - 실제 규칙을 따른 것
//    · MVP·영플레이어상·감독상은 기자단 투표 (31명, 2024-25 시즌 투표 수)
//    · 베스트7 = 기록 60점 + 기자단 투표 40점. 부문 1위 100%, 2위 80%, 3위 60% … (세터 1, 리베로 1, 미들 2, 아웃사이드 2, 아포짓 1)
//      아포짓은 득점·공격·서브 20점씩, 세터는 세트 기록만 60점
//    · 영플레이어상 후보 = 이번 시즌과 직전 두 시즌에 신인 드래프트로 들어온 선수
//  - 임시로 정한 것 (AWARD_RULES 에서 바꿀 수 있어요)
//    · 기자가 표를 주는 기준 = 기록 점수 × 팀 성적, 기자마다 보는 눈이 조금씩 달라요 (랜덤)
//    · 감독상 = 승점 + 시즌 전 예상 순위(js/core/preview.js)보다 오른 만큼 더하기, 내려간 만큼 빼기 (12/27 사용자 결정, 숫자는 임시)
//    · 베스트7 의 아웃사이드 히터·미들 블로커·리베로 기록 부문
// =====================================================================

const AWARD_RULES = {
  REPORTERS: 31,
  NOISE: 0.1,   // 기자마다 평가가 달라지는 정도 (0 이면 모두 같은 선수에게)
  // 선수 기여 점수: 기록 하나에 몇 점으로 볼지 (임시)
  VALUE: { kill: 1, blk: 1, ace: 1, set: 0.12, dig: 0.1, recOk: 0.1, recE: -0.2, atkE: -0.3, atkB: -0.2, svE: -0.2 },
  TEAM: [1.2, 1.1, 1.05, 1, 0.95, 0.9, 0.85], // 정규리그 1위~7위 팀 선수에게 곱하는 값 (임시)
  COACH_CHAMP: 1.2,                          // 감독상: 우승 팀 감독의 승점에 곱하는 값 (임시)
  COACH_RISE: 20,                            // 감독상: 예상보다 한 순위 오를 때마다 더하는 점수, 내려가면 빼요 (임시)
  BEST7: [ // [포지션, 뽑는 수, 기록 부문들(60점을 똑같이 나눠요)]
    ['S', 1, ['set']],
    ['OH', 2, ['point', 'at', 'r']],
    ['MB', 2, ['b', 'sa', 'point']],
    ['OP', 1, ['point', 'at', 's']],
    ['L', 1, ['r', 'd']],
  ],
  BEST7_REC: 60, BEST7_VOTE: 40, BEST7_STEP: 0.2, // 순위가 하나 내려갈 때마다 20%씩 줄어요 (6위부터 0점)
  YOUNG_YEARS: 3, // 신인으로 들어온 해부터 몇 시즌 동안 후보인지
};
// 신인 드래프트로 들어온 해 (2024 = 2024-25 시즌 신인). 영플레이어상 후보를 고를 때 써요. 팀 id → { 등번호: 해 }
//  출처: KOVO 공식 홈페이지 선수 이력 (2026-12-27 확인). 2023년 이전 신인은 2026-27 시즌부터 후보가 아니라서 안 적었어요
const DRAFT_YEAR = {
  hk: { 18: 2025, 24: 2026, 22: 2026, 5: 2026 },
  gs: { 10: 2024, 12: 2024, 6: 2025, 2: 2025, 13: 2026, 16: 2026 },
  ex: { 19: 2024, 3: 2024, 7: 2024, 13: 2025, 1: 2025, 16: 2025, 15: 2026, 21: 2026, 20: 2026 },
  hd: { 11: 2024, 2: 2025, 17: 2025, 20: 2025, 19: 2026 },
  ibk: { 17: 2024, 25: 2024, 21: 2025, 20: 2025, 6: 2026, 10: 2026 },
  kgc: { 4: 2024, 23: 2025, 12: 2025, 2: 2026, 1: 2026 },
  soop: { 12: 2024, 18: 2025, 6: 2026, 7: 2026, 3: 2026 },
};

// 팀을 옮긴 선수는 원래 팀과 원래 번호로 찾아요
function draftYear(team, num) {
  const c = leagueSquads && (leagueSquads[team] || []).find((x) => x.num === num);
  if (c && c.dy) return c.dy; // 게임에서 드래프트로 뽑은 신인 (js/core/draft.js)
  const w = playerByNumber(team, num);
  const [t, n] = w ? w.id.split(':') : [team, num];
  return (DRAFT_YEAR[t] || {})[n];
}

const playerValue = (L) => Object.entries(AWARD_RULES.VALUE).reduce((s, [k, w]) => s + (L[k] || 0) * w, 0);
// 평균 0 의 종 모양 랜덤 (대부분 -2 ~ 2)
const bell = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
// 기자단 투표: 후보 [{ score, ... }] 에서 기자마다 가장 좋게 본 n명에게 한 표씩. 표가 많은 순서로 돌려줘요 (votes 를 붙여서)
function pressVote(cands, n, rand) {
  const list = cands.filter((c) => c.score > 0).map((c) => ({ ...c, votes: 0 }));
  for (let i = 0; i < AWARD_RULES.REPORTERS; i++) {
    list.map((c) => ({ c, s: c.score * (1 + AWARD_RULES.NOISE * bell(rand)) }))
      .sort((a, b) => b.s - a.s).slice(0, n).forEach((x) => { x.c.votes++; });
  }
  return list.sort((a, b) => b.votes - a.votes || b.score - a.score);
}

// 베스트7 한 포지션: 기록 점수(rec, 60점 만점)에 기자단 투표 순위(40점)를 더해서 n명. 고교·대학·실업 시상식(amaleague.js)도 써요
const best7Step = (rank) => Math.max(0, 1 - AWARD_RULES.BEST7_STEP * (rank - 1));
function voteBest(cands, n, rand) {
  const voted = pressVote(cands, n, rand);
  let rank = 0;
  voted.forEach((c, i) => {
    if (!i || voted[i - 1].votes !== c.votes) rank = i + 1; // 표가 같으면 같은 순위
    c.total = c.rec + (c.votes ? AWARD_RULES.BEST7_VOTE * best7Step(rank) : 0);
  });
  voted.sort((a, b) => b.total - a.total || b.votes - a.votes || b.rec - a.rec);
  return voted.slice(0, n).map((c) => ({ ...c.who, rec: Math.round(c.rec), votes: c.votes, total: Math.round(c.total) }));
}

// 시즌이 끝났을 때 상 정하기 (봄배구까지 끝난 시즌만). 돌려주는 값은 그대로 저장돼요
function makeAwards(s, rand = Math.random) {
  const R = AWARD_RULES;
  const st = standings(s);
  const teamMul = {};
  st.forEach((r, i) => { teamMul[r.id] = R.TEAM[i] || 1; });
  const players = rankPlayers(seasonStats(s));
  const who = (p) => ({ team: p.team, num: p.L.num, name: p.L.name, pos: p.L.pos });
  const top3 = (list, extra) => list.filter((c) => c.votes).slice(0, 3).map((c) => ({ ...c.who, votes: c.votes, ...(extra ? extra(c) : {}) }));
  const byValue = (list, mul) => list.map((p) => ({ who: who(p), score: playerValue(p.L) * mul(p) }));

  // 베스트7: 같은 포지션끼리 기록 순위를 매겨 60점, 기자단 투표 순위로 40점
  const best7 = [];
  for (const [pos, n, cats] of R.BEST7) {
    const rec = new Map();
    for (const id of cats) {
      for (const x of rankList(players, id, pos)) rec.set(x.L, (rec.get(x.L) || 0) + (R.BEST7_REC / cats.length) * best7Step(x.rank));
    }
    const cands = players.filter((p) => rec.get(p.L) > 0).map((p) => ({ who: who(p), rec: rec.get(p.L), score: rec.get(p.L) * teamMul[p.team] }));
    best7.push(...voteBest(cands, n, rand));
  }

  // 챔피언결정전 MVP: 우승 팀에서 챔프전 기록이 좋은 선수
  const champ = s.post.champion;
  const finals = rankPlayers(statsOfDays(s, (d) => d.post === 'final')).filter((p) => p.team === champ);
  const year = seasonYear(s);
  const young = players.filter((p) => { const y = draftYear(p.team, p.L.num); return y && y <= year && y > year - R.YOUNG_YEARS; });
  const coaches = st.map((r) => {
    const pred = previewRank(s, r.id); // 예측이 없는 시즌이면 승점만 봐요
    const rise = pred ? pred - r.rank : 0;
    const pts = r.pts * LEAGUE_RULES.ROUNDS / s.rounds; // 라운드가 적은 시즌은 승점도 적어서 6라운드만큼으로 늘려서 비교해요
    return { who: { team: r.id, name: teamInfo(r.id).coach, rank: r.rank, pred }, score: pts * (r.id === champ ? R.COACH_CHAMP : 1) + rise * R.COACH_RISE };
  });
  return {
    reporters: R.REPORTERS,
    mvp: top3(pressVote(byValue(players, (p) => teamMul[p.team]), 1, rand)),
    finalMvp: top3(pressVote(byValue(finals, () => 1), 1, rand)),
    young: top3(pressVote(byValue(young, () => 1), 1, rand)),
    coach: top3(pressVote(coaches, 1, rand)),
    best7,
  };
}

// 끝난 시즌인데 상을 아직 안 정했으면 정해요 (js/core/league.js advancePost 에서 우승 팀이 나올 때)
function ensureAwards(s) {
  if (!s || s.awards || !s.post || !s.post.champion) return false;
  s.awards = makeAwards(s);
  return true;
}
if (typeof module !== 'undefined') module.exports = { AWARD_RULES, makeAwards };
