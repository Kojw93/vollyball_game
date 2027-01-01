// =====================================================================
//  경기 파일 (경기: 세트 · 점수 · 서브권 · 로테이션 · 상대 서브)
//  - 아래 세트·점수 설명은 "정식 경기" 기준이에요. 스피드 매치(2선승, 15·15·8점)의 숫자는 js/core/formats.js 에 있어요.
//  - 경기: 5세트 중 3세트를 먼저 이긴 팀이 승리 (실제 V-리그 규칙).
//  - 랠리 포인트: 랠리를 이긴 팀이 1점.
//  - 서브권이 없던 팀(리시브한 팀)이 랠리를 이기면 "사이드아웃":
//    서브권을 가져오고, 시계 방향으로 한 칸 로테이션해요.
//    서브권이 있던 팀이 이기면 같은 선수가 한 번 더 서브해요.
//  - 세트: 25점을 먼저 내고 2점 차 이상이면 끝 (24:24 부터는 2점 차가 날 때까지).
//    5세트(마지막 세트)만 15점 (14:14 부터는 2점 차가 날 때까지).
//  - 첫 서브: 1세트와 5세트는 동전 던지기, 2~4세트는 지난 세트에 먼저 리시브한 팀이 먼저 서브.
//  - 코트 체인지 (2026-27 V리그 규칙): 2세트가 끝나면 바꾸고, 5세트는 동전 던지기로 코트를 정한 뒤 한 팀이 먼저 8점을 내면 바꿔요.
//    계산 좌표는 늘 우리 팀이 아래(y 9~18)이고, 바뀐 건 courtSwapped() 로만 알려줘요 (화면이 돌려서 그려요).
//  - 로테이션 자리 (팀이 네트를 보는 기준, 번호는 배구 공식 자리 번호)
//        네트
//      4  3  2      4 = 레프트 앞, 3 = 가운데 앞, 2 = 라이트 앞
//      5  6  1      5 = 레프트 뒤, 6 = 가운데 뒤, 1 = 라이트 뒤 (서버)
//    로테이션 한 칸: 2→1, 3→2, 4→3, 5→4, 6→5, 1→6
//  - 상대 서브는 감독 모드의 "선수 자율"과 같은 규칙으로 상대 선수가 알아서 넣어요.
//    우리 팀은 그 서브를 리시브 시스템(rules.js)으로 받고, 그다음은 랠리(rally.js)로 이어져요.
//  - 숫자는 전부 "임시값"이에요.
//  - 이 파일은 계산만 해요. 점수판과 "상대 서브" 글자는 js/view/panels.js, js/view/draw.js 에 있어요.
// =====================================================================

const MATCH_RULES = {
  // 세트 수 · 점수 · 코트 체인지 시점(SET_POINTS, MAX_SETS ...)은 경기 방식에서 와요 (js/core/formats.js)
  OPP_ANNOUNCE: 1.6,  // 상대 서브 전에 누가 무슨 서브를 하는지 보여주는 시간(초)
  SWAP_TIME: 6,       // 코트 체인지 때 선수들이 반대쪽으로 걸어가는 시간(초)
  SWAP_OUT: 2.4,      // 네트 기둥을 돌아갈 때 사이드라인에서 떨어지는 거리(m)
  AUTO_NEXT: 3,       // "자동 진행"을 켜면 결과를 이만큼(초) 보여준 뒤 다음 랠리
};
// 경기 방식 정하기: 'real' 정식 경기 / 'speed' 스피드 매치. 게임을 열 때 그 슬롯에 저장된 방식으로
let matchFormat = 'real';
function setMatchFormat(id) {
  matchFormat = formatId(id);
  Object.assign(MATCH_RULES, MATCH_FORMATS[matchFormat].rules);
}
setMatchFormat(load('vb_format_v1', 'real'));

// rot = [1번 자리 선수, 2번 자리, 3번, 4번, 5번, 6번] (값은 명단 순서 index)
// 처음 로테이션 = 지금까지 쓰던 자리 그대로 (명단 1·2·3번째 = 뒷줄, 4·5·6번째 = 앞줄)
const START_ROT = [0, 3, 4, 5, 2, 1];
const POS_NAME = { 1: '라이트 뒤', 2: '라이트 앞', 3: '가운데 앞', 4: '레프트 앞', 5: '레프트 뒤', 6: '가운데 뒤' };

