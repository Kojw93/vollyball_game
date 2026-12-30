// =====================================================================
//  선수별 기록 파일 (KOVO 기록지처럼, 계산만 해요. 화면은 js/view/records.js)
//  - 랠리가 끝날 때마다 그 랠리의 사건(js/core/rally.js 의 tl.ev)을 선수별 숫자로 더해요.
//  - 이번 경기 기록(match.box)은 경기 저장(vb_match_v1)과 같이 저장돼요.
//  - 시즌 기록 = 지금 리그 시즌에서 끝난 모든 경기(우리 경기 + CPU 경기)를 팀별·선수별로 더한 것 (js/core/league.js seasonStats)
//  - 숫자 기준 (임시, 아래 STAT_RULES 에서 바꿀 수 있어요)
//    리시브 정확 = # (KOVO: 세터 자리 1m 안), 실패 = = 범실만 (KOVO 기록에서도 실패 수가 상대 에이스 수와 똑같아요), 나머지는 시도만
//    리시브 효율 = (정확 − 실패) ÷ 시도 × 100 (KOVO와 같은 식)
//    공격: 성공 = 그 공격으로 득점, 범실 = 아웃 등 그 공격으로 실점, 차단 = 상대 블로킹 득점
//    공격 종류: 공격 유형(js/core/attacks.js PLAYS)의 type, 뒷줄 선수가 때리면 후위
//    디그 = 상대 공격(스파이크·팁·블록 맞고 넘어온 공)에 닿은 것만 시도, 받아 올리면 성공
//    세트 = 토스. 성공 = 그 토스로 공격 득점 (어시스트)
//    블로킹 득점·유효블로킹은 공격 지점에 가장 가까운 블로커 한 명에게 줘요
//    범실 = 공격 범실 + 서브 범실 + 토스 연결 실패
//    트리플크라운 = 한 경기에서 후위 공격 성공·블로킹 득점·서브 에이스가 각각 3개 이상
// =====================================================================

const STAT_RULES = {
  REC_OK: ['#'],        // 리시브 정확으로 셀 등급
  REC_FAIL: ['='],      // 리시브 실패로 셀 등급
  TRIPLE: 3,            // 트리플크라운 기준
};
// 공격 종류 (KOVO 기록지 순서)
const ATK_TYPES = [['open', '오픈'], ['time', '시간차'], ['move', '이동'], ['back', '후위'], ['quick', '속공'], ['qopen', '퀵오픈']];

// 선수 한 명의 빈 기록
function emptyLine(p) {
  const t = {};
  for (const [k] of ATK_TYPES) t[k] = { a: 0, k: 0 };
  return {
    num: p.num, name: p.name, pos: p.pos,
    sets: [],                                  // 뛴 세트 번호
    sv: 0, ace: 0, svE: 0,                      // 서브 시도·에이스·범실
    atk: 0, kill: 0, atkE: 0, atkB: 0, t,       // 공격 시도·성공·범실·차단당함, 종류별
    blkA: 0, blk: 0, blkE: 0,                   // 블로킹 시도·득점·유효
    digA: 0, dig: 0,                            // 디그 시도·성공
    setA: 0, set: 0, setE: 0,                   // 세트(토스) 시도·성공·연결 실패
    foul: 0,                                    // 반칙 (블로커 네트 터치)
    rec: 0, recOk: 0, recE: 0,                  // 리시브 시도·정확·실패
  };
}

// 이번 경기 기록이 없으면 새로 (두 팀이 바뀌었으면 새로)
function ensureBox() {
  const b = match.box;
  if (b && b.teams.our === game.teams.our && b.teams.opp === game.teams.opp) return b;
  match.box = { teams: { ...game.teams }, p: { our: {}, opp: {} } };
  match.boxSet = null; match.boxSetNo = null;
  return match.box;
}
// 경기를 버릴 때 (팀 바꾸기·경기 처음부터)
function clearBox() { match.box = null; match.boxSet = null; match.boxSetNo = null; match.logId = null; } // logId: 다음 경기의 플레이 기록은 새로 (js/core/playlog.js)
// 세트 처음부터: 그 세트 시작 때 기록으로
function restoreSetBox() { if (match.boxSet) match.box = clone(match.boxSet); }

// 경기장 slot 의 선수 기록 줄
function lineOf(team, slot) {
  const p = baseOf(game[team][slot]);
  const box = ensureBox().p[team];
  return (box[p.num] ||= emptyLine(p));
}

