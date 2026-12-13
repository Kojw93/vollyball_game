// =====================================================================
//  게임 화면 파일
//  - 화면 그리기, 터치/클릭 처리, 진행 순서(조준 → 토스 → 비행 → 리시브 → 결과)
//  - 계산 규칙은 rules.js 에 있어요.
// =====================================================================

// ---------- 기본 선수 데이터 (능력치는 0~100) ----------
// acc = 서브 정확도, pow = 서브 파워
// height = 키(cm), wingspan = 윙스팬(cm), jump = 점프력(cm) → 타점 계산에 쓰여요
// skills = 배운 서브와 레벨, sp = 남은 스킬 포인트, main/sub = 메인·서브 서브 슬롯, stamina = 체력
const L = (lv) => ({ lv, att: 0, suc: 0, perf: 0, ace: 0 });
const DEFAULT_OUR = [
  { num: 7,  name: '강서브', acc: 55, pow: 88, height: 195, wingspan: 200, jump: 65,
    skills: { under: L(5), side: L(5), float: L(3), topspin: L(5), jumpSpike: L(3) }, sp: 1, main: 'jumpSpike', sub: 'topspin' },
  { num: 3,  name: '정확해', acc: 88, pow: 55, height: 188, wingspan: 192, jump: 60,
    skills: { under: L(5), side: L(4), float: L(5), jumpFloat: L(3) }, sp: 2, main: 'jumpFloat', sub: 'float' },
  { num: 10, name: '박균형', acc: 72, pow: 72, height: 191, wingspan: 196, jump: 62,
    skills: { under: L(5), side: L(5), float: L(4), topspin: L(4), jumpFloat: L(2), jumpSpike: L(2), hybrid: L(1) }, sp: 0, main: 'hybrid', sub: 'topspin' },
  { num: 1,  name: '최세터', acc: 70, pow: 50, height: 185, wingspan: 188, jump: 58,
    skills: { under: L(3), side: L(3), float: L(2), banana: L(2) }, sp: 1, main: 'float', sub: 'banana' },
  { num: 12, name: '이미들', acc: 50, pow: 65, height: 200, wingspan: 205, jump: 55,
    skills: { under: L(4), side: L(2), float: L(1), highBall: L(3) }, sp: 0, main: 'float', sub: 'highBall' },
  { num: 15, name: '한신인', acc: 40, pow: 40, height: 178, wingspan: 180, jump: 50,
    skills: { under: L(1) }, sp: 1, main: 'under', sub: null },
];
DEFAULT_OUR.forEach((p) => { p.stamina = 100; });
// 상대(CPU 리시버) 능력치는 1~10: skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 궤적 예측,
//   comm 커뮤니케이션
// height 키, wingspan 윙스팬, jump 점프력(cm), x/y = 서 있는 위치(m) → 자동 위치 잡기로 정해져요
// 순서: 0·1·2 = 뒷줄 왼쪽·가운데·오른쪽, 3·4·5 = 앞줄 왼쪽·가운데·오른쪽
const R = (skill, step, reflex, agility, predict, comm, height, wingspan, jump) => ({ skill, step, reflex, agility, predict, comm, height, wingspan, jump });
const DEFAULT_OPP = [
  { num: 4,  name: '레프트1', ...R(7, 7, 6, 6, 6, 6, 192, 196, 60), x: 1.6, y: 3.2, spike: 7 },
  { num: 9,  name: '리베로',  ...R(9, 9, 8, 9, 9, 8, 178, 182, 50), x: 4.5, y: 3.6, spike: 2 },
  { num: 11, name: '레프트2', ...R(6, 6, 6, 7, 5, 6, 194, 198, 62), x: 7.4, y: 3.2, spike: 6 },
  { num: 8,  name: '미들1',   ...R(3, 4, 5, 4, 3, 4, 203, 208, 55), x: 1.8, y: 7.0, spike: 6 },
  { num: 2,  name: '세터',    ...R(4, 5, 6, 6, 5, 7, 186, 190, 55), x: 4.5, y: 7.6, setter: true, toss: 8, spike: 4,
    tosses: { under: 3, front: 4, jumpFront: 3, back: 3, jumpBack: 2, side: 2, oneHand: 1 } },
  { num: 17, name: '아포짓',  ...R(4, 5, 5, 5, 4, 5, 198, 202, 60), x: 7.2, y: 7.0, spike: 8 },
];
const OPP_STATS = [
  ['skill', '리시브 기술'], ['step', '스텝'], ['reflex', '반사신경'], ['agility', '민첩성'], ['predict', '궤적 예측'],
  ['comm', '커뮤니케이션'], ['toss', '토스'], ['spike', '공격'],
];
// 토스 능력 기본값 (세터 말고는 언더핸드 토스만 가지고 있어요). 토스 스킬은 js/tosses.js
const DEFAULT_TOSS = 4;
const FLOATY = ['float', 'jumpFloat', 'hybrid']; // 반사신경이 더 잘 받는 서브 (플로터 계열·하이브리드)
// 우리 팀 서버를 뺀 5명이 서는 자리
const OUR_SPOTS = [
  { x: 1.5, y: 11.5 }, { x: 4.5, y: 11.3 }, { x: 7.5, y: 11.5 },
  { x: 1.5, y: 15.5 }, { x: 4.5, y: 15.5 },
];
const SERVER_SPOT = { x: 7.3, y: 19.6 };
const SETTER_SPOT = { x: 5.4, y: 7.9 };  // 좋은 리시브가 가야 하는 곳

// 결과 기호별 색 (우리 서버 입장: 노랑 = 아주 좋음, 빨강 = 아쉬움)
const GRADE_COLOR = {
  '=': '#ffd23f', '/': '#7be07b', '-': '#b6e3a8', '!': '#cfd6e0',
  '+': '#ff9f5a', '#': '#ff5d5d', 'E': '#a58bff',
};

// 화면에 보이는 영역(m): 코트 바깥 여유 공간 포함
const VIEW = { x0: -2.2, x1: 11.2, y0: -3, y1: 21.4 };

// ---------- 저장/불러오기 (실패해도 게임은 돌아가요) ----------
function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 무시 */ }
}
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- 게임 상태 ----------
const game = {
  our: fixPlayers(load('vb_our_v2', clone(DEFAULT_OUR))),
  opp: load('vb_opp_v2', clone(DEFAULT_OPP)),
  pres: null,           // 서브 전 예측 범위 (상대 선수별 원)
  showRecv: load('vb_showrecv_v1', true), // 리시브 원들을 화면에 보여줄지 (전체 켜기/끄기)
  // 범위별로 보여줄지: 서브 전 예측, 낙하 예상, 리시브 범위, 다이빙 범위, 수비 인지 범위, 겹친 곳, 토스 공격 자리
  layers: { pre: true, post: true, rng: true, dive: true, aware: true, mc: true, toss: true, atk: true, ...load('vb_layers_v1', {}) },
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
  phase: 'aim',         // aim → toss → flight → receive → set(토스) → attack(공격) → result
  target: null,         // 조준한 지점
  radius: 1,            // 목표 원 반지름
  phaseStart: 0,        // 현재 단계 시작 시각
  ring: 0,              // 타이밍 링 크기
  shot: null,           // 이번 서브 정보
  play: load('vb_play_v1', 'coach'), // 감독 모드(coach) / 선수 모드(player)
  order: newOrder(),    // 감독 모드: 이번 서브 지시 (coach.js)
  auto: null,           // 감독 모드: 선수가 알아서 친 타이밍 { timing, e }
  announce: null,       // 선수 자율: 선수가 고른 서브 글자
};
const isCoach = () => game.play === 'coach';
if (game.serverIdx >= game.our.length) game.serverIdx = 0;
// 예전에 저장된 상대 데이터에 커뮤니케이션이 없으면 채우고, 자동으로 위치 잡기
game.opp.forEach((r, i) => { if (r.comm == null) r.comm = (DEFAULT_OPP[i] || DEFAULT_OPP[0]).comm; });
fixTossers(game.opp);
// 토스 능력·토스 스킬·세터 표시가 없으면 채우기 (세터가 없으면 이름이 '세터'인 선수, 그것도 없으면 5번째 선수)
function fixTossers(list) {
  list.forEach((r, i) => {
    const d = DEFAULT_OPP[i] || {};
    if (r.toss == null) r.toss = d.toss || DEFAULT_TOSS;
    if (r.spike == null) r.spike = d.spike || 5; // 공격 능력 (js/attacks.js)
    if (!r.tosses) r.tosses = d.tosses ? clone(d.tosses) : { under: 1 };
  });
  if (!list.some((r) => r.setter)) {
    const si = list.findIndex((r) => r.name === '세터');
    list[si >= 0 ? si : Math.min(4, list.length - 1)].setter = true;
  }
}
const setterIndex = () => game.opp.findIndex((r) => r.setter);
let overlapCache = null; // 수비 인지 범위가 겹치는 곳 (초록색으로 칠함)
function placeOpp() {
  RULES.autoPosition(game.opp).forEach((q, i) => { game.opp[i].x = q.x; game.opp[i].y = q.y; });
  overlapCache = null;
}
placeOpp();

