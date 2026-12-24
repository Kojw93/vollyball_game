// =====================================================================
//  게임 진행 파일 (계산만, 화면은 몰라요)
//  - 게임 상태(누가 서브하는지, 지금 어느 단계인지, 기록 ...)를 가지고 있어요.
//  - 진행 순서: 조준 → 토스 → 비행 → 리시브 → 랠리 → 결과 → 다음 서브
//  - 화면에 무언가 보여줘야 할 때는 아래 ui 의 함수를 불러서 "알리기만" 해요.
//    실제로 어떻게 그릴지는 js/view/ 폴더의 파일이 정해요.
//    그래서 그림(도트, 2.5D, 다른 엔진)을 바꿔도 이 파일은 그대로 쓸 수 있어요.
//  - 버튼·터치는 화면 쪽(js/view/input.js)이 받아서 아래 "명령" 함수를 불러요.
// =====================================================================

// 서버 자리 (코트 좌표, m)
const SERVER_SPOT = { x: 7.3, y: 19.6 };
// 상대 서버 자리 = 우리 서버 자리를 코트 가운데 기준으로 180° 돌린 곳 (상대 팀의 오른쪽 뒤)
const OPP_SERVE_SPOT = { x: RULES.COURT_W - SERVER_SPOT.x, y: RULES.COURT_L - SERVER_SPOT.y };
const FLOATY = ['float', 'jumpFloat', 'hybrid']; // 반사신경이 더 잘 받는 서브 (플로터 계열·하이브리드)

// ---------- 화면에 알리기 ----------
//  계산 코드는 "이걸 보여줘" 하고 알리기만 해요. 화면 파일(js/view/panels.js)이 이 함수들을 채워 넣어요.
//  화면이 없을 때(테스트, 시뮬레이션)는 아무것도 안 해요.
const ui = {
  hint(text) {},                    // 안내 글
  cast(lines) {},                   // 중계 멘트 (안내 글 자리에, 이번 랠리에서 지금까지 나온 것 전부. js/core/cast.js)
  button(text, disabled, cls) {},   // 큰 버튼 글자 / 누를 수 있는지
  servePick() {},                   // 서브 종류·강도 버튼
  coach() {},                       // 감독 모드 지시 버튼
  score() {},                       // 점수판
  result() {},                      // 결과 상자 보여주기
  hideResult() {},                  // 결과 상자 숨기기
  tree() {},                        // 서브 스킬 트리
  stats() {},                       // 서브 기록
  serverSelect() {},                // 서버 표시
  settings() {},                    // 선수 능력치 표
  lineup() {},                      // 세트 전 선발 고르기
  teams() {},                       // 팀 고르기
  league() {},                      // 리그 (순위표·일정)
  goLeague() {},                    // 리그 메뉴로 가기
  scenario() {},                    // 시나리오 (경기 순서·결과)
  goScenario() {},                  // 시나리오 메뉴로 가기
  squad() {},                       // 선수단 (교체·리베로·체력·작전타임)
  autoPlay() {},                    // 자동 진행 버튼·상태
  speed() {},                       // 일시정지 · 경기 속도 버튼
  subWalk(team, slot, out, ri, libero) {}, // 교체·리베로 교대 직전: 나갈 선수(out)와 들어올 선수(ri)가 뛰어서 바뀌는 모습 준비 (js/view/bench.js)
  subWalking() { return false; },   // 교체 선수가 아직 걸어가는 중인지 (서브는 다 바뀐 뒤에 넣어요)
  showSwap() { return false; },     // 코트 체인지 때 선수들이 걸어가는 모습을 보여줄지 (화면이 없으면 바로 바꿔요)
  squadNews(items) {},              // 코트 위 알림: CPU 가 한 교체·작전타임 [{ team, text }]
};

// ---------- 시계 (초) ----------
//  보통은 진짜 시간. 테스트에서는 clock.now 를 바꿔서 시간을 마음대로 넘길 수 있어요.
//  skip = 앞으로 건너뛴 시간 (자동 진행 "결과만 보기"에서 시간을 빨리 넘길 때 늘어나요)
//  speed = 경기 속도 (1 = 보통, 0.5 = 느리게, 2 = 빠르게), paused = 일시정지 (게임 시간이 멈춰요)
//  slow = 연출용 느린 화면 (1 = 보통). 화면 쪽(js/view/drama.js)이 잠깐만 바꿔요
//  t = 속도를 반영해서 흐른 게임 시간, last = 지난번에 본 진짜 시간
const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 3]; // 고를 수 있는 경기 속도
const savedSpeed = load('vb_speed_v1', 1); // 속도는 모든 슬롯이 같이 써요 (화면 설정처럼)
const clock = { now: () => performance.now() / 1000, skip: 0, speed: SPEEDS.includes(savedSpeed) ? savedSpeed : 1, slow: 1, paused: false, t: 0, last: null };
function now() {
  const r = clock.now();
  if (clock.last == null) clock.last = r;
  if (!clock.paused) clock.t += (r - clock.last) * clock.speed * clock.slow;
  clock.last = r;
  return clock.t + clock.skip;
}

// ---------- 게임 상태 ----------
const savedTeams = loadTeams();
const game = {
  teams: savedTeams,    // 두 팀이 어느 팀인지 (팀 id, js/core/teams.js)
  // 팀마다 선수 명단 (선수단 전체). 경기장 6명(our/opp)은 명단에서 골라 채워요 (js/core/squad.js syncCourt)
  roster: { our: loadRoster('our', savedTeams.our), opp: loadRoster('opp', savedTeams.opp) },
  our: [],              // 우리 팀 경기장 6자리 (자리 번호 = slot)
  opp: [],              // 상대 팀 경기장 6자리
  squadOpt: load('vb_squadopt_v1', { autoLibero: false, autoAll: false }), // 리베로 자동 교대 / 우리 팀도 CPU 규칙으로
  draft: null,          // 세트 전 선발 고르기 { pos: [1~6번 자리 선수], libero }
  pres: null,           // 서브 전 예측 범위 (상대 선수별 원)
  // 상대 팀에 하이볼/바나나 서브를 하는 선수가 있는지 (없으면 그 서브에 더 약해요)
  oppKnows: load('vb_oppknows_v1', { highBall: false, banana: true }),
  mode: load('vb_mode_v1', 'stable'), // 강하게(strong) / 안정적으로(stable)
  serveId: null,        // 이번에 쓸 서브 종류
  profile: null,        // 이번 서브의 최종 능력 (serves.js 의 serveProfile)
  mem: {},              // 서버별 최근 서브 기록 (하이브리드 콤보, 갑작스러운 서브 계산용)
  panic: {},            // '당황' 상태인 상대 선수 { 상대번호(index): 원인 서브 id }
  ringTime: RULES.RING_TIME,
  serverIdx: load('vb_server_v1', 0),
  stats: load('vb_stats_v1', {}),
  history: [],          // 최근 서브 낙하 지점 기록
  phase: 'aim',         // aim → toss → flight → receive(랠리 없이 끝날 때) 또는 rally(랠리) → result
  target: null,         // 조준한 지점
  radius: 1,            // 목표 원 반지름
  phaseStart: 0,        // 현재 단계 시작 시각
  ring: 0,              // 타이밍 링 크기
  shot: null,           // 이번 서브 정보
  play: load('vb_play_v1', 'coach'), // 감독 모드(coach) / 선수 모드(player)
  order: newOrder(),    // 감독 모드: 이번 서브 지시 (coach.js)
  auto: null,           // 감독 모드: 선수가 알아서 친 타이밍 { timing, e }
  announce: null,       // 선수 자율: 선수가 고른 서브 글자
  pending: null,        // 상대 서브: 곧 넣을 서브 (js/core/match.js)
  oppWait: false,       // 상대 서브 전: 우리 감독이 리시브 후 공격 · 수비 대형을 고르는 중 ("서브 받기"를 기다려요)
  autoNext: load('vb_autonext_v1', false), // 결과를 잠깐 보여준 뒤 다음 랠리로 자동 진행
  swap: null,           // 코트 체인지 중 (phase 'swap'): 선수마다 걸어가는 길 (아래 startSwap)
  autoPlay: null,       // 자동 진행 중이면 { scope, fast, ... } (아래 "자동 진행")
};
// 자동 진행 중에는 선수 모드여도 감독 모드처럼 선수가 알아서 서브해요
const isCoach = () => game.play === 'coach' || !!game.autoPlay;
if (game.serverIdx >= 6) game.serverIdx = 0;
applyTeamNames(game.teams);
const setterIndex = () => game.opp.findIndex((r) => r.setter);
// 로테이션(js/core/match.js)으로 두 팀의 자리 정하기 (화면 좌표, 선수 번호 순서)
//  recv = 서브 받을 때 자리 (자동 위치 잡기: 앞줄 3명·뒷줄 3명이 로테이션 순서를 지킴)
//  def  = 수비 자리: 뒷줄은 받을 때 자리 그대로, 앞줄 3명은 네트 앞 블록 자리 (js/core/rally.js)
//  서브 리시브 자리는 감독이 고른 시스템(5-1·6-2·4-2)의 로테이션별 대형 표를 써요 (js/core/formation.js).
//  경기장에 세터가 없어서 표를 못 쓰면 예전처럼 자동 위치 잡기로 서요.
//  runner = 상대 서버가 서브 동작을 시작하면 토스 자리로 뛰어가는 세터 (없으면 null)
function teamSpots(team, players, rot) {
  const ord = lineupOrder(rot);
  const ap = RULES.autoPosition(ord.map((i) => players[i])).map((q) => flip(team, q));
  const recv = [], def = [];
  ord.forEach((pi, k) => { recv[pi] = { x: ap[k].x, y: ap[k].y }; def[pi] = { x: ap[k].x, y: ap[k].y }; });
  const fm = receiveFormation(match.system[team], players, rot);
  if (fm.recv) fm.recv.forEach((q, pi) => { recv[pi] = flip(team, q); });
  const netY = team === 'opp' ? RULES.NET_Y - RALLY_RULES.NET_GAP : RULES.NET_Y + RALLY_RULES.NET_GAP;
  frontRow(rot).slice().sort((i, j) => recv[i].x - recv[j].x)
    .forEach((i, k) => { def[i] = { x: RALLY_RULES.BLOCK_X[k], y: netY }; });
  // def = 서브 넣는 팀이 서는 자리이자 수비 베이스 자리 (전문 자리, js/core/formation.js)
  const base = defBase(fm.roles, frontRow(rot));
  const defOut = base ? base.map((q) => flip(team, q)) : def;
  // stand = 서브 넣기 전 자리: 서브 팀은 좌우 순서가 자유라서 처음부터 전문 자리에 서요 (formation.js "서브 때 자리 규칙")
  return { recv, def: defOut, stand: defOut, runner: fm.runner, rotNo: fm.rotNo, roles: fm.roles };
}
function placeOpp() {
  const o = teamSpots('opp', game.opp, match.rot.opp);
  o.recv.forEach((q, i) => { game.opp[i].x = q.x; game.opp[i].y = q.y; });
  game.oppDef = o.def;      // 베이스 자리 (수비·공격 뒤 돌아가는 자리)
  game.oppStand = o.stand;  // 서브 넣기 전에 서는 자리
  const u = teamSpots('our', game.our, match.rot.our);
  game.ourDef = u.def;   // 우리가 서브한 뒤·수비할 때 자리 (베이스 자리)
  game.ourStand = u.stand; // 우리가 서브 넣기 전에 서는 자리
  game.ourRecv = u.recv; // 상대 서브를 받을 때 자리
  // 토스하는 세터 (서브 리시브 때 토스 자리로 뛰어가는 선수) · 로테이션 번호 · 역할
  //  early = 상대 서버가 서브 동작을 시작하면 미리 뛰는 선수들과 가는 곳 (js/core/attacks.js earlyRuns)
  const form = (s, t) => ({ runner: s.runner, rotNo: s.rotNo, roles: s.roles, early: earlyRuns(game[t], s.roles, frontRow(match.rot[t]), s.runner) });
  game.form = { our: form(u, 'our'), opp: form(o, 'opp') };
  overlapCache = null;
}
const match = loadMatch(); // 점수·서브권·로테이션 (js/core/match.js)
ensureSquad(match);
syncCourt('our'); syncCourt('opp');
placeOpp();
function savePlayers() { save('vb_our_v2', game.roster.our); save('vb_opp_v2', game.roster.opp); }