// 랠리 하나 기록하기. 점수를 주기 전(로테이션 전)에 불러요 (js/core/game.js endPoint)
function recordRally(shot) {
  const box = ensureBox();
  if (match.boxSetNo !== match.setNo) { match.boxSet = clone(box); match.boxSetNo = match.setNo; }
  const sv = match.serving;
  const rv = otherTeam(sv);
  // 이번 세트에 코트에 있던 선수 = 뛴 세트
  for (const t of ['our', 'opp']) {
    game[t].forEach((_, slot) => { const L = lineOf(t, slot); if (!L.sets.includes(match.setNo)) L.sets.push(match.setNo); });
  }
  const server = lineOf(sv, match.rot[sv][0]);
  const evs = [];
  if (!shot.oppServe) {
    // 우리 서브는 리시브 시스템(rules.js)에서 끝나거나 랠리로 넘어가요
    if (shot.outcome) evs.push({ k: 'srv', res: 'err' });
    else {
      const g = shot.rec.grade;
      evs.push({ k: 'srv', res: g === '=' ? 'ace' : 'in' });
      evs.push({ k: 'rec', team: rv, i: shot.rec.receiverIndex, g, noTouch: !shot.rec.touched });
    }
  }
  if (shot.tl) evs.push(...(shot.tl.ev || []));
  const got = evs.find((e) => e.k === 'rec'); // 서브 리시브 → 그 서브에 익숙해지기 (js/core/adapt.js)
  if (got) adaptSaw(baseOf(game[got.team][got.i]), baseOf(game[sv][match.rot[sv][0]]), shot.serveId, got.g);
  for (const e of evs) {
    if (e.k === 'srv') {
      server.sv++;
      if (e.res === 'ace') server.ace++;
      if (e.res === 'err') server.svE++;
      continue;
    }
    const L = lineOf(e.team, e.i);
    if (e.k === 'rec') {
      L.rec++;
      if (STAT_RULES.REC_OK.includes(e.g)) L.recOk++;
      if (STAT_RULES.REC_FAIL.includes(e.g)) L.recE++;
    } else if (e.k === 'dig') { L.digA++; if (e.ok) L.dig++; }
    else if (e.k === 'set') { L.setA++; if (e.ok) L.set++; if (e.err) L.setE++; }
    else if (e.k === 'atk') {
      const ty = L.t[e.back ? 'back' : e.ty && L.t[e.ty] ? e.ty : 'open'];
      L.atk++; ty.a++;
      if (e.res === 'kill') { L.kill++; ty.k++; }
      if (e.res === 'err') L.atkE++;
      if (e.res === 'blocked') L.atkB++;
    } else if (e.k === 'blkA') L.blkA++;
    else if (e.k === 'blk') L.blk++;
    else if (e.k === 'blkEff') L.blkE++;
    else if (e.k === 'foul') L.foul = (L.foul || 0) + 1;
  }
}

// 기록 줄 더하기 (to 에 from 을 더해요. sets 는 뛴 세트 수 숫자로)
function addLine(to, from) {
  for (const [k, v] of Object.entries(from)) {
    if (k === 'num' || k === 'name' || k === 'pos') to[k] = v;
    else if (k === 'sets') to.sets = (to.sets || 0) + (Array.isArray(v) ? v.length : v);
    else if (k === 't') { to.t ||= {}; for (const [tk, tv] of Object.entries(v)) { to.t[tk] ||= { a: 0, k: 0 }; to.t[tk].a += tv.a; to.t[tk].k += tv.k; } }
    else to[k] = (to[k] || 0) + v;
  }
  return to;
}
// 지난 경기 기록 (새 경기를 시작하면 이번 경기가 여기로)
let lastBox = load('vb_lastbox_v1', null);
function closeBox(m) {
  if (!m.box) return;
  lastBox = { ...m.box, sets: { ...m.sets }, history: m.history.slice(), winner: m.matchOver };
  save('vb_lastbox_v1', lastBox);
}

