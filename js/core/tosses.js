// =====================================================================
//  토스 파일 (CPU 세터)
//  - 토스 스킬 트리, 몸 방향(정면·좌측면·우측면·후면)에 따른 토스 제한
//  - 리시브가 끝나면 세터가 공 쪽으로 가서 양쪽 사이드 공격수 자리로 토스를 올려요.
//  - 아직 공격은 없어서 "토스 정확도"만 보여줘요.
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
//
//  토스 스킬 트리 (메모 그대로)
//    언더핸드 토스 ─┬→ 프론트 토스 → 점프 프론트 토스 ┐
//                  ├→ 백토스     → 점프 백토스     ┴→ 원핸드 토스
//                  └→ 사이드 토스
//    세터 덤프 = 2단 공격 : 토스하는 척하면서 두 번째 터치에 넘기는 공격 (아래 TOSS_RULES.DUMP)
//  모든 선수는 처음부터 언더핸드 토스를 가지고 있어요.
//  지금은 레벨업이 없어요. 선수마다 정해진 토스 스킬과 레벨(1~5)을 가지고 있어요.
// =====================================================================

// dirs = 그 토스로 공을 보낼 수 있는 방향 (몸 기준): front 앞, back 뒤, side 옆
// acc = 기본 정확도(0~100), accPerLv = 레벨 1마다 더해지는 정확도, flight = 토스가 날아가는 시간(초)
const TOSSES = {
  under:     { name: '언더핸드 토스',   prereq: [],                      dirs: ['front', 'side', 'back'], acc: 55, accPerLv: 4, flight: 1.3 },
  front:     { name: '프론트 토스',     prereq: ['under'],               dirs: ['front'],                 acc: 75, accPerLv: 4, flight: 1.1 },
  jumpFront: { name: '점프 프론트 토스', prereq: ['front'],               dirs: ['front'],                 acc: 72, accPerLv: 4, flight: 0.85 },
  back:      { name: '백토스',          prereq: ['under'],               dirs: ['back'],                  acc: 68, accPerLv: 4, flight: 1.1 },
  jumpBack:  { name: '점프 백토스',      prereq: ['back'],                dirs: ['back'],                  acc: 65, accPerLv: 4, flight: 0.85 },
  side:      { name: '사이드 토스',      prereq: ['under'],               dirs: ['side'],                  acc: 60, accPerLv: 4, flight: 1.1 },
  oneHand:   { name: '원핸드 토스',      prereq: ['jumpFront', 'jumpBack'], dirs: ['front', 'side', 'back'], acc: 60, accPerLv: 4, flight: 1.0 },
  dump:      { name: '2단 공격(세터 덤프)', prereq: [], dirs: [], acc: 0, accPerLv: 0, flight: 0, attack: true }, // 토스가 아니라 공격 (TOSS_RULES.DUMP)
};
const TOSS_ORDER = ['under', 'front', 'jumpFront', 'back', 'jumpBack', 'side', 'oneHand', 'dump'];

// 몸 방향별로 칠 수 있는 토스 (메모 그대로). normal = 일반 토스, hard = 어려운 토스
const TOSS_QUAD = {
  front: { label: '정면',   normal: ['under', 'front', 'jumpFront', 'back', 'jumpBack'], hard: ['oneHand'] }, // 백토스 허용 (12/13 사용자 결정)
  left:  { label: '좌측면', normal: [],                            hard: ['under', 'side', 'oneHand'] },
  right: { label: '우측면', normal: [],                            hard: ['under', 'side', 'oneHand'] },
  back:  { label: '후면',   normal: ['back', 'jumpBack'],            hard: ['oneHand', 'under'] },
};