// 한 칸 로테이션: 2번 자리 선수가 1번(서버)으로, 1번 자리 선수는 6번으로
const rotateOnce = (rot) => rot.slice(1).concat(rot[0]);
// 자리 잡기(RULES.autoPosition)에 넣는 순서: 뒷줄 오른쪽·가운데·왼쪽, 앞줄 오른쪽·가운데·왼쪽
//  (팀 기준 좌표에서 x 가 작은 쪽이 그 팀의 오른쪽이에요)
const lineupOrder = (rot) => [rot[0], rot[5], rot[4], rot[1], rot[2], rot[3]];
const frontRow = (rot) => [rot[1], rot[2], rot[3]];
const posOf = (rot, i) => rot.indexOf(i) + 1; // 선수 i 의 자리 번호 (1~6)

// 새 세트. prev = 방금 끝난 세트의 경기 상태 (없거나 경기가 끝났으면 새 경기 1세트)
function newMatch(prev) {
  const cont = !!(prev && !prev.matchOver); // 같은 경기의 다음 세트인지
  const setNo = cont ? prev.setNo + 1 : 1;
  const coin = !cont || setNo === MATCH_RULES.MAX_SETS; // 1세트와 마지막 세트는 동전 던지기
  const first = coin ? (Math.random() < 0.5 ? 'our' : 'opp') : otherTeam(prev.first);
  return {
    setNo,               // 지금 몇 세트인지 (1부터)
    score: { our: 0, opp: 0 },
    serving: first, first, coin,
    rot: { our: START_ROT.slice(), opp: START_ROT.slice() },
    cards: cont && prev.cards ? prev.cards : newCards(), // 항의하다 받은 옐로카드 · 레드카드 (우리 팀, 경기 내내 이어져요. js/core/referee.js)
    swapped: !!cont && courtOfSet(setNo), // 두 팀이 처음과 반대쪽 코트에서 이번 세트를 시작했는지
    tech: 0,             // 이번 세트에 테크니컬 타임아웃을 몇 번 했는지
    midSwap: false,      // 마지막 세트 8점 코트 체인지를 했는지
    over: null,          // 세트가 끝나면 이긴 팀
    matchOver: null,     // 경기가 끝나면 이긴 팀
    sets: cont ? { ...prev.sets } : { our: 0, opp: 0 },  // 지금까지 이긴 세트 수
    history: cont ? prev.history.slice() : [],           // 끝난 세트 점수 [{ our, opp }, ...]
    flow: [],            // 점수 흐름 (득점한 팀 차례대로)
    entry: cont ? prev.entry || null : { our: null, opp: null }, // 이번 경기 엔트리와 리베로 (js/core/entry.js). 경기 내내 그대로예요
    seen: cont ? prev.seen || {} : {}, // 이번 경기에서 받아 본 낯선 서브 (js/core/adapt.js)
    lineupDone: false,   // 이번 세트 선발을 정했는지 (js/core/squad.js)
    // 공격 시스템 5-1·6-2·4-2 (js/core/formation.js). 다음 세트에도 이어서 써요. 상대(CPU)는 5-1
    system: { our: cont && prev.system ? prev.system.our : '5-1', opp: '5-1' },
    // 우리 팀 공격 지시 (js/core/lineup.js setAtkPick). first·second = js/core/attacks.js PLAYS 의 id 또는 null(선수 자율). 바꿀 때까지 유지
    atkPlan: cont && prev.atkPlan ? { ...prev.atkPlan } : { first: null, second: null, onFail: 'keep' },
    // 상대가 기억하는 우리 최근 공격 (js/core/lineup.js atkSeen). 감독 지시대로 한 공격은 유형 id, 선수가 고른 공격은 ''. 다음 세트에도 기억해요
    atkLog: cont && prev.atkLog ? prev.atkLog.slice() : [],
    // 수비 대형 (js/core/formation.js DEF_SYSTEMS). 상대는 퍼리미터
    defSys: { our: cont && prev.defSys ? prev.defSys.our : 'perimeter', opp: 'perimeter' },
    // 우리 블록 지시 (js/core/blocking.js newBlockPlan)와 우리 공격수마다의 코스 지시 { 선수 번호: 'cross' | 'straight' }. 세트 전·작전타임에 바꿔요
    blkPlan: cont && prev.blkPlan ? prev.blkPlan : newBlockPlan(),
    atkCourse: cont && prev.atkCourse ? prev.atkCourse : {},
    atkRest: cont && prev.atkRest ? prev.atkRest : {}, // 미끼로 뛰지 말고 체력을 아낄 우리 공격수 { 선수 번호: 1 } (1/1 사용자 결정)
    hitSeen: cont && prev.hitSeen ? prev.hitSeen : { our: {}, opp: {} }, // 막는 팀이 본 상대 공격수마다의 공격 (js/core/rally.js seenBy). 경기 동안 이어져요
    // 이번 랠리의 상대 공격 예측 { play 공격 유형, at } (js/core/lineup.js setGuess). at = 고른 때까지 난 점수 수, 점수가 나면 저절로 풀려요
    guess: null,
    sysWindow: -1,       // 작전타임·교체를 한 쉬는 시간(그때까지 난 점수 수)이면 시스템을 바꿀 수 있어요
    defWindow: -1,       // 작전타임(상대·테크니컬 포함)을 한 쉬는 시간이면 수비 대형을 바꿀 수 있어요
    prevStarters: cont && prev.subs ? { our: prev.subs.our.starters, opp: prev.subs.opp.starters } : null,
  };
}
function loadMatch() {
  const m = load('vb_match_v1', null);
  const okRot = (r) => Array.isArray(r) && r.length === 6 && [0, 1, 2, 3, 4, 5].every((i) => r.includes(i));
  if (!m || !m.score || !okRot(m.rot && m.rot.our) || !okRot(m.rot && m.rot.opp)) return newMatch(null);
  m.flow ||= []; m.sets ||= { our: 0, opp: 0 };
  if (!m.setNo) { // 5세트 경기가 생기기 전에 저장된 점수: 이긴 세트 수는 버리고 1세트로
    m.sets = { our: 0, opp: 0 };
    if (m.over) m.sets[m.over] = 1;
    m.setNo = 1;
  }
  m.history ||= [];
  m.matchOver ||= null;
  if (m.tech == null) m.tech = techPassed(m); // 테크니컬 타임아웃이 생기기 전에 저장된 경기: 이미 지난 점수는 건너뛰어요
  m.cards ||= newCards();
  if (!m.system || !SYSTEMS[m.system.our] || !SYSTEMS[m.system.opp]) m.system = { our: '5-1', opp: '5-1' }; // 시스템이 생기기 전에 저장된 경기
  if (m.sysWindow == null) m.sysWindow = -1;
  if (m.defWindow == null) m.defWindow = -1;
  if (!m.defSys || !DEF_SYSTEMS[m.defSys.our]) m.defSys = { our: 'perimeter', opp: 'perimeter' }; // 수비 대형이 생기기 전에 저장된 경기
  if (!m.atkPlan) { // 1순위·2순위가 생기기 전에 저장된 경기: 고른 공격 유형 하나를 1순위로
    const old = m.atkOrder && m.atkOrder.our;
    m.atkPlan = { first: PLAYS[old] ? old : null, second: null, onFail: 'keep' };
    delete m.atkOrder;
  }
  m.blkPlan ||= newBlockPlan(); m.atkCourse ||= {}; m.atkRest ||= {}; m.hitSeen ||= { our: {}, opp: {} }; // 블록·코스 지시가 생기기 전에 저장된 경기
  m.blkPlan.mid ||= {};
  for (const k in m.blkPlan.course) m.blkPlan.course[k] = { lineCross: 'line', crossShort: 'cross' }[m.blkPlan.course[k]] || m.blkPlan.course[k]; // 막을 코스가 5개이던 때 저장된 경기
  m.atkLog ||= []; // 상대가 공격을 읽기 전에 저장된 경기
  if (m.swapped == null) m.swapped = courtOfSet(m.setNo); // 코트를 세트마다 바꾸던 때 저장된 경기
  if (m.entry === undefined) m.entry = null; // 엔트리가 생기기 전에 저장된 경기: 끝날 때까지 모두 나올 수 있어요
  if (m.lineupDone == null) m.lineupDone = true; // 선발 고르기가 생기기 전에 저장된 경기는 그대로 이어서
  return m;
}
const saveMatch = () => save('vb_match_v1', match);

