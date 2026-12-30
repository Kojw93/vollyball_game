// =====================================================================
//  토스 파일 (CPU 세터)
//  - 토스 스킬 트리, 몸 방향(정면·좌측면·우측면·후면)에 따른 토스 제한
//  - 리시브가 끝나면 세터가 공 쪽으로 가서, 고른 공격(js/core/attacks.js PLAYS)의 자리로 토스를 올려요.
//  - 12/30 사용자 설계로 새로 만들었어요. 토스 하나의 결과는 세 가지로 정해져요:
//      방향 = 목표 방향에서 좌우로 벗어난 각도 (부채꼴, 종 모양 확률). 멀수록 저절로 더 많이 빗나가요
//      높이 = 공격수의 타점보다 얼마나 높거나 낮은지 → 할 수 있는 공격이 달라져요
//      거리 = 근력으로 안정적으로 보낼 수 있는 거리. 넘으면 정확도가 떨어져요
//    공이 짧거나 길게 가는 오차는 따로 없어요 (사용자 결정: 높이 오차로 충분)
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
//
//  토스 스킬 트리
//    언더핸드 토스 ─┬→ 프론트 토스 → 점프 프론트 토스 ┐
//                  └→ 백토스     → 점프 백토스     ┴→ 원핸드 토스
//    세터 덤프 = 2단 공격 : 토스하는 척하면서 두 번째 터치에 넘기는 공격 (아래 TOSS_RULES.DUMP)
//  모든 선수는 처음부터 언더핸드 토스를 가지고 있어요. 언더핸드로는 높은 공만 올려요.
//  토스 능력치는 토스마다 레벨(1~20) 하나예요. 레벨이 방향·높이·miss 를 모두 정해요 (12/30 사용자 결정: 전체 '토스' 능력치는 뺐어요)
//  지금은 레벨업이 없어요. 처음 레벨은 아래 startTosses
// =====================================================================

// dirs = 그 토스로 공을 보낼 수 있는 방향 (몸 기준): front 앞, back 뒤
// acc = 기본 정확도(0~100), accPerLv = 레벨 1마다 더해지는 정확도, flight = 토스가 날아가는 시간(초)
// range = 근력이 보통(등급 0)인 선수가 안정적으로 보낼 수 있는 거리(m). 언더 > 프론트 > 백 > 점프 프론트 > 점프 백 > 원핸드 (사용자 결정)
const TOSSES = {
  under:     { name: '언더핸드 토스',   prereq: [],                      dirs: ['front', 'back'], acc: 48, accPerLv: 1.9, flight: 1.3, range: 9 },
  front:     { name: '프론트 토스',     prereq: ['under'],               dirs: ['front'],         acc: 74, accPerLv: 1.9, flight: 1.1, range: 6.5 },
  back:      { name: '백토스',          prereq: ['under'],               dirs: ['back'],          acc: 69, accPerLv: 1.9, flight: 1.1, range: 5.7 },
  jumpFront: { name: '점프 프론트 토스', prereq: ['front'],               dirs: ['front'],         acc: 67, accPerLv: 1.9, flight: 0.85, range: 5.2, jump: true },
  jumpBack:  { name: '점프 백토스',      prereq: ['back'],                dirs: ['back'],          acc: 64, accPerLv: 1.9, flight: 0.85, range: 4.5, jump: true },
  oneHand:   { name: '원핸드 토스',      prereq: ['jumpFront', 'jumpBack'], dirs: ['front', 'back'], acc: 57, accPerLv: 1.9, flight: 1.0, range: 3.5 },
  dump:      { name: '2단 공격(세터 덤프)', prereq: [], dirs: [], acc: 0, accPerLv: 0, flight: 0, attack: true }, // 토스가 아니라 공격 (TOSS_RULES.DUMP)
};
const TOSS_ORDER = ['under', 'front', 'jumpFront', 'back', 'jumpBack', 'oneHand', 'dump'];

