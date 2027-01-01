// =====================================================================
//  공격 파일 (CPU 공격수)
//  - 토스가 레프트/라이트 자리로 올라가면, 그 자리에 가장 가까운 선수가 달려가서 우리 코트로 공격해요.
//  - 공격 종류 4가지: 크로스, 스트레이트, 숏크로스, 팁
//  - 서브처럼 만들었어요: 노리는 곳(목표 원)이 있고, 확률로
//      성공 → 목표 원 안 아무 곳 / 실패 → 훨씬 넓은 원 안 아무 곳 (코트 밖이면 아웃)
//  - 성공 확률 = 공격수의 공격 능력 + 토스가 얼마나 정확했는지 + 공격 종류 난이도
//  - 호흡은 아직 없어요 (나중에 넣기)
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
// =====================================================================

// aim = 레프트 자리(화면 오른쪽, x 8.2)에서 때릴 때 노리는 곳 (우리 코트: y 9 네트 ~ y 18 엔드라인)
//       라이트 자리에서 때리면 좌우를 뒤집어요 (x → 9 - x)
// r = 목표 원 기본 반지름(m), diff = 난이도 (성공 확률에서 빼는 값), weight = 고르는 비율
// speed = 공 속도(m/초), arc = 공이 위로 뜨는 높이(m)
const ATTACKS = {
  cross:      { name: '크로스',   aim: { x: 1.8, y: 16.0 }, r: 1.3, diff: 0.00, weight: 40, speed: 22, arc: 0.3 },
  straight:   { name: '스트레이트', aim: { x: 8.0, y: 16.0 }, r: 1.1, diff: 0.08, weight: 25, speed: 22, arc: 0.3 },
  shortCross: { name: '숏크로스', aim: { x: 1.0, y: 12.0 }, r: 1.0, diff: 0.12, weight: 15, speed: 18, arc: 0.2 },
  tip:        { name: '팁',      aim: { x: 6.6, y: 10.4 }, r: 0.9, diff: -0.10, weight: 20, speed: 5,  arc: 1.4 },
};
// 보통 공격에서 비율대로 고르는 것들
const ATTACK_ORDER = ['cross', 'straight', 'shortCross', 'tip'];
// 연타: 힘을 빼고 블록 위로 넘겨 코트 가운데 깊은 곳에 떨어뜨리는 공. 2단 연결과 2단 공격에서만 골라요 (그래서 weight 0)
ATTACKS.roll = { name: '연타', aim: { x: 4.5, y: 14.8 }, r: 1.7, diff: -0.15, weight: 0, speed: 9, arc: 1.3 };
// 쳐내기: 블로커 손 바깥쪽을 노려서 밖으로 튀게 (js/core/hitting.js 가 골라요. 좋은 길이 없을 때만)
ATTACKS.tool = { name: '쳐내기', aim: { x: 8.0, y: 14 }, r: 0.5, diff: 0.05, weight: 0, speed: 20, arc: 0.2 };
const SOFT_ATTACKS = ['tip', 'roll']; // 블록 위로 살짝 넘기는 공격