// 랠리 결과 적용. winner = 'our' | 'opp' | null(랠리 중단 → 다시)
function applyPoint(winner) {
  const m = match;
  if (!winner) return { replay: true };
  const before = m.serving;
  m.score[winner]++;
  m.flow.push(winner);
  const sideOut = winner !== before;
  if (sideOut) {
    m.rot[winner] = rotateOnce(m.rot[winner]);
    m.serving = winner;
  }
  m.coin = false;
  const s = m.score;
  if (Math.max(s.our, s.opp) >= setTarget(m) && Math.abs(s.our - s.opp) >= MATCH_RULES.WIN_BY) {
    m.over = s.our > s.opp ? 'our' : 'opp';
    m.sets[m.over]++;
    m.history.push({ our: s.our, opp: s.opp });
    if (m.sets[m.over] >= MATCH_RULES.SETS_TO_WIN) m.matchOver = m.over;
  }
  const tech = techTimeout();
  saveMatch();
  return { winner, sideOut, over: m.over, matchOver: m.matchOver, tech };
}

// 이번 세트를 끝내는 점수 (마지막 세트는 더 짧아요)
const setTarget = (m = match) => (m.setNo >= MATCH_RULES.MAX_SETS ? MATCH_RULES.LAST_SET_POINTS : MATCH_RULES.SET_POINTS);