// 몸 방향별로 칠 수 있는 토스. normal = 일반 토스, hard = 어려운 토스
const TOSS_QUAD = {
  front: { label: '정면',   normal: ['under', 'front', 'jumpFront', 'back', 'jumpBack'], hard: ['oneHand'] }, // 백토스 허용 (12/13 사용자 결정)
  left:  { label: '좌측면', normal: [],                            hard: ['under', 'oneHand'] },
  right: { label: '우측면', normal: [],                            hard: ['under', 'oneHand'] },
  back:  { label: '후면',   normal: ['back', 'jumpBack'],            hard: ['oneHand', 'under'] },
};

const TOSS_RULES = {
  REACTION: 0.25,    // 리시브를 보고 세터가 움직이기 시작하기까지(초)
  SETTLE: 0.3,       // 공보다 이만큼 먼저 도착하면 "여유 있게 공 밑으로 들어감" → 몸을 오른쪽으로 돌림
  UNDER: 0.3,        // 공과 이 거리(m) 안이면 공이 머리 위(정면)에 있는 것으로 봄
  REACH: 1.2,        // 공과 이 거리(m)보다 멀면 세터가 공에 못 닿음
  TOP: 90, TOP_MUL: 0.4, // 정확도 90 위로는 레벨이 올라도 40%만 더해져요 (100을 넘지 않게)
  HARD_PENALTY: 20,  // 어려운 토스는 정확도 -20
  RUSH_PENALTY: 8,   // 여유 없이 겨우 도착하면 정확도 -8
  STRETCH_PER_M: 12, // 공이 몸에서 1m 떨어질 때마다 정확도 -12
  FAIL_BASE: 0.005,  // 부채꼴 밖으로 크게 빗나갈(miss) 기본 확률. 아주 드물어요
  FAIL_HARD: 0.05,   // 어려운 토스면 +5%
  FAIL_PER_ACC: 0.0005, // 정확도 100에서 1 모자랄 때마다 +0.05%
  FAIL_ANGLE: [25, 60], // miss 면 이만큼(도) 빗나가요
  // 방향 오차(도, 표준편차): 정확도 100 → BASE, 1 모자랄 때마다 PER 씩 커져요. MAX 배보다 크게는 안 벗어나요 (그건 miss)
  ANGLE: { BASE: 1.2, PER: 0.25, MAX: 2.5 },
  // 거리: 근력 등급 1마다 안정적인 거리가 STR(m) 늘어요. 넘으면 1m마다 정확도 -PEN
  RANGE: { STR: 0.6, PEN: 7 },
  // 점프 토스: 공을 높은 곳에서 만져서 더 빨리 가고, 상대 가운데 블로커가 늦게 움직여요 (세터가 때릴지도 몰라서)
  JUMP: { FLIGHT: 0.9, LATE: 0.06, FAST: 1.0 }, // FAST = 뒷줄 세터는 이보다(초) 빠른 공격에만 점프 토스
  NET_SIDE: 0.5,     // 세터는 네트를 넘기지 않으려고 안쪽으로 올려요 → 네트 쪽으로 빗나가는 거리는 이만큼(배)
  CONTACT_H: 2.4,    // 세터가 공을 만지는 높이(m)
  SET_H: 3.0,        // 공격수 자리에 도착할 때 공 높이(m)
  // 토스 방향을 앞·뒤로 보는 범위(도). 90 = 모든 토스가 앞토스 아니면 백토스예요 (12/30 사용자 결정으로 사이드 토스를 뺐어요)
  TOSS_CONE: 90,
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
  owns(p, id) { return id === 'under' || !!(p.setter || p.pos === 'S') || !!(p.tossLv && p.tossLv[id]); },
  level(p, id) { return (p.tossLv && p.tossLv[id]) || 1; },
  // 지금 체력으로 낼 수 있는 레벨 (지치면 떨어져요)
  levelNow(p, id) {
    const tired = typeof fatigueMul === 'function' && p.stamina != null ? fatigueMul(p) : 1;
    return (this.level(p, id) + 1.5) * tired - 1.5;
  },
  // 토스 평균 레벨 (자주 쓰는 토스일수록 크게). 팀 전력·기본 선발·표에서 선수끼리 비교할 때 써요
  avgLevel(p) {
    if (p.pos !== 'S' && !p.setter) return this.level(p, 'under');
    return Object.entries(TOSS_START.USE).reduce((s, [id, w]) => s + this.level(p, id) * w, 0);
  },

  // ---------- 높은 공 ----------
  //  리시브가 흔들렸거나 세터가 아닌 선수가 올릴 때(2단 연결), 그리고 언더핸드로 올릴 때. 멀리서 올리면 방향 오차와 거리 때문에 저절로 어려워요
  HIGH: { FLIGHT: 1.9 }, // 날아가는 시간(초). 보통 오픈 토스는 1.3초

  // ---------- 공 높이 (공격수의 타점 기준, m) ----------
  HEIGHT: {
    AIM: -0.06,           // 타점보다 조금 낮게 올려요
    FAST: -0.03,          // 가장 빠른 공격(속공)은 이만큼 더 낮게 (빠를수록 조금씩)
    SD: 0.05, PER: 0.0032, // 높이 오차(표준편차): 정확도 100 → SD, 1 모자랄 때마다 PER 씩 커져요
    TEMPO: [1.6, 0.7, 0.5, 1.3], // 빠른 공격일수록 어려워요: 배율 = 첫 숫자 - 토스 시간 × 둘째 숫자 (셋째~넷째 사이)
    DIST: 0.04,           // 토스 거리 1m마다 오차 +4%
    SYNC: [0.8, 1, 1.35],  // 리듬 차이가 0 · 1 · 2단계일 때 오차 배율 (호흡)
    SOFT: 0.14,           // 타점보다 이만큼 넘게 높으면 강하게 못 때려요 (연타·팁만)
    OVER: 0.32,           // 이만큼 넘게 높으면 아예 못 때리고 공이 그대로 날아가요
    LOW: -0.24,           // 이보다 낮으면 네트에 걸리기 쉽고, 네트 가까운 코트로는 못 때려요
  },
  HEIGHT_LABEL: { over: '너무 높음', soft: '조금 높음', ok: '알맞음', low: '낮음' },
  // 토스 st 가 공격수 hitter 의 타점보다 얼마나 높은지 정해서 st.dz(m)와 st.tall('over'|'soft'|'ok'|'low')에 적어요
  setHeight(st, tosser, hitter, rand = Math.random) {
    const H = this.HEIGHT, [a, b, lo, hi] = H.TEMPO, fast = Math.max(0, Math.min(1, (1.3 - st.flight) / 0.85));
    st.sync = Math.abs(rhythmOf(tosser) - rhythmOf(hitter));
    const sd = (H.SD + (100 - st.acc) * H.PER) * Math.max(lo, Math.min(hi, a - st.flight * b)) * (1 + st.dist * H.DIST) * H.SYNC[st.sync];
    st.dz = H.AIM + H.FAST * fast + gaussian(rand) * sd;
    st.tall = st.dz > H.OVER ? 'over' : st.dz > H.SOFT ? 'soft' : st.dz < H.LOW ? 'low' : 'ok';
    return st;
  },

  // ---------- 2단 공격 (세터 덤프) ----------
  //  앞줄 세터만 해요. 뒷줄 세터는 규칙 때문에 네트 앞에서 네트보다 높은 공을 공격할 수 없어요
  DUMP: {
    GRADES: ['#', '+'],  // 리시브·디그가 이만큼 좋아야 노려요
    NET: 2.2,            // 공이 네트에서 이 거리(m) 안일 때만
    TRY: 0.07, TRY_LV: 0.01, // 할 확률: 기본 7%, 토스 평균 레벨이 1보다 1 높을 때마다 +1%
    FOOL: 0.3,           // 상대가 속을 확률: 기본 (점프 토스를 못 하는 세터)
    FOOL_JUMP: 0.2,      //   점프 토스를 할 수 있으면 +20% (12/26 사용자 결정)
    FOOL_LV: 0.012,      //   점프 토스 레벨이 1보다 1 높을 때마다 +1.2%
    BLOCK_ADD: 0.25,     // 안 속으면 블로커가 기다리고 있어서 블록에 맞을 확률이 이만큼 더 높아요
    // 노리는 곳 후보 [때리는 방법, x, y] (공격하는 팀 기준, 상대 코트는 y 9~18). 수비가 가장 먼 빈 곳으로 넘겨요
    SPOTS: [['tip', 2.0, 10.6], ['tip', 4.5, 11.0], ['tip', 7.0, 10.6], ['roll', 1.6, 15.5], ['roll', 4.5, 14.8], ['roll', 7.4, 15.5]],
    LATE: 0.35,          // 속은 팀은 이만큼(초) 늦게 움직여요
  },
  dumpTry(p) { return this.DUMP.TRY + (this.avgLevel(p) - 1) * this.DUMP.TRY_LV; },
  dumpFool(p) {
    const D = this.DUMP;
    const lv = Math.max(...['jumpFront', 'jumpBack'].map((id) => (this.owns(p, id) ? this.level(p, id) : 0)));
    const c = D.FOOL + (lv ? D.FOOL_JUMP + (lv - 1) * D.FOOL_LV : 0);
    return Math.max(0.1, Math.min(0.9, c));
  },

  // 이 토스의 정확도 (0~100)
  accuracy(p, id, { hard, rush, stretch }) {
    const t = TOSSES[id];
    let a = t.acc + (this.levelNow(p, id) - 1) * t.accPerLv;
    if (a > this.TOP) a = this.TOP + (a - this.TOP) * this.TOP_MUL; // 아주 좋은 세터도 끝까지 조금씩 좋아지게
    if (hard) a -= this.HARD_PENALTY;
    if (rush) a -= this.RUSH_PENALTY;
    a -= stretch * this.STRETCH_PER_M;
    return Math.max(5, Math.min(98, Math.round(a)));
  },

  grade(err) { return this.GRADES.find((g) => err <= g.max); },

  // 세터 토스 전체 계획
  //  setter: 세터 능력치, start: 세터가 출발하는 곳, ball: 리시브된 공이 오는 곳,
  //  T: 리시브 후 공이 세터 쪽에 오기까지 걸리는 시간(초)
  //  공에 닿는지만 계산해요. 어떤 토스를 어디로 올릴지는 공격을 고른 뒤 aim 으로 정해요
  plan(setter, start, ball, T, late = 0) { // late = 누워 있다가 일어나기까지 걸리는 시간(초)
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
    return out;
  },

  // 리베로가 3m 라인 앞(팀 기준 y > 6)에서 토스하는지
  liberoFront(p, ball) { return typeof isLibero === 'function' && isLibero(p) && ball.y > (typeof PLAY_RULES !== 'undefined' ? PLAY_RULES.BACK_LINE : 6); },

  // 안정적으로 보낼 수 있는 거리(m)
  range(p, id) { return Math.max(2, TOSSES[id].range + tierOf(p.str) * this.RANGE.STR); },

  // 할 수 있는 토스(ids) 중에서 고르기 (12/30 사용자 결정)
  //  높은 공 = 서서. 나머지는 세터가 공격할 수 있을 때(앞줄)는 점프 토스, 뒷줄이면 빠른 공격일 때만 점프 토스. 급하면 서서
  //  손으로 제대로 올릴 수 없는 자리면: 높은 공·오픈은 언더핸드로 높게, 빠른 공격은 원핸드로. (선수의 판단·성향·감독 지시에 따라 달라지는 건 나중에)
  //  점프 토스로 안정적으로 못 보낼 만큼 멀면 서서 올려요
  choose(p, ids, { high, front, relaxed, flight, dist }) {
    const jump = !high && relaxed && (front || flight < this.JUMP.FAST) && ids.some((id) => TOSSES[id].jump && this.range(p, id) >= dist);
    const score = (id) => (id === 'under' ? (high || flight >= this.JUMP.FAST ? 2 : 4) : id === 'oneHand' ? 3 : !!TOSSES[id].jump === jump ? 0 : 1);
    return ids.slice().sort((a, b) => score(a) - score(b))[0];
  },

  // 정해진 곳으로 토스 (plan 으로 공에 닿는 걸 확인한 뒤)
  //  cand = { key, spot 토스 자리, label, flight 공격이 정한 토스 시간, pen 정확도에서 빼는 값 }, o = { high 높은 공인지, front 토스하는 선수가 앞줄인지 }
  aim(out, setter, cand, o = {}, rand = Math.random) {
    const R = this;
    const ball = out.ball, f = out.facing, spot = cand.spot;
    const q = TOSS_QUAD[out.quad];
    const v = { x: spot.x - ball.x, y: spot.y - ball.y };
    const need = R.sideOf(f, v, R.TOSS_CONE) === 'back' ? 'back' : 'front';
    const can = (ids) => ids.filter((id) => R.owns(setter, id) && TOSSES[id].dirs.includes(need));
    const normal = can(q.normal), hard = can(q.hard);
    // 손으로 올리는 일반 토스가 있으면 그중에서, 없으면 어려운 토스까지
    let list = normal.some((id) => id !== 'under') ? normal : normal.concat(hard);
    // 리베로 규칙: 3m 라인 앞에서 손(오버핸드)으로 토스하면 그 공은 네트 위에서 공격할 수 없어요.
    //  그래서 리베로는 3m 라인 앞에서는 언더핸드(팔)로만 올려요. (3m 라인 뒤에서는 손으로 올려도 돼요)
    if (R.liberoFront(setter, ball)) { list = ['under']; out.liberoBump = true; }
    if (!list.length) { out.reached = false; out.noToss = true; return out; } // (언더핸드가 있어서 거의 안 생김)
    const id = R.choose(setter, list, { high: o.high, front: o.front, relaxed: out.relaxed, flight: cand.flight, dist: Math.hypot(v.x, v.y) });
    out.toss = id;
    out.hard = !normal.includes(id);
    out.high = !!o.high || id === 'under'; // 언더핸드는 높은 공만 (12/30 사용자 결정)
    out.jump = !!TOSSES[id].jump;
    out.side = cand.key;
    out.label = cand.label;
    out.need = need;
    out.dist = Math.hypot(v.x, v.y);
    out.far = Math.max(0, out.dist - R.range(setter, id)); // 안정적인 거리를 넘은 만큼 (m)
    out.acc = Math.max(5, R.accuracy(setter, id, { hard: out.hard, rush: out.rush, stretch: out.stretch }) - (out.high ? 0 : cand.pen || 0) - out.far * R.RANGE.PEN);

    // 방향: 목표에서 좌우로 벗어난 각도. miss 면 부채꼴 밖으로 크게 빗나가요
    out.failChance = R.FAIL_BASE + (out.hard ? R.FAIL_HARD : 0) + (100 - out.acc) * R.FAIL_PER_ACC;
    out.fail = rand() < out.failChance;
    const A = R.ANGLE, sd = A.BASE + (100 - out.acc) * A.PER, [m0, m1] = R.FAIL_ANGLE;
    out.angle = out.fail ? (rand() < 0.5 ? -1 : 1) * (m0 + rand() * (m1 - m0)) : Math.max(-A.MAX, Math.min(A.MAX, gaussian(rand))) * sd;
    const c = Math.cos(out.angle * Math.PI / 180), n = Math.sin(out.angle * Math.PI / 180);
    const err = { x: ball.x + v.x * c - v.y * n - spot.x, y: ball.y + v.x * n + v.y * c - spot.y };
    if (err.y > 0) err.y *= R.NET_SIDE; // 네트 쪽
    out.target = { x: spot.x, y: spot.y };
    out.land = { x: spot.x + err.x, y: Math.min(RULES.NET_Y + 1.5, spot.y + err.y) };
    out.err = dist(out.land, out.target);
    // 토스 시간: 공격 유형이 정한 시간. 점프 토스는 더 빨라요
    out.flight = out.high ? R.HIGH.FLIGHT : cand.flight * (out.jump ? R.JUMP.FLIGHT : 1);
    return out;
  },
};