const server = () => game.our[game.serverIdx];
// 서버가 서브 동작을 시작한 뒤 몇 초인지 (아직이면 0). 동작 그림도 같은 순간에 시작해요 (js/core/scene.js servingNow)
function serveMotionT() {
  const going = game.phase === 'toss' || (game.phase === 'oppServe' && !game.oppWait);
  return going ? Math.max(0, now() - game.phaseStart) : 0;
}
// 서브 받는 팀의 선수 i 가, 서브 동작이 시작되고 t초 뒤 있는 곳 (미리 뛰는 선수만 움직여요. 나머지는 리시브 자리)
function earlyPos(team, i, t) {
  const from = team === 'our' ? game.ourRecv[i] : game.opp[i], run = (game.form[team].early || [])[i];
  if (!run) return { x: from.x, y: from.y };
  const to = flip(team, run.to), d = dist(from, to);
  const k = d < 1e-6 ? 1 : Math.min(1, (t * run.speed) / d);
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}
// 우리 서브 뒤: 서브가 맞고 t초 뒤 선수 i 의 위치 (서브 전 자리 → 베이스 자리. 서버는 서브 자리에서 걸어 들어옴)
function ourSwitchPos(i, t) {
  const sv = i === game.serverIdx;
  const from = sv ? SERVER_SPOT : game.ourStand[i], to = game.ourDef[i];
  const d = dist(from, to);
  const go = sv ? Math.max(0, t - 0.3) * RULES.moveSpeed(game.our[i]) : t * DEF_RULES.speed(game.our[i]);
  const k = d < 1e-6 ? 1 : Math.min(1, go / d);
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}
const serverMem = () => (game.mem[game.serverIdx] ||= { last: null, since: {} });

// 지금 고른 서브 + 강약으로 최종 능력 다시 계산 (원 크기, 조준 가능한 곳 등)
function refreshProfile() {
  const p = server();
  if (!game.serveId || !p.skills[game.serveId]) game.serveId = p.main;
  game.profile = serveProfile(p, game.serveId, game.mode);
  game.radius = RULES.circleRadius(game.profile.acc);
  if (game.target) game.target = RULES.clampTarget(game.target, game.profile.minGap);
  ui.servePick();
}

// ---------- 명령 (화면에서 버튼·터치가 들어오면 이 함수들을 불러요) ----------
// ---------- 명령: 일시정지 / 경기 속도 ----------
function setPaused(on) {
  if (!on && replayAtEnd()) replaySeek(0); // 끝까지 본 리플레이는 처음부터 다시
  now(); // 멈추기 전까지 흐른 시간은 반영
  clock.paused = !!on;
  ui.speed();
}
const togglePause = () => setPaused(!clock.paused);
// d = -1 느리게, +1 빠르게 (SPEEDS 에서 한 칸)
function stepSpeed(d) {
  const i = SPEEDS.indexOf(clock.speed);
  setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? SPEEDS.indexOf(1) : i) + d))]);
}
function setSpeed(v) {
  if (!SPEEDS.includes(v)) return;
  now(); // 지금까지는 예전 속도로
  clock.speed = v;
  save('vb_speed_v1', v);
  ui.speed();
}

// 코트를 눌렀을 때 (x, y = 코트 좌표, m)
function tapCourt(x, y) {
  if (replay.on) return; // 랠리 다시 보는 중
  if (clock.paused) return; // 일시정지 중에는 경기가 진행되지 않아요
  if (game.autoPlay) return; // 자동 진행 중에는 결정을 대신 해요
  if (game.phase === 'lineup') return; // 선발 고르는 중
  if (game.phase === 'swap') { endSwap(); return; } // 코트 체인지 건너뛰기
  if (isCoach()) {
    // 감독 모드: 지정을 골랐으면 코트를 눌러 서브 원의 위치를 정해요. 서브는 선수가 알아서 쳐요
    if (game.phase === 'aim') coachTap(x, y);
    else if (game.phase === 'result') goNext();
    return;
  }
  if (game.phase === 'result' && (!nextIsOurs() || midSwapDue())) { goNext(); return; } // 다음이 상대 서브거나, 세트가 끝났거나, 코트를 바꿀 차례면
  if (game.phase === 'aim' || game.phase === 'result') {
    if (y < RULES.NET_Y - 0.3) {
      if (game.phase === 'result') resetRally();
      game.target = RULES.clampTarget({ x, y }, game.profile.minGap);
      ui.button('서브 토스', false);
      ui.hint('좋아요! 이제 서브 토스를 누르세요 (다시 눌러서 위치 바꾸기 가능)');
    } else if (game.phase === 'result') {
      goNext();
    }
  } else if (game.phase === 'toss') {
    hit();
  }
}

function onAction() {
  if (replay.on) { togglePause(); return; } // 랠리 다시 보는 중: 스페이스바 = 멈추기 / 계속
  if (clock.paused) return; // 일시정지 중에는 경기가 진행되지 않아요
  if (game.autoPlay) return; // 자동 진행 중에는 결정을 대신 해요
  if (game.phase === 'lineup') { confirmLineup(); return; }
  if (game.phase === 'swap') { endSwap(); return; } // 코트 체인지 건너뛰기
  if (game.phase === 'oppServe') { oppReady(); return; } // 상대 서브 전 고르기 끝
  if (isCoach()) {
    if (spotReady()) startToss();
    else if (game.phase === 'result') goNext();
    return;
  }
  if (game.phase === 'aim' && game.target) startToss();
  else if (game.phase === 'toss') hit();
  else if (game.phase === 'result') goNext();
}

