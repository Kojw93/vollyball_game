// =====================================================================
//  경기 엔트리 파일 (계산만): 경기마다 뛸 선수 14명과 리베로 정하기 (12/29 사용자 요청)
//  - 엔트리에 없는 선수는 그 경기에 못 나와요. 리베로는 선수의 포지션이 아니라 "그 경기의 역할"이에요.
//    아웃사이드 히터를 리베로로 정할 수도 있고, 리베로 선수를 일반 선수로 넣을 수도 있어요.
//  - 근거: KOVO 운영본부규정 제4조 (경기 전에 출전 명단의 이름·배번·포지션 확인), 국제 규칙 4.1 · 19.1
//    (한 경기 14명까지, 리베로 2명까지, 12명을 넘으면 리베로가 꼭 2명). V-리그 대회운영요강은 공개된 곳을 못 찾았어요.
//  - match.entry = { our, opp }, 한 팀은 { list: 명단 순서 번호들, lib: 그중 리베로 (앞이 먼저 나가는 리베로) }.
//    null = 엔트리가 생기기 전에 저장한 경기 (모두 나올 수 있고, 리베로는 포지션대로)
//  - 화면은 js/view/squad.js entryHtml
// =====================================================================
const ENTRY_RULES = {
  MAX: 14,    // 한 경기에 나올 수 있는 선수
  LIBEROS: 2, // 그중 리베로
  ONE_LIB: 12, // 이 인원을 넘으면 리베로가 꼭 LIBEROS 명
  FIELD: 6,   // 리베로가 아닌 선수는 적어도 선발 6명
};
const entryOf = (team) => (match.entry && match.entry[team]) || null;
const inEntry = (team, ri) => { const e = entryOf(team); return !e || e.list.includes(ri); };
// 선수마다 이번 경기에 리베로인지 적어 둬요 (p.lib, js/core/squad.js isLibero 가 봐요). 엔트리가 없으면 포지션대로
function markLiberos(team, e = entryOf(team)) {
  game.roster[team].forEach((p, i) => { if (e) p.lib = e.lib.includes(i); else delete p.lib; });
}
const liberoScore = (p) => p.skill + p.dig + p.step + p.reflex; // js/core/teams.js starterScore 의 리베로 줄과 같아요

// 기본 엔트리: 기본 선발 → 포지션마다 후보 → 남은 선수 순서로. 리베로 포지션이 한 명뿐이면 남은 선수 중 수비가 가장 좋은 선수가 두 번째 리베로
function defaultEntry(team) {
  const r = game.roster[team], by = (l, f) => l.sort((a, b) => !!r[a].injured - !!r[b].injured || f(r[b]) - f(r[a]));
  const ids = r.map((_, i) => i), first = DEFAULT_LIBERO[team];
  const libs = by(ids.filter((i) => r[i].pos === 'L'), liberoScore).sort((a, b) => (b === first) - (a === first)).slice(0, ENTRY_RULES.LIBEROS);
  const field = DEFAULT_LINEUP[team].filter((i) => r[i] && !libs.includes(i));
  const room = ENTRY_RULES.MAX - ENTRY_RULES.LIBEROS;
  const next = (pos) => by(ids.filter((i) => r[i].pos === pos && !field.includes(i) && !libs.includes(i)), starterScore)[0];
  for (const pos of ['S', 'OH', 'MB', 'OP', 'OH', 'MB']) { const i = next(pos); if (i != null && field.length < room) field.push(i); }
  const rest = () => ids.filter((i) => !field.includes(i) && !libs.includes(i));
  for (const i of by(rest().filter((j) => r[j].pos !== 'L'), starterScore)) if (field.length < room) field.push(i);
  if (libs.length && libs.length < ENTRY_RULES.LIBEROS && field.length + libs.length >= ENTRY_RULES.ONE_LIB) {
    const i = by(rest(), liberoScore)[0];
    if (i != null) libs.push(i); else field.length = ENTRY_RULES.ONE_LIB - libs.length; // 더 넣을 선수가 없으면 12명으로
  }
  return { list: [...field, ...libs], lib: libs };
}
// 엔트리에 문제가 있으면 이유, 없으면 ''
function entryProblem(team, e) {
  const r = game.roster[team], R = ENTRY_RULES, field = e.list.filter((i) => !e.lib.includes(i));
  if (e.list.length > R.MAX) return `엔트리는 ${R.MAX}명까지예요 (지금 ${e.list.length}명)`;
  if (e.lib.length > R.LIBEROS) return `리베로는 ${R.LIBEROS}명까지예요`;
  if (field.length < R.FIELD) return `리베로가 아닌 선수가 ${R.FIELD}명 이상 있어야 해요`;
  if (!field.some((i) => r[i].setter || r[i].pos === 'S')) return '리베로가 아닌 세터가 1명은 있어야 해요';
  if (e.list.length > R.ONE_LIB && e.lib.length < R.LIBEROS) return `${R.ONE_LIB}명을 넘으면 리베로가 꼭 ${R.LIBEROS}명이어야 해요 (국제 규칙)`;
  return '';
}