// ---------- 처음 토스 레벨 (임시) ----------
//  실제 기록에는 토스 종류별 숫자가 없어요. 기록에서 나온 토스 점수(p.toss, 1~20)를 평균 레벨로 하고,
//  쉬운 토스는 높게(TILT) + 선수마다 잘하는 토스가 조금씩 다르게(VARY) 나눠요. 같은 선수는 늘 같은 값이 나와요
//  p.toss 는 이때만 쓰고 경기 계산에는 안 써요
const TOSS_START = {
  TILT: { under: 1, front: 1, back: 0, jumpFront: -2, jumpBack: -2.5, oneHand: -3 },
  USE: { under: 0.1, front: 0.45, back: 0.2, jumpFront: 0.2, jumpBack: 0.05 }, // 경기에서 쓰는 비율 (합 1)
  VARY: 2.5,
};
function startTosses(p) {
  const S = TOSS_START, mid = p.toss;
  if (p.pos !== 'S') return { under: toAbility(mid) };
  const rand = textRandom('toss' + p.name), ids = Object.keys(S.TILT);
  const d = Object.fromEntries(ids.map((id) => [id, (rand() + rand() - 1) * S.VARY]));
  const m = Object.entries(S.USE).reduce((s, [id, w]) => s + d[id] * w, 0); // 평균은 그대로 두려고 빼요
  return Object.fromEntries(ids.map((id) => [id, toAbility(mid + S.TILT[id] + d[id] - m)]));
}
// 토스 능력치 하나와 정해진 레벨(tosses)이던 때의 저장 (12/30)
function fillTosses(list) { for (const p of list) if (!p.tossLv) { p.tossLv = startTosses(p); delete p.tosses; } }

