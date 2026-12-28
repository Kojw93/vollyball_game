// =====================================================================
//  선수 랭킹 파일 (리그 항목별 개인 순위, 계산만 해요. 화면은 js/view/league-more.js)
//  - 항목과 기준은 KOVO 공식 기록실(kovo.co.kr)의 여자부 선수 순위와 같아요 (2026-12-27 확인).
//    limit = 팀 전체 시도 중 이 선수의 몫(점유율, %)이 이만큼은 돼야 순위에 들어가요.
//      (조금만 뛰고 성공률이 높은 선수가 1위가 되지 않게)
//    세트당 = 성공 ÷ 뛴 세트, 리시브 효율 = (정확 − 실패) ÷ 시도,
//    수비 = (리시브 정확 − 실패 + 디그 성공) ÷ 뛴 세트
//  - 시즌 기록은 js/core/league.js seasonStats (정규리그만, 봄배구는 빼요)
// =====================================================================

const atkRank = (id, name, type) => ({
  id, name, unit: '%', what: '성공률', limits: [[(L) => (type ? L.t[type].a : L.atk), 20]],
  val: (L) => { const x = type ? L.t[type] : { a: L.atk, k: L.kill }; return x.a ? (x.k / x.a) * 100 : 0; },
  sub: (L) => (type ? `${L.t[type].k}/${L.t[type].a}` : `${L.kill}/${L.atk}`), subName: '성공/시도',
});
const setRank = (id, name, what, ok, tries, limit) => ({
  id, name, unit: '', what: '세트당', limits: [[tries, limit]],
  val: (L) => (L.sets ? ok(L) / L.sets : 0), sub: (L) => `${ok(L)}개`, subName: what,
});
const RANKS = [
  { id: 'point', name: '득점', unit: '점', what: '득점', int: true, limits: [],
    val: (L) => L.kill + L.blk + L.ace, sub: (L) => `${L.kill}·${L.blk}·${L.ace}`, subName: '공격·블로킹·서브' },
  atkRank('at', '공격 종합', null),
  setRank('s', '서브', '에이스', (L) => L.ace, (L) => L.sv, 10),
  setRank('b', '블로킹', '블로킹 득점', (L) => L.blk, (L) => L.blkA, 15),
  { id: 'r', name: '리시브', unit: '%', what: '효율', limits: [[(L) => L.rec, 15]],
    val: (L) => (L.rec ? ((L.recOk - L.recE) / L.rec) * 100 : 0), sub: (L) => `${L.recOk}/${L.rec}`, subName: '정확/시도' },
  setRank('d', '디그', '디그 성공', (L) => L.dig, (L) => L.digA, 15),
  setRank('set', '세트', '세트 성공', (L) => L.set, (L) => L.setA, 30),
  { id: 'rd', name: '수비', unit: '', what: '세트당', limits: [[(L) => L.rec, 15], [(L) => L.digA, 15]],
    val: (L) => (L.sets ? (L.recOk - L.recE + L.dig) / L.sets : 0), sub: (L) => `${L.recOk}·${L.dig}`, subName: '리시브 정확·디그 성공' },
  atkRank('oa', '오픈 공격', 'open'), atkRank('ta', '시간차', 'time'), atkRank('ea', '이동 공격', 'move'),
  atkRank('ba', '후위 공격', 'back'), atkRank('sa', '속공', 'quick'), atkRank('csa', '퀵오픈', 'qopen'),
];
const rankInfo = (id) => RANKS.find((r) => r.id === id);

// 시즌 기록(seasonStats)을 선수 한 줄씩으로 펴기 [{ team, L(기록 줄), tm(팀 합계) }]
//  시즌 중에 팀을 옮긴 선수는 두 팀 기록을 더해서 지금 팀 선수로 넣어요 (점유율은 지금 팀 합계와 비교). squads = 그 시즌의 명단
function rankPlayers(ss, squads = leagueSquads) {
  ss = joinMoved(ss, squads);
  const out = [];
  for (const [team, x] of Object.entries(ss)) {
    const lines = Object.values(x.p);
    const tm = x.total || lines.reduce((t, L) => addLine(t, L), {});
    for (const L of lines) if (L.sets) out.push({ team, L, tm });
  }
  return out;
}
// 떠난 팀의 기록 줄을 새 팀의 줄에 더하기 (원래 ss 는 안 바꿔요)
function joinMoved(ss, squads) {
  if (!squads) return ss;
  const out = {}, moved = [];
  for (const [team, x] of Object.entries(ss)) {
    out[team] = { ...x, p: { ...x.p } };
    for (const [num, L] of Object.entries(x.p)) {
      const w = playerByNumber(team, L.num, squads);
      if (!w || !w.gone) continue;
      const last = (y) => y.id === w.id && (!y.gone || y.cut); // 지금 있는 팀, 시즌 중에 방출됐으면 마지막에 있던 팀
      const to = Object.keys(squads).find((t) => squads[t].some(last));
      const c = to && to !== team && squads[to].find(last);
      if (c) moved.push({ team, num, L, to, now: c.num });
    }
  }
  const total = {}; // 점유율을 재는 팀 합계는 옮기기 전 그대로
  for (const [team, x] of Object.entries(ss)) total[team] = Object.values(x.p).reduce((t, L) => addLine(t, L), {});
  for (const m of moved) {
    if (!out[m.to]) continue;
    delete out[m.team].p[m.num];
    const L = addLine(addLine({}, m.L), out[m.to].p[m.now] || {});
    out[m.to].p[m.now] = { ...L, num: m.now, name: m.L.name, pos: m.L.pos };
  }
  for (const t of Object.keys(out)) out[t].total = total[t];
  return out;
}
// 항목 하나의 순위 [{ rank, team, L, v(값) }]. players = rankPlayers(...), pos 를 주면 그 포지션끼리만
//  값이 같으면(소수 둘째 자리까지) 같은 순위예요. 값이 0 이하인 선수는 빼요
function rankList(players, id, pos = null) {
  const R = rankInfo(id);
  const r2 = (v) => Math.round(v * 100) / 100;
  const list = players
    .filter((p) => (!pos || p.L.pos === pos) && R.limits.every(([tries, lim]) => tries(p.L) > 0 && tries(p.L) * 100 >= tries(p.tm) * lim))
    .map((p) => ({ team: p.team, L: p.L, v: r2(R.val(p.L)), raw: R.val(p.L) }))
    .filter((p) => p.v > 0)
    .sort((a, b) => b.raw - a.raw || b.L.sets - a.L.sets);
  list.forEach((p, i) => { p.rank = i && list[i - 1].v === p.v ? list[i - 1].rank : i + 1; });
  return list;
}
const rankText = (id, v) => { const R = rankInfo(id); return (R.int ? String(v) : v.toFixed(2)) + R.unit; };

if (typeof module !== 'undefined') module.exports = { RANKS, rankPlayers, rankList };
