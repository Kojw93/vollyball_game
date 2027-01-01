// =====================================================================
//  선수단 파일 (선발 · 교체 · 리베로 · 체력 · 작전타임)
//  - 팀마다 14명 명단(game.roster)이 있고, 그중 6명이 경기장에 들어가요 (game.our / game.opp).
//    경기장 6자리(slot 0~5)에 누가 있는지는 match.lineup 에 명단 순서 번호로 적어 둬요.
//    로테이션(match.rot)은 지금처럼 "자리(slot)"를 돌려요. 교체하면 그 자리의 선수만 바뀌어요.
//  - 교체 (실제 규칙): 세트당 6번. 선발 선수는 한 번 나갔다가 한 번만, 자기를 대신한 선수와 바뀌어서
//    같은 자리로 돌아올 수 있어요. 교체로 들어온 선수도 그 세트에 한 번만 들어올 수 있고,
//    나갈 때는 원래 선발 선수와만 바뀔 수 있어요. 그러면 그 자리는 그 세트에 더 이상 교체를 못 해요.
//  - 리베로 (실제 규칙): 교체 횟수에 안 들어가요. 뒷줄(5·6번 자리, 서브권이 없을 때는 1번 자리도)
//    선수와만 바꿀 수 있고, 그 선수와만 다시 바뀌어 나가요. 앞줄로 가거나 서브할 차례가 되면 꼭 나가야 해요.
//    서브·블로킹·공격을 못 해요 (공격수 고를 때 빼요: js/core/rally.js).
//    리베로가 들어가고 나오는 사이에는 랠리가 한 번 끝나야 해요.
//  - 체력: 동작(서브·리시브·토스·공격·디그·블록 점프) 하나에 1씩 줄어요. 미끼로 뛰면 미들 1, 나머지 0.5 (js/core/attacks.js DECOY)
//    체력이 절반 아래로 내려가면 능력치가 조금씩 떨어져요 (0이면 80%).
//    벤치에서 쉬면 조금씩, 세트 사이·작전타임에 조금 회복하고, 새 경기는 다 회복한 채로 시작해요.
//  - 작전타임: 세트당 2번. 경기장에 있는 선수 체력이 조금 회복돼요.
//  - CPU 팀(상대, 그리고 "우리 팀도 자동"을 켜면 우리 팀)은 아래 cpuSquad 규칙으로 알아서 해요.
//  - 숫자는 전부 "임시값"이에요.
//  - 이 파일은 계산만 해요. 교체 화면은 js/view/squad.js, 버튼이 부르는 명령은 js/core/lineup.js 에 있어요.
// =====================================================================

const SQUAD_RULES = {
  SUBS_PER_SET: 6,      // 세트당 교체 횟수
  TIMEOUTS_PER_SET: 2,  // 세트당 작전타임
  // 체력
  LOW: 0.5,             // 체력이 이 비율 아래면 능력치가 떨어지기 시작
  MIN_MUL: 0.8,         // 체력 0일 때 능력치 배율
  BENCH_REST: 0.5,      // 벤치에 있는 선수가 랠리 하나마다 회복하는 양
  SET_BREAK: 10,        // 세트 사이에 모든 선수가 회복하는 양
  TIMEOUT_REST: 3,      // 작전타임 때 경기장 선수가 회복하는 양
  // CPU 규칙
  CPU_SUB_LOW: 0.3,     // 체력이 이 비율 아래면 교체
  CPU_SUB_GAIN: 20,     // 들어올 선수가 이만큼 체력이 더 많아야 교체
  CPU_SERVER_GAIN: 3.75,  // 원포인트 서버: 서브 능력(serveScore)이 이만큼 좋아야
  CPU_TO_RUN: 3,        // 상대에게 연속으로 이만큼 점수를 주면 작전타임
  CPU_TO_BEHIND: 2,     // 세트 후반에 이만큼 뒤지면 작전타임
};