// ---------- 진행 단계 ----------
function startToss() {
  game.phase = 'toss';
  game.phaseStart = now();
  game.ringTime = RULES.RING_TIME * game.profile.ringTime; // 강하게 치면 링이 더 빨리 줄어요
  // 서버가 정한 서브 범위를 보고 상대 선수들이 각자 "여기 오겠다" 예측 (서브 전 예측 범위)
  game.pres = game.opp.map((r) => RULES.preServePrediction(r, game.target, game.radius));
  ui.servePick();
  if (isCoach()) {
    // 감독 모드: 타이밍 맞추기가 없어요. 잘 맞았는지는 서브 정확도에 따른 확률로 정하고, 잠시 뒤 선수가 때려요
    game.auto = RULES.autoTiming(game.profile.acc);
    ui.button('...', true);
    ui.hint(`${server().num}번 ${server().name} 선수가 서브를 넣어요...`);
    return;
  }
  ui.button('때리기!', false, 'hit');
  ui.hint('바깥 링이 노란 원과 겹칠 때 누르세요!');
}

function hit() {
  const r = game.radius;
  const e = (game.ring - r) / r;          // +면 빠름, -면 늦음
  const timing = RULES.judgeTiming(e);
  const def = SERVES[game.profile.id];
  // 타이밍을 못 맞추면 속도·회전·볼 변화가 크게 줄어요 (정확도는 넓은 원으로 이미 나빠짐)
  const prof = { ...game.profile };
  if (timing === 'miss') {
    prof.speed *= RULES.MISS_POWER.speed;
    prof.spin *= RULES.MISS_POWER.spin;
    prof.move *= RULES.MISS_POWER.move;
  }
  let landing = RULES.landingPoint(game.target, r, timing, e);

  // 네트 / 아웃 판정
  let outcome = null; // 'out' | 'net' | null(인)
  if (Math.random() < RULES.netChance(prof, game.target)) {
    outcome = 'net'; landing = { x: landing.x, y: RULES.NET_Y + 0.15 };
  } else {
    const fx = RULES.fixLanding(landing, prof.minGap);
    landing = fx.landing;
    if (fx.net) outcome = 'net';
    else if (!RULES.isIn(landing)) outcome = 'out';
  }
  // 네트를 맞고 상대 코트로 넘어가는 공
  let netCord = null;
  if (outcome === 'net' && Math.random() < RULES.NET_CORD_CHANCE) {
    const first = RULES.landingPoint(game.target, r, timing, e); // 원래 가려던 곳 (리시버는 처음에 여기로 예상)
    netCord = { netPt: { x: landing.x, y: RULES.NET_Y }, first };
    landing = RULES.netCordLanding(landing.x);
    outcome = null;
  }

  // 특수 효과 (하이볼·바나나 당황, 하이브리드 콤보)
  const effects = [];
  let penalty = 0;
  if (isCoach()) {
    effects.push(orderText());
    if (timing === 'miss') effects.push('서브가 제대로 안 맞았어요 (miss) → 서브 파괴력·정확도 ↓');
  }
  const mem = serverMem();
  if (def.surprise) {
    if ((mem.since[prof.id] || 0) >= SPECIAL.SURPRISE_AFTER) {
      penalty += SPECIAL.SURPRISE_PENALTY;
      effects.push(`갑작스러운 ${def.name} 서브! 상대가 당황했어요`);
    }
    if (!game.oppKnows[prof.id]) {
      penalty += SPECIAL.NO_HOLDER_PENALTY;
      effects.push(`상대 팀에 ${def.name} 서브를 하는 선수가 없어 낯설어함`);
    }
  }
  if (def.lostChance && Math.random() < def.lostChance) {
    penalty += def.lostPenalty;
    effects.push('공이 너무 높아서 리시버가 공을 놓쳤어요!');
  }
  if (def.recvPenalty) penalty += def.recvPenalty;
  const last = mem.last;
  const H = SERVES.hybrid;
  if (last && ((prof.id === 'hybrid' && last.id === 'topspin') || (prof.id === 'topspin' && last.id === 'hybrid'))) {
    penalty += last.ace ? H.comboAcePenalty : H.comboPenalty;
    effects.push(last.ace ? '에이스 직후 하이브리드↔탑스핀 콤보! 리시브 매우 어려움' : '하이브리드↔탑스핀 콤보! 리시브 어려움');
  }
  // 당황: 민첩성이 높으면 빨리 회복해서 감점이 줄어요
  const receiverPenalty = (i) => {
    if (!game.panic[i]) return 0;
    const base = game.panic[i] === prof.id ? SPECIAL.PANIC_REPEAT_PENALTY : SPECIAL.PANIC_PENALTY;
    return base * RULES.panicScale(game.opp[i]);
  };

  // 공이 날아가는 모양 (리시버가 머리 위 공을 오버핸드로 받을 수 있는지 계산할 때도 써요)
  const toNet = RULES.flightTime(prof.speed, def.extraFlight || 0) * 0.55; // 네트까지 걸리는 시간 (대략)
  const flight = outcome === 'net' ? 0.7
    : netCord ? toNet + RULES.NET_CORD_DROP
    : RULES.flightTime(prof.speed, def.extraFlight || 0);
  const base = {
    timing, e, landing, outcome,
    serveId: prof.id, mode: prof.mode, speed: prof.speed, move: prof.move, spin: prof.spin,
    contact: FLIGHT[prof.id].contact || (prof.reach ? prof.reach / 100 : 2.5),
    curveDir: Math.random() < 0.5 ? -1 : 1,                 // 바나나가 어느 쪽으로 휘는지
    seed: [Math.random(), Math.random(), Math.random()],    // 흔들림 모양 (서브마다 다름)
    from: { x: SERVER_SPOT.x, y: SERVER_SPOT.y },
    flight, flightEnd: 1, hitPoint: null, netCord,
    netSplit: netCord ? toNet / flight : 1, // 비행 중 네트에 닿는 시점 (0~1)
  };
  if (netCord) {
    penalty += RULES.NET_CORD_PENALTY;
    effects.push('네트를 맞고 상대 코트로 툭 떨어졌어요! 리시브 어려움');
  }

  // CPU 리시브: 아웃 공도 리시버가 인으로 잘못 보면 받아 버릴 수 있어서 네트만 빼고 계산해요
  let rec = null;
  const { runner, early } = game.form.opp, motion = serveMotionT(); // motion = 서브 동작 시작부터 때리기까지 걸린 시간
  if (outcome !== 'net') {
    // 미리 뛰던 선수는 지금 있는 곳에서 시작해요. 서브 전 예측은 원래 자리에서 한 거라 안 써요
    const plan = RULES.planReceive(game.opp.map((r, i) => ({ ...r, ...earlyPos('opp', i, motion) })), landing, game.pres.map((q, i) => (early[i] ? null : q)), {
      flight, power: netCord ? prof.speed * 0.3 : prof.speed, timing, move: prof.move, spin: prof.spin,
      floaty: FLOATY.includes(prof.id), penalty, receiverPenalty,
      ballAt: netCord ? null : (q) => ballPath(base, q),
      firstGuess: netCord ? netCord.first : null,
      descent: descentOf(prof.id, prof.mode),
      skip: earlySkip(early, runner, landing), // 토스할 세터와 미리 뛰는 공격수는 리시브하지 않아요
    });
    // 미리 뛰는 선수들: 서브 동작이 시작될 때부터 뛰고 있었으니, 지금 있는 곳에서 이어서 뛰어요 (짧은 서브를 받으러 간 선수는 빼고)
    early.forEach((run, i) => {
      if (run && !plan.tracks[i]) plan.tracks[i] = runTrack(earlyPos('opp', i, motion), run.to, run.speed, flight, plan.dt);
    });
    if (plan.touched && plan.contact) { // 머리 위에서 받으면 공이 땅에 닿기 전에 멈춰요
      base.flightEnd = plan.contact.p;
      base.hitPoint = plan.contact.point;
    }
    if (outcome === 'out' && plan.touched) outcome = null; // 아웃 공을 받아 버림 → 랠리 계속
    rec = { grade: plan.grade, receiverIndex: plan.idx, touched: plan.touched, plan };
    if (!outcome) {
      const pi = plan.idx;
      if (game.panic[pi] && plan.touched) {
        effects.push(game.panic[pi] === prof.id
          ? `당황한 리시버에게 또 ${def.name}! 리시브 매우 어려움`
          : '당황한 리시버라 리시브가 흔들려요');
      }
    }
    plan.notes.forEach((t) => effects.push(t));
  }

  // 아무도 못 받고 떨어진 공: 아슬아슬하면 주심이 틀릴 수 있어요 (js/core/referee.js)
  const call = rec && !rec.touched ? refLineCall(RULES.outBy(landing)) : null;
  if (call) outcome = call.call === 'out' ? 'out' : null;

  game.shot = { ...base, outcome, rec, effects, call, motion, hitAt: now() };
  game.phase = 'flight';
  game.phaseStart = now();
  ui.button('...', true);
  castReset();
  castSay({ team: 'our', who: server().name, act: '서브', mood: CAST.TIMING_MOOD[timing],
    word: timing === 'miss' && !isCoach() ? CAST.TIMING[e > 0 ? 'early' : 'late'] : CAST.TIMING[timing] });
  replayMark();
}