// 아래의 "공격 등급" = tierOf(공격) (js/core/players.js: V-리그 보통 선수 0, 능력치 1.6 마다 1)
const ATTACK_RULES = {
  HIT_H: 3.2,          // 공을 때리는 높이(m)
  RUN_SPEED: 5,        // 공격수가 토스된 공 쪽으로 달려가는 속도(m/초)
  REACH: 2.5,          // 토스된 공이 공격수 자리에서 이만큼(m)보다 멀면 공격 못 함 (넘기기만)
  BASE: 0.7,          // 기본 성공 확률
  STAT_PER_PT: 0.05,   // 공격 등급 1마다 성공 확률 +5%
  TOSS_PER_M: 0.15,    // 토스 오차 1m마다 성공 확률 -15%
  RADIUS_PER_PT: 0.06, // 공격 등급 1마다 목표 원이 6%씩 작아짐
  MIN: 0.1, MAX: 0.95,
  MISS_WIDE: 1.55,     // 실패하면 목표 원보다 이만큼(m) 더 넓은 원 안 아무 곳 (코트 밖이면 아웃)
  // 공이 네트에 걸릴 확률 (실제로도 아주 드물어요). 토스가 네트에 바짝 붙거나 많이 벗어나면 조금 올라가요
  NET_BASE: 0.01,      // 기본 1%
  NET_TIP: 0.5,        // 팁은 살짝 넘기는 공이라 절반
  NET_TIGHT_M: 0.6,    // 토스가 네트에서 이 거리(m)보다 가까우면 "붙은 토스"
  NET_TIGHT: 0.03,     //   붙은 토스 +3%
  NET_TOSS_PER_M: 0.02, // 토스 오차 1m마다 +2%
  NET_LOW: 0.05,       // 타점보다 낮은 공 +5%
  NET_STAT: 0.002,     // 공격 등급 1마다 -0.2%
  netChance(p, id, set) {
    let c = this.NET_BASE + (set.tall === 'low' ? this.NET_LOW : 0) + (set.err || 0) * this.NET_TOSS_PER_M - tierOf(ATK_SKILL.now(p, ATK_SKILL.level(p))) * this.NET_STAT;
    if (RULES.NET_Y - set.land.y < this.NET_TIGHT_M) c += this.NET_TIGHT;
    if (SOFT_ATTACKS.includes(id)) c *= this.NET_TIP;
    return Math.max(0.003, c);
  },

  // 레프트/라이트에 맞게 좌우 뒤집기
  aimFor(id, side) {
    const a = ATTACKS[id].aim;
    return side === 'left' ? { x: a.x, y: a.y } : { x: RULES.COURT_W - a.x, y: a.y };
  },

  radius(p, id) {
    return ATTACKS[id].r * Math.max(0.5, 1 - tierOf(ATK_SKILL.now(p, ATK_SKILL.level(p))) * this.RADIUS_PER_PT);
  },

  // 성공 확률 (0~1)
  chance(p, id, tossErr) {
    const c = this.BASE + tierOf(ATK_SKILL.now(p, ATK_SKILL.level(p))) * this.STAT_PER_PT - tossErr * this.TOSS_PER_M - ATTACKS[id].diff;
    return Math.max(this.MIN, Math.min(this.MAX, c));
  },

  // 공격 종류 고르기 (정해진 비율대로 랜덤)
  //  hard = true 면 세게 때리는 것 중에서만
  pick(rand = Math.random, hard = false) {
    const ORDER = hard ? ATTACK_ORDER.filter((id) => !SOFT_ATTACKS.includes(id)) : ATTACK_ORDER;
    const total = ORDER.reduce((s, id) => s + ATTACKS[id].weight, 0);
    let r = rand() * total;
    for (const id of ORDER) { r -= ATTACKS[id].weight; if (r < 0) return id; }
    return 'cross';
  },

  // 공 높이에 따라 할 수 있는 공격만 (12/30 사용자 결정, 높이는 js/core/tosses.js setHeight)
  //  조금 높은 공 = 연타·팁만 / 낮은 공 = 네트 가까운 코트로는 못 때림 (숏크로스 대신 크로스, 팁 대신 연타)
  byHeight(id, tall, rand = Math.random) {
    if (tall === 'soft' && !SOFT_ATTACKS.includes(id)) return SOFT_ATTACKS[rand() < 0.5 ? 0 : 1];
    if (tall === 'low') return { shortCross: 'cross', tip: 'roll' }[id] || id;
    return id;
  },

  // 2단 연결로 높게 올라온 공을 어떻게 할지: 공격수가 토스를 보고 골라요 (12/26 사용자 결정)
  //  돌려주는 값: ATTACKS 의 하나(때리는 방법) 또는 'safe'(안전하게 넘기기). err = 토스 오차(m)
  HIGH: {
    GOOD: 1.0,        // 토스 오차가 이 거리(m)까지는 좋은 토스 → 거의 강하게
    BAD: 1.9,         // 이보다 많이 빗나가면 나쁜 토스 → 대부분 안전하게
    HARD: { good: 0.85, mid: 0.4, bad: 0.1 }, // 강하게 때릴 확률
    HARD_STAT: 0.08,  // 공격 등급 1마다 +8% (애매한 공·나쁜 공)
    SAFE: { good: 0, mid: 0.1, bad: 0.7 },    // 강하게 안 때릴 때 그냥 넘길 확률 (나머지는 팁·연타)
  },
  highChoice(p, err, rand = Math.random) {
    const H = this.HIGH;
    const q = err <= H.GOOD ? 'good' : err <= H.BAD ? 'mid' : 'bad';
    const hard = H.HARD[q] + (q === 'good' ? 0 : tierOf(ATK_SKILL.now(p, ATK_SKILL.level(p))) * H.HARD_STAT);
    if (rand() < hard) return this.pick(rand, true);
    if (rand() < H.SAFE[q]) return 'safe';
    return SOFT_ATTACKS[rand() < 0.5 ? 0 : 1];
  },

  // 공격 전체 계획
  //  p: 공격수, from: 공격수가 서 있는 곳, set: 토스 계획 (tosses.js 의 plan 결과)
  //  play = 공격 유형 (PLAYS 의 하나, 없으면 오픈처럼)
  plan(p, from, set, rand = Math.random, play = null) {
    const back = play && play.row === 'back';
    const hit = { x: set.land.x, y: Math.min(set.land.y, back ? PLAY_RULES.BACK_LINE + 0.4 : RULES.NET_Y - 0.3) };
    const out = { from, hit, run: dist(from, hit) / this.RUN_SPEED };
    if (set.fail || dist(hit, set.target) > this.REACH) { out.none = true; return out; }
    const id = this.byHeight((play && play.only) || this.pick(rand), set.tall, rand);
    const a = ATTACKS[id];
    // 어느 쪽에서 때리는지: 4번 쪽(레프트) / 2번 쪽(라이트). 가운데 공격은 반반
    const side = set.target.x > 5 ? 'left' : set.target.x < 3.5 ? 'right' : rand() < 0.5 ? 'left' : 'right';
    out.id = id;
    out.target = (play && play.aim) || this.aimFor(id, side);
    out.radius = this.radius(p, id);
    out.chance = Math.max(this.MIN, this.chance(p, id, set.err) - (play ? play.diff : 0));
    out.netChance = this.netChance(p, id, set);
    out.net = rand() < out.netChance;
    out.success = !out.net && rand() < out.chance;
    if (out.success) {
      out.land = randomInCircle(out.target, out.radius, rand);
    } else {
      // 실패: 훨씬 넓은 원 안 아무 곳 (서브의 타이밍 실패와 같은 방식)
      out.land = randomInCircle(out.target, Math.min(out.radius + this.MISS_WIDE, 3.5), rand);
    }
    // 네트를 넘어가야 해요: 우리 코트 쪽으로만
    out.land.y = Math.max(RULES.NET_Y + 0.3, out.land.y);
    out.in = RULES.isInOurs(out.land);
    out.result = out.net ? 'net' : !out.in ? 'out' : dist(out.land, out.target) <= out.radius ? 'good' : 'wide';
    out.flight = Math.max(0.35, dist(hit, out.land) / a.speed);
    out.arc = a.arc;
    return out;
  },
};