// ---------- 체력과 능력치 ----------
//  팀워크는 팀과 맞춰 본 정도라서 지쳐도 안 떨어져요
//  숫자 = 배율을 곱하기 전에 더했다가 다시 빼는 값. 능력치 1 도 "아예 못 하는 것"은 아니라서, 낮은 선수도 지치면 제대로 떨어지게 해요
const FATIGUE_KEYS = new Map([...ABILITY_KEYS.filter((k) => k !== 'teamwork').map((k) => [k, 1.5]), ['acc', 7], ['pow', 7], ...POWER_KEYS.map((k) => [k, 7]), ['jump', 0]]);
const staminaMax = (p) => p.staminaMax || STAMINA_MAX;
// 체력에 따른 능력치 배율 (절반 이상이면 1, 0이면 MIN_MUL)
function fatigueMul(p) {
  const f = Math.max(0, p.stamina) / staminaMax(p);
  if (f >= SQUAD_RULES.LOW) return 1;
  return 1 - (1 - SQUAD_RULES.MIN_MUL) * (SQUAD_RULES.LOW - f) / SQUAD_RULES.LOW;
}
// 경기장 선수 = 명단 선수를 그대로 쓰되, 능력치를 읽을 때만 체력 배율을 곱해서 보여줘요.
//  (쓰기·저장은 원래 선수 데이터에 그대로 돼요. base 로 원래 데이터를 꺼낼 수 있어요)
const FATIGUE_VIEW = {
  get(t, k) {
    if (k === 'base') return t;
    const v = t[k];
    if (typeof v !== 'number' || !FATIGUE_KEYS.has(k)) return v;
    const base = FATIGUE_KEYS.get(k);
    return (v + base) * fatigueMul(t) - base;
  },
};
const viewCache = new WeakMap();
function courtView(p) {
  let v = viewCache.get(p);
  if (!v) { v = new Proxy(p, FATIGUE_VIEW); viewCache.set(p, v); }
  return v;
}
const baseOf = (p) => (p && p.base) || p;
const restAll = (team, n, list = game.roster[team]) => list.forEach((p) => { p.stamina = Math.min(staminaMax(p), p.stamina + n); });

// ---------- 경기장 6자리 맞추기 ----------
// match.lineup 대로 game.our / game.opp 를 채워요 (배열은 그대로 두고 안의 선수만 바꿔요)
function syncCourt(team) {
  markLiberos(team);
  const arr = game[team];
  match.lineup[team].forEach((ri, s) => { arr[s] = courtView(game.roster[team][ri]); });
  arr.length = 6;
}
const onCourt = (team) => match.lineup[team];
// 이번 경기에 리베로인지: 엔트리에서 정한 대로 (p.lib, js/core/entry.js). 엔트리가 없으면 포지션대로
const isLibero = (p) => !!(p && (p.lib != null ? p.lib : p.libero || p.pos === 'L'));

// 세트 시작 때 선수단 상태 새로 만들기
function freshSquad(lineup) {
  return { count: 0, slots: {}, entered: [], starters: lineup.slice() };
}
// 기본 선발 (못 나오는 선수의 자리는 같은 포지션의 가장 좋은 선수, 없으면 리베로가 아닌 아무 선수로 채워요)
function defaultLineup(team, prev) {
  const r = game.roster[team], ok = (i) => !!r[i] && inEntry(team, i) && !isLibero(r[i]);
  const base = prev || DEFAULT_LINEUP[team], lu = Array.from({ length: 6 }, (_, k) => (ok(base[k]) ? base[k] : null));
  const free = () => r.map((_, i) => i).filter((i) => ok(i) && !lu.includes(i));
  for (const same of [true, false]) {
    lu.forEach((v, k) => {
      if (v != null) return;
      const want = r[base[k]] && r[base[k]].pos;
      const c = free().filter((i) => !same || r[i].pos === want);
      if (same) c.sort((a, b) => starterScore(r[b]) - starterScore(r[a]));
      if (c.length) lu[k] = c[0];
    });
  }
  return lu.filter((i) => i != null);
}
function defaultLiberoOf(team) {
  const e = entryOf(team);
  if (e) return e.lib.length ? e.lib[0] : null;
  const d = DEFAULT_LIBERO[team];
  const r = game.roster[team];
  if (d != null && isLibero(r[d])) return d;
  const i = r.findIndex(isLibero);
  return i >= 0 ? i : null;
}