// ---------- 보기 좋게 계산한 기록 (KOVO 기록지 칸) ----------
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const perSet = (a, s) => (s ? Math.round((a / s) * 100) / 100 : 0);
// lines = { 등번호: 기록 줄 }. 돌려주는 값: 선수별 계산된 줄 목록 + 팀 합계
function statTable(lines) {
  const rows = Object.values(lines).map((L) => ({ ...L, sets: Array.isArray(L.sets) ? L.sets.length : L.sets || 0 }));
  const total = rows.reduce((t, r) => addLine(t, { ...r, num: '', name: '팀 합계', pos: '' }), {});
  const teamAtk = total.atk || 0;
  const calc = (r) => ({
    ...r,
    pts: r.kill + r.blk + r.ace,
    atkPct: pct(r.kill, r.atk), share: pct(r.atk, teamAtk),
    svPS: perSet(r.ace, r.sets), blkPS: perSet(r.blk, r.sets), digPS: perSet(r.dig, r.sets), setPS: perSet(r.set, r.sets),
    recEff: pct(r.recOk - r.recE, r.rec),
    err: r.atkE + r.svE + r.setE + (r.foul || 0),
  });
  return {
    rows: rows.map(calc).sort((a, b) => b.pts - a.pts || b.atk - a.atk || b.rec - a.rec),
    total: rows.length ? calc({ ...total, sets: Math.max(0, ...rows.map((r) => r.sets)) }) : null,
  };
}
// 트리플크라운 (한 경기 기록 줄로만)
const tripleCrown = (L) => L.t.back.k >= STAT_RULES.TRIPLE && L.blk >= STAT_RULES.TRIPLE && L.ace >= STAT_RULES.TRIPLE;

if (typeof module !== 'undefined') module.exports = { STAT_RULES, ATK_TYPES, statTable, tripleCrown, emptyLine };

// ---------- 짧게 저장하기 (리그 경기별 기록) ----------
//  선수 한 줄 = [등번호, 뛴 세트 수, 숫자들..., 공격 종류별 시도·성공...] 이름·포지션은 팀 명단에서 다시 찾아요
const PACK_KEYS = ['sv', 'ace', 'svE', 'atk', 'kill', 'atkE', 'atkB', 'blkA', 'blk', 'blkE', 'digA', 'dig', 'setA', 'set', 'setE', 'rec', 'recOk', 'recE'];
function packBox(box) {
  const side = (lines) => Object.values(lines).map((L) => [L.num, L.sets.length, ...PACK_KEYS.map((k) => L[k]),
    ...ATK_TYPES.flatMap(([k]) => [L.t[k].a, L.t[k].k])]);
  return { teams: { ...box.teams }, p: { our: side(box.p.our), opp: side(box.p.opp) } };
}
// squads = 그 경기를 한 시즌의 명단 (js/core/contracts.js. 안 쓰면 지금 명단, null = 원래 명단)
function unpackBox(pk, squads = leagueSquads) {
  const side = (rows, id) => {
    const out = {};
    for (const row of rows) {
      const p = playerByNumber(id, row[0], squads) || { num: row[0], name: '?', pos: '' };
      const L = emptyLine(p);
      L.sets = row[1];
      PACK_KEYS.forEach((k, j) => { L[k] = row[2 + j]; });
      ATK_TYPES.forEach(([k], j) => { L.t[k] = { a: row[2 + PACK_KEYS.length + j * 2], k: row[3 + PACK_KEYS.length + j * 2] }; });
      out[p.num] = L;
    }
    return out;
  };
  return { teams: { ...pk.teams }, p: { our: side(pk.p.our, pk.teams.our), opp: side(pk.p.opp, pk.teams.opp) } };
}
// 시즌 합계 짧게 저장하기 (지난 시즌 보관용). 선수 명단이 나중에 바뀌어도 그대로 보이게 이름·포지션도 같이 넣어요
//  선수 한 줄 = [등번호, 이름, 포지션, 뛴 경기, 뛴 세트, 숫자들..., 공격 종류별 시도·성공...]
function packStats(ss) {
  const out = {};
  for (const [id, x] of Object.entries(ss)) {
    out[id] = { games: x.games, p: Object.values(x.p).map((L) => [L.num, L.name, L.pos, L.g, L.sets, ...PACK_KEYS.map((k) => L[k]),
      ...ATK_TYPES.flatMap(([k]) => [L.t[k].a, L.t[k].k])]) };
  }
  return out;
}
function unpackStats(pk) {
  const out = {};
  for (const [id, x] of Object.entries(pk)) {
    const p = {};
    for (const [num, name, pos, g, sets, ...n] of x.p) {
      const L = { ...emptyLine({ num, name, pos }), g, sets };
      PACK_KEYS.forEach((k, j) => { L[k] = n[j]; });
      ATK_TYPES.forEach(([k], j) => { L.t[k] = { a: n[PACK_KEYS.length + j * 2], k: n[PACK_KEYS.length + j * 2 + 1] }; });
      p[num] = L;
    }
    out[id] = { games: x.games, p };
  }
  return out;
}