// ---------- 테크니컬 타임아웃 ----------
//  마지막 세트를 빼고, 앞선 팀이 처음으로 TECH_TO 점수(정식 8·16점, 스피드 매치 8점)가 되면 저절로 해요.
//  작전타임과 같은 효과(경기장 선수 체력 회복, 공격 시스템 바꾸기)를 두 팀이 같이 받고, 작전타임 횟수는 안 줄어요.
// 지금 점수까지 지나간 테크니컬 타임아웃 수
const techPassed = (m = match) => (m.setNo >= MATCH_RULES.MAX_SETS ? 0
  : MATCH_RULES.TECH_TO.filter((p) => Math.max(m.score.our, m.score.opp) >= p).length);
// 점수가 난 뒤 불러요. 이번에 했으면 그 점수(8 또는 16), 아니면 0
function techTimeout() {
  const n = techPassed();
  if (match.over || n <= match.tech) return 0;
  match.tech = n;
  for (const t of ['our', 'opp']) restCourt(t);
  match.sysWindow = match.flow.length; // 쉬는 동안 공격 시스템도 바꿀 수 있어요
  match.defWindow = match.flow.length; // 수비 대형도
  const p = MATCH_RULES.TECH_TO[n - 1];
  news('both', `⏸ 테크니컬 타임아웃 (${p}점) · 두 팀 경기장 선수 체력 +${SQUAD_RULES.TIMEOUT_REST}`);
  return p;
}
// 방금 난 점수로 테크니컬 타임아웃 중인지 (다음 랠리 전까지)
const techNow = () => game.phase === 'result' && !match.over && (match.news || []).some((n) => n.team === 'both');

// ---------- 코트 체인지 ----------
// 이번 세트를 처음과 반대쪽 코트에서 시작하는지 (정식 경기): 1·2세트는 처음 코트, 3·4세트는 반대쪽, 5세트는 동전 던지기
function courtOfSet(setNo) {
  return setNo >= MATCH_RULES.MAX_SETS ? Math.random() < 0.5 : setNo > MATCH_RULES.SWAP_AFTER;
}
// 지금 두 팀이 처음과 반대쪽 코트에 있는지 (5세트 8점에 바꾼 것까지)
const courtSwapped = (m = match) => !!m.swapped !== !!m.midSwap;
// 마지막 세트에서 이제 코트를 바꿀 차례인지
const midSwapDue = (m = match) => m.setNo >= MATCH_RULES.MAX_SETS && !m.midSwap && !m.over
  && Math.max(m.score.our, m.score.opp) >= MATCH_RULES.SWAP_POINT;

// 세트 포인트인 팀 (한 점만 더 내면 세트가 끝나는 팀)
function setPointTeam() {
  const s = match.score, goal = setTarget();
  for (const t of ['our', 'opp']) {
    const o = otherTeam(t);
    if (s[t] + 1 >= goal && s[t] + 1 - s[o] >= MATCH_RULES.WIN_BY) return t;
  }
  return null;
}
// 세트 포인트가 곧 매치 포인트인지 (그 세트를 이기면 경기도 이기는지)
const isMatchPoint = (t) => match.sets[t] + 1 >= MATCH_RULES.SETS_TO_WIN;

// ---------- 상대 서브 ----------
//  계산은 "받는 팀(우리 팀) 기준 좌표"로 해요: 우리 코트가 위쪽(y 0~9), 서버는 serveFrom(선수).
//  그러면 우리가 서브할 때와 똑같은 함수(landingPoint, ballPath ...)를 그대로 쓸 수 있고,
//  화면에 그릴 때만 flip('our', ...) 으로 돌려요.