// 세트 시작 때의 선수단 기록 (선발, 리베로, 교체·작전타임 횟수)
function squadFields(lineups, liberos) {
  return {
    lineup: { our: lineups.our.slice(), opp: lineups.opp.slice() },
    libero: {
      our: { idx: liberos.our, slot: null, orig: null },
      opp: { idx: liberos.opp, slot: null, orig: null },
    },
    subs: { our: freshSquad(lineups.our), opp: freshSquad(lineups.opp) },
    timeouts: { our: 0, opp: 0 },
    lastTO: { our: -99, opp: -99 },
    news: [],
  };
}
// 세트 시작: 선발과 리베로를 정하고 교체·작전타임 기록을 비워요
function startSquad(lineups, liberos) {
  Object.assign(match, squadFields(lineups, liberos));
  syncCourt('our'); syncCourt('opp');
}
// 예전에 저장된 경기(선수단 기록이 없음)나 명단이 바뀌어 맞지 않는 경기 고치기
function ensureSquad(m) {
  const ok = (team) => m.lineup && Array.isArray(m.lineup[team]) && m.lineup[team].length === 6 &&
    new Set(m.lineup[team]).size === 6 && m.lineup[team].every((i) => game.roster[team][i]);
  if (ok('our') && ok('opp') && m.libero && m.subs && m.timeouts) return;
  Object.assign(m, squadFields(
    { our: defaultLineup('our'), opp: defaultLineup('opp') },
    { our: defaultLiberoOf('our'), opp: defaultLiberoOf('opp') }));
}

// ---------- 교체 ----------
// 교체할 수 있는지. 안 되면 이유(글자), 되면 ''
function subProblem(team, slot, ri) {
  const sq = match.subs[team];
  const lib = match.libero[team];
  const r = game.roster[team];
  if (match.over) return '세트가 끝났어요';
  if (sq.count >= SQUAD_RULES.SUBS_PER_SET) return `이번 세트 교체 ${SQUAD_RULES.SUBS_PER_SET}번을 다 썼어요`;
  if (lib.slot === slot) return '리베로가 들어가 있는 자리예요. 리베로를 먼저 빼 주세요';
  if (!r[ri]) return '없는 선수예요';
  if (!inEntry(team, ri)) return '이번 경기 엔트리에 없는 선수예요';
  if (isLibero(r[ri])) return '리베로는 교체로 못 들어가요 (리베로 교대로만)';
  if (onCourt(team).includes(ri) || lib.orig === ri) return '이미 경기장에 있는 선수예요';
  const rec = sq.slots[slot];
  if (rec && rec.closed) return '이 자리는 이번 세트에 교체를 다 했어요 (선발이 돌아온 자리)';
  if (rec) return ri === rec.starter ? '' : `이 자리에는 원래 선발 ${r[rec.starter].num}번 ${r[rec.starter].name} 선수만 돌아올 수 있어요`;
  if (sq.starters.includes(ri)) return '선발 선수는 자기 자리로만 돌아올 수 있어요';
  if (sq.entered.includes(ri)) return '이번 세트에 이미 교체로 들어왔던 선수예요';
  return '';
}
// 교체하기. why = 소식에 붙일 이유
function substitute(team, slot, ri, why = '') {
  const err = subProblem(team, slot, ri);
  if (err) return err;
  const sq = match.subs[team];
  const r = game.roster[team];
  const outI = match.lineup[team][slot];
  const rec = sq.slots[slot];
  if (rec) rec.closed = true;
  else { sq.slots[slot] = { starter: outI, sub: ri, closed: false }; sq.entered.push(ri); }
  sq.count++;
  ui.subWalk(team, slot, outI, ri);
  match.lineup[team][slot] = ri;
  slotChanged(team, slot);
  news(team, `🔁 교체 ${sq.count}/${SQUAD_RULES.SUBS_PER_SET}: ${r[outI].num}번 ${r[outI].name} → ${r[ri].num}번 ${r[ri].name}${why ? ' (' + why + ')' : ''}`);
  return '';
}
// 자리의 선수가 바뀌면: 경기장 선수, 그 자리에 붙어 있던 상태(당황, 서브 기억) 정리
function slotChanged(team, slot) {
  syncCourt(team);
  if (team === 'opp') delete game.panic[slot];
  else delete game.mem[slot];
}
// team = 'our' | 'opp' | 'both'(테크니컬 타임아웃)
function news(team, text) { (match.news ||= []).push({ team, text }); }