// 우리 서브가 떨어진 순간의 중계 멘트 (그다음부터는 랠리 타임라인의 멘트가 이어져요)
function castLanded(shot) {
  const judged = shot.call ? [{ team: null, who: '', act: '아슬아슬한 공!', word: `주심 판정: ${CALL_NAME[shot.call.call]}`, mood: 'ok' }] : [];
  if (shot.outcome) {
    if (shot.call) castSay(...judged);
    castSay({ team: 'our', who: '', act: shot.outcome === 'net' ? '네트에 걸림!' : '아웃!', mood: 'bad' },
      { team: 'opp', who: '', act: `${TEAM_NAME.opp} 득점!`, word: '서브 범실', mood: 'point' });
    return;
  }
  const { grade, touched, receiverIndex } = shot.rec;
  const line = castRecv(0, 'opp', game.opp[receiverIndex].name, 'serve', grade);
  if (!touched) line.word = '못 받음';
  castSay(line, ...judged);
  if (grade === '=') castSay({ team: 'our', who: server().name, act: '서브 에이스!', mood: 'point' });
}

function landed() {
  const shot = game.shot;
  game.phase = 'receive';
  game.phaseStart = now();
  shot.passT = 0.9; // 공이 굴러가는 시간 (리시브가 살아 있으면 랠리로 넘어가요)
  castLanded(shot);
  if (shot.outcome) {
    shot.dest = shot.outcome === 'net'
      ? { x: shot.landing.x, y: RULES.NET_Y + 0.8 }
      : extend(shot.from, shot.landing, 1.6);
    shot.arc = 0.4;
    return;
  }
  const g = shot.rec.grade;
  const p = shot.hitPoint || shot.landing;
  if (g === '=') {
    if (shot.rec.touched) {
      // 맞았지만 튕겨나감
      const side = p.x < 4.5 ? -1 : 1;
      shot.dest = { x: side < 0 ? -1.6 : 10.6, y: p.y + (Math.random() - 0.5) * 3 }; shot.arc = 1.6;
    } else {
      shot.dest = extend(shot.from, p, 1.4); shot.arc = 0.4; // 아무도 못 닿음 → 굴러감
    }
    return;
  }
  // 리시브가 살아 있으면(# + ! - /) 랠리 시작: 끝날 때까지 미리 계산해서 타임라인으로 보여줘요 (js/core/rally.js)
  startRally(shot, g, { x: p.x, y: p.y, h: shot.hitPoint ? shot.hitPoint.h : 0 });
}

// 랠리 계산: 리시브한 순간(시간 0)부터 공이 죽을 때까지
function startRally(shot, g, cp) {
  const tl = makeTimeline();
  // 시작 위치: 상대는 리시브가 끝난 자리, 우리는 수비 자리 (서버는 서브 자리에서 자기 자리로 들어와요)
  game.opp.forEach((r, i) => { tl.tracks['opp:' + i] = [{ t: 0, ...receiverEnd(i) }]; });
  const plan = shot.rec.plan;
  if (plan.touched && plan.zone !== 'body') {
    // 받는 선수가 공 쪽으로 몸을 뻗는 모습
    const end = receiverEnd(plan.idx);
    const d = dist(end, cp) || 1;
    const kk = Math.max(0, (d - plan.ranges.body * 0.6) / d);
    tl.tracks['opp:' + plan.idx].push({ t: 0.25, x: end.x + (cp.x - end.x) * kk, y: end.y + (cp.y - end.y) * kk });
  }
  // 서브가 맞은 뒤 흐른 시간만큼 베이스 자리로 가고 있던 곳에서 시작해서 마저 가요
  const since = shot.hitAt != null ? Math.max(0, now() - shot.hitAt) : 0;
  game.our.forEach((r, i) => {
    const p = ourSwitchPos(i, since);
    tl.tracks['our:' + i] = [{ t: 0, x: p.x, y: p.y }];
    tlMove(tl, 'our:' + i, 0, game.ourDef[i], i === game.serverIdx ? RULES.moveSpeed(r) : DEF_RULES.speed(r));
  });

  const teams = {
    opp: { players: game.opp, front: frontRow(match.rot.opp), def: game.oppDef, setter: game.form.opp.runner, roles: game.form.opp.roles, defSys: match.defSys.opp },
    our: { players: game.our, front: frontRow(match.rot.our), def: game.ourDef, setter: game.form.our.runner, roles: game.form.our.roles, order: match.atkOrder && match.atkOrder.our, defSys: match.defSys.our },
  };
  tl.acts = [{ team: 'opp', i: shot.rec.receiverIndex, kind: 'receive' }]; // 선수 동작 기록 (js/core/rally.js act)
  // 화면용 동작: 서브를 받는 순간 (js/core/scene.js poseAt)
  const rp = tlPos(tl, 'opp:' + shot.rec.receiverIndex, 0);
  tl.poses = [{ key: 'opp:' + shot.rec.receiverIndex, kind: recvPoseOf(plan.zone), t: 0, side: cp.x - rp.x }];
  const rb = rallyBuilder(teams, tl);
  if (g === '/') {
    // 리시브가 바로 우리 코트로 넘어옴 → 우리 팀이 받아서 공격
    // 낮게 날아가면 네트에 걸리고, 남은 터치로 상대가 살릴 수도 있어요 (js/core/rally.js overPass)
    rb.overPass('opp', shot.rec.receiverIndex, cp, 0);
  } else {
    rb.attackPhase('opp', shot.rec.receiverIndex, cp, 0, g);
  }
  shot.tl = tl;
  castNext = 0;
  game.phase = 'rally';
  game.phaseStart = now();
}

// 리시브가 끝났을 때 선수가 서 있는 곳 (리시브하러 움직인 경우 그 끝)
function receiverEnd(i) {
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  const tr = plan && plan.tracks[i];
  const base = game.opp[i];
  return tr ? { x: tr[tr.length - 1].x, y: tr[tr.length - 1].y } : { x: base.x, y: base.y };
}

// 랠리 타임라인의 지금 시각 (결과 화면이면 마지막 순간)
function rallyT() {
  return game.phase === 'rally' ? now() - game.phaseStart : game.shot.tl.end - 0.001;
}
const inRally = () => !!(game.shot && game.shot.tl && (game.phase === 'rally' || game.phase === 'result'));

function finish() {
  const shot = game.shot;
  replayKeep(); // 방금 끝난 랠리를 다시 볼 수 있게 (js/core/replay.js)
  game.phase = 'result';
  game.phaseStart = now();
  if (shot.oppServe) { endPoint(); return; }
  const key = shot.outcome ? 'E' : shot.rec.grade;
  game.stats[key] = (game.stats[key] || 0) + 1;
  save('vb_stats_v1', game.stats);
  game.history.push({ ...shot.landing, key });
  if (game.history.length > 40) game.history.shift();
  ui.stats();

  // 스킬 기록 & 레벨업, 체력, 콤보·당황 상태
  const p = server();
  const ace = !shot.outcome && shot.rec.grade === '=';
  const newLv = recordServe(p, shot.serveId, { inCourt: !shot.outcome, perfect: shot.timing === 'perfect', ace });
  shot.levelUp = newLv;
  const mem = serverMem();
  mem.last = { id: shot.serveId, ace };
  for (const id of SERVE_ORDER) {
    if (!SERVES[id].surprise) continue;
    mem.since[id] = id === shot.serveId ? 0 : (mem.since[id] || 0) + 1;
  }
  if (shot.rec && !shot.outcome) {
    const ri = shot.rec.receiverIndex;
    delete game.panic[ri]; // 당황은 한 번 받고 나면 풀려요
    if (ace && SERVES[shot.serveId].surprise) {
      game.panic[ri] = shot.serveId;
      shot.effects.push(`${game.opp[ri].name} 선수가 '당황' 상태가 됐어요!`);
    }
  }
  savePlayers();
  refreshProfile();
  ui.tree();
  endPoint();
  if (newLv) ui.hint(`🎉 ${SERVES[shot.serveId].name} 서브 LV${newLv} 달성! 스킬 포인트 +1`);
}