const TOSS_RULES = {
  REACTION: 0.25,    // 리시브를 보고 세터가 움직이기 시작하기까지(초)
  SETTLE: 0.3,       // 공보다 이만큼 먼저 도착하면 "여유 있게 공 밑으로 들어감" → 몸을 오른쪽으로 돌림
  UNDER: 0.3,        // 공과 이 거리(m) 안이면 공이 머리 위(정면)에 있는 것으로 봄
  REACH: 1.2,        // 공과 이 거리(m)보다 멀면 세터가 공에 못 닿음
  HARD_PENALTY: 20,  // 어려운 토스는 정확도 -20
  RUSH_PENALTY: 8,   // 여유 없이 겨우 도착하면 정확도 -8
  STRETCH_PER_M: 12, // 공이 몸에서 1m 떨어질 때마다 정확도 -12
  STAT_PER_PT: 4,    // 토스 등급(tierOf, js/core/players.js: V-리그 보통 선수 0, 능력치 1.6 마다 1) 1마다 정확도 +4
  FAIL_BASE: 0.02,   // 토스 실패(범실) 기본 확률
  FAIL_HARD: 0.15,   // 어려운 토스면 실패 확률 +15%
  FAIL_PER_ACC: 0.001, // 정확도 100에서 1 모자랄 때마다 실패 확률 +0.1%
  NET_SIDE: 0.5,     // 세터는 네트를 넘기지 않으려고 안쪽으로 올려요 → 네트 쪽으로 빗나가는 거리는 이만큼(배)
  CONTACT_H: 2.4,    // 세터가 공을 만지는 높이(m)
  SET_H: 3.0,        // 공격수 자리에 도착할 때 공 높이(m)
  // 토스 방향을 앞·뒤로 보는 범위(도). 파이프(앞쪽 뒷줄)·백어택(뒤쪽 뒷줄)처럼 조금 비스듬히 뒤로 가는 토스도
  //  앞토스·백토스로 봐요 (12/18 사용자: 백어택은 백토스, 파이프는 앞토스). 이보다 더 옆이면 사이드 토스
  TOSS_CONE: 65,
  // 양쪽 사이드 공격수 자리 (상대 코트, 네트 = y 9). 상대 팀 입장에서 왼쪽 = 화면 오른쪽
  SPOTS: {
    left:  { x: 8.2, y: 8.0, label: '레프트' },
    right: { x: 0.8, y: 8.0, label: '라이트' },
  },
  // 토스 오차(m)로 매기는 등급
  GRADES: [
    { max: 0.5, label: '정확', color: '#ffd23f' },
    { max: 1.0, label: '좋음', color: '#7be07b' },
    { max: 2.0, label: '보통', color: '#cfd6e0' },
    { max: 99,  label: '나쁨', color: '#ff7a7a' },
  ],

  // 상대 팀(위쪽 코트)은 네트(아래쪽, +y)를 봐요. 그 기준 오른쪽 = 화면 왼쪽(-x)
  netFacing: { x: 0, y: 1 },
  rightOf(f) { return { x: -f.y, y: f.x }; },

  // 몸 방향 f 기준으로 벡터 v 가 어느 쪽인지: front / left / right / back
  //  cone = 앞·뒤로 보는 범위(도). 몸 방향(공이 어디 있는지)은 45도, 토스 방향은 TOSS_CONE
  sideOf(f, v, cone = 45) {
    const r = this.rightOf(f);
    const a = Math.atan2(v.x * r.x + v.y * r.y, v.x * f.x + v.y * f.y) * 180 / Math.PI;
    if (Math.abs(a) <= cone) return 'front';
    if (Math.abs(a) >= 180 - cone) return 'back';
    return a > 0 ? 'right' : 'left';
  },

  // 선수가 이 토스를 가지고 있는지 (언더핸드는 모두 가지고 있음)
  // 세터는 토스 기술을 전부 가지고 있어요 (12/18 사용자 결정. 레벨은 정해진 것, 없으면 1)
  owns(p, id) { return id === 'under' || !!(p.setter || p.pos === 'S') || !!(p.tosses && p.tosses[id]); },
  level(p, id) { return (p.tosses && p.tosses[id]) || 1; },

  // ---------- 2단 연결: 리시브가 흔들려 세터가 제대로 못 올릴 때, 높고 느리게 올려서 공격까지 잇기 ----------
  HIGH: {
    FLIGHT: 1.9,      // 날아가는 시간(초). 보통 오픈 토스는 1.3초
    FAR: 3.0,         // 공격수 자리까지 이 거리(m)보다 멀면 정확도가 떨어져요
    PER_M: 4,         //   1m 멀어질 때마다 정확도 -4
  },
  // 2단 연결 토스가 멀어서 깎이는 정확도
  highPen(ball, spot) { return Math.max(0, dist(ball, spot) - this.HIGH.FAR) * this.HIGH.PER_M; },

  // ---------- 2단 공격 (세터 덤프) ----------
  //  앞줄 세터만 해요. 뒷줄 세터는 규칙 때문에 네트 앞에서 네트보다 높은 공을 공격할 수 없어요
  DUMP: {
    GRADES: ['#', '+'],  // 리시브·디그가 이만큼 좋아야 노려요
    NET: 2.2,            // 공이 네트에서 이 거리(m) 안일 때만
    TRY: 0.12, TRY_STAT: 0.02, // 할 확률: 기본 12%, 토스 등급 1마다 +2%
    FOOL: 0.3,           // 상대가 속을 확률: 기본 (점프 토스를 못 하는 세터)
    FOOL_JUMP: 0.2,      //   점프 토스를 할 수 있으면 +20% (12/26 사용자 결정)
    FOOL_LV: 0.05,       //   점프 토스 레벨이 1보다 높을 때마다 +5%
    FOOL_STAT: 0.04,     //   토스 등급 1마다 +4%
    BLOCK_ADD: 0.25,     // 안 속으면 블로커가 기다리고 있어서 블록에 맞을 확률이 이만큼 더 높아요
    // 노리는 곳 후보 [때리는 방법, x, y] (공격하는 팀 기준, 상대 코트는 y 9~18). 수비가 가장 먼 빈 곳으로 넘겨요
    SPOTS: [['tip', 2.0, 10.6], ['tip', 4.5, 11.0], ['tip', 7.0, 10.6], ['roll', 1.6, 15.5], ['roll', 4.5, 14.8], ['roll', 7.4, 15.5]],
    LATE: 0.35,          // 속은 팀은 이만큼(초) 늦게 움직여요
  },
  dumpTry(p) { return this.DUMP.TRY + tierOf(p.toss) * this.DUMP.TRY_STAT; },
  dumpFool(p) {
    const D = this.DUMP;
    const lv = Math.max(...['jumpFront', 'jumpBack'].map((id) => (this.owns(p, id) ? this.level(p, id) : 0)));
    const c = D.FOOL + (lv ? D.FOOL_JUMP + (lv - 1) * D.FOOL_LV : 0) + tierOf(p.toss) * D.FOOL_STAT;
    return Math.max(0.1, Math.min(0.9, c));
  },

  // 이 토스의 정확도 (0~100)
  accuracy(p, id, { hard, rush, stretch }) {
    const t = TOSSES[id];
    let a = t.acc + (this.level(p, id) - 1) * t.accPerLv + tierOf(p.toss) * this.STAT_PER_PT;
    if (hard) a -= this.HARD_PENALTY;
    if (rush) a -= this.RUSH_PENALTY;
    a -= stretch * this.STRETCH_PER_M;
    return Math.max(5, Math.min(98, Math.round(a)));
  },

  grade(err) { return this.GRADES.find((g) => err <= g.max); },

  // 세터 토스 전체 계획
  //  setter: 세터 능력치, start: 세터가 출발하는 곳, ball: 리시브된 공이 오는 곳,
  //  T: 리시브 후 공이 세터 쪽에 오기까지 걸리는 시간(초)
  //  cands = 토스 보낼 곳 후보 [{ key, spot:{x,y}, flight, pen, label }] (앞에 있는 것부터 시도).
  //          없으면 예전처럼 레프트/라이트 반반. false 면 공에 닿는지만 계산하고 토스는 안 정함 (나중에 aim)
  plan(setter, start, ball, T, rand = Math.random, cands, late = 0) { // late = 누워 있다가 일어나기까지 걸리는 시간(초)
    const go = Math.max(this.REACTION, late);
    // 두 번째 공을 쫓을 때는 옆걸음(RULES.moveSpeed)이 아니라 전력으로 뛰어요 (서브 리시브 때 세터가 토스 자리로 뛰는 속도, 12/18)
    const speed = typeof FORMATION_RULES !== 'undefined' ? FORMATION_RULES.runSpeed(setter) : RULES.moveSpeed(setter);
    const R = this;
    const d = dist(start, ball);
    const dir = d > 1e-6 ? { x: (ball.x - start.x) / d, y: (ball.y - start.y) / d } : { x: 0, y: 0 };
    const arrive = go + d / speed; // 공 밑에 도착하는 시각
    const moved = Math.min(d, Math.max(0, T - go) * speed);
    const end = { x: start.x + dir.x * moved, y: start.y + dir.y * moved };
    const gap = d - moved; // 공까지 남은 거리
    const out = { start, end, dir, speed, go, moveEnd: go + moved / speed, ball, gap };

    // 몸 방향: 실제 세터처럼 레프트(4번 자리) 쪽을 봐요 → 프론트 토스 = 레프트, 백토스 = 라이트·이동 공격
    //  (12/18 고침: 예전 임시값은 반대쪽을 봐서 레프트로 갈 때 늘 백토스였어요)
    const r = R.rightOf(R.netFacing);
    const f = { x: -r.x, y: -r.y };
    out.facing = f;
    out.relaxed = arrive + R.SETTLE <= T;
    out.rush = !out.relaxed;
    if (gap > R.REACH) { out.reached = false; return out; }
    out.reached = true;
    out.quad = gap <= R.UNDER ? 'front' : R.sideOf(f, { x: ball.x - end.x, y: ball.y - end.y });
    out.stretch = Math.max(0, gap - R.UNDER);
    if (cands === false) return out;
    if (!cands) {
      const first = rand() < 0.5 ? 'left' : 'right';
      cands = [first, first === 'left' ? 'right' : 'left'].map((k) => ({ key: k, spot: R.SPOTS[k], label: R.SPOTS[k].label }));
    }
    return R.aim(out, setter, cands, rand);
  },

  // 리베로가 3m 라인 앞(팀 기준 y > 6)에서 토스하는지
  liberoFront(p, ball) { return typeof isLibero === 'function' && isLibero(p) && ball.y > (typeof PLAY_RULES !== 'undefined' ? PLAY_RULES.BACK_LINE : 6); },

  // 정해진 곳으로 토스 (plan 으로 공에 닿는 걸 확인한 뒤)
  //  후보마다 몸 기준 방향 → 그쪽으로 보낼 수 있는 토스. 일반 토스가 있으면 그중 랜덤, 없으면 어려운 토스 중 랜덤.
  //  그 후보로 칠 수 있는 토스가 하나도 없으면 다음 후보로.
  aim(out, setter, cands, rand = Math.random) {
    const R = this;
    const ball = out.ball, f = out.facing;
    const q = TOSS_QUAD[out.quad];
    let choice = null, cand = null;
    for (const c of cands) {
      const s = c.spot;
      const dirSide = R.sideOf(f, { x: s.x - ball.x, y: s.y - ball.y }, R.TOSS_CONE);
      const need = dirSide === 'left' || dirSide === 'right' ? 'side' : dirSide;
      const pick = (ids, hard) => ids.filter((id) => R.owns(setter, id) && TOSSES[id].dirs.includes(need))
        .map((id) => ({ id, hard, need }));
      const normal = pick(q.normal, false), hard = pick(q.hard, true);
      // 일반 토스가 있으면 그중 언더핸드가 아닌 것 우선 (세터는 손으로 올리는 토스를 써요), 없으면 어려운 토스
      const hands = normal.filter((o) => o.id !== 'under');
      let list = hands.length ? hands : normal.length ? normal : hard;
      // 리베로 규칙: 3m 라인 앞에서 손(오버핸드)으로 토스하면 그 공은 네트 위에서 공격할 수 없어요.
      //  그래서 리베로는 3m 라인 앞에서는 언더핸드(팔)로만 올려요. (3m 라인 뒤에서는 손으로 올려도 돼요)
      if (R.liberoFront(setter, ball)) {
        list = normal.concat(hard).filter((o) => o.id === 'under');
        if (list.length) out.liberoBump = true;
      }
      if (list.length) { choice = list[Math.floor(rand() * list.length)]; cand = c; break; }
    }
    if (!choice) { out.reached = false; out.noToss = true; return out; } // (언더핸드가 있어서 거의 안 생김)
    out.toss = choice.id;
    out.hard = choice.hard;
    out.side = cand.key;
    out.label = cand.label;
    out.need = choice.need;
    out.acc = Math.max(5, R.accuracy(setter, choice.id, { hard: choice.hard, rush: out.rush, stretch: out.stretch }) - (cand.pen || 0));

    // 실패 확률 → 실패면 공이 엉뚱한 곳으로
    out.failChance = R.FAIL_BASE + (choice.hard ? R.FAIL_HARD : 0) + (100 - out.acc) * R.FAIL_PER_ACC;
    out.fail = rand() < out.failChance;
    const spot = cand.spot;
    let err;
    if (out.fail) {
      const ang = rand() * Math.PI * 2, rr = 3 + rand() * 2;
      err = { x: Math.cos(ang) * rr, y: Math.sin(ang) * rr };
    } else {
      const sigma = 0.15 + (100 - out.acc) * 0.025; // 정확도 90 → 0.4m, 50 → 1.4m
      err = { x: gaussian(rand) * sigma * 0.7, y: gaussian(rand) * sigma * 0.7 };
      if (err.y > 0) err.y *= R.NET_SIDE; // 네트 쪽
    }
    out.target = { x: spot.x, y: spot.y };
    out.land = { x: spot.x + err.x, y: Math.min(RULES.NET_Y + 1.5, spot.y + err.y) };
    out.err = dist(out.land, out.target);
    // 토스 시간: 공격 유형이 정한 시간 (없으면 토스 종류 기본). 언더핸드처럼 느린 토스는 조금 더 걸려요
    out.flight = cand.flight ? cand.flight + Math.max(0, TOSSES[choice.id].flight - 1.1) * 0.5 : TOSSES[choice.id].flight;
    return out;
  },
};

if (typeof module !== 'undefined') module.exports = { TOSSES, TOSS_ORDER, TOSS_QUAD, TOSS_RULES };