// ---------- 리듬 (12/30 사용자 결정) ----------
//  선수마다 좋아하는 박자: 0 느림, 1 보통, 2 빠름. 세터는 토스 리듬, 공격수는 공격 리듬으로 봐요.
//  둘이 같으면 호흡이 좋아서 공 높이가 더 잘 맞고, 두 단계 다르면 잘 안 맞아요 (TOSS_RULES.HEIGHT.SYNC)
//  실제 자료가 없어서 이름으로 정한 임시값이에요. 같은 선수는 늘 같아요. p.rhythm 이 있으면 그 값
const RHYTHM_LABEL = ['느림', '보통', '빠름'];
const RHYTHM_SHARE = [0.2, 0.6]; // [느림, 보통] 비율, 나머지 20% 는 빠름 (12/30 사용자 결정)
const rhythmCache = new Map();
function rhythmOf(p) {
  if (p.rhythm != null) return p.rhythm;
  const k = p.pos + p.name;
  if (!rhythmCache.has(k)) {
    const [slow, mid] = RHYTHM_SHARE, r = textRandom('rhythm' + k)();
    rhythmCache.set(k, r < slow ? 0 : r < slow + mid ? 1 : 2);
  }
  return rhythmCache.get(k);
}

if (typeof module !== 'undefined') module.exports = { TOSSES, TOSS_ORDER, TOSS_QUAD, TOSS_RULES, startTosses, fillTosses, rhythmOf, RHYTHM_LABEL };