// 랠리에서 이긴 팀 (null = 랠리 중단 → 점수 없이 다시)
function rallyWinner(shot) {
  if (shot.tl) return shot.tl.win ? shot.tl.win.team : null;
  if (shot.outcome) return 'opp';  // 우리 서브 범실
  return 'our';                    // 서브 에이스 (리시브 범실)
}

// 점수 · 서브권 · 로테이션 적용하고 결과 보여주기
function endPoint() {
  const shot = game.shot;
  // 체력: 이번 랠리에서 동작한 선수마다 1씩 (서브한 선수 포함), 벤치 선수는 조금 회복
  const sv = match.serving;
  const acts = [{ team: sv, i: match.rot[sv][0], kind: 'serve' }];
  if (shot.tl) acts.push(...(shot.tl.acts || []));
  else if (shot.rec && shot.rec.touched) acts.push({ team: 'opp', i: shot.rec.receiverIndex, kind: 'receive' });
  spendStamina(acts);
  match.news = [];
  const winner = rallyWinner(shot);
  if (winner) recordRally(shot); // 선수별 기록 (js/core/stats.js). 랠리 중단이면 안 세요
  shot.point = applyPoint(winner);
  pointDone();
}
// 점수가 난 뒤: 경기가 끝났으면 결과를 넣고, 결과 화면 다시 그리기 (레드카드로 점수가 날 때도, js/core/referee.js)
function pointDone() {
  if (match.matchOver) leagueMatchDone(); // 리그 경기였으면 결과를 리그에 (js/core/league.js)
  if (match.matchOver && typeof scenarioMatchDone === 'function') scenarioMatchDone(); // 시나리오 경기였으면 (js/core/scenario.js)
  savePlayers();
  ui.squad();
  ui.score();
  ui.result();
  const ours = nextIsOurs();
  ui.button(nextLabel(), false);
  ui.coach();
  ui.servePick();
  ui.hint(match.over ? overHint()
    : !ours ? '다음은 상대 서브예요: 버튼이나 코트를 누르세요'
    : isCoach() ? '다음은 우리 서브: 버튼이나 코트를 누르세요'
    : '다음은 우리 서브: 버튼을 누르거나 상대 코트를 바로 눌러 조준하세요');
}

// 결과 화면 버튼 글자와 안내 (세트·경기가 끝났을 때)
function nextLabel() {
  if (match.matchOver && match.leagueDone) return '🗓️ 리그로 돌아가기';
  if (match.matchOver && match.scenarioDone) return '🎬 시나리오로 돌아가기';
  if (match.matchOver) return '새 경기 시작';
  if (match.over) return `${match.setNo + 1}세트 시작`;
  return nextIsOurs() ? '다음 랠리 (우리 서브)' : '다음 랠리 (상대 서브)';
}
const overHint = () => (match.matchOver
  ? (match.leagueDone ? '🗓️ 리그 경기가 끝났어요! 결과가 리그 순위표에 들어갔어요. 버튼을 누르면 리그 메뉴로 가요'
    : match.scenarioDone ? '🎬 시나리오 경기가 끝났어요! 버튼을 누르면 시나리오 메뉴로 가요 (다음 상대가 열렸어요)'
    : '경기가 끝났어요! 버튼을 누르면 새 경기(1세트)를 시작해요')
  : `${match.setNo}세트가 끝났어요! 버튼을 누르면 ${match.setNo + 1}세트를 시작해요`);

// 다음 서브가 우리 서브인지 (세트가 끝났으면 아니에요)
const nextIsOurs = () => !match.over && match.serving === 'our';
// 결과 화면에서 "다음"을 눌렀을 때
function goNext() {
  if (match.matchOver && match.leagueDone) { ui.goLeague(); return; } // 리그 경기가 끝났으면 새 연습 경기 대신 리그로
  if (match.matchOver && match.scenarioDone) { ui.goScenario(); return; } // 시나리오 경기도 시나리오 메뉴로
  if (match.over) { newSet(); return; }
  // 공이 죽은 동안: CPU 팀 교체·작전타임·리베로 (우리 팀은 자동을 켰을 때만)
  const before = (match.news || []).length;
  cpuSquad('opp');
  if (game.squadOpt.autoAll || game.autoPlay) cpuSquad('our'); // 자동 진행 중에는 우리 팀도 CPU 규칙으로
  else if (game.squadOpt.autoLibero) cpuSquad('our', false);
  ui.squad();
  // 방금 CPU 가 한 교체·작전타임은 코트 위에 알림으로 (리베로 교대는 자주 있어서 빼요)
  const fresh = (match.news || []).slice(before).filter((n) => !n.text.startsWith('🟨'));
  if (fresh.length) ui.squadNews(fresh);
  if (liberoMustLeave('our')) { // 리베로는 앞줄·서브 자리에 못 있어요 → 감독이 바꿔야 해요
    game.blocked = true;
    saveMatch();
    game.phaseStart = now();
    ui.squad();
    ui.hint('🟨 리베로가 ' + (posOf(match.rot.our, match.libero.our.slot) === 1 ? '서브할 차례' : '앞줄로 가야') +
      ' 해서 원래 선수와 바꿔야 해요. 아래 선수단에서 "리베로 빼기"를 누르세요');
    return;
  }
  const from = midSwapDue() ? swapFrom() : null; // 5세트 8점: 코트 체인지
  if (midSwapDue()) match.midSwap = true;
  saveMatch();
  if (from) startSwap(from);
  else nextServe();
}
function newSet() {
  const newGame = !!match.matchOver;
  const from = newGame ? null : swapFrom(), side = courtSwapped();
  // 세트 사이에는 모두 조금 회복, 새 경기는 다 회복한 채로
  for (const t of ['our', 'opp']) restAll(t, newGame ? 1e9 : SQUAD_RULES.SET_BREAK);
  if (newGame) { closeBox(match); clearBox(); } // 끝난 경기 기록은 "지난 경기"로
  Object.assign(match, newMatch(match));
  if (newGame) { match.leagueDone = false; match.scenarioDone = false; }
  saveMatch();
  savePlayers();
  if (from && courtSwapped() !== side) startSwap(from); // 2세트가 끝났거나, 5세트 동전 던지기에서 반대쪽 코트가 나왔으면
  else nextServe();
}

// ---------- 코트 체인지 (phase 'swap') ----------
//  선수들이 네트 기둥을 돌아 반대쪽 코트로 걸어가요. 두 팀이 부딪히지 않게 서로 다른 쪽 기둥으로 돌아요.
//  좌표는 "바뀐 다음" 기준이에요 (우리 팀이 다시 y 9~18). 그래서 출발하는 곳은 지금 자리를 180° 돌린 자리예요.
const turned = (q) => ({ x: RULES.COURT_W - q.x, y: RULES.COURT_L - q.y });
// 지금 서 있는 자리 (바꾸기 전에 불러요). 걸어가는 모습을 안 보여줄 때는 null
function swapFrom() {
  if ((game.autoPlay && game.autoPlay.fast) || !ui.showSwap()) return null;
  return { our: game.our.map((_, i) => ourPos(i)), opp: game.opp.map((_, i) => receiverPos(i)) };
}
function startSwap(from) {
  resetRally();
  game.target = null;
  placeOpp();
  // 도착할 자리: 바로 다음 랠리에서 설 자리
  const oppServes = match.lineupDone && match.serving === 'opp';
  const sv = match.lineupDone ? match.rot.our[0] : game.serverIdx;
  const to = {
    our: game.our.map((_, i) => (oppServes ? game.ourRecv[i] : i === sv ? SERVER_SPOT : game.ourStand[i])),
    opp: game.opp.map((r, i) => (!oppServes ? r : i === match.rot.opp[0] ? OPP_SERVE_SPOT : game.oppStand[i])),
  };
  const paths = {};
  let far = 0;
  for (const t of ['our', 'opp']) {
    from[t].forEach((q, i) => {
      const a = turned(q), b = to[t][i];
      const out = MATCH_RULES.SWAP_OUT + ((i % 3) - 1) * 0.5; // 세 줄로 나눠서 겹치지 않게
      const x = t === 'our' ? -out : RULES.COURT_W + out;
      const s = Math.sign(b.y - a.y) || 1;
      const pts = [a, { x, y: RULES.NET_Y - s * 2 }, { x, y: RULES.NET_Y + s * 2 }, b].map(({ x, y }) => ({ x, y }));
      const len = pts.slice(1).reduce((n, p, k) => n + dist(pts[k], p), 0);
      paths[t + ':' + i] = { pts, len };
      far = Math.max(far, len);
    });
  }
  game.swap = { paths, speed: far / (MATCH_RULES.SWAP_TIME - 0.5) }; // 제일 먼 선수가 도착하고 0.5초 뒤에 끝나요
  game.phase = 'swap';
  game.phaseStart = now();
  ui.score();
  ui.button('건너뛰기 ▶', false);
  ui.hint(match.midSwap ? `🔄 ${MATCH_RULES.SWAP_POINT}점 코트 체인지! 두 팀이 코트를 바꿔요`
    : `🔄 코트 체인지! ${match.setNo >= MATCH_RULES.MAX_SETS ? '동전 던지기 결과, ' : ''}${match.setNo}세트는 반대쪽 코트에서 해요`);
  ui.coach();
  ui.servePick();
}
function endSwap() {
  if (game.phase !== 'swap') return;
  game.swap = null;
  nextServe();
}