// 예전에 저장된 선수 데이터에 새 항목(키, 스킬 등)이 없으면 채워 넣기
function fixPlayers(list) {
  return list.map((p, i) => {
    const d = DEFAULT_OUR[i] || DEFAULT_OUR[DEFAULT_OUR.length - 1];
    const out = { ...p };
    for (const k of ['height', 'wingspan', 'jump', 'sp', 'stamina']) if (out[k] == null) out[k] = d[k];
    if (!out.skills || !out.skills.under) out.skills = { under: L(1), ...(out.skills || {}) };
    if (!out.skills[out.main]) out.main = 'under';
    if (out.sub && !out.skills[out.sub]) out.sub = null;
    return out;
  });
}
function savePlayers() { save('vb_our_v2', game.our); }

const canvas = document.getElementById('court');
const ctx = canvas.getContext('2d');
const btn = document.getElementById('actionBtn');
const hint = document.getElementById('hint');
let scale = 20, dpr = 1;

const server = () => game.our[game.serverIdx];
const serverMem = () => (game.mem[game.serverIdx] ||= { last: null, since: {} });

// 지금 고른 서브 + 강약으로 최종 능력 다시 계산 (원 크기, 조준 가능한 곳 등)
function refreshProfile() {
  const p = server();
  if (!game.serveId || !p.skills[game.serveId]) game.serveId = p.main;
  game.profile = serveProfile(p, game.serveId, game.mode);
  game.radius = RULES.circleRadius(game.profile.acc);
  if (game.target) game.target = RULES.clampTarget(game.target, game.profile.minGap);
  renderServePick();
}
const now = () => performance.now() / 1000;

// ---------- 화면 크기 맞추기 ----------
function resize() {
  const stage = document.getElementById('stage');
  const w = stage.clientWidth, h = stage.clientHeight;
  const vw = VIEW.x1 - VIEW.x0, vh = VIEW.y1 - VIEW.y0;
  scale = Math.min(w / vw, h / vh);
  dpr = window.devicePixelRatio || 1;
  canvas.style.width = vw * scale + 'px';
  canvas.style.height = vh * scale + 'px';
  canvas.width = Math.round(vw * scale * dpr);
  canvas.height = Math.round(vh * scale * dpr);
}
window.addEventListener('resize', resize);

// 미터 → 화면 픽셀
const sx = (x) => (x - VIEW.x0) * scale;
const sy = (y) => (y - VIEW.y0) * scale;

// ---------- 입력 처리 ----------
canvas.addEventListener('pointerdown', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) / scale + VIEW.x0;
  const y = (ev.clientY - rect.top) / scale + VIEW.y0;
  if (isCoach()) {
    // 감독 모드: 코트를 눌러 ③(구역·목적타 선수)만 고를 수 있어요. 서브는 선수가 알아서 쳐요
    if (game.phase === 'aim') coachTap(x, y);
    else if (game.phase === 'result') nextServe();
    return;
  }
  if (game.phase === 'aim' || game.phase === 'result') {
    if (y < RULES.NET_Y - 0.3) {
      if (game.phase === 'result') resetRally();
      game.target = RULES.clampTarget({ x, y }, game.profile.minGap);
      setButton('서브 토스', false);
      setHint('좋아요! 이제 서브 토스를 누르세요 (다시 눌러서 위치 바꾸기 가능)');
    } else if (game.phase === 'result') {
      nextServe();
    }
  } else if (game.phase === 'toss') {
    hit();
  }
});

btn.addEventListener('click', onAction);
document.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space' || ev.code === 'Enter') {
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT' || ev.target === btn) return;
    ev.preventDefault();
    onAction();
  }
});

function onAction() {
  if (isCoach()) {
    if (game.phase === 'aim' && game.order.step === 5) beginCoachServe();
    else if (game.phase === 'result') nextServe();
    return;
  }
  if (game.phase === 'aim' && game.target) startToss();
  else if (game.phase === 'toss') hit();
  else if (game.phase === 'result') nextServe();
}

function setButton(text, disabled, cls = '') {
  btn.textContent = text;
  btn.disabled = disabled;
  btn.className = cls;
}
function setHint(text) { hint.textContent = text; }