// ---------- 리베로 ----------
const backRow = (pos) => pos === 1 || pos === 5 || pos === 6;
// 리베로가 지금 꼭 나가야 하는지 (앞줄로 가거나, 서브할 차례)
function liberoMustLeave(team) {
  const lib = match.libero[team];
  if (lib.slot == null) return false;
  const pos = posOf(match.rot[team], lib.slot);
  return !backRow(pos) || (pos === 1 && match.serving === team);
}
// 리베로가 들어갈 수 있는 자리들 (뒷줄, 서브할 선수 자리는 빼고). 미들 블로커가 먼저
function liberoSpots(team) {
  const lib = match.libero[team];
  if (lib.idx == null || lib.slot != null || match.over) return [];
  if (lib.lastAt === pointsPlayed()) return []; // 리베로 교대 사이에는 랠리가 한 번 끝나야 해요 (실제 규칙)
  const r = game.roster[team];
  const spots = [];
  match.lineup[team].forEach((ri, slot) => {
    const pos = posOf(match.rot[team], slot);
    if (!backRow(pos) || (pos === 1 && match.serving === team)) return;
    spots.push({ slot, pos, ri, mb: r[ri].pos === 'MB' });
  });
  return spots.sort((a, b) => b.mb - a.mb || a.pos - b.pos);
}
function liberoIn(team, slot) {
  const lib = match.libero[team];
  const spot = liberoSpots(team).find((s) => s.slot === slot);
  if (!spot) return '리베로가 들어갈 수 없는 자리예요';
  lib.orig = match.lineup[team][slot];
  lib.slot = slot;
  lib.lastAt = pointsPlayed();
  ui.subWalk(team, slot, lib.orig, lib.idx, true);
  match.lineup[team][slot] = lib.idx;
  slotChanged(team, slot);
  const r = game.roster[team];
  news(team, `🟨 리베로 ${r[lib.idx].num}번 ${r[lib.idx].name} ↔ ${r[lib.orig].num}번 ${r[lib.orig].name} (${spot.pos}번 자리)`);
  return '';
}
function liberoOut(team) {
  const lib = match.libero[team];
  if (lib.slot == null) return '리베로가 경기장에 없어요';
  const slot = lib.slot;
  ui.subWalk(team, slot, lib.idx, lib.orig, true);
  match.lineup[team][slot] = lib.orig;
  const r = game.roster[team];
  news(team, `🟨 리베로 ${r[lib.idx].num}번 ${r[lib.idx].name} 나가고 ${r[lib.orig].num}번 ${r[lib.orig].name} 돌아옴`);
  lib.slot = null; lib.orig = null;
  lib.lastAt = pointsPlayed();
  slotChanged(team, slot);
  return '';
}

// 리베로 두 명이 서로 바꾸기 (실제 규칙: 횟수 제한은 없고, 경기장에 있으면 리베로 교대처럼 랠리가 한 번 끝나야 해요)
const otherLiberos = (team) => { const e = entryOf(team), lib = match.libero[team]; return e && lib ? e.lib.filter((i) => i !== lib.idx) : []; };
function liberoSwitch(team, ri) {
  const lib = match.libero[team], r = game.roster[team];
  if (match.over) return '세트가 끝났어요';
  if (!otherLiberos(team).includes(ri)) return '이번 경기 리베로가 아니에요';
  if (lib.slot != null) {
    if (lib.lastAt === pointsPlayed()) return '리베로 교대 사이에는 랠리가 한 번 끝나야 해요';
    ui.subWalk(team, lib.slot, lib.idx, ri, true);
    match.lineup[team][lib.slot] = ri;
    lib.lastAt = pointsPlayed();
  }
  news(team, `🟨 리베로 ${lib.idx == null ? '' : `${r[lib.idx].num}번 ${r[lib.idx].name} → `}${r[ri].num}번 ${r[ri].name}`);
  lib.idx = ri;
  if (lib.slot != null) slotChanged(team, lib.slot);
  return '';
}

