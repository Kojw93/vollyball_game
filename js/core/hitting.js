// =====================================================================
//  공격 계산 파일 (1/1 사용자 손글씨 설계)
//  순서: 토스가 온 자리로 뛰기(위치·높이) → 칠 수 있는 각도와 길이 → 코스 고르기(센스 대결) → 세기 → 정확도
//  - 막는 쪽은 js/core/blocking.js, 전체 흐름은 js/core/rally.js 가 해요.
//  - 각도: 0 = 네트를 똑바로 넘는 직선, + = 크로스 쪽 (가운데 공격은 + 와 - 가 양쪽 크로스). 단위는 도
//  - 좌표는 공격하는 팀 기준 (y 9 네트, 상대 코트 y 9~18). 숫자는 모두 임시값이에요.
// =====================================================================
const HIT_RULES = {
  // ---------- 1. 위치 ----------
  //  공이 몸에서 얼마나 벗어났는지: u = 좌우(-1 짧은 토스 · 0 알맞음 · +1 긴 토스), v = 앞뒤(0 앞 · 1 몸쪽 · 2 머리 뒤)
  ADJUST: 0.9, ADJUST_FROM: 0.25, ADJUST_MAX: 1.3, // 빗나간 토스를 따라가는 거리(m) = (토스 시간 - FROM) × ADJUST. 빠른 공격은 따라갈 시간이 없어요
  SENSE_MISS: 0.2, SENSE_PER: 0.025,               // 자리를 잘못 읽는 정도(m). 공격 센스 등급 1마다 줄어요
  SIDE_M: 0.6, DEPTH_M: 0.5,                       // 이만큼(m) 벗어나면 표의 한 칸
  RUN_MIN: 0.8,                                    // 이만큼(m)은 달려와야 러닝 점프, 아니면 제자리 점프
  // 칠 수 있는 각도 표: 줄 = 앞·몸쪽·뒤, 칸 = 짧은·알맞은·긴 토스. [강타 처음, 끝, 강타가 떨어질 수 있는 가장 가까운 거리(m), 힘 빼고 처음, 끝]. null = 강타 못 함
  //  A = 공이 치는 어깨 쪽에서 오는 자리 (오른손 레프트 · 왼손 라이트), B = 머리를 넘어오는 자리 (왼손 레프트 · 오른손 라이트), M = 가운데
  ANGLES: {
    A: [[[25, 58, 4.5, 12, 70], [-3, 55, 4.5, -3, 68], [-3, 10, 4.5, -3, 28]], [[32, 48, 7, 18, 60], [3, 40, 7, -3, 55], [null, null, 9, -3, 20]], [[null, null, 9, 28, 50], [null, null, 9, 5, 38], [null, null, 9, -3, 12]]],
    B: [[[22, 45, 4.5, 10, 60], [-3, 45, 4.5, -3, 60], [-3, 15, 4.5, -3, 38]], [[null, null, 9, 22, 50], [-3, 32, 7, -3, 48], [-3, 8, 7, -3, 28]], [[null, null, 9, 25, 42], [null, null, 9, 0, 32], [null, null, 9, -3, 18]]],
    M: [[[-10, 45, 4.5, -30, 55], [-45, 45, 4.5, -55, 55], [-45, 10, 4.5, -55, 30]], [[5, 35, 7, -15, 50], [-30, 30, 7, -45, 45], [-35, -5, 7, -50, 15]], [[null, null, 9, 5, 40], [null, null, 9, -25, 25], [null, null, 9, -40, -5]]],
  },
  STRONG_MIN: 5,        // 강타할 수 있는 각도가 이보다 좁으면 강타를 못 해요 (도)
  SHORT: 45, LINE: 15,  // 코스 이름: 15도까지 스트레이트, 45도까지 크로스, 그보다 크면 숏크로스

  // ---------- 2. 높이 ----------
  BALL_UNDER: 0.03,     // 손끝보다 이만큼(m) 아래에서 공을 쳐요
  NET_TOP: 2.24, NET_CLEAR: 0.16, // 공 가운데가 네트 위로 이만큼(m)은 떠야 해요 (공 반지름 + 여유)
  DROP: 19,             // 강타는 회전이 걸려서 중력보다 빨리 떨어져요 (m/초²)
  SLOW: 13,             // 네트를 넘기느라 공 속도가 이보다 느려지면 강타가 아니에요 (m/초)

  // ---------- 4. 세기 ----------
  SPEED: 22, SPEED_POWER: 0.8, SPEED_KIND: 0.7, // 강타 속도(m/초) = 22 + 파워 등급 × 0.8 + 종류 숙련도 등급 × 0.7
  SPEED_U: 0.05, SPEED_V: 0.12, SPEED_STAND: 0.08, SPEED_BACK: 0.07, // 좌우로 벗어남, 뒤로 벗어남, 제자리 점프, 후위 공격이면 줄어드는 비율
  POWER_PER: 5,         // 수비가 느끼는 세기: 속도 1m/초마다
  SHOT_MUL: { shortCross: 0.88 }, // 숏크로스는 손목으로 꺾어 쳐서 조금 느려요
  TIP: 6.5, ROLL: 8.5,  // 팁 · 연타 속도

  // ---------- 5. 정확도 ----------
  R: { straight: 1.0, cross: 1.15, shortCross: 0.95, tip: 0.8, roll: 1.2, tool: 0.5 }, R_PER: 0.06, // 목표 원(m). 코스 기술 등급 1마다 6%씩 작게
  HIT: 0.72, HIT_PER: 0.035,                     // 원 안에 떨어질 확률 + 코스 기술 등급 1마다
  HIT_U: 0.05, HIT_V: 0.07, HIT_EDGE: 0.06, HIT_FORCE: 0.25, // 벗어난 공, 칠 수 있는 각도의 끝, 무리한 공격이면 줄어요
  WIDE: 2.0,                                    // 빗나가면 원보다 이만큼(m) 더 넓은 원 안 아무 곳
  TOOL_OUT: 0.3,                                 // 쳐내기가 실패했을 때 손에 안 맞고 나갈 확률 (나머지는 막혀요)

  // ---------- 3. 코스 고르기 ----------
  PREF: [0.16, 0.05, -0.06],     // 좋아하는 순서 1·2·3위 코스에 더하는 점수
  ORDER: 0.3,                    // 감독이 시킨 코스에 더하는 점수
  DISOBEY: 0.06, DISOBEY_PER: 0.03, // 지시를 안 따를 확률. 공격 센스(집중력)가 낮을수록 커져요
  SEE_BLOCK: 0.4, SEE_DIG: 0.15, SEE_PER: 0.2,  // 센스가 같을 때 블록·수비를 보는 정도(0~1) + 센스 등급 차이 1마다
  NOISE: 0.13,                   // 판단이 흔들리는 정도
  FEINT: 0.045,                  // 길이 있어도 수비를 속이려고 가끔 팁·연타
  BLOCKED: 0.3,                  // 고른 길이 이만큼 막혀 보이면 쳐내기나 연타를 생각해요
  FORCE: 0.22, FORCE_PER: 0.07,  // 치기 힘든 공을 무리해서 강하게 칠 확률 (공격 센스가 낮을수록 커요)
  CELL: 0.75, FRAMES: [0, 0.35, 0.7, 1], // 공격 범위 화면: 한 칸 크기(m), 토스가 날아가는 동안 몇 번 계산하는지
};