// ---------- 세트 전: 선발 고르기 ----------
//  1~6번 자리에 들어갈 선수와 리베로를 골라요. 처음엔 지난 세트 선발 (첫 세트는 기본 선발)
function startLineup() {
  const prev = match.prevStarters;
  const lu = defaultLineup('our', prev && prev.our);
  const rot = match.rot.our;
  game.draft = { pos: rot.map((slot) => lu[slot]), libero: match.libero && match.libero.our.idx != null ? match.libero.our.idx : defaultLiberoOf('our'),
    system: match.system.our };
  game.phase = 'lineup';
  game.phaseStart = now();
  ui.score();
  ui.button(`${match.setNo}세트 시작 (선발 확정)`, false);
  ui.hint(`${match.setNo}세트 선발 6명과 리베로를 고르세요 (자리 번호: 앞줄 4·3·2, 뒷줄 5·6·1, 1번이 서버)`);
  ui.coach();
  ui.servePick();
  ui.lineup();
}
// 선발 고르기에 문제가 있으면 이유, 없으면 ''
function lineupProblem(d = game.draft) {
  const r = game.roster.our;
  if (!d) return '선발을 고르는 중이 아니에요';
  if (d.pos.some((i) => i == null || !r[i])) return '6자리를 모두 채워 주세요';
  if (new Set(d.pos).size !== 6) return '같은 선수를 두 자리에 넣었어요';
  if (d.pos.some((i) => isLibero(r[i]))) return '리베로는 선발 6명에 못 들어가요';
  if (d.libero != null && d.pos.includes(d.libero)) return '리베로로 고른 선수가 선발에도 있어요';
  // 시스템(5-1·6-2·4-2)에 맞게 세터가 서 있는지 (d.pos 는 1~6번 자리 순서)
  return systemProblem(d.system, d.pos.map((i) => r[i]), [0, 1, 2, 3, 4, 5]);
}
function setDraftSystem(sys) {
  if (game.phase !== 'lineup' || !SYSTEMS[sys]) return;
  game.draft.system = sys;
  ui.lineup();
}
function setDraft(posNo, ri) {
  if (game.phase !== 'lineup') return;
  const d = game.draft;
  const other = d.pos.indexOf(ri);
  if (other >= 0) d.pos[other] = d.pos[posNo - 1]; // 이미 다른 자리에 있던 선수면 자리 맞바꾸기
  d.pos[posNo - 1] = ri;
  ui.lineup();
}
function setDraftLibero(ri) {
  if (game.phase !== 'lineup') return;
  game.draft.libero = ri;
  ui.lineup();
}
function draftDefault() {
  if (game.phase !== 'lineup') return;
  const lu = defaultLineup('our');
  game.draft = { pos: match.rot.our.map((slot) => lu[slot]), libero: defaultLiberoOf('our'), system: game.draft.system };
  ui.lineup();
}
function confirmLineup() {
  if (game.phase !== 'lineup') return;
  const err = lineupProblem();
  if (err) { ui.hint('⚠ ' + err); return; }
  const our = [];
  match.rot.our.forEach((slot, k) => { our[slot] = game.draft.pos[k]; });
  const prevOpp = match.prevStarters && match.prevStarters.opp;
  startSquad({ our, opp: defaultLineup('opp', prevOpp) }, { our: game.draft.libero, opp: defaultLiberoOf('opp') });
  match.system.our = game.draft.system;
  match.sysWindow = -1;
  placeOpp(); // 시스템에 맞는 리시브 대형으로
  match.lineupDone = true;
  game.draft = null;
  game.serverIdx = match.rot.our[0]; // 선수가 바뀌었을 수 있어서 서버 정보를 새로
  game.serveId = null;
  game.mem = {}; game.panic = {};
  refreshProfile();
  ui.tree();
  saveMatch();
  ui.lineup();
  nextServe();
}

// ---------- 경기 중: 교체 · 리베로 · 작전타임 (우리 팀) ----------
//  공이 죽어 있을 때만 (우리 서브 전, 결과 화면)
const canSquadAct = () => ['aim', 'result'].includes(game.phase) && !match.over && match.lineupDone;
function afterSquad(err) {
  if (err) { ui.hint('⚠ ' + err); ui.squad(); return err; }
  if (!liberoMustLeave('our')) game.blocked = false;
  placeOpp();
  const sv = match.rot.our[0];
  game.serverIdx = sv;
  game.serveId = null;
  refreshProfile();
  ui.tree();
  ui.serverSelect();
  saveMatch();
  savePlayers();
  ui.squad();
  const last = match.news[match.news.length - 1];
  if (last) ui.hint(last.text);
  // 리베로를 빼서 막혀 있던 다음 랠리로 갈 수 있게
  if (game.phase === 'result' && !liberoMustLeave('our')) ui.button(nextLabel(), false);
  return '';
}
function doSub(slot, ri) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 교체할 수 있어요';
  const err = substitute('our', slot, ri);
  if (!err) match.sysWindow = match.flow.length; // 교체를 했으니 이번 쉬는 시간에는 시스템도 바꿀 수 있어요
  return afterSquad(err);
}
function doLiberoIn(slot) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  return afterSquad(liberoIn('our', slot));
}
function doLiberoOut() {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  return afterSquad(liberoOut('our'));
}
function doTimeout() {
  if (!canSquadAct()) return '공이 죽어 있을 때만 작전타임을 부를 수 있어요';
  const err = callTimeout('our');
  if (!err) match.sysWindow = match.flow.length; // 작전타임 동안 시스템도 바꿀 수 있어요
  return afterSquad(err);
}
// ---------- 공격 시스템 (5-1 · 6-2 · 4-2, js/core/formation.js) ----------
//  세트 시작 전 선발 화면, 또는 작전타임·교체를 한 그 쉬는 시간(다음 랠리 점수가 나기 전)에만 바꿀 수 있어요
const sysWindowOpen = () => canSquadAct() && match.sysWindow === match.flow.length;
// 시스템을 바꿀 수 없으면 이유, 바꿀 수 있으면 ''
function systemChangeProblem(sys) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  if (!sysWindowOpen()) return '시스템은 작전타임이나 선수 교체를 한 쉬는 시간에만 바꿀 수 있어요';
  return systemProblem(sys, game.our, match.rot.our);
}
function changeSystem(sys) {
  if (!SYSTEMS[sys] || sys === match.system.our) return '';
  const err = systemChangeProblem(sys);
  if (err) { ui.hint('⚠ ' + err); ui.squad(); return err; }
  match.system.our = sys;
  news('our', `📋 공격 시스템을 ${sys}(으)로 바꿨어요`);
  return afterSquad('');
}
// 서브 리시브 후 공격 지시 (감독). id = js/core/attacks.js PLAYS 의 id, null = 선수 자율. 바꿀 때까지 유지
function setAtkOrder(id) {
  if (id && !PLAYS[id]) return;
  match.atkOrder.our = id || null;
  saveMatch();
  ui.coach();
}
// 우리 수비 대형 (js/core/formation.js DEF_SYSTEMS). 언제든 바꿀 수 있고 다음 랠리부터 써요
function setDefSys(id) {
  if (!DEF_SYSTEMS[id]) return;
  match.defSys.our = id;
  saveMatch();
  ui.coach();
}
// 화면용: 지금 로테이션에서 고를 수 있는 공격 유형 (why = 못 고르는 이유)
function atkOrderChoices() {
  const f = game.form && game.form.our;
  const ctx = { players: game.our, roles: f ? f.roles : null, front: frontRow(match.rot.our), tosser: f ? f.runner : null };
  return PLAY_ORDER.map((id) => ({ id, name: PLAYS[id].name, why: PLAY_RULES.rotationProblem(id, ctx) }));
}
function setSquadOpt(k, on) {
  game.squadOpt[k] = on;
  save('vb_squadopt_v1', game.squadOpt);
  ui.squad();
}

function resetRally() {
  game.shot = null;
  ui.hideResult();
  game.phase = 'aim';
  ui.servePick();
}