// ---------- 진행 단계 ----------
function startToss() {
  game.phase = 'toss';
  game.phaseStart = now();
  game.ringTime = RULES.RING_TIME * game.profile.ringTime; // 강하게 치면 링이 더 빨리 줄어요
  // 서버가 정한 서브 범위를 보고 상대 선수들이 각자 "여기 오겠다" 예측 (서브 전 예측 범위)
  game.pres = game.opp.map((r) => RULES.preServePrediction(r, game.target, game.radius));
  renderServePick();
  if (isCoach()) {
    // 감독 모드: 타이밍은 선수의 서브 능력(정확도)에 따라 정해져요. 링이 그 자리까지 줄면 선수가 때려요
    game.auto = RULES.autoTiming(game.profile.acc);
    setButton('...', true);
    setHint(`${server().num}번 ${server().name} 선수가 서브를 넣어요...`);
    return;
  }
  setButton('때리기!', false, 'hit');
  setHint('바깥 링이 노란 원과 겹칠 때 누르세요!');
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
    if (timing === 'miss') effects.push('선수가 타이밍을 못 맞췄어요 (miss) → 서브 파괴력·정확도 ↓');
    // 선수 몸쪽 지시: 공이 대상 선수가 서 있던 곳 가까이 떨어지면 리시브 어려움
    if (game.order.detail.body && !outcome) {
      const bi = bodyTargetIndex();
      if (dist(landing, game.opp[bi]) <= COACH.BODY_DIST) {
        penalty += COACH.BODY_PENALTY;
        effects.push(`${game.opp[bi].name} 선수 몸쪽으로 파고드는 서브! 리시브 어려움`);
      } else {
        effects.push('몸쪽을 노렸지만 빗나갔어요');
      }
    }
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
  if (outcome !== 'net') {
    const plan = RULES.planReceive(game.opp, landing, game.pres, {
      flight, power: netCord ? prof.speed * 0.3 : prof.speed, timing, move: prof.move, spin: prof.spin,
      floaty: FLOATY.includes(prof.id), penalty, receiverPenalty,
      ballAt: netCord ? null : (q) => ballPath(base, q),
      firstGuess: netCord ? netCord.first : null,
      descent: descentOf(prof.id, prof.mode),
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

  game.shot = { ...base, outcome, rec, effects };
  game.phase = 'flight';
  game.phaseStart = now();
  setButton('...', true);
  const words = { perfect: '퍼펙트 타이밍!', good: '좋은 타이밍!', miss: e > 0 ? '너무 빨랐어요' : '너무 늦었어요' };
  setHint(isCoach() ? (timing === 'miss' ? `miss! ${words.miss} (파괴력·정확도 ↓)` : words[timing]) : words[timing]);
}

function landed() {
  const shot = game.shot;
  game.phase = 'receive';
  game.phaseStart = now();
  shot.passT = 0.9; // 공이 굴러가거나 리시브된 공이 가는 시간 (세터 토스가 있으면 아래에서 바꿔요)
  if (shot.outcome) {
    shot.dest = shot.outcome === 'net'
      ? { x: shot.landing.x, y: RULES.NET_Y + 0.8 }
      : extend(shot.from, shot.landing, 1.6);
    shot.arc = 0.4;
    return;
  }
  const g = shot.rec.grade;
  const p = shot.hitPoint || shot.landing;
  const jitter = (s) => ({ x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s });
  let d;
  if (g === '#') { d = { x: SETTER_SPOT.x, y: SETTER_SPOT.y }; shot.arc = 3.2; }
  else if (g === '+') { const j = jitter(2.2); d = { x: SETTER_SPOT.x + j.x, y: SETTER_SPOT.y - 0.8 + j.y * 0.5 }; shot.arc = 3; }
  else if (g === '!') { const j = jitter(3); d = { x: 4.5 + j.x, y: 5.3 + j.y }; shot.arc = 3.4; }
  else if (g === '-') { const j = jitter(5); d = { x: 4.5 + j.x, y: 2.8 + j.y * 0.6 }; shot.arc = 2.6; }
  else if (g === '/') { d = { x: 2 + Math.random() * 5, y: 10.5 + Math.random() * 2.5 }; shot.arc = 2.8; }
  else if (shot.rec.touched) {
    // 맞았지만 튕겨나감
    const side = p.x < 4.5 ? -1 : 1;
    d = { x: side < 0 ? -1.6 : 10.6, y: p.y + (Math.random() - 0.5) * 3 }; shot.arc = 1.6;
  } else {
    d = extend(shot.from, p, 1.4); shot.arc = 0.4; // 아무도 못 닿음 → 굴러감
  }
  shot.dest = d;
  // 리시브가 우리 코트로 안 넘어오고 상대 코트에 살아 있으면(# + ! -) 세터가 공 쪽으로 가서 토스
  const si = setterIndex();
  if (['#', '+', '!', '-'].includes(g) && si >= 0) {
    shot.passT = 0.6 + shot.arc * 0.3; // 리시브된 공이 세터 쪽으로 가는 시간
    const ri = shot.rec.receiverIndex;
    const planFor = (i) => {
      const pl = TOSS_RULES.plan(game.opp[i], receiverEnd(i), d, shot.passT);
      pl.index = i;
      return pl;
    };
    // 1) 세터가 받을 수 있으면 세터가 토스 (세터가 리시브했으면 건너뜀)
    const first = si !== ri ? planFor(si) : null;
    if (first && first.reached) {
      shot.set = first;
    } else {
      // 2) 세터가 리시브했거나 공에 못 닿으면, 리시브한 선수·세터를 뺀 나머지 중
      //    공에 닿을 수 있는 선수 가운데 공에서 가장 가까운 선수가 대신 토스
      const why = si === ri ? '세터가 리시브해서' : '세터가 공에 못 닿아서';
      const others = game.opp.map((r, i) => ({ i, dd: dist(receiverEnd(i), d) }))
        .filter((o) => o.i !== ri && o.i !== si).sort((a, b) => a.dd - b.dd);
      let sub = null;
      for (const o of others) {
        const pl = planFor(o.i);
        if (pl.reached) { sub = pl; break; }
      }
      if (sub) {
        shot.set = sub;
        if (first) shot.setChase = first; // 세터도 공 쪽으로 달려가는 모습은 보여줌
        const p2 = game.opp[sub.index];
        shot.setWho = `${why} ${p2.num}번 ${p2.name} 선수가 대신 토스`;
      } else {
        shot.set = first || planFor(others[0].i);
        shot.setNote = `${why} 다른 선수가 대신 가 봤지만 아무도 공에 못 닿았어요`;
      }
    }
    if (shot.set.reached) planAttack(shot);
  }
}

// 공격 계획: 토스가 가는 공격수 자리에 가장 가까운 선수(토스한 선수 빼고)가 공격수
function planAttack(shot) {
  const set = shot.set;
  const spot = TOSS_RULES.SPOTS[set.side];
  const cand = game.opp.map((r, i) => ({ i, d: dist(receiverEnd(i), spot) }))
    .filter((o) => o.i !== set.index).sort((a, b) => a.d - b.d);
  if (!cand.length) return;
  const i = cand[0].i;
  const a = ATTACK_RULES.plan(game.opp[i], receiverEnd(i), set);
  a.index = i;
  shot.atk = a;
}

// 공격수 위치: 토스가 올라가는 동안 공 쪽으로 달려감
function attackerPos(i) {
  const a = game.shot.atk;
  const base = game.opp[i];
  let k = 0;
  if (game.phase === 'set') k = Math.min(1, (now() - game.phaseStart) / game.shot.set.flight);
  else if (game.phase === 'attack' || game.phase === 'result') k = 1;
  return { ...base, x: a.from.x + (a.hit.x - a.from.x) * k, y: a.from.y + (a.hit.y - a.from.y) * k };
}

// 공격 시작
function startAttack() {
  game.phase = 'attack';
  game.phaseStart = now();
}

// 리시브가 끝났을 때 선수가 서 있는 곳 (리시브하러 움직인 경우 그 끝)
function receiverEnd(i) {
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  const tr = plan && plan.tracks[i];
  const base = game.opp[i];
  return tr ? { x: tr[tr.length - 1].x, y: tr[tr.length - 1].y } : { x: base.x, y: base.y };
}

// 세터 위치 (리시브된 공을 보고 출발 → 공 쪽으로 이동)
function setterPos(i, s = game.shot.set) {
  const t = game.phase === 'receive' ? now() - game.phaseStart : 99;
  const k = Math.max(0, Math.min(t, s.moveEnd) - s.go) * s.speed;
  return { ...game.opp[i], x: s.start.x + s.dir.x * k, y: s.start.y + s.dir.y * k };
}

// 토스 시작
function startSet() {
  game.phase = 'set';
  game.phaseStart = now();
}

function finish() {
  const shot = game.shot;
  game.phase = 'result';
  const key = shot.outcome ? 'E' : shot.rec.grade;
  game.stats[key] = (game.stats[key] || 0) + 1;
  save('vb_stats_v1', game.stats);
  game.history.push({ ...shot.landing, key });
  if (game.history.length > 40) game.history.shift();
  renderStats();

  // 스킬 기록 & 레벨업, 체력, 콤보·당황 상태
  const p = server();
  const ace = !shot.outcome && shot.rec.grade === '=';
  const newLv = recordServe(p, shot.serveId, { inCourt: !shot.outcome, perfect: shot.timing === 'perfect', ace });
  shot.levelUp = newLv;
  p.stamina = Math.max(0, p.stamina - game.profile.stamina);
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
  renderTree();

  setButton('다음 서브', false);
  renderCoach();
  setHint(newLv
    ? `🎉 ${SERVES[shot.serveId].name} 서브 LV${newLv} 달성! 스킬 포인트 +1`
    : isCoach() ? '다음 서브: 버튼이나 코트를 누르세요'
    : '다음 서브: 버튼을 누르거나 상대 코트를 바로 눌러 조준하세요');
}

function resetRally() {
  game.shot = null;
  game.phase = 'aim';
  renderServePick();
}

function nextServe() {
  resetRally();
  game.target = null;
  game.order = newOrder();
  game.announce = null;
  setButton('서브 토스', true);
  setHint('상대 코트를 눌러 서브할 곳을 정하세요');
  renderServePick(); // 감독 모드면 이 안에서 ① 선택 화면을 다시 그려요
}

// a → b 방향으로 b 에서 len 만큼 더 간 점
function extend(a, b, len) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  return { x: b.x + (dx / d) * len, y: b.y + (dy / d) * len };
}

// ---------- 매 프레임 업데이트 ----------
function update() {
  const t = now() - game.phaseStart;
  if (game.phase === 'announce') {
    if (t >= COACH.ANNOUNCE_TIME) startToss(); // 선수 자율: 2초 보여준 뒤 서브
  } else if (game.phase === 'toss') {
    const p = t / game.ringTime;
    game.ring = game.radius * RULES.RING_START * (1 - p);
    const stop = isCoach() && game.auto ? game.radius * (1 + game.auto.e) : 0; // 감독 모드: 선수가 때리는 순간
    if (game.ring <= stop) { game.ring = Math.max(0, stop); hit(); }
  } else if (game.phase === 'flight') {
    if (t >= game.shot.flight * game.shot.flightEnd) landed();
  } else if (game.phase === 'receive') {
    if (t >= game.shot.passT) {
      if (game.shot.set && game.shot.set.reached) startSet();
      else finish();
    }
  } else if (game.phase === 'set') {
    if (t >= game.shot.set.flight) {
      if (game.shot.atk && !game.shot.atk.none) startAttack();
      else finish();
    }
  } else if (game.phase === 'attack') {
    if (t >= game.shot.atk.flight + 0.6) finish(); // 떨어진 곳을 잠깐 보여준 뒤 결과
  }
}

// 리시버 위치 (서브가 날아오는 동안 미리 계산해 둔 움직임을 그대로 보여줌)
function receiverPos(i) {
  const base = game.opp[i];
  const shot = game.shot;
  const plan = shot && shot.rec && shot.rec.plan;
  const tr = plan && plan.tracks[i];
  if (shot && shot.atk && shot.atk.index === i && game.phase !== 'flight') return attackerPos(i);
  if (shot && shot.set && shot.set.index === i && game.phase !== 'flight') return setterPos(i);
  if (shot && shot.setChase && shot.setChase.index === i && game.phase !== 'flight') return setterPos(i, shot.setChase);
  if (!tr) return base;
  const k = Math.min(tr.length - 1, Math.floor((now() - game.phaseStart) / plan.dt));
  if (game.phase === 'flight') return { ...base, ...tr[k] };
  const end = tr[tr.length - 1];
  // 받는 선수: 리시브 범위·다이빙·오버핸드로 받으면 공 쪽으로 몸을 뻗는 모습
  if (plan.idx === i && plan.touched && plan.zone !== 'body') {
    const target = shot.hitPoint || shot.landing;
    const p = game.phase === 'result' ? 1 : Math.min(1, (now() - game.phaseStart) / 0.25);
    const d = dist(end, target) || 1;
    const kk = Math.max(0, (d - plan.ranges.body * 0.6) / d) * p;
    return { ...base, x: end.x + (target.x - end.x) * kk, y: end.y + (target.y - end.y) * kk };
  }
  return { ...base, ...end };
}

// 서브 비행 진행도 0~1 (비행 중이 아니면 1)
function flightProgress() {
  if (!game.shot) return 0;
  if (game.phase !== 'flight') return 1;
  return Math.min(game.shot.flightEnd, (now() - game.phaseStart) / game.shot.flight);
}

// ---------- 그리기 ----------
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = canvas.width / dpr, H = canvas.height / dpr;

  // 바깥(프리존)
  ctx.fillStyle = '#1f5f8b';
  ctx.fillRect(0, 0, W, H);

  // 코트
  ctx.fillStyle = '#e0894a';
  ctx.fillRect(sx(0), sy(0), 9 * scale, 18 * scale);

  // 라인
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.08);
  ctx.strokeRect(sx(0), sy(0), 9 * scale, 18 * scale);
  line(0, 6, 9, 6); line(0, 12, 9, 12); // 어택 라인

  // 지난 서브 낙하 지점
  for (const h of game.history) {
    ctx.fillStyle = GRADE_COLOR[h.key];
    ctx.globalAlpha = 0.55;
    circle(h.x, h.y, 0.16, true);
  }
  ctx.globalAlpha = 1;

  // 감독 모드: 9구역, 목적타 대상 표시
  if (isCoach()) drawCoachOverlay();

  // 네트 바로 앞: 이 서브로는 떨어뜨릴 수 없는 곳 (감독 모드는 ⑤ 단계에서만)
  if (game.phase === 'aim' && game.profile && (!isCoach() || game.order.step === 5)) {
    const g = game.profile.minGap;
    ctx.fillStyle = 'rgba(20,30,50,0.35)';
    ctx.fillRect(sx(0), sy(RULES.NET_Y - g), 9 * scale, g * scale);
  }

  // 목표 원
  if (game.target && game.phase !== 'result') drawTarget();
  if (game.phase === 'result' && game.target) {
    ctx.globalAlpha = 0.35; drawTarget(); ctx.globalAlpha = 1;
  }

  // 수비 인지 범위 겹친 곳, 궤적 예측 원들 (서브 전 예측 범위, 서브 후 낙하 예상 범위)
  if (game.showRecv) { if (game.layers.mc) drawOverlap(); drawPredictions(); }

  // 우리 선수
  const others = game.our.filter((_, i) => i !== game.serverIdx);
  others.slice(0, 5).forEach((p, i) => drawPlayer(OUR_SPOTS[i], p, '#2f7cf6', false));
  drawPlayer(SERVER_SPOT, server(), '#2f7cf6', true);

  // 상대 선수
  game.opp.forEach((_, i) => {
    const p = receiverPos(i);
    const active = game.shot && game.shot.rec && game.shot.rec.receiverIndex === i;
    if (game.showRecv) drawRanges(p, game.opp[i], active);
    drawPlayer(p, p, '#d8344a', active);
    drawFacing(p, i);
    const tags = [];
    if (game.panic[i]) tags.push('😵 당황');
    const st = receiverStatus(i);
    if (st) tags.push(st);
    if (tags.length) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `700 ${Math.max(9, scale * 0.36)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(tags.join(' '), sx(p.x), sy(p.y - 0.75));
    }
  });

  // 네트 (위에서 본 모습)
  drawNet();
  drawSetOverlay();
  drawAttackOverlay();

  // 공
  drawBall();

  // 결과
  if (game.phase === 'result') drawResult();
  drawAnnounce(); // 선수 자율: 고른 서브 글자
}

// ---------- 토스 그리기 ----------
// 세터 → 공격수 자리로 올라가는 공
function drawSetBall(p) {
  const st = game.shot.set;
  const a = st.ball, b = st.land;
  const h = TOSS_RULES.CONTACT_H * (1 - p) + TOSS_RULES.SET_H * p + 2.2 * 4 * p * (1 - p);
  for (let q = 0.04; q < p - 0.02; q += 0.04) {
    const hh = TOSS_RULES.CONTACT_H * (1 - q) + TOSS_RULES.SET_H * q + 2.2 * 4 * q * (1 - q);
    drawBallAt(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q, hh, null, 0.12 + q * 0.25);
  }
  drawBallAt(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p, h);
}

// 공격수 자리, 토스 도착 지점, 세터 몸 방향 글자
function drawSetOverlay() {
  const s = game.shot;
  if (!s || !s.set || !['receive', 'set', 'attack', 'result'].includes(game.phase)) return;
  const st = s.set;
  // 양쪽 공격수 자리
  for (const side of (game.layers.toss ? ['left', 'right'] : [])) {
    const sp = TOSS_RULES.SPOTS[side];
    const on = st.side === side && game.phase !== 'receive';
    ctx.strokeStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = on ? 2.5 : 1.5;
    dashed(true); circle(sp.x, sp.y, 0.5, false); dashed(false);
    ctx.fillStyle = 'rgba(10,18,32,0.6)';
    roundRect(sx(sp.x) - scale * 0.7, sy(sp.y - 0.85) - scale * 0.22, scale * 1.4, scale * 0.44, 5); ctx.fill();
    label(sp.label + ' 자리', sp.x, sp.y - 0.85, on ? '#ffd23f' : 'rgba(255,255,255,0.8)');
  }
  const pos = receiverPos(st.index);
  const tReady = game.phase !== 'receive' || now() - game.phaseStart >= s.passT - 0.25;
  if (st.reached && tReady) {
    const q = TOSS_QUAD[st.quad];
    const word = `${q.label} · ${TOSSES[st.toss].name}${st.hard ? ' (어려움)' : ''}`;
    ctx.fillStyle = 'rgba(10,18,32,0.75)';
    ctx.font = `700 ${Math.max(9, scale * 0.34)}px sans-serif`;
    const w = ctx.measureText(word).width + 10;
    roundRect(sx(pos.x) - w / 2, sy(pos.y - 1.35) - scale * 0.25, w, scale * 0.5, 6); ctx.fill();
    label(word, pos.x, pos.y - 1.35, st.hard ? '#ff9f5a' : '#ffd23f');
  } else if (!st.reached && game.phase !== 'receive') {
    label('못 닿음', pos.x, pos.y - 1.35, '#ff7a7a');
  }
  if (game.phase === 'result' && st.reached) {
    const g = TOSS_RULES.grade(st.err);
    ctx.strokeStyle = g.color; ctx.lineWidth = 2;
    line(st.target.x, st.target.y, st.land.x, st.land.y);
    drawX(st.land.x, st.land.y, 0.2, st.fail ? '#ff5d5d' : g.color, 3);
  }
}

// ---------- 공격 그리기 ----------
const ATK_COLOR = '#ff6b4a';
const ATK_RESULT = {
  good: { label: '성공 (목표 원 안)', color: '#ff5d5d' },
  wide: { label: '빗나감 (원 밖, 코트 안)', color: '#ffb35a' },
  out:  { label: '아웃', color: '#7be07b' },
};

// 공격수 → 우리 코트로 날아가는 공
function drawAttackBall(p) {
  const a = game.shot.atk;
  const hAt = (q) => ATTACK_RULES.HIT_H * (1 - q) + a.arc * 4 * q * (1 - q);
  for (let q = 0.05; q < p - 0.02; q += 0.05) {
    drawBallAt(a.hit.x + (a.land.x - a.hit.x) * q, a.hit.y + (a.land.y - a.hit.y) * q, hAt(q), null, 0.12 + q * 0.25);
  }
  drawBallAt(a.hit.x + (a.land.x - a.hit.x) * p, a.hit.y + (a.land.y - a.hit.y) * p, hAt(p));
}

// 공격 목표 원, 떨어진 곳, 공격 종류 글자
function drawAttackOverlay() {
  const s = game.shot;
  const a = s && s.atk;
  if (!a || !['set', 'attack', 'result'].includes(game.phase)) return;
  const pos = receiverPos(a.index);
  if (a.none) {
    if (game.phase === 'result') label('공격 못 함', pos.x, pos.y - 1.35, '#ff7a7a');
    return;
  }
  if (game.phase === 'set') return;
  if (game.layers.atk) {
    ctx.strokeStyle = ATK_COLOR; ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(255,107,74,0.15)';
    circle(a.target.x, a.target.y, a.radius, true);
    circle(a.target.x, a.target.y, a.radius, false);
    dashed(true); line(a.hit.x, a.hit.y, a.target.x, a.target.y); dashed(false);
  }
  const word = `${ATTACKS[a.id].name} 공격!`;
  ctx.fillStyle = 'rgba(10,18,32,0.75)';
  ctx.font = `700 ${Math.max(9, scale * 0.34)}px sans-serif`;
  const w = ctx.measureText(word).width + 10;
  roundRect(sx(pos.x) - w / 2, sy(pos.y - 1.35) - scale * 0.25, w, scale * 0.5, 6); ctx.fill();
  label(word, pos.x, pos.y - 1.35, ATK_COLOR);
  const landed = game.phase === 'result' || now() - game.phaseStart >= a.flight;
  if (landed) {
    const r = ATK_RESULT[a.result];
    drawX(a.land.x, a.land.y, 0.25, r.color, 3);
    if (game.phase === 'attack') label(r.label, a.land.x, a.land.y + 0.6, r.color);
  }
}

// ---------- 리시브 원 그리기 ----------
const PRE_COLOR = '#7fd3ff';   // 서브 전 예측 범위
const POST_COLOR = '#c59bff';  // 서브 후 낙하 예상 범위

function dashed(on) { ctx.setLineDash(on ? [scale * 0.18, scale * 0.14] : []); }

// 세 겹 원: 몸쪽(안) / 리시브 범위(가운데) / 다이빙 범위(바깥, 점선)
function drawRanges(pos, r, active) {
  const rg = RULES.receiveRanges(r);
  const L = game.layers;
  ctx.globalAlpha = active ? 0.9 : 0.4;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  if (L.rng) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    circle(pos.x, pos.y, rg.recv, true);
    circle(pos.x, pos.y, rg.recv, false);
  }
  if (L.dive) {
    dashed(true);
    circle(pos.x, pos.y, rg.dive, false);
    dashed(false);
  }
  // 수비 인지 범위 (가장 바깥, 점점이)
  if (L.aware) {
    ctx.globalAlpha = active ? 0.7 : 0.3;
    ctx.setLineDash([2, scale * 0.2]);
    circle(pos.x, pos.y, rg.aware, false);
    dashed(false);
  }
  ctx.globalAlpha = 1;
}

// 수비 인지 범위가 두 명 이상 겹치는 곳 = 미스커뮤니케이션이 생길 수 있는 곳 (초록)
function drawOverlap() {
  const G = 0.2;
  if (!overlapCache) {
    overlapCache = [];
    const aw = game.opp.map((r) => RULES.receiveRanges(r).aware);
    for (let x = G / 2; x < RULES.COURT_W; x += G) {
      for (let y = G / 2; y < RULES.NET_Y; y += G) {
        let n = 0;
        game.opp.forEach((r, i) => { if (Math.hypot(x - r.x, y - r.y) <= aw[i]) n++; });
        if (n >= 2) overlapCache.push([x, y]);
      }
    }
  }
  ctx.fillStyle = 'rgba(70,230,110,0.28)';
  for (const [x, y] of overlapCache) ctx.fillRect(sx(x - G / 2), sy(y - G / 2), G * scale + 0.5, G * scale + 0.5);
}

// 선수 시야 방향 (공 또는 서버 쪽을 봄)
function drawFacing(pos, i) {
  let look = SERVER_SPOT;
  if (game.shot && game.phase === 'flight') look = ballPath(game.shot, flightProgress());
  const st = game.shot && game.shot.set;
  if (st && st.index === i && game.phase !== 'flight') {
    // 세터: 리시브된 공을 보고 출발하면 네트 기준 오른쪽으로 몸을 돌림
    const t = game.phase === 'receive' ? now() - game.phaseStart : 99;
    look = t < st.go ? (game.shot.hitPoint || game.shot.landing) : { x: pos.x + st.facing.x, y: pos.y + st.facing.y };
  }
  const dx = look.x - pos.x, dy = look.y - pos.y, d = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  line(pos.x + (dx / d) * 0.42, pos.y + (dy / d) * 0.42, pos.x + (dx / d) * 0.7, pos.y + (dy / d) * 0.7);
}

// 지금 리시버 상태 글자 (역동작 / 넘어짐)
function receiverStatus(i) {
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  if (!plan) return null;
  const mc = plan.miscomm;
  if (mc && game.phase !== 'flight' && plan.involved.includes(i)) {
    if (mc.type === 'collide') return '💢 충돌';
    if (mc.type === 'push') return '🙅 미룸';
    if (mc.type === 'barely' && plan.idx === i) return '😰 간신히';
  }
  const wf = plan.wfs[i];
  if (!wf) return null;
  if (wf.fell) return game.phase === 'flight' && now() - game.phaseStart < RULES.REACTION ? null : '💥 넘어짐';
  if (game.phase !== 'flight') return null;
  const t = now() - game.phaseStart;
  return t >= RULES.REACTION && t < RULES.REACTION + wf.stop ? '↩ 역동작' : null;
}

function drawX(x, y, k, color, width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  const X = sx(x), Y = sy(y), K = k * scale;
  ctx.beginPath(); ctx.moveTo(X - K, Y - K); ctx.lineTo(X + K, Y + K);
  ctx.moveTo(X + K, Y - K); ctx.lineTo(X - K, Y + K); ctx.stroke();
}

function label(text, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.max(9, scale * 0.32)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sx(x), sy(y));
}

function drawPredictions() {
  // 토스 중: 받을 것 같은 선수(목표 중심에서 가장 가까운 선수)의 서브 전 예측 범위만
  if (game.phase === 'toss' && game.pres) {
    if (!game.layers.pre) return;
    const near = game.opp.map((r, i) => ({ i, d: dist(r, game.target) })).sort((a, b) => a.d - b.d)[0].i;
    game.pres.forEach((pr, i) => {
      if (i !== near) return;
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = PRE_COLOR; ctx.lineWidth = 1.5;
      dashed(true); circle(pr.x, pr.y, pr.r, false); dashed(false);
      drawX(pr.x, pr.y, 0.12, PRE_COLOR, 1.5);
      label(game.opp[i].num, pr.x + 0.3, pr.y - 0.3, PRE_COLOR);
      ctx.globalAlpha = 1;
    });
    return;
  }
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  if (!plan) return;
  const pre = plan.pre;

  // 서브 친 뒤: 받는 선수의 서브 전 예측 범위
  if (pre && game.layers.pre) {
    ctx.strokeStyle = PRE_COLOR; ctx.lineWidth = 2;
    dashed(true); circle(pre.x, pre.y, pre.r, false); dashed(false);
    drawX(pre.x, pre.y, 0.15, PRE_COLOR);
    label('서브 전 예측', pre.x, pre.y + pre.r + 0.3, PRE_COLOR);

    // 역동작 판정선: 리시버 → 서브 전 예측 중심, 좌우 45°
    const st = plan.start;
    const a = Math.atan2(pre.y - st.y, pre.x - st.x);
    const L = 3.2;
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = plan.wrongFoot ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = 1.2;
    dashed(true);
    for (const s of [-1, 1]) {
      const b = a + s * RULES.WRONG_FOOT_ANGLE * Math.PI / 180;
      line(st.x, st.y, st.x + Math.cos(b) * L, st.y + Math.sin(b) * L);
    }
    dashed(false);
    ctx.globalAlpha = 1;
  }

  // 서브 후 낙하 예상 범위: 공이 떨어질 때가 가까울수록 작아짐
  if (!game.layers.post) return;
  const p = flightProgress();
  const c = RULES.predAt(plan.post, p);
  ctx.fillStyle = 'rgba(197,155,255,0.15)';
  circle(c.x, c.y, c.r, true);
  ctx.strokeStyle = POST_COLOR; ctx.lineWidth = 2;
  circle(c.x, c.y, c.r, false);
  drawX(c.x, c.y, 0.15, POST_COLOR);
  // 최초 낙하 예상 중심 (역동작 판정에 쓰인 점)
  ctx.fillStyle = POST_COLOR;
  circle(plan.post.c0.x, plan.post.c0.y, 0.09, true);
  if (game.phase !== 'flight') label(plan.thinksIn ? '낙하 예측 (인)' : '낙하 예측 (아웃)', c.x, c.y + c.r + 0.3, POST_COLOR);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(sx(x1), sy(y1)); ctx.lineTo(sx(x2), sy(y2)); ctx.stroke();
}
function circle(x, y, r, fill) {
  ctx.beginPath(); ctx.arc(sx(x), sy(y), r * scale, 0, Math.PI * 2);
  fill ? ctx.fill() : ctx.stroke();
}

function drawNet() {
  const y = sy(RULES.NET_Y), h = scale * 0.35;
  ctx.fillStyle = 'rgba(20,20,20,0.35)';
  ctx.fillRect(sx(-0.5), y - h / 2, 10 * scale, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  for (let x = -0.5; x <= 9.5; x += 0.25) {
    ctx.beginPath(); ctx.moveTo(sx(x), y - h / 2); ctx.lineTo(sx(x), y + h / 2); ctx.stroke();
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.1);
  ctx.beginPath(); ctx.moveTo(sx(-0.5), y - h / 2); ctx.lineTo(sx(9.5), y - h / 2); ctx.stroke();
  ctx.fillStyle = '#ddd';
  ctx.fillRect(sx(-0.9), y - h, scale * 0.3, h * 2);
  ctx.fillRect(sx(9.6), y - h, scale * 0.3, h * 2);
}

function drawTarget() {
  const { x, y } = game.target;
  ctx.fillStyle = 'rgba(255,210,63,0.25)';
  circle(x, y, game.radius, true);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  circle(x, y, game.radius, false);
  ctx.fillStyle = '#ffd23f';
  circle(x, y, 0.08, true);

  if (game.phase === 'toss') {
    const e = (game.ring - game.radius) / game.radius;
    const ok = Math.abs(e) <= RULES.GOOD_WINDOW;
    ctx.strokeStyle = ok ? '#3ecf7a' : '#ffffff';
    ctx.lineWidth = ok ? 5 : 3;
    circle(x, y, game.ring, false);
  }
}

function drawPlayer(pos, p, color, highlight) {
  const r = 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  circle(pos.x + 0.08, pos.y + 0.1, r, true);
  ctx.fillStyle = color;
  circle(pos.x, pos.y, r, true);
  ctx.strokeStyle = highlight ? '#ffd23f' : '#fff';
  ctx.lineWidth = highlight ? 3 : 1.5;
  circle(pos.x, pos.y, r, false);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(10, scale * 0.42)}px sans-serif`;
  ctx.fillText(p.num, sx(pos.x), sy(pos.y) + 1);
  ctx.font = `${Math.max(9, scale * 0.34)}px sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(p.name, sx(pos.x), sy(pos.y + r + 0.35));
}

// 공: 바닥 그림자 + 높이만큼 위로 그린 공
function drawBallAt(x, y, h, rot = null, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  if (alpha === 1) circle(x, y, 0.18, true);
  const by = y - h * 0.45;
  const r = 0.2 + h * 0.02;
  ctx.fillStyle = '#fff6c7';
  circle(x, by, r, true);
  ctx.strokeStyle = '#2459c4';
  ctx.lineWidth = 1.5;
  circle(x, by, r, false);
  if (rot !== null && alpha === 1) {
    // 공의 줄무늬: 돌아가는 속도로 회전이 보여요 (플로터는 거의 안 돌아요)
    const cx = sx(x), cy = sy(by), rr = r * scale * 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(rot) * rr, cy - Math.sin(rot) * rr);
    ctx.lineTo(cx + Math.cos(rot) * rr, cy + Math.sin(rot) * rr);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 서브 종류별 궤적: p(0~1, 얼마나 날아갔는지) → 공의 위치와 높이
function ballPath(s, p) {
  if (s.netCord) {
    // 네트 위(높이 2.4m)까지 날아가서 맞고, 상대 코트로 툭 떨어짐
    const k = s.netSplit;
    if (p <= k) {
      const b = ballPath({ ...s, netCord: null, landing: s.netCord.netPt, outcome: 'cord' }, p / k);
      return b;
    }
    const q = (p - k) / (1 - k);
    const a = s.netCord.netPt, L = s.landing;
    return { x: a.x + (L.x - a.x) * q, y: a.y + (L.y - a.y) * q, h: 2.4 * (1 - q) + 0.8 * 4 * q * (1 - q) };
  }
  const f = FLIGHT[s.serveId];
  const dx = s.landing.x - s.from.x, dy = s.landing.y - s.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // 날아가는 방향의 옆쪽
  let x = s.from.x + dx * p;
  let y = s.from.y + dy * p;
  const endH = s.outcome === 'net' ? 1.6 : s.outcome === 'cord' ? 2.4 : 0;
  const arc = f.arc[s.mode] ?? f.arc.none ?? 1.5;
  let h = s.contact * (1 - p) + endH * p;
  const bell = Math.sin(Math.PI * p); // 처음과 끝은 0 → 목표 지점에 정확히 도착

  if (f.style === 'topspin') {
    // 높이 올라갔다가 회전 때문에 뒤에서 뚝 떨어져요
    h += arc * 6.75 * p * (1 - p) * (1 - p);
  } else {
    h += arc * 4 * p * (1 - p);
  }
  if (f.style === 'float') {
    // 무회전이라 좌우·위아래로 흔들려요 (볼 변화가 클수록, 뒤로 갈수록 크게)
    const A = 0.15 + (s.move / 100) * 0.6;
    const [a, b, c] = s.seed;
    const wob = A * bell * p;
    const side = Math.sin(p * Math.PI * 2 * (2.5 + a * 2) + c * 6) * wob;
    x += nx * side; y += ny * side;
    h += Math.sin(p * Math.PI * 2 * (2 + b * 2) + a * 6) * wob * 0.7;
  } else if (f.style === 'banana') {
    // 옆으로 크게 휘었다가 들어와요 (회전이 강할수록 크게)
    const B = (1.0 + (s.spin / 100) * 1.8) * s.curveDir;
    const side = B * Math.sin(Math.PI * Math.pow(p, 0.75));
    x += nx * side; y += ny * side;
  }
  return { x, y, h };
}

function ballRotation(s, t) {
  const f = FLIGHT[s.serveId].style;
  if (f === 'float') return 0.3 * Math.sin(t * 7);       // 거의 안 돌고 살짝 떨림
  return t * (4 + s.spin * 0.35) * (f === 'banana' ? -1 : 1);
}

function drawBall() {
  const t = now() - game.phaseStart;
  if (game.phase === 'aim') {
    drawBallAt(SERVER_SPOT.x - 0.3, SERVER_SPOT.y - 0.3, 1.2);
  } else if (game.phase === 'toss') {
    const p = Math.min(1, t / game.ringTime);
    drawBallAt(SERVER_SPOT.x - 0.3, SERVER_SPOT.y - 0.3, 1.2 + Math.sin(p * Math.PI * 0.85) * 3);
  } else if (game.phase === 'flight') {
    const s = game.shot;
    const p = Math.min(s.flightEnd, t / s.flight);
    // 지나온 길(잔상)을 그려서 휘거나 흔들리는 게 보이게
    for (let q = 0.02; q < p - 0.01; q += 0.02) {
      const b = ballPath(s, q);
      drawBallAt(b.x, b.y, b.h, null, 0.06 + (q / p) * 0.3);
    }
    const b = ballPath(s, p);
    drawBallAt(b.x, b.y, b.h, ballRotation(s, t));
  } else if (game.shot && game.shot.atk && !game.shot.atk.none && (game.phase === 'attack' || game.phase === 'result')) {
    drawAttackBall(game.phase === 'result' ? 1 : Math.min(1, t / game.shot.atk.flight));
  } else if (game.shot && game.shot.set && game.shot.set.reached && (game.phase === 'set' || game.phase === 'result')) {
    drawSetBall(game.phase === 'result' ? 1 : Math.min(1, t / game.shot.set.flight));
  } else if (game.phase === 'receive' || game.phase === 'result') {
    const s = game.shot;
    if (!s) return;
    const p = game.phase === 'result' ? 1 : Math.min(1, t / s.passT);
    const st = s.hitPoint || s.landing;
    const x = st.x + (s.dest.x - st.x) * p;
    const y = st.y + (s.dest.y - st.y) * p;
    const startH = s.outcome === 'net' ? 1.6 : s.hitPoint ? s.hitPoint.h : 0;
    const endH = s.set && s.set.reached ? TOSS_RULES.CONTACT_H : 0;
    const h = startH * (1 - p) + endH * p + s.arc * 4 * p * (1 - p);
    // 낙하 지점 표시
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    const L = sx(s.landing.x), T = sy(s.landing.y), k = scale * 0.22;
    ctx.beginPath(); ctx.moveTo(L - k, T - k); ctx.lineTo(L + k, T + k);
    ctx.moveTo(L + k, T - k); ctx.lineTo(L - k, T + k); ctx.stroke();
    drawBallAt(x, y, h);
  }
}

function drawResult() {
  const s = game.shot;
  let sym, title, desc;
  if (s.outcome === 'out') { sym = 'OUT'; title = '서브 범실 (아웃)'; desc = '공이 코트 밖에 떨어졌어요.'; }
  else if (s.outcome === 'net') { sym = 'NET'; title = '서브 범실 (네트)'; desc = '공이 네트에 걸렸어요.'; }
  else {
    const g = RULES.GRADES[s.rec.grade];
    sym = s.rec.grade; title = `리시브 ${g.label}`; desc = g.desc;
  }
  const color = GRADE_COLOR[s.outcome ? 'E' : s.rec.grade];
  const rcv = s.rec ? game.opp[s.rec.receiverIndex] : null;
  const extra = [];
  const sv = SERVES[s.serveId];
  extra.push(`${sv.name} ${stars(server().skills[s.serveId].lv)}` + (s.mode !== 'none' ? ` · ${POWER_MODES[s.mode].label}` : ''));
  s.effects.forEach((t) => extra.push('⚡ ' + t));
  const st = s.set;
  if (st && st.reached) {
    const g = TOSS_RULES.grade(st.err);
    if (s.setWho) extra.push('🏐 ' + s.setWho);
    extra.push(`🏐 토스: ${TOSS_QUAD[st.quad].label}에서 ${TOSSES[st.toss].name}${st.hard ? '(어려운 토스)' : ''} → ${TOSS_RULES.SPOTS[st.side].label}` +
      (st.fail ? ' · 토스 실패!' : ` · 정확도 ${st.acc} · 오차 ${st.err.toFixed(1)}m (${g.label})`));
  } else if (s.setNote) extra.push('🏐 ' + s.setNote);
  const a = s.atk;
  if (a) {
    const ap = game.opp[a.index];
    extra.push(a.none
      ? `💥 ${ap.num}번 ${ap.name}: 토스가 너무 벗어나서 공격 못 함`
      : `💥 공격: ${ap.num}번 ${ap.name}(공격 ${ap.spike})의 ${ATTACKS[a.id].name}`);
    if (!a.none) extra.push(`💥 성공 확률 ${Math.round(a.chance * 100)}% → ${ATK_RESULT[a.result].label}`);
  }
  if (s.levelUp) extra.push(`🎉 ${sv.name} LV${s.levelUp} 달성! 스킬 포인트 +1`);

  const W = canvas.width / dpr;
  const lh = scale * 0.55;
  ctx.font = `${scale * 0.5}px sans-serif`;
  const descLines = wrapText(desc, 0, -9999, W * 0.88 - 20, 0); // 줄 수만 세기 (화면 밖)
  const bx = W * 0.06, bw = W * 0.88, by = s.atk && !s.atk.none ? sy(-2.6) : sy(11.6) /* 공격이 있으면 우리 코트가 보이게 위쪽에 */, bh = scale * 5.4 + extra.length * lh + (descLines - 1) * scale * 0.62;
  ctx.fillStyle = 'rgba(10,18,32,0.88)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `800 ${scale * 2}px sans-serif`;
  ctx.fillText(sym, W / 2, by + scale * 5.4 * 0.26);
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${scale * 0.75}px sans-serif`;
  ctx.fillText(title, W / 2, by + scale * 5.4 * 0.53);
  ctx.fillStyle = '#c9d5e6';
  ctx.font = `${scale * 0.5}px sans-serif`;
  const more = (wrapText(desc, W / 2, by + scale * 5.4 * 0.7, bw - 20, scale * 0.62) - 1) * scale * 0.62;
  if (rcv) {
    ctx.fillStyle = '#9fb0c8';
    ctx.font = `${scale * 0.45}px sans-serif`;
    ctx.fillText(`리시버: ${rcv.num}번 ${rcv.name} (리시브 기술 ${rcv.skill} · 궤적 예측 ${rcv.predict})`, W / 2, by + scale * 4.9 + more);
  }
  extra.forEach((t, i) => {
    // 글자가 길면 상자 안에 들어가도록 글자 크기를 줄여요
    ctx.font = `${scale * 0.4}px sans-serif`;
    const w = ctx.measureText(t).width;
    if (w > bw - 16) ctx.font = `${scale * 0.4 * (bw - 16) / w}px sans-serif`;
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#eef3fa';
    ctx.fillText(t, W / 2, by + scale * 5.5 + more + i * lh);
  });
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(text, x, y, maxW, lh) {
  const words = text.split(' ');
  let lineStr = '', lines = [];
  for (const w of words) {
    const test = lineStr ? lineStr + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && lineStr) { lines.push(lineStr); lineStr = w; }
    else lineStr = test;
  }
  lines.push(lineStr);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return lines.length;
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

// ---------- 기록 ----------
function renderStats() {
  const keys = ['#', '+', '!', '-', '/', '=', 'E'];
  const labels = { E: '서브미스' };
  const grid = document.getElementById('statGrid');
  grid.innerHTML = keys.map((k) => `
    <div class="stat">
      <div class="sym" style="color:${GRADE_COLOR[k]}">${k === 'E' ? 'X' : k}</div>
      <div class="lab">${labels[k] || RULES.GRADES[k].label}</div>
      <div class="num">${game.stats[k] || 0}</div>
    </div>`).join('');
  const total = keys.reduce((a, k) => a + (game.stats[k] || 0), 0);
  const ace = game.stats['='] || 0, err = game.stats.E || 0;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0) + '%';
  document.getElementById('statSummary').textContent = total
    ? `서브 ${total}개 · 에이스 ${ace} (${pct(ace)}) · 범실 ${err} (${pct(err)}) · 서브 효율 ${pct(ace - err)}`
    : '아직 서브 기록이 없어요.';
}

document.getElementById('resetStats').addEventListener('click', () => {
  game.stats = {}; game.history = [];
  save('vb_stats_v1', game.stats);
  renderStats();
});

// ---------- 선수 설정 ----------
function renderSettings() {
  const sel = document.getElementById('serverSelect');
  sel.innerHTML = game.our.map((p, i) =>
    `<option value="${i}" ${i === game.serverIdx ? 'selected' : ''}>${p.num}번 ${escapeHtml(p.name)}</option>`).join('');

  const ourT = document.getElementById('ourTable');
  const num = (i, k, v, max) => `<td><input type="number" data-t="our" data-i="${i}" data-k="${k}" value="${v}" min="0" max="${max}"></td>`;
  ourT.innerHTML = '<tr><th>번호</th><th>이름</th><th>정확도</th><th>파워</th><th>키</th><th>윙스팬</th><th>점프력</th><th>타점 (스탠딩/제자리/러닝)</th></tr>' +
    game.our.map((p, i) => {
      const r = reachOf(p);
      return `<tr>
      ${num(i, 'num', p.num, 99)}
      <td><input data-t="our" data-i="${i}" data-k="name" value="${escapeHtml(p.name)}"></td>
      ${num(i, 'acc', p.acc, 100)}${num(i, 'pow', p.pow, 100)}
      ${num(i, 'height', p.height, 230)}${num(i, 'wingspan', p.wingspan, 250)}${num(i, 'jump', p.jump, 120)}
      <td class="reach">${r.standing} / ${r.standJump} / ${r.running}</td>
    </tr>`;
    }).join('');

  const oppT = document.getElementById('oppTable');
  const onum = (i, k, v, min, max) => `<td><input type="number" data-t="opp" data-i="${i}" data-k="${k}" value="${v}" min="${min}" max="${max}"></td>`;
  oppT.innerHTML = '<tr><th>번호</th><th>이름</th>' + OPP_STATS.map(([, n]) => `<th>${n}</th>`).join('') +
    '<th>키</th><th>윙스팬</th><th>점프력</th><th>범위 (리시브/다이빙/인지)</th></tr>' +
    game.opp.map((p, i) => {
      const rg = RULES.receiveRanges(p);
      return `<tr>
      ${onum(i, 'num', p.num, 0, 99)}
      <td><input data-t="opp" data-i="${i}" data-k="name" value="${escapeHtml(p.name)}"></td>
      ${OPP_STATS.map(([k]) => onum(i, k, p[k], 1, 10)).join('')}
      ${onum(i, 'height', p.height, 0, 230)}${onum(i, 'wingspan', p.wingspan, 0, 250)}${onum(i, 'jump', p.jump, 0, 120)}
      <td class="reach">${rg.recv.toFixed(2)} / ${rg.dive.toFixed(2)} / ${rg.aware.toFixed(2)}m</td>
    </tr>`;
    }).join('');

  document.getElementById('oppKnows').innerHTML = ['highBall', 'banana'].map((id) => `
    <label><input type="checkbox" data-know="${id}" ${game.oppKnows[id] ? 'checked' : ''}>
    상대 팀에 ${SERVES[id].name} 서브를 하는 선수가 있음</label>`).join('');

  // 세터의 토스 스킬 (지금은 레벨업 없이 정해진 값)
  const si = setterIndex();
  const st = game.opp[si];
  document.getElementById('tossSkills').innerHTML = st ? `<p class="note"><b>토스하는 선수: ${st.num}번 ${escapeHtml(st.name)}</b> (토스 능력 ${st.toss}) ·
    가진 토스: ${TOSS_ORDER.filter((id) => !TOSSES[id].attack && TOSS_RULES.owns(st, id))
      .map((id) => `${TOSSES[id].name} ${stars(TOSS_RULES.level(st, id))}`).join(', ')}
    <br>세터 덤프(투 어택)는 공격 시스템이 생기면 넣어요. 토스 스킬 레벨업도 나중에.</p>` : '';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

document.getElementById('settings').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.know) {
    game.oppKnows[el.dataset.know] = el.checked;
    save('vb_oppknows_v1', game.oppKnows);
    return;
  }
  if (!el.dataset.t) return;
  const list = el.dataset.t === 'our' ? game.our : game.opp;
  const k = el.dataset.k;
  let v = el.value;
  if (k !== 'name') {
    v = Math.round(Number(v));
    if (!isFinite(v)) v = 0;
    const ten = OPP_STATS.some(([s]) => s === k);
    const max = ten ? 10 : { num: 99, height: 230, wingspan: 250, jump: 120 }[k] || 100;
    v = Math.max(ten ? 1 : 0, Math.min(max, v));
    el.value = v;
  }
  list[+el.dataset.i][k] = v;
  if (el.dataset.t === 'opp') placeOpp(); // 능력치가 바뀌면 다시 자리 잡기
  save('vb_opp_v2', game.opp);
  savePlayers();
  refreshProfile();
  renderSettings();
  renderTree();
});