// ---------- 작전타임 ----------
const pointsPlayed = () => match.score.our + match.score.opp;
function timeoutProblem(team) {
  if (match.over) return '세트가 끝났어요';
  if (match.timeouts[team] >= SQUAD_RULES.TIMEOUTS_PER_SET) return `이번 세트 작전타임 ${SQUAD_RULES.TIMEOUTS_PER_SET}번을 다 썼어요`;
  if (match.lastTO[team] === pointsPlayed()) return '방금 작전타임을 썼어요';
  return '';
}
// 작전타임 · 테크니컬 타임아웃: 경기장 선수 체력 회복
function restCourt(team) {
  match.lineup[team].forEach((ri) => { const p = game.roster[team][ri]; p.stamina = Math.min(staminaMax(p), p.stamina + SQUAD_RULES.TIMEOUT_REST); });
}
function callTimeout(team, why = '') {
  const err = timeoutProblem(team);
  if (err) return err;
  match.timeouts[team]++;
  match.lastTO[team] = pointsPlayed();
  match.sysWindow = match.defWindow = match.flow.length; // 어느 팀이 부른 작전타임이든 우리 공격 시스템과 수비 대형을 바꿀 수 있어요 (js/core/lineup.js)
  restCourt(team);
  news(team, `⏸ 작전타임 ${match.timeouts[team]}/${SQUAD_RULES.TIMEOUTS_PER_SET}${why ? ' (' + why + ')' : ''} · 경기장 선수 체력 +${SQUAD_RULES.TIMEOUT_REST}`);
  return '';
}

// ---------- 랠리가 끝났을 때: 체력 쓰기 ----------
// acts = [{ team, i(자리), kind }]. 서브한 선수도 들어 있어요. 벤치 선수는 조금 쉬어요
function spendStamina(acts) {
  for (const a of acts) {
    const p = baseOf(game[a.team][a.i]);
    if (p) p.stamina = Math.max(0, p.stamina - (a.cost ?? 1));
  }
  for (const team of ['our', 'opp']) {
    const on = new Set(match.lineup[team]);
    restAll(team, SQUAD_RULES.BENCH_REST, game.roster[team].filter((_, i) => !on.has(i)));
  }
}