function nextServe() {
  game.blocked = false;
  game.oppWait = false;
  resetRally();
  if (midSwapDue()) { match.midSwap = true; saveMatch(); } // 8점에서 저장된 경기를 이어서 할 때
  if (!match.lineupDone) { startLineup(); return; } // 세트 시작 전: 선발 고르기
  game.target = null;
  game.order = newOrder();
  game.announce = null;
  // 로테이션에 맞춰 자리 잡기. 우리 서버 = 우리 팀 1번 자리 선수
  placeOpp();
  const sv = match.rot.our[0];
  if (sv !== game.serverIdx) {
    game.serverIdx = sv;
    save('vb_server_v1', sv);
    game.serveId = null; // 서버가 바뀌면 그 선수의 메인 서브부터
    refreshProfile();
    ui.tree();
  }
  ui.serverSelect();
  ui.score();
  if (match.over) { // 세트가 끝난 상태로 불러왔을 때
    game.phase = 'result';
    ui.coach();
    ui.button(nextLabel(), false);
    ui.hint(overHint());
    return;
  }
  if (match.serving === 'opp') { startOppServe(); return; }
  ui.button('서브 토스', true);
  ui.hint('상대 코트를 눌러 서브할 곳을 정하세요');
  ui.servePick(); // 감독 모드면 이 안에서 지정·자율 선택 화면을 다시 그려요
}

// a → b 방향으로 b 에서 len 만큼 더 간 점
function extend(a, b, len) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  return { x: b.x + (dx / d) * len, y: b.y + (dy / d) * len };
}

// ---------- 매 프레임 업데이트 ----------
function update() {
  if (replay.on) { replayTick(); return; } // 랠리 다시 보는 중: 진짜 경기는 멈춰 있어요 (js/core/replay.js)
  if (game.autoPlay) autoTick(); // 자동 진행: 우리 차례 결정을 대신 해요
  if ((game.phase === 'toss' || (game.phase === 'oppServe' && !game.oppWait)) && ui.subWalking()) game.phaseStart = now(); // 교체 선수가 자리에 올 때까지 서버가 기다려요
  const t = now() - game.phaseStart;
  if (game.phase === 'oppServe') {
    if (game.oppWait) { // 우리 감독이 고르는 중 (js/core/match.js startOppServe)
      if (game.autoPlay || (game.autoNext && t >= MATCH_RULES.AUTO_NEXT)) oppReady();
    } else if (t >= MATCH_RULES.OPP_ANNOUNCE) runOppServe(); // 상대 서브: 누가 무슨 서브를 하는지 보여준 뒤 서브
  } else if (game.phase === 'swap') {
    if (t >= MATCH_RULES.SWAP_TIME) endSwap();
  } else if (game.phase === 'result') {
    const said = game.shot && game.shot.protest ? now() - game.shot.protest.at : t; // 항의했으면 주심의 반응을 보여준 뒤
    if (game.autoNext && !match.over && !game.blocked && game.shot && Math.min(t, said) >= MATCH_RULES.AUTO_NEXT) goNext();
  } else if (game.phase === 'announce') {
    if (t >= COACH.ANNOUNCE_TIME) startToss(); // 선수 자율: 2초 보여준 뒤 서브
  } else if (game.phase === 'toss') {
    const p = t / game.ringTime;
    game.ring = game.radius * RULES.RING_START * (1 - p);
    const stop = isCoach() && game.auto ? game.radius * (1 + game.auto.e) : 0; // 감독 모드: 선수가 때리는 순간
    if (game.ring <= stop) { game.ring = Math.max(0, stop); hit(); }
  } else if (game.phase === 'flight') {
    if (t >= game.shot.flight * game.shot.flightEnd) landed();
  } else if (game.phase === 'receive') {
    if (t >= game.shot.passT) finish();
  } else if (game.phase === 'rally') {
    castTick(game.shot.tl, t);
    if (t >= game.shot.tl.end) finish(); // 공이 죽고 잠깐 보여준 뒤 결과
  }
}

// ---------- 명령: 서브 종류 / 세기 고르기 ----------
// 서브 종류를 고를 수 있을 때: 우리 서브 차례 (결과 화면이면 다음이 우리 서브일 때만)
const canChoose = () => !game.autoPlay && (game.phase === 'aim' || (game.phase === 'result' && nextIsOurs() && !midSwapDue()));

function chooseServe(id) {
  if (!canChoose()) return;
  if (game.phase === 'result') nextServe();
  game.serveId = id;
  refreshProfile();
}
function choosePower(mode) {
  if (!canChoose()) return;
  if (game.phase === 'result') nextServe();
  game.mode = mode;
  save('vb_mode_v1', game.mode);
  refreshProfile();
}

// ---------- 명령: 서브 스킬 트리 ----------
function afterTreeEdit() {
  savePlayers();
  if (canChoose()) refreshProfile();
  ui.tree();
}
function learnServe(id) { learn(server(), id); afterTreeEdit(); }
// 메인·서브 슬롯에 넣기 (이미 다른 슬롯에 있으면 자리 맞바꾸기)
function setServeSlot(slot, id) {
  const p = server();
  const other = slot === 'main' ? 'sub' : 'main';
  if (p[other] === id) p[other] = p[slot];
  p[slot] = id;
  afterTreeEdit();
}
function addSkillPoint() { const p = server(); p.sp = (p.sp || 0) + 1; afterTreeEdit(); }
function restoreStamina() { restAll('our', 1e9); afterTreeEdit(); ui.squad(); }

// ---------- 명령: 기록 / 선수 능력치 ----------
function resetStats() {
  game.stats = {}; game.history = [];
  save('vb_stats_v1', game.stats);
  ui.stats();
}
function setOppKnows(id, on) {
  game.oppKnows[id] = on;
  save('vb_oppknows_v1', game.oppKnows);
}
// 능력치 숫자를 범위 안으로 (1~10 능력치, 키·윙스팬·점프력, 나머지 0~100). 이름은 그대로
function clampStat(k, raw) {
  if (k === 'name') return raw;
  let v = Math.round(Number(raw));
  if (!isFinite(v)) v = 0;
  const ten = OPP_STATS.some(([s]) => s === k);
  const max = ten ? 10 : { num: 99, height: 230, wingspan: 250, jump: 120 }[k] || 100;
  return Math.max(ten ? 1 : 0, Math.min(max, v));
}
// team = 'our' | 'opp', i = 선수 순서, k = 능력치 이름, v = clampStat 으로 고친 값
// i = 명단(14명) 순서
function setPlayerStat(team, i, k, v) {
  game.roster[team][i][k] = v;
  placeOpp(); // 능력치가 바뀌면 두 팀 다 다시 자리 잡기
  savePlayers();
  refreshProfile();
  ui.settings();
  ui.tree();
}
function resetPlayers() {
  for (const t of ['our', 'opp']) game.roster[t] = buildTeam(game.teams[t]).roster;
  ensureSquad(match);
  syncCourt('our'); syncCourt('opp');
  placeOpp();
  game.serveId = null; game.mem = {}; game.panic = {};
  savePlayers();
  ui.squad();
  refreshProfile();
  ui.settings();
  ui.tree();
}

// ---------- 명령: 모드 / 자동 진행 / 세트 처음부터 ----------
// 서브·랠리 중에는 못 바꿔요
const canChangeMode = () => !game.autoPlay && ['aim', 'announce', 'result', 'lineup'].includes(game.phase);

// 감독 모드(coach) / 선수 모드(player). 바꿀 수 없으면 false
function setPlayMode(mode) {
  if (!canChangeMode()) return false;
  game.play = mode;
  save('vb_play_v1', game.play);
  if (game.phase === 'result' && !nextIsOurs()) ui.coach(); // 다음이 상대 서브면 결과 화면은 그대로
  else nextServe();
  return true;
}
function setAutoNext(on) {
  game.autoNext = on;
  save('vb_autonext_v1', game.autoNext);
  if (game.phase === 'result') game.phaseStart = now();
}
// 지금 세트를 0:0 부터 다시 (이미 끝난 세트였다면 그 세트 결과는 지워요)
function resetSet() {
  if (!canChangeMode()) return;
  const m = match;
  if (m.over) { m.sets[m.over]--; m.history.pop(); }
  const fresh = newMatch(null); // 1세트·5세트는 동전 던지기를 다시 해요
  if (m.setNo > 1 && m.setNo < MATCH_RULES.MAX_SETS) { fresh.serving = fresh.first = m.first; fresh.coin = false; }
  Object.assign(match, fresh, { setNo: m.setNo, swapped: m.swapped, sets: { ...m.sets }, history: m.history.slice() });
  restoreSetBox(); // 선수별 기록도 이 세트 시작 때로
  saveMatch();
  nextServe();
}
// 경기를 1세트 0:0 부터 다시
function resetMatch() {
  if (!canChangeMode()) return;
  for (const t of ['our', 'opp']) restAll(t, 1e9);
  savePlayers();
  Object.assign(match, newMatch(null));
  match.leagueDone = false; match.scenarioDone = false;
  clearBox();
  saveMatch();
  nextServe();
}