// 우리 코트에 떨어졌는지 (라인에 걸치면 인)
RULES.isInOurs = function (p) {
  const BALL = 0.1;
  return p.x >= -BALL && p.x <= this.COURT_W + BALL && p.y >= this.NET_Y && p.y <= this.COURT_L + BALL;
};

// =====================================================================
//  공격 유형 (세터가 어디로, 얼마나 빠르게 올리고, 누가 때리는지) — 12/18 추가
//  - 위의 ATTACKS(크로스·스트레이트…)는 "어디로 때리는지", PLAYS 는 "어떤 공격을 하는지"예요.
//  - 좌표는 팀 기준 (y 9 = 네트, y 6 = 3m 라인, x 가 작은 쪽 = 그 팀의 오른쪽 = 2번 자리 쪽)
//  - role = 때리는 선수의 역할 (js/core/formation.js 의 ROLE_NAMES: OH 아웃사이드, MB 미들, OPP 아포짓)
//    row = front 앞줄 / back 뒷줄 (뒷줄은 3m 라인 뒤에서 뛰어야 해요)
//  - spot = 토스가 가는 곳, approach = 공격수가 도움닫기를 시작하는 곳
//  - flight = 토스가 날아가는 시간(초). 짧을수록 빠른 공격 → 상대 블로커가 늦게 도착해요
//  - tossPen = 토스 정확도에서 빼는 값, diff = 공격 성공 확률에서 빼는 값 (빠를수록 어려움)
//  - fake = 시간차: 미들이 속공처럼 뛰는 척 → 상대 가운데 블로커가 먼저 떠서 블록에 못 들어가요
//  - weight = 선수 자율일 때 세터가 고르는 비율
//  - type = KOVO 기록의 공격 종류 (js/core/stats.js)
//  숫자는 전부 임시값이에요 (사용자 확인 전 Claude 추측).
// =====================================================================
//  - like = 비슷한 공격의 대표. 상대 공격 예측과 "상대가 눈치챔"은 대표끼리 비교해요 (A퀵과 B퀵은 둘 다 속공)
//  1/1 사용자 결정: 모든 공격을 넣기. 퀵의 A = 세터 바로 옆, B = 2~3m, C = 코트 끝 (앞 C = 퀵오픈). 세터 뒤쪽은 3m 뿐이라 백 B 는 약 1.6m 뒤예요
const PLAYS = {
  openL: { name: '레프트 오픈', type: 'open',  role: 'OH',  row: 'front', spot: { x: 8.2, y: 8.0 }, approach: { x: 8.7, y: 5.6 }, flight: 1.3,  tossPen: 0,  diff: 0,    weight: 30 },
  openR: { name: '라이트 오픈', type: 'open',  role: 'OPP', row: 'front', spot: { x: 0.8, y: 8.0 }, approach: { x: 0.3, y: 5.6 }, flight: 1.3,  tossPen: 0,  diff: 0,    weight: 14 },
  quick: { name: 'A퀵',        type: 'quick', role: 'MB',  row: 'front', spot: { x: 4.0, y: 8.4 }, approach: { x: 4.4, y: 6.6 }, flight: 0.45, tossPen: 10, diff: -0.08, weight: 9 },
  quickB: { name: 'B퀵',       type: 'quick', role: 'MB',  row: 'front', spot: { x: 5.5, y: 8.4 }, approach: { x: 5.7, y: 6.5 }, flight: 0.55, tossPen: 12, diff: -0.06, weight: 4, like: 'quick' },
  qopen: { name: 'C퀵(퀵오픈)', type: 'qopen', role: 'OH',  row: 'front', spot: { x: 8.0, y: 8.3 }, approach: { x: 8.6, y: 6.0 }, flight: 0.8,  tossPen: 6,  diff: 0, weight: 9 },
  backA: { name: '백A퀵',      type: 'quick', role: 'MB',  row: 'front', spot: { x: 2.4, y: 8.4 }, approach: { x: 2.9, y: 6.5 }, flight: 0.45, tossPen: 12, diff: -0.08, weight: 3.5, like: 'quick' },
  backB: { name: '백B퀵',      type: 'quick', role: 'MB',  row: 'front', spot: { x: 1.5, y: 8.4 }, approach: { x: 2.2, y: 6.4 }, flight: 0.55, tossPen: 13, diff: -0.06, weight: 1.5, like: 'quick' },
  backC: { name: '백C퀵',      type: 'qopen', role: 'OPP', row: 'front', spot: { x: 0.9, y: 8.3 }, approach: { x: 0.4, y: 6.0 }, flight: 0.8,  tossPen: 12,  diff: 0, weight: 4 },
  slide: { name: '이동공격(미들)',   type: 'move', role: 'MB',  row: 'front', spot: { x: 1.4, y: 8.4 }, approach: { x: 3.8, y: 6.8 }, flight: 0.75, tossPen: 10, diff: 0, weight: 5 },
  slideO: { name: '이동공격(아포짓)', type: 'move', role: 'OPP', row: 'front', spot: { x: 1.0, y: 8.4 }, approach: { x: 2.9, y: 6.2 }, flight: 0.8, tossPen: 14, diff: 0, weight: 1, like: 'slide' },
  // fake = 앞줄 미들이 속공처럼 먼저 떠서 속여요. 미들 혼자 하면 자기가 한 박자 늦게, 아웃사이드·아포짓은 미들 옆으로 들어와서 때려요
  time:  { name: '시간차(미들)',     type: 'time', role: 'MB',  row: 'front', spot: { x: 4.4, y: 8.3 }, approach: { x: 4.6, y: 6.5 }, flight: 0.65, tossPen: 8, diff: 0.05, weight: 3.5, fake: true },
  timeH: { name: '시간차(아웃사이드)', type: 'time', role: 'OH',  row: 'front', spot: { x: 5.4, y: 8.2 }, approach: { x: 6.8, y: 5.8 }, flight: 0.75, tossPen: 8, diff: 0.05, weight: 2.5, fake: true, like: 'time' },
  timeO: { name: '시간차(아포짓)',   type: 'time', role: 'OPP', row: 'front', spot: { x: 2.3, y: 8.2 }, approach: { x: 1.6, y: 5.8 }, flight: 0.75, tossPen: 13, diff: 0.05, weight: 1.5, fake: true, like: 'time' },
  // 후위 공격: 자리(가운데 · 오른쪽)마다 지금 뒷줄에 있는 공격수면 누구나 (1/1 사용자 결정)
  pipe:  { name: '파이프(아웃사이드)', type: 'back', role: 'OH',  row: 'back', spot: { x: 4.5, y: 6.3 }, approach: { x: 4.5, y: 3.4 }, flight: 0.95, tossPen: 6, diff: 0.02, weight: 6.5 },
  pipeO: { name: '파이프(아포짓)',   type: 'back', role: 'OPP', row: 'back', spot: { x: 4.5, y: 6.3 }, approach: { x: 4.1, y: 3.4 }, flight: 0.95, tossPen: 6, diff: 0.02, weight: 1, like: 'pipe' },
  pipeM: { name: '파이프(미들)',     type: 'back', role: 'MB',  row: 'back', spot: { x: 4.5, y: 6.3 }, approach: { x: 4.5, y: 3.4 }, flight: 0.95, tossPen: 6, diff: 0.02, weight: 0.2, like: 'pipe' },
  backR: { name: '백어택(아포짓)',   type: 'back', role: 'OPP', row: 'back', spot: { x: 1.6, y: 6.3 }, approach: { x: 1.4, y: 3.4 }, flight: 1.1, tossPen: 4, diff: 0.02, weight: 4.5 },
  backH: { name: '백어택(아웃사이드)', type: 'back', role: 'OH', row: 'back', spot: { x: 1.6, y: 6.3 }, approach: { x: 2.0, y: 3.4 }, flight: 1.1, tossPen: 4, diff: 0.02, weight: 0.8, like: 'backR' },
  backM: { name: '백어택(미들)',     type: 'back', role: 'MB',  row: 'back', spot: { x: 1.6, y: 6.3 }, approach: { x: 2.0, y: 3.4 }, flight: 1.1, tossPen: 4, diff: 0.02, weight: 0.1, like: 'backR' },
};
// 고르는 화면의 큰 종류 → 세부 (1/1 사용자 결정: 큰 종류를 먼저 고르고 세부를 고르기)
const PLAY_GROUPS = {
  open: { name: '오픈', ids: ['openL', 'openR'] },
  quick: { name: '퀵', ids: ['quick', 'quickB', 'qopen', 'backA', 'backB', 'backC'] },
  move: { name: '이동공격', ids: ['slide', 'slideO'] },
  time: { name: '시간차', ids: ['time', 'timeH', 'timeO'] },
  back: { name: '후위 공격', ids: ['pipe', 'pipeO', 'pipeM', 'backR', 'backH', 'backM'] },
};
const playGroup = (id) => Object.keys(PLAY_GROUPS).find((g) => PLAY_GROUPS[g].ids.includes(id));
// 비슷한 공격의 대표와 그 이름 (상대 공격 예측에 써요)
const playLike = (id) => (PLAYS[id] && PLAYS[id].like) || id;
const LIKE_NAME = { openL: '레프트 오픈', openR: '라이트 오픈', qopen: '퀵오픈', quick: '속공', backC: '백C퀵', slide: '이동공격', time: '시간차', pipe: '파이프', backR: '백어택' };
// 넘어온 공을 바로 때리기 / 네트를 살짝 넘어간 토스를 밀어 넣기 (js/core/rally.js). 세터나 감독이 고르는 게 아니라 PLAY_ORDER 에는 없어요
//  only = 때리는 방법을 하나로 정함. 기록에서는 오픈으로 세요 (KOVO 가 어떻게 세는지 확인하지 못해서 임시)
const DIRECT_PLAY = { name: '다이렉트 킬', type: 'open', diff: -0.3 };
// 2단 공격(세터 덤프): 앞줄 세터가 토스하는 척하면서 두 번째 터치에 넘겨요. 언제 하는지는 js/core/tosses.js DUMP
const DUMP_PLAY = { name: '2단 공격', type: 'open', diff: 0 };
const PUSH_PLAY = { name: '밀어 넣기', type: 'open', diff: 0, only: 'tip' };
const PLAY_ORDER = Object.keys(PLAYS);

