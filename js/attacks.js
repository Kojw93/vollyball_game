// =====================================================================
//  공격 파일 (CPU 공격수)
//  - 토스가 레프트/라이트 자리로 올라가면, 그 자리에 가장 가까운 선수가 달려가서 우리 코트로 공격해요.
//  - 공격 종류 4가지: 크로스, 스트레이트, 숏크로스, 팁
//  - 서브처럼 만들었어요: 노리는 곳(목표 원)이 있고, 확률로
//      성공 → 목표 원 안 아무 곳 / 실패 → 훨씬 넓은 원 안 아무 곳 (코트 밖이면 아웃)
//  - 성공 확률 = 공격수의 공격 능력 + 토스가 얼마나 정확했는지 + 공격 종류 난이도
//  - 블로킹, 우리 팀 수비, 세터 덤프, 호흡은 아직 없어요 (나중에 설계하면 넣기)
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
const ATTACK_ORDER = ['cross', 'straight', 'shortCross', 'tip'];

const ATTACK_RULES = {
  HIT_H: 3.2,          // 공을 때리는 높이(m)
  RUN_SPEED: 5,        // 공격수가 토스된 공 쪽으로 달려가는 속도(m/초)
  REACH: 2.5,          // 토스된 공이 공격수 자리에서 이만큼(m)보다 멀면 공격 못 함 (넘기기만)
  BASE: 0.55,          // 기본 성공 확률
  STAT_PER_PT: 0.05,   // 공격 능력(1~10) 5에서 1 오를 때마다 성공 확률 +5%
  TOSS_PER_M: 0.15,    // 토스 오차 1m마다 성공 확률 -15%
  RADIUS_PER_PT: 0.06, // 공격 능력 1마다 목표 원이 6%씩 작아짐 (5가 기준)
  MIN: 0.1, MAX: 0.95,

  // 레프트/라이트에 맞게 좌우 뒤집기
  aimFor(id, side) {
    const a = ATTACKS[id].aim;
    return side === 'left' ? { x: a.x, y: a.y } : { x: RULES.COURT_W - a.x, y: a.y };
  },

  radius(p, id) {
    return ATTACKS[id].r * Math.max(0.5, 1 - ((p.spike || 5) - 5) * this.RADIUS_PER_PT);
  },

  // 성공 확률 (0~1)
  chance(p, id, tossErr) {
    const c = this.BASE + ((p.spike || 5) - 5) * this.STAT_PER_PT - tossErr * this.TOSS_PER_M - ATTACKS[id].diff;
    return Math.max(this.MIN, Math.min(this.MAX, c));
  },

  // 공격 종류 고르기 (정해진 비율대로 랜덤)
  pick(rand = Math.random) {
    const total = ATTACK_ORDER.reduce((s, id) => s + ATTACKS[id].weight, 0);
    let r = rand() * total;
    for (const id of ATTACK_ORDER) { r -= ATTACKS[id].weight; if (r < 0) return id; }
    return 'cross';
  },

  // 공격 전체 계획
  //  p: 공격수, from: 공격수가 서 있는 곳, set: 토스 계획 (tosses.js 의 plan 결과)
  plan(p, from, set, rand = Math.random) {
    const hit = { x: set.land.x, y: Math.min(set.land.y, RULES.NET_Y - 0.3) };
    const out = { from, hit, run: dist(from, hit) / this.RUN_SPEED };
    if (set.fail || dist(hit, TOSS_RULES.SPOTS[set.side]) > this.REACH) { out.none = true; return out; }
    const id = this.pick(rand);
    const a = ATTACKS[id];
    out.id = id;
    out.target = this.aimFor(id, set.side);
    out.radius = this.radius(p, id);
    out.chance = this.chance(p, id, set.err);
    out.success = rand() < out.chance;
    if (out.success) {
      out.land = randomInCircle(out.target, out.radius, rand);
    } else {
      // 실패: 훨씬 넓은 원 안 아무 곳 (서브의 타이밍 실패와 같은 방식)
      out.land = randomInCircle(out.target, Math.min(out.radius + 1.8, 3.5), rand);
    }
    // 네트를 넘어가야 해요: 우리 코트 쪽으로만
    out.land.y = Math.max(RULES.NET_Y + 0.3, out.land.y);
    out.in = RULES.isInOurs(out.land);
    out.result = !out.in ? 'out' : dist(out.land, out.target) <= out.radius ? 'good' : 'wide';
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

if (typeof module !== 'undefined') module.exports = { ATTACKS, ATTACK_ORDER, ATTACK_RULES };