// 서브 고르기 (선수 자율과 같은 규칙: 가장 강한 서브 70%, 강하게 70%, 위치는 선에서 조금 안쪽 랜덤)
function pickOppServe() {
  const si = match.rot.opp[0];
  const p = game.opp[si];
  const pick = autoPick(p);
  const def = SERVES[pick.id];
  const prof = { ...serveProfile(p, pick.id, pick.mode) };
  const radius = RULES.circleRadius(prof.acc);
  const target = RULES.autoAim(prof);
  return {
    si, def, prof, radius, target,
    who: `${p.num}번 ${p.name}`,
    what: def.name + (def.canPower ? ` · ${POWER_MODES[pick.mode].label}` : ''),
    lv: serveLvText(p.skills[pick.id], pick.id),
  };
}

// 상대 서브부터 공이 죽을 때까지 전부 계산해서 타임라인으로
function buildOppServe(o) {
  const { def, radius, target, si } = o;
  const prof = { ...o.prof };
  const auto = RULES.autoTiming(prof);
  if (auto.timing === 'miss') weakenServe(prof);
  const { landing, outcome } = serveLanding(prof, target, radius, auto.timing, auto.e); // 아웃 공도 우리 리시버가 잘못 보고 받을 수 있어요
  const effects = [];
  if (auto.timing === 'miss') effects.push('상대 서버가 타이밍을 못 맞췄어요 (miss) → 서브 파괴력·정확도 ↓');
  if (auto.timing === 'perfect') effects.push('상대 서버 퍼펙트 타이밍!');
  let penalty = def.recvPenalty || 0;
  if (def.lostChance && Math.random() < def.lostChance) {
    penalty += def.lostPenalty;
    effects.push('공이 너무 높아서 우리 리시버가 공을 놓쳤어요!');
  }

  const from = serveFrom(game.opp[si]);
  const flight = outcome === 'net' ? 0.7 : serveFlight(prof, def, from, landing);
  const base = {
    landing, outcome, serveId: prof.id, mode: prof.mode, speed: prof.speed, move: prof.move, spin: prof.spin,
    contact: FLIGHT[prof.id].contact || (prof.reach ? prof.reach / 100 : 2.5),
    curveDir: Math.random() < 0.5 ? -1 : 1,
    seed: [Math.random(), Math.random(), Math.random()],
    from, netCord: null,
  };
  const path = (q) => flip('our', ballPath(base, q)); // 화면 좌표

  const tl = makeTimeline();
  // 우리 팀: 세터와 앞줄 미들·아포짓은 상대 서버가 서브 동작을 시작할 때부터 뛰고 있었어요 (js/core/formation.js "서브 때 자리 규칙")
  const motion = serveMotionT();
  game.our.forEach((_, i) => { tl.tracks['our:' + i] = [{ t: 0, ...earlyPos('our', i, motion) }]; });
  // 상대 팀: 서브 전 자리 → 베이스 자리 (서버는 서브 자리에서 걸어 들어옴)
  game.opp.forEach((r, i) => {
    tl.tracks['opp:' + i] = [{ t: 0, ...(i === si ? oppServeSpot(i) : game.oppStand[i]) }];
    tlMove(tl, 'opp:' + i, i === si ? 0.3 : 0, game.oppDef[i], i === si ? RULES.moveSpeed(r) : DEF_RULES.speed(r));
  });
  tl.log.push({ team: 'opp', text: `${o.who} 서브: ${o.what}` });
  tl.calls.push({ t: 0, team: 'opp', who: game.opp[si].name, act: '서브', word: CAST.TIMING[auto.timing], mood: CAST.TIMING_MOOD[auto.timing] }); // 중계 멘트 (js/core/cast.js)
  tl.poses = [{ key: 'opp:' + si, kind: 'serve', t: 0, serve: prof.id }]; // 화면용 동작: 서브 때리는 순간 (js/core/scene.js poseAt)

  if (outcome === 'net') {
    const np = path(1);
    const s1 = { t0: 0, dur: flight, qEnd: 1, from: path(0), to: np, arc: 0, path };
    const s2 = { t0: flight, dur: 0.5, qEnd: 1, from: np, to: { x: np.x, y: np.y - 0.8, h: 0 }, arc: 0.2 };
    tl.balls.push(s1, s2);
    tl.lastBall = s2;
    tl.marks.push({ type: 'x', t0: flight + 0.5, t1: 99, x: np.x, y: np.y - 0.8, color: '#ffffff' });
    tl.log.push({ team: 'opp', text: '서브가 네트에 걸렸어요' });
    tl.ev = [{ k: 'srv', team: 'opp', res: 'err' }]; // 선수별 기록 (js/core/stats.js)
    tl.win = { team: 'our', reason: `${TEAM_NAME.opp} 서브 범실 (네트)` };
    tl.calls.push({ t: flight, team: 'opp', who: '', act: '네트에 걸림!', word: '', mood: 'bad' },
      { t: flight + 0.5, team: 'our', who: '', act: `${TEAM_NAME.our} 득점!`, word: '서브 범실', mood: 'point' });
    tl.end = flight + 0.5 + RALLY_RULES.END_SHOW;
  } else {
    // 우리 리시버들의 서브 전 예측 범위 (우리 팀 기준 좌표)
    const early = game.form.our.early;
    const know = game.our.map((r) => serveKnow(r, game.opp[si], prof.id)), reads = know.map((k) => RULES.serveRead(prof, k)); // 우리 리시버마다 이 서브에 얼마나 익숙한지
    const pres = game.our.map((r, i) => early[i] ? null : RULES.preServePrediction({ ...r, ...reads[i], ...flip('our', game.ourRecv[i]) }, target, radius));
    rallyBuilder(rallyTeams(), tl).incoming('our', {
      t0: 0, from: path(0), land: flip('our', landing), dur: flight, arc: 0, path,
      power: prof.speed, kind: 'serve', early, pres, reads, descent: descentOf(prof.id, prof.mode),
      recv: { timing: auto.timing, move: prof.move, spin: prof.spin, floaty: FLOATY.includes(prof.id), penalty, failAt: RULES.SERVE_FAIL },
    });
    settleMoves(tl);
    const got = (tl.ev || []).find((v) => v.k === 'rec'), strange = got && adaptText(game.our[got.i], know[got.i]);
    if (strange) effects.push(strange);
    // 서브 에이스면 득점 멘트를 서버 이름으로 (우리 서브 에이스와 같게)
    const last = tl.calls[tl.calls.length - 1];
    if (/^서브 에이스/.test(last.word)) Object.assign(last, { who: game.opp[si].name, act: '서브 에이스!', word: '' });
  }
  return { oppServe: true, tl, serveId: prof.id, mode: prof.mode, timing: auto.timing, outcome, effects, info: o, serve: base }; // serve = 서브 공 길 (js/core/replay.js 가 되살릴 때 써요)
}

