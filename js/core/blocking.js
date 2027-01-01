// =====================================================================
//  블록 계산 파일 (12/31 사용자 설계)
//  순서: 토스 읽기 → 진형 자리에서 따라가기 → 막을 코스 앞에 손 놓기 → 뛰는 타이밍 → 공과 만나기(위치 → 높이 → 힘)
//  - 공격마다 보너스 숫자는 없어요. 누가 어디에, 얼마나 높이, 제때 떴는지로만 정해져요.
//  - 움직임을 시간표에 적는 것은 js/core/rally.js moveBlockers, 때리는 쪽은 js/core/hitting.js
//  - 숫자는 모두 임시값이에요.
// =====================================================================
const BLOCK_RULES = {
  // ---------- 움직이기 ----------
  READ: 0.1, READ_PER: 0.025,       // 토스를 보고 움직이기까지(초). 블록 센스 등급 1마다 줄어요
  SETTER: 0.03,                      // 세터의 토스 센스가 블록 센스보다 높으면 등급 차이 1마다 더 늦게 (반대면 더 빨리)
  // ---------- 미끼에 끌리기 (1/1 사용자 결정): 앞에서 뛰는 공격수 때문에 출발이 늦어요 ----------
  //  뛰는 선수의 공격 센스 대 블로커의 블록 센스. 토스가 느리면(SLOW) 다시 보고 따라갈 시간이 있어서 효과가 줄어요
  PULL: {
    NEAR: 2.7,                       // 블로커 앞 이 거리(m) 안에서 뛰는 공격수만
    POWER: { quick: 1, pipe: 0.6, wing: 0.5 }, // 정말 점프하는 미들이 가장 잘 속여요
    WAIT: 0.04, WAIT_PER: 0.012,     // 기본으로 주저하는 시간(초), 센스 차이 등급마다
    STUCK: 0.13, STUCK_PER: 0.05, STUCK_T: 0.28, // 많이 늦을 확률, 그때 늦는 시간
    JUMP: 0.11, JUMP_PER: 0.03,      // 완전히 속아서 같이 뛸 확률 (미들을 보던 가운데 블로커만)
    FAST: 0.8, SLOW: 1.3, SLOW_MUL: 0.4,
  },
  SPEED: 3.8, SPEED_STEP: 0.1, SPEED_AGI: 0.1, // 옆으로 가는 속도(m/초): 스텝과 민첩성
  COMMIT_GO: 0.05, COMMIT_LATE: 0.4, // 커밋: 맡은 공격이면 토스하기 조금 전에 출발, 다른 공격이면 이만큼(초) 늦어요
  GUESS_GO: 0.2, GUESS_LATE: 0.3, GUESS_HIT: 0.38, GUESS_PER: 0.05, // 게스: 맞힐 확률(센스 등급마다 +5%), 맞으면 먼저, 틀리면 늦게
  AUTO: { COMMIT: 0.12, GUESS: 0.08 }, // 자율일 때 가운데 블로커가 커밋, 블로커마다 게스를 고르는 비율. 나머지는 리드
  FOLLOW: 0.5, FOLLOW_SIDE: 0.35, FOLLOW_NEAR: 2.8, FOLLOW_T: 0.45, // 뛰어드는 미들을 따라 토스 전에 옮겨 서는 정도(가운데 · 옆 블로커), 따라가는 거리(m), 토스 몇 초 전부터
  GAP: 0.95,                         // 막을 자리까지 이만큼(m) 넘게 남으면 아예 안 떠요
  GAP_LOW: 0.16,                     // 자리까지 1m 모자랄 때마다 손이 이만큼(m) 낮아요
  PAIR: 0.62,                        // 옆 블로커와의 간격(m)
  PAIR_MIN: 0.55,                    // 손을 옮겨도 이보다 가까이 붙지 않아요 (겹쳐서 같은 코스를 막지 않게)
  // ---------- 붙어 막기 (1/1 사용자: 둘이 같은 코스를 막기) ----------
  //  둘이 막는 폭은 한 명의 약 1.6배로 좁지만(벌리면 약 2배), 손이 겹치는 가운데는 덜 뚫려요
  TIGHT: 0.35, TIGHT_MIN: 0.3,       // 둘의 간격(m), 손을 옮겨도 이보다 가까이 안 붙어요
  TIGHT_AUTO: 0.2, TIGHT_SURE: 0.45, // 자율일 때 붙을 확률: 보통, 막을 코스를 아는 때(지시·계산)
  DOUBLE_W: 0.4,                     // 둘의 손 가운데에서 이만큼(m) 안이면 네 손이 같이 막아요
  DOUBLE_ARMS: 0.25, DOUBLE_STR: 6,  // 네 손일 때 사이로 빠질 확률의 배수, 공의 힘을 버티는 근력에 더하는 값
  // ---------- 막을 코스 ----------
  ANGLE: { line: 4, cross: 28, short: 53 }, // 감독 지시 코스마다 손을 놓는 각도(도)
  MID: { front: 0, left: -28, right: 28 }, // 정면 공격 (1/1 사용자: 크로스는 왼쪽·오른쪽을 정해서 막기). 왼쪽·오른쪽은 네트를 보고 선 블로커 기준
  MID_GUT: 0.65,                     // 정면 공격을 감으로 막을 때 정면에 설 확률. 나머지는 왼쪽·오른쪽 반반
  ANGLE_SEEN: { straight: 5, cross: 27, shortCross: 48 },
  SEEN: 4, CALC: 0.35, CALC_PER: 0.1, // 자율: 같은 공격수를 이만큼 봤으면 자주 온 코스를 계산해서 막을 확률 (나머지는 공격수 정면)
  FRONT: 10,                         // 감으로 막을 때의 각도
  DISOBEY: 0.06, DISOBEY_PER: 0.03,  // 지시를 안 따를 확률 (블록 센스 = 집중력이 낮을수록 커요)
  READ_HIT: 0.14, READ_HIT_PER: 0.05, READ_MOVE: 0.35, // 때리는 순간 코스를 읽을 확률 (센스 차이 등급마다), 읽으면 손을 옮기는 거리(m)
  // ---------- 높이와 타이밍 ----------
  TIP: -0.08,                        // 제자리 점프 타점보다 손끝이 이만큼(m) 낮아요 (두 손을 뻗어서)
  TIME_SD: 0.085, TIME_PER: 0.007,   // 뛰는 타이밍 오차(초)
  TIME_FAST: 4, // 토스가 0.7초보다 빠르면 1초마다 오차가 이 배만큼 더 커져요 (속공은 맞춰 뛰기 어려워요)
  STEP: 0.12, LEARN: 0.1, LEARN_PER: 0.02, // 공격 리듬이 보통과 한 단계 다르면 이만큼(초) 어긋나요. 같은 공격수를 볼 때마다 적응해요
  TIME_LOW: 4.86, LOW_MAX: 0.4,      // 낮아지는 높이 = 4.86 × 초²: 한 단계 0.12초 → 7cm, 두 단계 0.25초 → 30cm
  BAD_HAND: 0.16,                    // 이보다 많이 어긋나면 손 모양도 나빠요
  // ---------- 공과 만나기 ----------
  FRONT_W: 0.3, EDGE_W: 0.5,        // 손 정면, 손 끝까지의 거리(m)
  OVER: 0.1, GRAZE: 0.8,            // 손끝보다 이만큼(m) 넘게 높으면 지나가요. 그 아래는 스칠 확률
  BACK: -0.15,                       // 여기까지는 튕겨요, 더 낮으면 떡블록
  ARMS: 0.1, ARMS_PER: 0.02,         // 팔 사이로 빠질 확률
  BACK_KILL: 0.1, BACK_COVER: 0.1, KILL_PER: 0.04, // 튕긴 공: 바로 떨어짐, 공격 팀이 다시 받음, 나머지는 위로 튀어서 수비가 받음
  STUFF: 0.28, STUFF_BACK: 0.2,      // 떡블록: 그대로 꽂힘, 공격 팀이 커버, 나머지는 위로 튀어요
  PUSH: 7, PUSH_V: 26,               // 공이 이 속도(m/초)보다 세고 블로커 근력이 이보다 약하면 손이 밀려요
  SIDE_OUT: 0.3,                     // 손 끝에 맞은 공이 밖으로 나갈 확률
  WITHDRAW: 0.5, WITHDRAW_PER: 0.1,  // 나가는 공에 손을 뺄 확률
  TOOL: 0.5, TOOL_PER: 0.05, TOOL_EDGE: 0.08, // 쳐내기 성공 확률 (쳐내기 기술 - 블록 기술 등급마다), 바깥쪽 손이면 더
};
const BLOCK_TYPES = { lead: '리드', commit: '커밋', guess: '게스' };
const BLOCK_COURSES = ['line', 'cross', 'short']; // 막을 코스 3개 (1/1 사용자 결정: 5개에서 줄임)
const BLOCK_COURSE_NAME = { line: '직선', cross: '크로스', short: '숏크로스' };
const BLOCK_PAIRS = { auto: '자율', wide: '벌려 막기', tight: '붙어 막기' }; // 두 블로커의 간격
const BLOCK_MID_NAME = { left: '왼쪽 크로스', front: '정면', right: '오른쪽 크로스' }; // 정면 공격 (블로커가 네트를 보고 섰을 때의 왼쪽·오른쪽)
const newBlockPlan = () => ({ shape: 'spread', third: 'high', pair: 'auto', type: {}, course: {}, mid: {} }); // type: 우리 선수 번호마다, course·mid: 상대 공격수 번호마다 (사이드 공격 · 정면 공격). 없으면 자율
const unit01 = (v) => Math.max(0, Math.min(1, v));