const HITTING = {
  // 좌우: 레프트 1, 라이트 -1, 가운데 0. dx = 각도가 + 일 때 공이 가는 x 방향
  wing: (x) => (x > 6 ? 1 : x < 3 ? -1 : 0),
  dx: (wing) => (wing === 1 ? -1 : 1),

  // 벗어난 정도(u, v)에서 칠 수 있는 각도. 표의 칸 사이는 부드럽게 이어요
  angles(p, wing, u, v) {
    const T = HIT_RULES.ANGLES[!wing ? 'M' : (handOf(p) === 'R') === (wing === 1) ? 'A' : 'B'];
    const fix = ([a, b, m, c, d]) => (a == null ? [(c + d) / 2, (c + d) / 2, m, c, d] : [a, b, m, c, d]);
    const cu = Math.max(-1, Math.min(1, u)) + 1, cv = Math.max(0, Math.min(2, v)), i = Math.min(1, Math.floor(cu)), j = Math.min(1, Math.floor(cv)), fu = cu - i, fv = cv - j;
    const mix = (a, b, f) => a.map((x, k) => x + (b[k] - x) * f);
    const [s0, s1, min, w0, w1] = mix(mix(fix(T[j][i]), fix(T[j][i + 1]), fu), mix(fix(T[j + 1][i]), fix(T[j + 1][i + 1]), fu), fv);
    return { s0, s1, min, w0, w1, strong: s1 - s0 >= HIT_RULES.STRONG_MIN };
  },

  // 공격수가 공을 만나는 자리와 높이. from = 토스할 때 서 있는 곳, st = 토스 계획 (js/core/tosses.js)
  contact(p, from, st, rand, play) {
    const H = HIT_RULES, back = play && play.row === 'back';
    const hit = { x: st.land.x, y: Math.min(st.land.y, back ? PLAY_RULES.BACK_LINE + 0.4 : RULES.NET_Y - 0.3) };
    const out = { from, hit, run: dist(from, hit) / ATTACK_RULES.RUN_SPEED };
    if (st.fail || dist(hit, st.target) > ATTACK_RULES.REACH) { out.none = true; return out; }
    const wing = this.wing(hit.x), e = { x: st.land.x - st.target.x, y: st.land.y - st.target.y }, n = Math.hypot(e.x, e.y);
    const can = Math.min(H.ADJUST_MAX, Math.max(0, st.flight - H.ADJUST_FROM) * H.ADJUST), left = n ? Math.max(0, n - can) / n : 0;
    const sd = Math.max(0.06, H.SENSE_MISS - tierOf(p.atkSense) * H.SENSE_PER), long = wing || 1; // 레프트는 x 가 큰 쪽이 긴 토스
    const mx = gaussian(rand) * sd, my = gaussian(rand) * sd;
    const g = { wing, d: Math.max(0.3, RULES.NET_Y - hit.y), h: 0, raw: { u: (e.x * long) / H.SIDE_M, v: Math.max(0, -e.y) / H.DEPTH_M } };
    g.u = Math.max(-1.2, Math.min(1.2, ((e.x * left + mx) * long) / H.SIDE_M));
    g.v = Math.max(0, Math.min(2, -(e.y * left + my) / H.DEPTH_M));
    g.running = dist(from, hit) >= H.RUN_MIN && out.run <= st.flight + 0.25;
    const r = reachOf(p);
    g.h = (g.running ? r.running - Math.min(1, g.v) * 6 : r.standJump) / 100 - H.BALL_UNDER + Math.min(0, st.dz || 0) * 0.6;
    g.speed = (H.SPEED + tierOf(powerOf(p)) * H.SPEED_POWER + tierOf(ATK_SKILL.kind(p, play ? play.type : 'open')) * H.SPEED_KIND)
      * (1 - Math.abs(g.u) * H.SPEED_U - g.v * H.SPEED_V - (g.running ? 0 : H.SPEED_STAND) - (back ? H.SPEED_BACK : 0));
    g.ang = this.angles(p, wing, g.u, g.v);
    if (st.tall === 'soft') g.ang.strong = false; // 조금 높은 공은 연타·팁만 (12/30 사용자 결정)
    out.g = g;
    return out;
  },

  // 공이 hit 에서 to 로 갈 때의 각도(도)와 거리(m)
  aimOf(g, hit, to) {
    const dx = (to.x - hit.x) * this.dx(g.wing), dy = to.y - hit.y;
    return { a: Math.atan2(dx, dy) * 180 / Math.PI, L: Math.hypot(dx, dy) };
  },
  spotAt: (g, hit, a, L) => ({ x: hit.x + Math.sin(a * Math.PI / 180) * L * HITTING.dx(g.wing), y: hit.y + Math.cos(a * Math.PI / 180) * L }),
  courseOf: (g, a) => { const b = g.wing ? a : Math.abs(a); return b <= HIT_RULES.LINE ? 'straight' : b <= HIT_RULES.SHORT ? 'cross' : 'shortCross'; },
  crossX: (hit, to) => hit.x + (to.x - hit.x) * (RULES.NET_Y - hit.y) / Math.max(0.2, to.y - hit.y), // 네트를 넘는 자리

  // 강타의 길: 네트를 넘을 때 높이 z, 나는 시간 T, 휘는 높이 arc, 속도. 낮거나 먼 곳에서 치면 네트를 넘기려고 느려져요
  flight(g, hit, to, mul = 1) {
    const H = HIT_RULES, L = dist(hit, to), r = Math.min(0.95, (RULES.NET_Y - hit.y) / Math.max(0.3, to.y - hit.y)), need = H.NET_TOP + H.NET_CLEAR;
    let T = L / (g.speed * mul), arc = (H.DROP * T * T) / 8;
    const low = need - g.h * (1 - r);
    if (4 * arc * r * (1 - r) < low) { arc = low / (4 * r * (1 - r)); T = Math.sqrt((8 * arc) / H.DROP); }
    return { z: g.h * (1 - r) + 4 * arc * r * (1 - r), T, arc, speed: L / T };
  },

  // 이 곳(to)으로 때리면 어떻게 될지 어림: pB 막힐 확률, pD 받아낼 확률, pO 나갈 확률, v 득점 가능성 (모두 0~1). 못 때리는 곳이면 null
  //  W = { block: [{ x, tip, w }], def: [{ x, y, speed }] } (모두 공격 팀 기준 좌표)
  judge(p, g, hit, to, W, soft) {
    const { a, L } = this.aimOf(g, hit, to), A = g.ang, H = HIT_RULES, x = this.crossX(hit, to);
    if (x < 0.1 || x > RULES.COURT_W - 0.1) return null;
    if (soft ? a < A.w0 - 1 || a > A.w1 + 1 : !A.strong || a < A.s0 - 1 || a > A.s1 + 1 || L < A.min) return null;
    const course = this.courseOf(g, a), id = soft ? (L < 4.8 ? 'tip' : 'roll') : course;
    const f = soft ? { z: 3.3, T: L / (id === 'tip' ? H.TIP : H.ROLL), speed: 0 } : this.flight(g, hit, to, H.SHOT_MUL[course]);
    if (!soft && f.speed < H.SLOW) return null;
    let pB = 0;
    if (!soft) for (const b of W.block) pB = Math.max(pB, BLOCKING.cover(b, x, f.z));
    let far = 9; // 가장 가까운 수비수가 공까지 모자라는 거리(m)
    for (const d of W.def) far = Math.min(far, dist(d, to) - Math.max(0, f.T - 0.25) * d.speed);
    if (soft) for (const b of W.block) far = Math.min(far, dist({ x: b.x, y: RULES.NET_Y + 0.5 }, to) - 0.7); // 블로커도 바로 뒤 짧은 공은 내려와서 주워요
    const top = soft ? 0.93 : 0.8, pD = Math.max(soft ? 0.4 : 0.2, Math.min(top, top - Math.max(0, far - (soft ? 1.1 : 0.5)) * 0.42));
    const edge = Math.min(to.x, RULES.COURT_W - to.x, RULES.COURT_L - to.y), pO = Math.max(0.01, 0.16 - edge * 0.16);
    return { id, a, L, to, x, pB, pD, pO, v: (1 - pO) * ((1 - pB) * (1 - pD) + pB * 0.2) };
  },

  // 노릴 수 있는 곳들 (각도 6도, 길이 1.6m 간격)
  spots(p, g, hit, W, soft) {
    const A = g.ang, out = [], [a0, a1] = soft ? [A.w0, A.w1] : [A.s0, A.s1];
    if (!soft && !A.strong) return out;
    for (let a = Math.ceil(a0); a <= a1; a += 6) for (let L = soft ? Math.max(2, g.d + 1) : A.min + 0.3; L < 16; L += 1.6) {
      const to = this.spotAt(g, hit, a, L);
      if (to.x < 0.5 || to.x > RULES.COURT_W - 0.5 || to.y > RULES.COURT_L - 0.5) break;
      if (to.y < RULES.NET_Y + (soft ? 0.8 : 1.5)) continue;
      const s = this.judge(p, g, hit, to, W, soft);
      if (s) out.push(s);
    }
    return out;
  },

  // 어떻게 때릴지 고르기. mode = 2단 연결에서 정한 방법('hard'|'soft'|null), order = 감독이 시킨 코스('cross'|'straight'|null)
  //  돌려주는 값: { s 노리는 곳, tool 쳐내기인지, seeB·seeD 블록·수비를 본 정도, force 무리한 공격, best 가장 좋은 곳의 득점 가능성 } 또는 null(칠 수 없음 → 넘기기)
  choose(p, g, hit, W, { mode, order, senseB, senseD }, rand) {
    const H = HIT_RULES, sense = tierOf(p.atkSense), clamp = (v) => Math.max(0, Math.min(1, v));
    const seeB = W.block.length ? clamp(H.SEE_BLOCK + (sense - senseB) * H.SEE_PER + gaussian(rand) * 0.15) : 1;
    const seeD = clamp(H.SEE_DIG + (sense - senseD) * H.SEE_PER + gaussian(rand) * 0.12) * (seeB > 0.5 ? 1 : 0.35); // 블록을 못 이기면 수비까지 볼 여유가 없어요
    const obey = order && rand() >= Math.max(0, H.DISOBEY - sense * H.DISOBEY_PER), prefs = ATK_SKILL.prefs(p);
    const hard = mode === 'soft' ? [] : this.spots(p, g, hit, W, false), soft = this.spots(p, g, hit, W, true);
    const best = Math.max(0, ...hard.map((s) => s.v), ...soft.map((s) => s.v));
    const out = { seeB, seeD, best, obey: !!obey, order };
    const lean = { cross: gaussian(rand) * H.NOISE, straight: gaussian(rand) * H.NOISE, shortCross: gaussian(rand) * H.NOISE }; // 이번 공격의 기분
    const score = (s) => {
      let v = -s.pB * seeB - s.pD * seeD * 0.9 - s.pO * 0.6 + gaussian(rand) * 0.06;
      if (s.id in lean) v += H.PREF[prefs.indexOf(s.id)] * (1.5 - seeB) + lean[s.id] + (obey && (s.id === order || (order === 'cross' && s.id === 'shortCross')) ? H.ORDER : 0);
      return v;
    };
    const top = (list) => list.reduce((m, s) => { const v = score(s); return !m || v > m.v ? { s, v } : m; }, null);
    if (!hard.length) { // 강타를 못 하는 공: 연타, 그것도 어려우면 안전하게. 공격 센스가 낮으면 무리해서 쳐요 (1/1 사용자 결정)
      if (mode !== 'soft' && soft.length && rand() < H.FORCE - sense * H.FORCE_PER) {
        const t = top(soft.filter((s) => s.L > 6));
        if (t) return { ...out, s: { ...t.s, id: this.courseOf(g, t.s.a) }, force: true };
      }
      const t = soft.length && top(soft);
      return t ? { ...out, s: t.s } : null;
    }
    const h = top(hard), seen = h.s.pB * seeB;
    // 셋 다 막혀 보이면 쳐내기와 연타 중 잘하는 쪽. 쳐내기는 손이 있어야 해요 (1/1 사용자 결정)
    if (soft.length && seen > H.BLOCKED && mode !== 'hard') {
      const tool = tierOf(ATK_SKILL.course(p, 'tool')), sft = tierOf(ATK_SKILL.course(p, 'soft'));
      const wall = hard.filter((s) => s.pB > 0.35);
      return wall.length && tool - sft + gaussian(rand) * 1.3 > 0 ? { ...out, s: { ...wall[Math.floor(rand() * wall.length)], id: 'tool' }, tool: true } : { ...out, s: top(soft).s };
    }
    if (soft.length && mode !== 'hard' && rand() < H.FEINT + Math.max(0, seeD - 0.3) * 0.15) return { ...out, s: top(soft).s, feint: true };
    return { ...out, s: h.s };
  },

  // 고른 대로 때리기: 정확도에 따라 실제로 떨어지는 곳. ATTACK_RULES.plan 과 같은 모양으로 돌려줘요
  swing(p, c, pick, st, rand, play) {
    const H = HIT_RULES, { g, hit } = c, id = pick.s.id, SOFT = SOFT_ATTACKS.includes(id);
    const lv = tierOf(ATK_SKILL.course(p, SOFT ? 'soft' : id));
    const A = g.ang, side = SOFT ? Math.min(pick.s.a - A.w0, A.w1 - pick.s.a) : Math.min(pick.s.a - A.s0, A.s1 - pick.s.a);
    const out = { ...c, id, target: pick.s.to, radius: H.R[id] * Math.max(0.5, 1 - lv * H.R_PER), pick };
    out.chance = Math.max(0.15, Math.min(0.97, H.HIT + lv * H.HIT_PER - Math.abs(g.u) * H.HIT_U - g.v * H.HIT_V - (side < 4 ? H.HIT_EDGE : 0) - (pick.force ? H.HIT_FORCE : 0) - (play ? play.diff : 0) + (SOFT ? 0.08 : 0)));
    out.netChance = ATTACK_RULES.netChance(p, id, { ...st, err: g.v + Math.abs(g.u) * 0.5 }) + (pick.force ? 0.1 : 0);
    out.net = rand() < out.netChance;
    out.success = !out.net && rand() < out.chance;
    out.land = randomInCircle(out.target, out.success ? out.radius : out.radius + H.WIDE, rand);
    out.land.y = Math.max(RULES.NET_Y + 0.5, out.land.y);
    out.in = RULES.isInOurs(out.land);
    out.result = out.net ? 'net' : !out.in ? 'out' : dist(out.land, out.target) <= out.radius ? 'good' : 'wide';
    const f = SOFT ? { z: 3.4, T: dist(hit, out.land) / (id === 'tip' ? H.TIP : H.ROLL), arc: ATTACKS[id].arc, speed: 0 } : this.flight(g, hit, out.land, H.SHOT_MUL[id]);
    out.flight = Math.max(SOFT ? 0.5 : 0.3, f.T);
    out.arc = f.arc;
    out.z = f.z; out.speed = f.speed; out.x = this.crossX(hit, out.land);
    out.power = RALLY_RULES.SPIKE_POWER_BASE + (f.speed - H.SPEED) * H.POWER_PER;
    return out;
  },

  // 공격 범위 화면 (1/1 사용자 디자인): 상대 코트를 칸으로 나눠 득점 가능성을 0~5 로 적어요. 못 치는 곳은 '.'
  //  frames = 토스가 날아가는 동안의 글자들. at(f) = 그때의 블로커·수비수 자리
  range(p, c, at) {
    const C = HIT_RULES.CELL, nx = Math.round(RULES.COURT_W / C), { g, hit } = c;
    return HIT_RULES.FRAMES.map((f) => {
      const k = 1 - f, u = g.u + (g.raw.u - g.u) * k, v = g.v + (Math.min(2, g.raw.v) - g.v) * k, now = { ...g, u, v, ang: this.angles(p, g.wing, u, v) }, W = at(f);
      if (!g.ang.strong && f === 1) now.ang.strong = false;
      let s = '';
      for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) {
        const to = { x: (i + 0.5) * C, y: RULES.NET_Y + (j + 0.5) * C }, a = this.judge(p, now, hit, to, W, false), b = this.judge(p, now, hit, to, W, true);
        const q = Math.max(a ? a.v : -1, b ? b.v : -1);
        s += q < 0 ? '.' : Math.min(5, Math.floor(q * 7));
      }
      return s;
    });
  },
};

if (typeof module !== 'undefined') module.exports = { HIT_RULES, HITTING };