// 상대 서브 차례: 먼저 우리 감독이 공격 지시(작전타임 뒤에는 수비 대형도)을 고르고 "서브 받기"를 눌러야 서브해요 (oppWait)
//  자동 진행 중이면 기다리지 않아요. "다음 랠리 자동 진행"이 켜져 있으면 AUTO_NEXT 초 뒤 저절로 넘어가요 (js/core/game.js update)
function startOppServe() {
  game.pending = pickOppServe();
  game.phase = 'oppServe';
  game.phaseStart = now();
  game.oppWait = !game.autoPlay;
  if (game.oppWait) {
    ui.button('서브 받기 ▶', false);
    const what = defWindowOpen() ? '공격 지시 · 상대 공격 예측 · 수비 대형을' : '공격 지시와 상대 공격 예측을';
    ui.hint(game.autoNext ? `${what} 고르세요 (${MATCH_RULES.AUTO_NEXT}초 뒤 저절로 서브해요)`
      : `${what} 고르고 "서브 받기"를 누르세요`);
  } else oppAnnounce();
  ui.coach();
  ui.servePick();
}
// 고르기 끝: 상대가 누가 무슨 서브를 하는지 보여준 뒤(OPP_ANNOUNCE 초) 서브해요
function oppReady() {
  if (game.phase !== 'oppServe' || !game.oppWait) return;
  game.oppWait = false;
  game.phaseStart = now();
  oppAnnounce();
  ui.coach();
}
function oppAnnounce() {
  ui.button('...', true);
  ui.hint(`상대 서브: ${game.pending.who} · ${game.pending.what}`);
}
function runOppServe() {
  game.shot = buildOppServe(game.pending);
  game.pending = null;
  game.phase = 'rally';
  castReset();
  game.phaseStart = now();
  replayMark();
}

if (typeof module !== 'undefined') module.exports = { MATCH_RULES, START_ROT, newMatch, setTarget, rotateOnce, lineupOrder, frontRow, posOf };