// ---------- 명령: 연습 경기 ↔ 리그 경기 ----------
//  경기 메뉴의 경기는 연습 경기와 리그 경기를 따로 저장해요 (js/core/storage.js).
//  바꾸면 그쪽에 저장된 두 팀·선수단·점수를 다시 불러와요. 서브·랠리 중에는 못 바꿔요 (false)
const gameCtx = () => storeCtx;
function setGameCtx(ctx) {
  if (ctx === storeCtx) return true;
  if (!canChangeMode()) return false;
  setStoreCtx(ctx);
  loadGameState();
  return true;
}
// 저장된 경기 메뉴 상태 다시 불러오기 (페이지를 처음 열 때와 같아요)
function loadGameState() {
  game.teams = loadTeams();
  game.roster = { our: loadRoster('our', game.teams.our), opp: loadRoster('opp', game.teams.opp) };
  if (typeof applyStageLineup === 'function') applyStageLineup(); // 시나리오 경기면 그 경기 실제 선발 (js/core/scenario.js)
  applyTeamNames(game.teams);
  for (const k of Object.keys(match)) delete match[k];
  Object.assign(match, loadMatch());
  ensureSquad(match);
  syncCourt('our'); syncCourt('opp');
  game.serverIdx = load('vb_server_v1', 0);
  if (!(game.serverIdx >= 0 && game.serverIdx < 6)) game.serverIdx = 0;
  lastBox = load('vb_lastbox_v1', null);
  Object.assign(game, { draft: null, pres: null, serveId: null, profile: null, mem: {}, panic: {}, history: [],
    target: null, shot: null, auto: null, announce: null, pending: null, oppWait: false, phase: 'aim' });
  placeOpp();
  refreshProfile();
  ui.settings(); ui.tree(); ui.squad(); ui.teams(); ui.league();
  nextServe();
}

// ---------- 명령: 팀 고르기 ----------
// team = 'our' | 'opp', id = 팀 id (js/core/teams.js). 명단이 통째로 바뀌어서 경기는 1세트 0:0 부터 새로 해요.
// 서브·랠리 중에는 못 바꿔요 (false)
function chooseTeam(team, id) {
  if (!canChangeMode() || teamLocked()) return false; // 리그 경기 중에는 못 바꿔요
  game.teams[team] = id;
  save('vb_teams_v1', game.teams);
  const t = buildTeam(id);
  game.roster[team] = t.roster;
  DEFAULT_LINEUP[team] = t.lineup;
  DEFAULT_LIBERO[team] = t.libero;
  applyTeamNames(game.teams);
  savePlayers();
  Object.assign(match, newMatch(null), squadFields(
    { our: defaultLineup('our'), opp: defaultLineup('opp') },
    { our: defaultLiberoOf('our'), opp: defaultLiberoOf('opp') }));
  syncCourt('our'); syncCourt('opp');
  clearBox();
  match.leagueDone = false; match.scenarioDone = false;
  game.serverIdx = match.rot.our[0];
  game.serveId = null; game.mem = {}; game.panic = {};
  saveMatch();
  refreshProfile();
  ui.settings(); ui.tree(); ui.squad(); ui.teams();
  nextServe();
  return true;
}

// ---------- 명령: 자동 진행 (내가 결정하지 않고 시뮬레이션으로) ----------
//  scope: 'rally' 이번 랠리 / 'set' 이번 세트 / 'match' 이번 경기
//  fast: false = 직접 관전 (보통 속도로 보여줘요), true = 결과만 보기 (시간을 빨리 넘겨서 끝난 결과만)
//  우리 팀 결정은 이렇게 대신 해요 (임시):
//   선발 = 지난 세트 선발(첫 세트는 기본 선발) 그대로 · 우리 서브 = 감독 모드 "선수 자율"
//   교체·리베로·작전타임 = 상대 팀과 같은 CPU 규칙 (js/core/squad.js cpuSquad)
const AUTO_PLAY = {
  WATCH_NEXT: 1.5, // 직접 관전: 결과를 이만큼(초) 보여준 뒤 다음 랠리
  FAST_DT: 0.05,   // 결과만 보기: 한 번에 넘기는 시간(초). tools/simulate.js 와 같아요
};
const AUTO_SCOPE_NAME = { rally: '이번 랠리', set: '이번 세트', match: '이번 경기' };
// 우리 선수 모드에서 직접 타이밍을 맞추는 중에는 시작할 수 없어요
const canStartAuto = () => !game.autoPlay && !(game.phase === 'toss' && !isCoach()) && !(match.matchOver && (match.leagueDone || match.scenarioDone));
function startAutoPlay(scope, fast) {
  if (!AUTO_SCOPE_NAME[scope] || !canStartAuto()) return false;
  // 결과 화면에서 시작하면 방금 끝난 랠리는 빼고 "다음 랠리부터" 세요
  game.autoPlay = { scope, fast: !!fast, shot0: game.phase === 'result' ? game.shot : null, stopping: false };
  if (game.phase === 'aim') nextServe(); // 감독 모드 화면으로 다시 (선수 모드였어도)
  ui.autoPlay();
  return true;
}
// 멈추기: 공이 죽어 있으면 바로, 랠리 중이면 이번 랠리가 끝나면 멈춰요
function stopAutoPlay() {
  const ap = game.autoPlay;
  if (!ap) return;
  if (['aim', 'lineup', 'result'].includes(game.phase)) { endAutoPlay(false); return; }
  ap.scope = 'rally'; ap.shot0 = null; ap.stopping = true;
  ui.autoPlay();
}
// 자동 진행이 다 끝났는지 (결과 화면에서)
function autoDone(ap) {
  if (!game.shot || game.shot === ap.shot0) return false; // 아직 새 랠리를 안 했어요
  if (ap.scope === 'rally') return true;
  if (ap.scope === 'set') return !!match.over;
  return !!match.matchOver;
}
function endAutoPlay(finished) {
  const ap = game.autoPlay;
  game.autoPlay = null;
  game.phaseStart = now(); // "다음 랠리 자동 진행"이 켜져 있어도 결과를 다시 3초 보여줘요
  if (game.phase === 'aim') nextServe(); // 선수 모드였으면 선수 모드 화면으로
  else if (game.phase === 'lineup') startLineup();
  else if (game.phase === 'result') { ui.coach(); ui.servePick(); ui.button(nextLabel(), false); }
  ui.autoPlay();
  const head = finished ? `⏹ 자동 진행 끝 (${AUTO_SCOPE_NAME[ap.scope]})` : '⏹ 자동 진행을 멈췄어요';
  const sets = match.over && match.history && match.history.length
    ? ' · 세트 ' + match.history.map((h) => `${h.our}:${h.opp}`).join(', ') : '';
  if (game.phase === 'result') ui.hint(`${head}${sets}. ` + (match.over ? overHint() : '버튼이나 코트를 누르면 다음 랠리로 가요'));
  else ui.hint(head);
}
// 매 프레임: 우리 차례인 결정을 대신 하고, 다 끝났으면 멈춰요
function autoTick() {
  const ap = game.autoPlay;
  const ph = game.phase;
  if (ph === 'lineup') {
    if (ap.stopping) { endAutoPlay(false); return; }
    confirmLineup();
    if (game.phase === 'lineup') endAutoPlay(false); // 선발에 문제가 있으면 (안내는 confirmLineup 이 보여줘요)
  } else if (ph === 'aim') {
    if (ap.stopping) { endAutoPlay(false); return; }
    coachAction('auto'); // 감독 모드 "선수 자율"
  } else if (ph === 'result') {
    if (autoDone(ap)) { endAutoPlay(!ap.stopping); return; }
    if (now() - game.phaseStart < (ap.fast ? 0 : AUTO_PLAY.WATCH_NEXT)) return;
    goNext();
    if (game.blocked) { // 리베로가 앞줄·서브 자리로 가야 하면 빼요
      doLiberoOut();
      if (game.blocked) { endAutoPlay(false); return; }
      goNext();
    }
  }
}
// 결과만 보기: 진짜 시간을 기다리지 않고 시계를 넘겨요. ms = 이번에 쓸 시간(밀리초), 화면이 멈추지 않게 조금씩
function autoFastForward(ms) {
  if (clock.paused) return; // 일시정지 중에는 결과만 보기도 멈춰요
  const end = Date.now() + ms;
  while (game.autoPlay && game.autoPlay.fast && Date.now() < end) {
    clock.skip += AUTO_PLAY.FAST_DT;
    update();
  }
}
