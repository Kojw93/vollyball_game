// =====================================================================
//  세이브 슬롯 요약 (슬롯 고르기 화면에 보여줄 내용)
//  - 실제 저장·불러오기는 js/core/storage.js, 화면은 js/view/slots.js 가 해요.
// =====================================================================

// 슬롯 하나 요약: { n, type, format(경기 방식), active, used, savedAt, teams:{our,opp}, season, match }
//  type = 'league' | 'practice' | null (빈 슬롯). 슬롯 하나에는 둘 중 하나만 저장돼요 (js/core/storage.js)
function slotSummary(n) {
  const type = slotType(n);
  const out = { n, type, format: formatId(slotLoad(n, 'vb_format_v1', 'real')), active: n === activeSlot, used: !!type || slotUsed(n), savedAt: slotSavedAt(n), teams: null, season: null, match: null, scenario: null };
  if (!out.used) return out;
  const t = { ...DEFAULT_TEAMS, ...slotLoad(n, 'vb_teams_v1', {}) };
  out.teams = { our: teamInfo(t.our).name, opp: teamInfo(t.opp).name };
  const s = slotLoad(n, 'vb_season_v1', null);
  if (s && Array.isArray(s.days)) {
    try {
      const row = s.my && standings(s).find((r) => r.id === s.my);
      out.season = {
        name: s.name, my: s.my ? teamInfo(s.my).name : null, rank: row && row.played ? row.rank : null, // 아직 안 했으면 순위 없음
        played: gamesPlayed(s), total: gamesTotal(s), over: !nextGame(s), pending: !!s.pending,
        post: !!s.post, champion: s.post && s.post.champion ? teamInfo(s.post.champion).name : null,
      };
    } catch (e) { out.season = null; } // 망가진 저장은 요약만 빼요
  }
  const sc = slotLoad(n, 'vb_scenario_v1', null);
  const info = sc && typeof scenarioInfo === 'function' && scenarioInfo(sc.id);
  if (info) {
    const res = (sc.results || []).filter(Boolean).map((r) => setsWon(r.hist));
    const next = info.stages[sc.pending != null ? sc.pending : sc.stage];
    out.scenario = { title: info.title, done: res.length, total: info.stages.length, over: sc.stage >= info.stages.length,
      win: res.filter((r) => r.our > r.opp).length, lose: res.filter((r) => r.our < r.opp).length,
      pending: sc.pending != null, next: next ? teamInfo(next.opp).name : '' };
  }
  const m = slotLoad(n, 'vb_match_v1', null);
  if (m && m.score && m.sets) {
    out.match = { setNo: m.setNo || 1, score: m.score, sets: m.sets, over: !!m.matchOver,
      started: (m.setNo || 1) > 1 || m.score.our + m.score.opp > 0 };
  }
  return out;
}
const allSlots = () => Array.from({ length: SLOT_COUNT }, (_, i) => slotSummary(i + 1));