const BLOCKING = {
  // 이 손이 (x, 높이 z)로 오는 공을 막을 가능성 (공격수·화면이 어림할 때). b = { x, tip, w 그 자리에 정말 뜰 확률 }
  cover(b, x, z) {
    const B = BLOCK_RULES, o = Math.abs(x - b.x), dh = z - b.tip;
    const wide = o <= B.FRONT_W ? 1 : o >= B.EDGE_W + 0.08 ? 0 : 1 - (o - B.FRONT_W) / (B.EDGE_W + 0.08 - B.FRONT_W);
    return wide * (dh <= 0 ? 0.9 : dh >= B.OVER + 0.05 ? 0 : 0.9 * (1 - dh / (B.OVER + 0.05))) * (b.w ?? 1);
  },
  speed: (p) => BLOCK_RULES.SPEED + tierOf(p.step) * BLOCK_RULES.SPEED_STEP + tierOf(p.agility) * BLOCK_RULES.SPEED_AGI,
  tip: (p) => reachOf(p).standJump / 100 + BLOCK_RULES.TIP,

  // 이 블로커가 어떻게 따라갈지: 감독 지시, 없거나 안 따르면 자율
  typeOf(p, order, { mid, quickOk }, rand) {
    const B = BLOCK_RULES, r = rand();
    if (BLOCK_TYPES[order] && rand() >= this.disobey(p)) return order;
    return mid && quickOk && r < B.AUTO.COMMIT ? 'commit' : r > 1 - B.AUTO.GUESS ? 'guess' : 'lead';
  },
  // 미끼 때문에 늦는 시간. decoys = [{ x, sense 공격 센스 등급, kind }], x = 블로커 자리, flight = 토스 시간
  //  돌려주는 값: { wait 초, big 많이 늦거나 속았는지, jump 같이 떴는지, by 속인 선수 }
  pull(p, x, decoys, flight, mid, rand) {
    const Q = BLOCK_RULES.PULL, s = tierOf(p.blkSense);
    const near = decoys.filter((d) => Math.abs(d.x - x) <= Q.NEAR).map((d) => ({ ...d, k: Q.POWER[d.kind] })).sort((a, b) => b.k - a.k);
    if (!near.length) return { wait: 0 };
    const d = near[0], edge = d.sense - s, slow = Math.max(0, Math.min(1, (flight - Q.FAST) / (Q.SLOW - Q.FAST))), mul = d.k * (1 - (1 - Q.SLOW_MUL) * slow);
    const r = rand(), jump = mid && d.kind === 'quick' && !slow ? Math.max(0.01, Q.JUMP + edge * Q.JUMP_PER) : 0;
    if (r < jump) return { wait: 0, big: true, jump: true, by: d };
    if (r < jump + Math.max(0.02, Q.STUCK + edge * Q.STUCK_PER) * mul) return { wait: Q.STUCK_T, big: true, by: d };
    return { wait: Math.max(0, Q.WAIT + edge * Q.WAIT_PER) * mul * (near.length > 1 ? 1.3 : 1), by: d };
  },
  disobey: (p) => Math.max(0, BLOCK_RULES.DISOBEY - tierOf(p.blkSense) * BLOCK_RULES.DISOBEY_PER),

  // 토스한 뒤 몇 초에 움직이기 시작하는지. mine = 커밋한 블로커가 맡은 공격인지
  goDelay(p, type, mine, tossSense, rand) {
    const B = BLOCK_RULES, s = tierOf(p.blkSense);
    const read = Math.max(0.08, B.READ - s * B.READ_PER + Math.max(-0.08, Math.min(0.12, (tossSense - s) * B.SETTER)));
    if (type === 'commit') return mine ? -B.COMMIT_GO : B.COMMIT_LATE;
    if (type === 'guess') return rand() < B.GUESS_HIT + s * B.GUESS_PER ? -B.GUESS_GO : B.GUESS_LATE;
    return read;
  },

  // 먼저 막는 블로커가 손을 놓을 각도. order = 감독이 정한 코스, seen = 이 공격수가 지금까지 때린 것 { n, straight, cross, shortCross }
  angle(p, order, seen, wing, rand) {
    const B = BLOCK_RULES;
    if (!wing) { // 정면 공격: 정면 · 왼쪽 크로스 · 오른쪽 크로스. seen.mid = { n, front, left, right }
      const M = seen && seen.mid, pick = (id, how) => ({ a: B.MID[id], how, mid: id });
      if (B.MID[order] != null && rand() >= this.disobey(p)) return pick(order, '지시');
      if (M && M.n >= B.SEEN && rand() < B.CALC + tierOf(p.blkSense) * B.CALC_PER) return pick(Object.keys(B.MID).sort((x, y) => (M[y] || 0) - (M[x] || 0))[0], '계산');
      const r = rand();
      return pick(r < B.MID_GUT ? 'front' : r < (1 + B.MID_GUT) / 2 ? 'left' : 'right', '감');
    }
    if (B.ANGLE[order] != null && rand() >= this.disobey(p)) return { a: B.ANGLE[order], how: '지시' };
    if (seen && seen.n >= B.SEEN && rand() < B.CALC + tierOf(p.blkSense) * B.CALC_PER) {
      const id = Object.keys(B.ANGLE_SEEN).sort((x, y) => (seen[y] || 0) - (seen[x] || 0))[0];
      return { a: B.ANGLE_SEEN[id], how: '계산' };
    }
    return { a: B.FRONT, how: '감' };
  },

  // 두 블로커가 같은 코스에 붙을지. order = 감독 지시, how = angle 의 how
  tight(p, order, how, rand) {
    const B = BLOCK_RULES, r = rand();
    if ((order === 'wide' || order === 'tight') && rand() >= this.disobey(p)) return order === 'tight';
    return r < (how === '감' ? B.TIGHT_AUTO : B.TIGHT_SURE);
  },

  // 뛰는 타이밍이 어긋난 시간(초). ease = 예측이 맞으면 작게, 틀리면 크게 (배율)
  timing(p, hitter, seen, ease, flight, rand) {
    ease *= 1 + Math.max(0, 0.7 - flight) * BLOCK_RULES.TIME_FAST;
    const B = BLOCK_RULES, s = tierOf(p.blkSense);
    const learn = Math.exp(-((seen && seen.n) || 0) * Math.max(0.03, B.LEARN + s * B.LEARN_PER));
    return ((rhythmOf(hitter) - 1) * B.STEP * learn + gaussian(rand) * Math.max(0.03, B.TIME_SD - tierOf(p.block) * B.TIME_PER)) * ease;
  },

  // 공이 블록과 만나면 어떻게 되는지
  //  a = 공격 (js/core/hitting.js swing), list = [{ i, p, x, tip, dt, tight 옆 사람과 붙어 막는 중 }] (공격 팀 기준 좌표)
  //  돌려주는 값: null(안 닿음) 또는 { k: 'stuff' 꽂힘 · 'back' 공격 팀 쪽으로 튕김 · 'up' 위로 · 'far' 뒤로 멀리 · 'out' 터치아웃, i, note }
  touch(hitter, a, list, rand) {
    const B = BLOCK_RULES, hitSense = tierOf(hitter.atkSense);
    if (!list.length) return null;
    // 때리는 순간 코스를 읽으면 손을 그쪽으로. 공에 가까운 블로커부터, 옆 블로커와 손이 겹치지 않는 데까지만 (1/1 사용자: 서로 다른 코스를 막게)
    for (const b of list.slice().sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))) {
      if (rand() >= unit01(B.READ_HIT + (tierOf(b.p.blkSense) - hitSense) * B.READ_HIT_PER)) continue;
      const m = a.x - b.x, dir = Math.sign(m);
      const room = Math.min(...list.filter((q) => q !== b && (q.x - b.x) * dir > 0).map((q) => Math.abs(q.x - b.x) - (b.tight && q.tight ? B.TIGHT_MIN : B.PAIR_MIN)));
      b.x += dir * Math.max(0, Math.min(Math.abs(m), B.READ_MOVE, room));
    }
    // 붙어 막는 둘의 손이 모두 닿는 자리면 더 높은 손이 막고, 다른 한 명이 도와요 (help)
    const near = list.reduce((m, q) => (Math.abs(q.x - a.x) < Math.abs(m.x - a.x) ? q : m));
    const both = near.tight ? list.filter((q) => q.tight && Math.abs(q.x - a.x) <= B.DOUBLE_W && a.z - q.tip <= B.OVER).sort((p, q) => q.tip - p.tip) : [];
    const help = both.length > 1 ? both[1] : null, b = help ? both[0] : near, o = Math.abs(b.x - a.x), dh = a.z - b.tip, skill = tierOf(b.p.block);
    const res = (k, note) => ({ k, i: b.i, note: `${note} (공이 손끝보다 ${dh >= 0 ? `${Math.round(dh * 100)}cm 높음` : `${Math.round(-dh * 100)}cm 낮음`})` });
    if (a.id === 'tool') {
      if (o > B.EDGE_W + 0.15) return null;
      const edge = list.length === 1 || Math.abs(b.x - RULES.COURT_W / 2) >= Math.max(...list.map((q) => Math.abs(q.x - RULES.COURT_W / 2))) - 1e-6;
      if (rand() < unit01(B.TOOL + (tierOf(ATK_SKILL.course(hitter, 'tool')) - skill) * B.TOOL_PER + (edge ? B.TOOL_EDGE : 0) + (Math.abs(b.dt) > B.BAD_HAND ? 0.1 : 0))) return res('out', '쳐내기 성공');
      return rand() < HIT_RULES.TOOL_OUT ? { k: 'miss', i: b.i, note: '손에 안 맞음' } : res('stuff', '쳐내기를 읽고 막음');
    }
    if (SOFT_ATTACKS.includes(a.id) || o > B.EDGE_W || dh > B.OVER) return null;
    if (!a.in && rand() < unit01(B.WITHDRAW + tierOf(b.p.blkSense) * B.WITHDRAW_PER)) return { k: 'none', i: b.i, note: '나가는 공이라 손을 뺌' };
    if (o > B.FRONT_W && !help) return rand() < B.SIDE_OUT ? res('out', '손 끝에 맞고 옆으로') : res(rand() < 0.5 ? 'far' : 'up', '손 끝에 맞음');
    if (rand() < Math.max(0.01, B.ARMS - skill * B.ARMS_PER) * (help ? B.DOUBLE_ARMS : 1)) return { k: 'none', i: b.i, note: '팔 사이로 빠짐' };
    if (dh > 0) return rand() < B.GRAZE ? res(rand() < 0.5 ? 'far' : 'up', '손끝에 스침') : null;
    if (a.speed - B.PUSH_V > b.p.str - B.PUSH + (help ? B.DOUBLE_STR : 0) && rand() < 0.5) return res('far', '공이 세서 손이 밀림');
    if (Math.abs(b.dt) > B.BAD_HAND && !(help && Math.abs(help.dt) <= B.BAD_HAND) && rand() < 0.5) return res('up', '늦어서 손 모양이 나쁨');
    const r = rand(), d = skill * B.KILL_PER;
    if (dh < B.BACK) return r < B.STUFF + d ? res('stuff', '떡블록') : r < B.STUFF + d + B.STUFF_BACK ? res('back', '떡블록') : res('up', '정면으로 막음');
    return r < B.BACK_KILL + d ? res('stuff', '손에 맞고 떨어짐') : r < B.BACK_KILL + d + B.BACK_COVER ? res('back', '손에 맞고 튕김') : res('up', '손에 맞고 위로');
  },
};

if (typeof module !== 'undefined') module.exports = { BLOCK_RULES, BLOCKING, newBlockPlan, BLOCK_PAIRS, BLOCK_COURSES, BLOCK_COURSE_NAME, BLOCK_MID_NAME };