// ---------- CPU 팀이 알아서 하는 것 ----------
//  공이 죽었을 때(점수가 난 뒤, 다음 서브 전) 불러요. 순서: 작전타임 → 리베로 빼기 → 교체 → 리베로 넣기
function cpuSquad(team, all = true) {
  if (match.over) return;
  if (all) cpuTimeout(team);
  if (liberoMustLeave(team)) liberoOut(team);
  if (all) {
    cpuSpecialBack(team);
    cpuDoubleSwitch(team);
    cpuPinchServer(team);
    cpuTired(team);
  }
  const spot = liberoSpots(team)[0];
  if (spot && spot.mb) liberoIn(team, spot.slot); // CPU 는 미들 블로커가 뒷줄에 오면 리베로와 바꿔요
}
function cpuTimeout(team) {
  if (techNow()) return; // 방금 테크니컬 타임아웃으로 쉬었어요
  const o = otherTeam(team);
  const f = match.flow;
  let run = 0;
  for (let k = f.length - 1; k >= 0 && f[k] === o; k--) run++;
  const my = match.score[team], their = match.score[o];
  const since = pointsPlayed() - match.lastTO[team];
  if (since < SQUAD_RULES.CPU_TO_RUN) return;
  if (run === SQUAD_RULES.CPU_TO_RUN) callTimeout(team, `상대 ${run}연속 득점`);
  else if (their >= MATCH_RULES.CPU_LATE && their - my >= SQUAD_RULES.CPU_TO_BEHIND) callTimeout(team, '세트 후반 열세');
}
const late = () => Math.max(match.score.our, match.score.opp) >= MATCH_RULES.CPU_LATE;
const serveAbility = serveScore; // 메인 서브가 얼마나 좋은지 (js/core/serves.js)
// 벤치에서 들어올 수 있는 선수 (포지션 조건)
function benchFor(team, slot, ok) {
  const r = game.roster[team];
  return r.map((p, ri) => ({ p, ri })).filter(({ p, ri }) => ok(p) && !subProblem(team, slot, ri));
}
// 더블 스위치: 세트 후반에 세터가 앞줄에 있으면 세터·아포짓을 후보 세터·아포짓으로
function cpuDoubleSwitch(team) {
  const sq = match.subs[team];
  if (!late() || sq.count > SQUAD_RULES.SUBS_PER_SET - 2 || sq.double) return;
  const r = game.roster[team];
  const sS = match.lineup[team].findIndex((ri) => r[ri].setter && sq.starters.includes(ri));
  const sO = match.lineup[team].findIndex((ri) => r[ri].pos === 'OP' && sq.starters.includes(ri));
  if (sS < 0 || sO < 0) return;
  if (backRow(posOf(match.rot[team], sS)) || !backRow(posOf(match.rot[team], sO))) return;
  const bs = benchFor(team, sS, (p) => p.pos === 'S')[0];
  const bo = benchFor(team, sO, (p) => p.pos === 'OP')[0];
  if (!bs || !bo) return;
  substitute(team, sS, bo.ri, '더블 스위치'); // 앞줄 세터 자리에는 공격수(아포짓)
  substitute(team, sO, bs.ri, '더블 스위치'); // 뒷줄 아포짓 자리에는 세터
  sq.double = { a: sS, b: sO };
}
// 원포인트 서버: 세트 후반, 우리 서브 차례인데 서버의 서브가 약하면
function cpuPinchServer(team) {
  if (!late() || match.serving !== team) return;
  const slot = match.rot[team][0];
  if (match.subs[team].slots[slot]) return; // 이미 교체한 자리(더블 스위치 등)는 건드리지 않아요
  const r = game.roster[team];
  const cur = r[match.lineup[team][slot]];
  const best = benchFor(team, slot, (p) => !isLibero(p))
    .sort((a, b) => serveAbility(b.p) - serveAbility(a.p))[0];
  if (!best || serveAbility(best.p) - serveAbility(cur) < SQUAD_RULES.CPU_SERVER_GAIN) return;
  if (!substitute(team, slot, best.ri, '원포인트 서버')) (match.subs[team].pinch ||= []).push(slot);
}
// 특별 교체(원포인트 서버·더블 스위치)한 선수를 원래 선수로 되돌리기
function cpuSpecialBack(team) {
  const sq = match.subs[team];
  const back = (slot, why) => { const rec = sq.slots[slot]; if (rec && !rec.closed) substitute(team, slot, rec.starter, why); };
  if (sq.pinch && match.serving !== team) {
    sq.pinch.forEach((slot) => back(slot, '원포인트 서버 끝'));
    sq.pinch = [];
  }
  const d = sq.double;
  if (d && !d.done && backRow(posOf(match.rot[team], d.a)) && !backRow(posOf(match.rot[team], d.b))) {
    back(d.a, '더블 스위치 되돌리기'); back(d.b, '더블 스위치 되돌리기');
    d.done = true;
  }
}
// 체력이 많이 떨어진 선수 교체 (같은 포지션 후보, 아니면 자기 자리로 돌아올 선발)
function cpuTired(team) {
  const r = game.roster[team];
  match.lineup[team].forEach((ri, slot) => {
    const p = r[ri];
    if (isLibero(p) || p.stamina / staminaMax(p) >= SQUAD_RULES.CPU_SUB_LOW) return;
    const c = benchFor(team, slot, (q) => q.pos === p.pos || (match.subs[team].slots[slot] || {}).starter === r.indexOf(q))
      .sort((a, b) => b.p.stamina - a.p.stamina)[0];
    if (c && c.p.stamina - p.stamina >= SQUAD_RULES.CPU_SUB_GAIN) substitute(team, slot, c.ri, '체력');
  });
}

if (typeof module !== 'undefined') module.exports = { SQUAD_RULES, fatigueMul, subProblem, liberoSpots };