const PLAY_RULES = {
  // 리시브(디그) 등급별로 할 수 있는 공격 유형. 리시브가 나쁘면 빠른 공격을 못 해요
  PASS_OK: {
    '#': PLAY_ORDER,
    '+': PLAY_ORDER.filter((id) => PLAYS[id].type !== 'move'),
    '!': PLAY_ORDER.filter((id) => ['open', 'back'].includes(PLAYS[id].type)),
    '-': ['openL', 'openR'],
  },
  OPEN_ONLY: ['openL', 'openR'], // 세터가 아닌 선수가 토스할 때
  BACK_LINE: 6.0,                // 3m 라인 (팀 기준 y)
  APPROACH_SPEED: 5,             // 도움닫기 자리로 가는 속도(m/초)

  // 역할마다 기본 공격 자리 (토스가 안 와도 공을 받으면 이 공격의 도움닫기 자리로 가서 준비해요)
  //  role = formation.js 의 ROLE_NAMES 하나, front = 앞줄인지. 공격 안 하는 역할(세터)은 null
  HOME_PLAY: { front: { OH: 'openL', OPP: 'openR', MB: 'quick' }, back: { OH: 'pipe', OPP: 'backR' } },
  homePlay(role, front) {
    if (!role) return null;
    const t = this.HOME_PLAY[front ? 'front' : 'back'];
    return t[role.replace(/\d$/, '')] || null;
  },
  // 미들 자리에 들어간 아포짓 선수가 뒷줄에 있는지: 리베로 대신 남아서 백어택을 때릴 수 있어요 (12/27 사용자 결정)
  midOpp: (p, role, front) => !front && p.pos === 'OP' && (role || '').startsWith('MB'),
  // 팀 전체의 기본 공격 (slot 순서). 진짜 아포짓 자리 선수도 뒷줄이면 백어택은 그 선수가 맡고, 미들 자리 아포짓은 준비하지 않아요
  homePlays(players, roles, front) {
    const oppBack = roles.some((r, i) => r === 'OPP' && !front.includes(i));
    return roles.map((r, i) => this.homePlay(r, front.includes(i)) || (!oppBack && this.midOpp(players[i], r, front.includes(i)) ? 'backR' : null));
  },

  // ---------- 미끼로 뛰기 (1/1 사용자 결정) ----------
  //  토스를 못 받는 공격수도 자기 공격 자리로 뛰어 들어가서 상대 블로커를 묶어요. 블로커가 어떻게 속는지는 js/core/blocking.js PULL
  DECOY: {
    RUN: 0.92, SENSE: 0.08,     // 뛸 확률: 기본 92%, 공격 센스가 보통보다 1등급 낮을 때마다 -8%
    TIRED: 0.6, TIRED_PER: 1.1, // 체력이 이 비율 아래면 모자란 만큼 덜 뛰어요 (30% 남으면 -33%)
    MIN: 0.1,
    COST: 1, COST_RUN: 0.5,     // 체력 소모: 미들은 정말 점프해서 1, 나머지는 달려 들어가다 멈춰서 0.5
    JUMP: 0.33, IN: 1.2, LAZY: 2, // 미들이 토스 뒤 이 시간(초)에 떠요 / 나머지가 달려 들어가는 거리(m) / 안 뛰는 선수가 걷는 속도(m/초)
  },
  // p = 선수, left = 남은 체력 비율(0~1)
  decoyRun(p, left) {
    const D = this.DECOY;
    return Math.max(D.MIN, Math.min(1, D.RUN + Math.min(0, tierOf(p.atkSense)) * D.SENSE - Math.max(0, D.TIRED - left) * D.TIRED_PER));
  },

  // 서브를 받을 때 미리 자기 공격 자리로 뛰는 역할 (앞줄만). 아웃사이드는 리시브를 맡아서 빼요 (12/24 사용자 결정)
  EARLY: ['MB1', 'MB2', 'OPP'],

  // 이 공격을 때릴 선수 (slot). 없으면 null
  //  t: { players, roles(slot 순서 역할 또는 null), front(앞줄 slot들), tosser(토스하는 slot), late(slot→일어나서 뛰기까지 더 걸리는 초, 없으면 0), pos(slot→팀 기준 좌표) }
  attacker(id, t) {
    const pl = PLAYS[id];
    const ok = (i) => i !== t.tosser && !isLibero(t.players[i]) && (pl.row === 'front') === t.front.includes(i);
    const idx = t.players.map((_, i) => i).filter(ok);
    // 아웃사이드·아포짓의 시간차는 앞에서 속여 줄 앞줄 미들이 있어야 해요
    if (pl.fake && pl.role !== 'MB' && !(t.roles && idx.some((i) => (t.roles[i] || '').startsWith('MB')))) return null;
    if (t.roles) return idx.find((i) => (t.roles[i] || '').startsWith(pl.role))
      ?? (id === 'backR' ? idx.find((i) => this.midOpp(t.players[i], t.roles[i], false)) : null) ?? null;
    // 세터가 없어서 역할을 모르면: 오픈만, 그 줄에서 토스 자리에 가장 가까운 선수
    if (pl.type !== 'open' || !idx.length) return null;
    return t.pos ? idx.slice().sort((a, b) => dist(t.pos(a), pl.spot) - dist(t.pos(b), pl.spot))[0] : idx[0];
  },

  // 할 수 있는 공격이 하나도 없을 때 (역할 선수가 토스했거나 못 감): 앞줄의 가까운 선수가 높은 공(오픈). 아무도 없으면 null
  emergency(t) {
    let best = null;
    for (const id of this.OPEN_ONLY) {
      t.players.forEach((p, i) => {
        if (i === t.tosser || isLibero(p) || !t.front.includes(i)) return; // 뒷줄은 네트 앞에서 못 때려요
        const d = t.pos ? dist(t.pos(i), PLAYS[id].spot) + (t.late ? t.late(i) * this.APPROACH_SPEED : 0) : 0; // 누워 있으면 그만큼 멀리 있는 셈
        if (!best || d < best.d) best = { id, i, d };
      });
    }
    return best;
  },

  // 지금 할 수 있는 공격 유형들: [{ id, i(공격수 slot) }]
  //  grade = 리시브·디그 등급, bySetter = 정해진 세터가 토스하는지, time = 공격수가 도움닫기 자리까지 갈 수 있는 시간(초)
  available(t, grade, bySetter, time) {
    let ids = this.PASS_OK[grade] || this.OPEN_ONLY;
    if (!bySetter) ids = ids.filter((id) => this.OPEN_ONLY.includes(id));
    const out = [];
    for (const id of ids) {
      const i = this.attacker(id, t);
      if (i == null) continue;
      if (time != null && t.pos && (t.late ? t.late(i) : 0) + dist(t.pos(i), PLAYS[id].approach) / this.APPROACH_SPEED > time) continue; // (일어나서) 도움닫기 자리까지 못 감
      out.push({ id, i });
    }
    return out;
  },

  // 선수 자율: 할 수 있는 것 중에서 비율대로 랜덤
  pick(list, rand = Math.random) {
    const total = list.reduce((s, o) => s + PLAYS[o.id].weight, 0);
    let r = rand() * total;
    for (const o of list) { r -= PLAYS[o.id].weight; if (r < 0) return o; }
    return list[0];
  },

  // 감독의 공격 지시 (12/27 사용자 결정): 1순위·2순위를 정하고, 웬만하면 1순위, 가끔 2순위, 아주 가끔 다른 공격
  //  1순위를 못 하는 상황(리시브가 나쁨, 로테이션, 공격수가 못 감)이면 2순위. 서브 리시브 다음 공격도, 랠리가 이어진 다음 공격도 같아요
  ORDER: { FIRST: 0.7, SECOND: 0.2 }, // 나머지 10% = 1·2순위가 아닌 다른 공격
  //  list = available 결과, plan = { first, second } (js/core/lineup.js setAtkPick). PLAYS 의 id 또는 null
  byPlan(list, plan, rand = Math.random) {
    const first = list.find((o) => o.id === plan.first), second = list.find((o) => o.id === plan.second);
    const others = list.filter((o) => o !== first && o !== second);
    if (!first && !second) return { choice: null, how: '지시한 공격을 지금 못 해서 선수 자율' };
    const r = rand(), F = this.ORDER.FIRST, S = F + this.ORDER.SECOND;
    if (r >= S && others.length) return { choice: this.pick(others, rand), how: '지시와 다른 공격을 섞음' };
    if (!first) return { choice: second, how: '감독 지시 2순위 (1순위는 지금 못 해서)', by: true };
    if (second && r >= F && r < S) return { choice: second, how: '감독 지시 2순위 (가끔 섞기)', by: true };
    return { choice: first, how: '감독 지시 1순위', by: true };
  },

  // 이 로테이션에서 감독이 고를 수 있는지 (화면용). 안 되면 이유
  rotationProblem(id, t) {
    const pl = PLAYS[id];
    if (this.attacker(id, t) != null) return '';
    if (pl.fake && pl.role !== 'MB' && this.attacker('time', t) == null) return '속여 줄 미들이 앞줄에 없어요';
    const role = { OH: '아웃사이드 히터가', MB: '미들 블로커가', OPP: '아포짓이' }[pl.role];
    return `${pl.row === 'front' ? '앞줄' : '뒷줄'}에 ${role} 없어요`;
  },
};