document.getElementById('serverSelect').addEventListener('change', (ev) => {
  game.serverIdx = +ev.target.value;
  save('vb_server_v1', game.serverIdx);
  if (game.phase === 'result') nextServe();
  game.serveId = null; // 서버가 바뀌면 그 선수의 메인 서브부터
  refreshProfile();
  renderTree();
  ev.target.blur();
});

document.getElementById('resetPlayers').addEventListener('click', () => {
  game.our = clone(DEFAULT_OUR);
  game.opp = clone(DEFAULT_OPP);
  fixTossers(game.opp);
  placeOpp();
  game.serverIdx = 0;
  game.serveId = null; game.mem = {}; game.panic = {};
  savePlayers(); save('vb_opp_v2', game.opp); save('vb_server_v1', 0);
  refreshProfile();
  renderSettings();
  renderTree();
});

// ---------- 서브 종류 / 세기 고르기 ----------
const servePickEl = document.getElementById('servePick');
const powerPickEl = document.getElementById('powerPick');
const canChoose = () => game.phase === 'aim' || game.phase === 'result';

function renderServePick() {
  if (!game.profile) return;
  const p = server();
  const lock = canChoose() ? '' : 'disabled';
  const slotBtn = (slot, label) => {
    const id = p[slot];
    if (!id) return `<button class="pick" disabled><small>${label}</small>비어 있음</button>`;
    const on = game.serveId === id ? ' on' : '';
    return `<button class="pick${on}" data-serve="${id}" ${lock}><small>${label}</small>${SERVES[id].name} <span class="st">${stars(p.skills[id].lv)}</span></button>`;
  };
  const others = SERVE_ORDER.filter((id) => p.skills[id] && id !== p.main && id !== p.sub);
  const otherOn = others.includes(game.serveId);
  servePickEl.innerHTML = slotBtn('main', '메인') + slotBtn('sub', '서브') +
    `<label class="pick other${otherOn ? ' on' : ''}"><small>기타</small>
      <select id="otherSel" ${lock} ${others.length ? '' : 'disabled'}>
        <option value="">${others.length ? '골라요 ▾' : '없음'}</option>
        ${others.map((id) => `<option value="${id}" ${game.serveId === id ? 'selected' : ''}>${SERVES[id].name} ${stars(p.skills[id].lv)}</option>`).join('')}
      </select></label>`;

  const def = SERVES[game.serveId];
  powerPickEl.innerHTML = def.canPower
    ? ['strong', 'stable'].map((m) => `<button class="pick power${game.mode === m ? ' on' : ''}" data-mode="${m}" ${lock}>${POWER_MODES[m].label}</button>`).join('')
    : '<span class="note">이 서브는 강약 조절이 안 돼요</span>';

  const pr = game.profile;
  const r = pr.reachType ? ` · ${REACH_LABEL[pr.reachType]} 타점 ${pr.reach}cm` : '';
  document.getElementById('serveInfo').textContent =
    `체력 ${p.stamina} · 속도 ${Math.round(pr.speed)} · 정확도 ${Math.round(pr.acc)}` +
    (pr.move ? ` · 볼 변화 ${Math.round(pr.move)}` : '') + (pr.spin ? ` · 회전 ${Math.round(pr.spin)}` : '') + r +
    ` · 네트 ${Math.round(pr.netChance * 100)}%`;
  renderCoach();
}

servePickEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-serve]');
  if (!b || !canChoose()) return;
  if (game.phase === 'result') nextServe();
  game.serveId = b.dataset.serve;
  refreshProfile();
});
servePickEl.addEventListener('change', (ev) => {
  if (ev.target.id !== 'otherSel' || !ev.target.value || !canChoose()) return;
  if (game.phase === 'result') nextServe();
  game.serveId = ev.target.value;
  refreshProfile();
});
powerPickEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-mode]');
  if (!b || !canChoose()) return;
  if (game.phase === 'result') nextServe();
  game.mode = b.dataset.mode;
  save('vb_mode_v1', game.mode);
  refreshProfile();
});

// ---------- 서브 스킬 트리 ----------
// 화면에 놓는 자리 [줄, 칸] (메모의 트리 모양)
const TREE_POS = {
  under: [1, 1], side: [1, 2], float: [1, 3], jumpFloat: [1, 4],
  highBall: [2, 1], banana: [2, 2], topspin: [2, 3], jumpSpike: [2, 4],
  hybrid: [3, 4],
};
let treeSel = 'under';

function renderTree() {
  const p = server();
  document.getElementById('treeHead').textContent = `${p.num}번 ${p.name} · 스킬 포인트 ${p.sp || 0}`;
  document.getElementById('treeGrid').innerHTML = SERVE_ORDER.map((id) => {
    const sk = p.skills[id];
    const [r, c] = TREE_POS[id];
    const can = !sk && canLearn(p, id).ok;
    const cls = sk ? 'own' : can ? 'can' : 'lock';
    const slot = p.main === id ? '<b class="tag">메인</b>' : p.sub === id ? '<b class="tag">서브</b>' : '';
    return `<button class="node ${cls}${treeSel === id ? ' sel' : ''}" data-node="${id}" style="grid-row:${r};grid-column:${c}">
      ${slot}<span class="nm">${SERVES[id].name}</span>
      <span class="st">${sk ? stars(sk.lv) : (can ? '배울 수 있음' : '🔒 ' + SERVES[id].cost + 'P')}</span></button>`;
  }).join('');

  const id = treeSel, s = SERVES[id], sk = p.skills[id];
  const chk = canLearn(p, id);
  let html = `<h4>${s.name} 서브 ${sk ? stars(sk.lv) : ''}</h4><p>${s.desc}</p>
    <p class="note">필요 스킬 포인트 ${s.cost} · 선행 스킬: ${s.prereq.length ? s.prereq.map((q) => SERVES[q].name).join(' + ') : '없음'}
    · 강약 조절 ${s.canPower ? '가능' : '불가'}</p>`;
  if (sk) {
    html += `<p>다음 레벨까지: <b>${levelText(sk, id)}</b></p>
      <button class="small" data-slot="main" ${p.main === id ? 'disabled' : ''}>메인 서브로</button>
      <button class="small" data-slot="sub" ${p.sub === id ? 'disabled' : ''}>서브 서브로</button>`;
  } else {
    html += `<button class="small" data-learn="${id}" ${chk.ok ? '' : 'disabled'}>배우기 (${s.cost}P)</button>
      ${chk.ok ? '' : `<span class="note">${chk.why}</span>`}`;
  }
  document.getElementById('treeDetail').innerHTML = html;
}