// ---------- 우리 팀이 고르기 (1세트 선발을 고르기 전, game.entryDraft) ----------
//  지난 경기 엔트리를 팀마다 기억해요. 그 사이 선수단이 바뀌었으면 기본 엔트리로 시작해요
const ENTRY_KEY = 'vb_entry_v1';
const entryName = (p) => p.id || `${p.num} ${p.name}`;
const rosterSign = (r) => r.map(entryName).sort().join('|');
function lastEntry() {
  const s = load(ENTRY_KEY, null), r = game.roster.our;
  if (!s || s.sign !== rosterSign(r)) return null;
  const at = (l) => l.map((n) => r.findIndex((p) => entryName(p) === n)), e = { list: at(s.list), lib: at(s.lib) };
  return entryProblem('our', e) ? null : e;
}
const scenarioOn = () => typeof scenario !== 'undefined' && !!scenario; // 시나리오는 경기마다 실제 선발이 달라서 늘 기본 엔트리부터
const firstEntry = () => (!scenarioOn() && lastEntry()) || defaultEntry('our');
function toggleEntry(ri) {
  const e = game.entryDraft;
  if (!e || !game.roster.our[ri]) return;
  const on = e.list.includes(ri);
  if (!on && e.list.length >= ENTRY_RULES.MAX) { ui.hint(`⚠ 엔트리는 ${ENTRY_RULES.MAX}명까지예요. 먼저 한 명을 빼 주세요`); return; }
  e.list = on ? e.list.filter((i) => i !== ri) : [...e.list, ri];
  e.lib = e.lib.filter((i) => i !== ri);
  ui.lineup();
}
function toggleEntryLibero(ri) {
  const e = game.entryDraft;
  if (!e || !e.list.includes(ri)) return;
  const on = e.lib.includes(ri);
  if (!on && e.lib.length >= ENTRY_RULES.LIBEROS) { ui.hint(`⚠ 리베로는 ${ENTRY_RULES.LIBEROS}명까지예요. 먼저 한 명을 일반 선수로 바꿔 주세요`); return; }
  e.lib = on ? e.lib.filter((i) => i !== ri) : [...e.lib, ri];
  ui.lineup();
}
function entryDefault() {
  if (!game.entryDraft) return;
  game.entryDraft = defaultEntry('our');
  ui.lineup();
}
// 엔트리 확정 → 선발 고르기로
function confirmEntry() {
  const e = game.entryDraft, err = entryProblem('our', e), r = game.roster.our;
  if (err) { ui.hint('⚠ ' + err); return; }
  match.entry.our = e;
  game.entryDraft = null;
  if (typeof playLogOpen !== 'undefined') playLogOpen = null; // 1세트를 다시 하면서 엔트리를 바꿨을 수 있어서, 플레이 기록의 경기 정보도 다시 적어요
  if (!scenarioOn()) save(ENTRY_KEY, { sign: rosterSign(r), list: e.list.map((i) => entryName(r[i])), lib: e.lib.map((i) => entryName(r[i])) });
  startLineup();
}
// 1세트 선발 화면에서 엔트리로 돌아가기
function reopenEntry() {
  if (game.phase !== 'lineup' || game.entryDraft || !match.entry || match.setNo !== 1) return;
  const e = match.entry.our;
  match.entry.our = null;
  startLineup(e);
}
if (typeof module !== 'undefined') module.exports = { ENTRY_RULES };