// 공격이 오는 쪽: 그 팀의 왼쪽(L) / 가운데(M) / 오른쪽(R). x = 토스가 가는 곳 (팀 기준). 수비 자리 표와 같은 기준 (js/core/formation.js DEF_RULES)
const attackZone = (x) => (x > DEF_RULES.SIDE_L ? 'L' : x < DEF_RULES.SIDE_R ? 'R' : 'M');

// 서브 받는 팀에서, 상대 서버가 서브 동작을 시작하면 미리 뛰는 선수들: slot 순서로 { to 가는 곳(팀 기준), speed } 또는 null
//  토스할 세터 → 토스 자리, 앞줄 미들 → 속공 자리, 앞줄 아포짓 → 라이트 오픈 자리 (언제부터 움직여도 되는지는 js/core/formation.js)
//  runner = 토스할 세터 slot, front = 앞줄 slot들. 역할을 모르면(경기장에 세터가 없음) 아무도 안 뛰어요
function earlyRuns(players, roles, front, runner) {
  return players.map((p, i) => {
    if (i === runner) return { to: { ...RALLY_RULES.SETTER_SPOT }, speed: FORMATION_RULES.runSpeed(p) };
    if (!roles || !front.includes(i) || isLibero(p) || !PLAY_RULES.EARLY.includes(roles[i])) return null;
    return { to: { ...PLAYS[PLAY_RULES.homePlay(roles[i], true)].approach }, speed: PLAY_RULES.APPROACH_SPEED };
  });
}
// 이번 서브를 받지 않는 선수들. 세터는 늘 빼고, 미리 뛰는 공격수는 3m 라인 앞에 짧게 떨어지는 서브만 받을 수 있어요
//  land = 떨어지는 곳 (팀 기준)
function earlySkip(early, runner, land) {
  const short = land.y > PLAY_RULES.BACK_LINE;
  return (early || []).map((run, i) => (run && (i === runner || !short) ? i : -1)).filter((i) => i >= 0);
}

if (typeof module !== 'undefined') module.exports = { ATTACKS, ATTACK_ORDER, ATTACK_RULES, PLAYS, PLAY_GROUPS, playLike, DIRECT_PLAY, PUSH_PLAY, DUMP_PLAY, SOFT_ATTACKS, PLAY_ORDER, PLAY_RULES, attackZone };