document.getElementById('skillTree').addEventListener('click', (ev) => {
  const p = server();
  const node = ev.target.closest('[data-node]');
  if (node) { treeSel = node.dataset.node; renderTree(); return; }
  const lb = ev.target.closest('[data-learn]');
  if (lb) { learn(p, lb.dataset.learn); }
  const sb = ev.target.closest('[data-slot]');
  if (sb) {
    const other = sb.dataset.slot === 'main' ? 'sub' : 'main';
    if (p[other] === treeSel) p[other] = p[sb.dataset.slot]; // 자리 맞바꾸기
    p[sb.dataset.slot] = treeSel;
  }
  if (ev.target.id === 'spPlus') p.sp = (p.sp || 0) + 1;
  if (ev.target.id === 'staminaReset') p.stamina = 100;
  if (lb || sb || ev.target.id === 'spPlus' || ev.target.id === 'staminaReset') {
    savePlayers();
    if (canChoose()) refreshProfile();
    renderTree();
  }
});

// ---------- 리시브 원 보기 켜기/끄기 ----------
// 범위별 체크박스
document.querySelectorAll('#recvLegend input[data-layer]').forEach((el) => {
  el.checked = game.layers[el.dataset.layer];
  el.addEventListener('change', () => {
    game.layers[el.dataset.layer] = el.checked;
    save('vb_layers_v1', game.layers);
    el.blur();
  });
});
const showRecvEl = document.getElementById('showRecv');
showRecvEl.checked = game.showRecv;
showRecvEl.addEventListener('change', () => {
  game.showRecv = showRecvEl.checked;
  save('vb_showrecv_v1', game.showRecv);
});

// ---------- 감독 모드 / 선수 모드 바꾸기 ----------
const playSelectEl = document.getElementById('playSelect');
playSelectEl.value = game.play;
playSelectEl.addEventListener('change', () => {
  if (!canChoose() && game.phase !== 'announce') { playSelectEl.value = game.play; return; } // 서브 중에는 못 바꿈
  game.play = playSelectEl.value;
  save('vb_play_v1', game.play);
  nextServe();
  playSelectEl.blur();
});

// ---------- 시작 ----------
resize();
refreshProfile();
renderTree();
renderSettings();
renderStats();
nextServe();
loop();
