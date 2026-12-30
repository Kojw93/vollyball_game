// =====================================================================
//  규칙(계산) 파일
//  - 서브가 어디 떨어지는지, 리시브가 어떻게 되는지를 숫자로 계산합니다.
//  - 게임 밸런스를 바꾸고 싶으면 이 파일의 숫자를 고치면 됩니다.
//  - 좌표 단위는 "미터(m)"입니다. 코트는 가로 9m, 세로 18m.
//    y = 0 이 상대 엔드라인, y = 9 가 네트, y = 18 이 우리 엔드라인.
// =====================================================================

const RULES = {
  // 코트 크기
  COURT_W: 9,
  COURT_L: 18,
  NET_Y: 9,

  // 서브 정확도(0~100) → 목표 원의 반지름(m)
  // 정확도 100 이면 0.6m, 0 이면 3.0m
  circleRadius(accuracy) {
    return 0.6 + ((100 - accuracy) / 100) * 2.4;
  },

  // 타이밍 링: 링이 줄어드는 데 걸리는 시간(초)과 판정 범위
  RING_TIME: 1.5,        // 링이 다 줄어들 때까지 걸리는 시간
  RING_START: 3.5,       // 처음 링 크기 = 목표 원의 3.5배
  PERFECT_WINDOW: 0.06,  // 링이 원과 6% 이내로 겹치면 "퍼펙트"
  GOOD_WINDOW: 0.18,     // 18% 이내면 "굿"

  // 타이밍 판정: e = (링 크기 - 원 크기) / 원 크기
  //   e > 0 이면 너무 빨리 누름, e < 0 이면 너무 늦게 누름
  judgeTiming(e) {
    const a = Math.abs(e);
    if (a <= this.PERFECT_WINDOW) return 'perfect';
    if (a <= this.GOOD_WINDOW) return 'good';
    return 'miss';
  },

  // ---------- 감독 모드: 타이밍은 선수가 알아서 (서브 능력 = 이번 서브의 정확도) ----------
  //  miss 확률 = 기본 3% + (100 - 정확도) × 0.1% + (5 - 기술 레벨) × 1%  (기술 = 서브 토스를 늘 똑같이 올리는 능력)
  //    → 정확도 60·기술 2 면 10%, 정확도 85·기술 5 면 4.5%
  //  (서브 범실이 실제 V-리그 여자부처럼 100번에 8번쯤 나오게 맞춘 값이에요. AIM_IN 도 함께)
  //  퍼펙트 확률 = 정확도 × 0.3%                    → 정확도 90 이면 27%, 50 이면 15%
  //  나머지는 굿. e 는 선수 모드와 같은 뜻 (+면 빨리 침, -면 늦게 침)
  AUTO_MISS_BASE: 0.03,
  AUTO_MISS_PER_ACC: 0.001,
  AUTO_MISS_PER_TECH: 0.0044,
  AUTO_PERFECT_PER_ACC: 0.003,
  missChance(prof) { return this.AUTO_MISS_BASE + (100 - prof.acc) * this.AUTO_MISS_PER_ACC + (SERVE_LV_MAX - prof.tech) * this.AUTO_MISS_PER_TECH; },
  autoTiming(prof, rand = Math.random) {
    const miss = this.missChance(prof);
    const perfect = prof.acc * this.AUTO_PERFECT_PER_ACC;
    const roll = rand();
    const sign = rand() < 0.5 ? -1 : 1;
    if (roll < miss) return { timing: 'miss', e: sign * (0.25 + rand() * 0.75) };
    if (roll < miss + perfect) return { timing: 'perfect', e: sign * rand() * this.PERFECT_WINDOW * 0.9 };
    const lo = this.PERFECT_WINDOW + 0.01, hi = this.GOOD_WINDOW - 0.01;
    return { timing: 'good', e: sign * (lo + rand() * (hi - lo)) };
  },

  // 선수가 알아서 노리는 곳: 떨어뜨릴 수 있는 곳 어디든 랜덤이지만, 아웃·네트가 잘 안 나게 선과 네트 앞 띠에서 원 반지름의 AIM_IN 배만큼 안쪽을 노려요
  AIM_IN: 0.44,
  autoAim(profile, rand = Math.random) {
    const depth = this.NET_Y - profile.minGap; // 뒷라인에서 떨어뜨릴 수 있는 가장 네트 가까운 곳까지
    const m = this.circleRadius(profile.acc) * this.AIM_IN;
    return { x: m + rand() * (this.COURT_W - 2 * m), y: m + rand() * Math.max(0, depth - 2 * m) };
  },

  // 공이 떨어지는 지점 정하기
  landingPoint(target, radius, timing, e, rand = Math.random) {
    if (timing !== 'miss') {
      // 성공: 원 안 아무 곳에 랜덤으로
      return randomInCircle(target, radius, rand);
    }
    // 실패: 훨씬 넓은 원 안에 랜덤으로
    // 너무 빨리 누르면 길게(엔드라인 쪽), 늦게 누르면 짧게(네트 쪽) 치우침
    const wide = Math.min(radius + 1.5 + Math.abs(e) * 2.5, 5.5);
    const center = { x: target.x, y: target.y - Math.sign(e) * Math.min(Math.abs(e), 1.5) * 1.2 };
    return randomInCircle(center, wide, rand);
  },

  // 공이 날아가는 시간(초): 속도가 빠를수록 빨리 도착 (extra = 하이볼처럼 높이 띄우는 서브의 추가 시간)
  flightTime(power, extra = 0) {
    return 1.9 - power * 0.012 + extra;
  },

  // ---------- 타이밍 실패 ----------
  //  타이밍을 못 맞춘 서브는 제대로 못 때린 공이라 파괴력이 크게 줄어요 (곱하는 값)
  MISS_POWER: { speed: 0.6, spin: 0.4, move: 0.4 },

  // ---------- 네트 맞고 넘어가는 공 ----------
  //  네트에 걸린 서브 중 이 확률로 네트 위를 맞고 상대 코트로 툭 떨어져요 (서브 성공, 랠리 계속)
  NET_CORD_CHANCE: 0.3,
  NET_CORD_DROP: 0.55,   // 네트에서 떨어지는 데 걸리는 시간(초)
  NET_CORD_PENALTY: 12,  // 갑자기 앞에 떨어져서 리시브 어려움
  netCordLanding(x, rand = Math.random) {
    return { x: Math.max(0.2, Math.min(this.COURT_W - 0.2, x + (rand() - 0.5) * 1.2)), y: this.NET_Y - (0.3 + rand() * 1.2) };
  },

  // ---------- 네트 관련 ----------
  // 조준 가능한 가장 네트 가까운 곳: 네트에서 minGap(m) 만큼 떨어진 곳까지만
  //  → "너무 네트 앞에 떨어지는 비현실적인 서브"를 막아요
  clampTarget(t, minGap) {
    return { x: t.x, y: Math.min(t.y, this.NET_Y - minGap) };
  },

  // 네트 앞 띠(minGap)에 떨어질 공은 네트에 걸려요 (12/30 사용자 결정). 네트 가까이 노려서 원이 띠에 걸칠수록 자주 걸려요
  serveInNet(landing, minGap) { return landing.y > this.NET_Y - minGap; },

  // ---------- 서브의 변화와 낯선 서브 (12/30 사용자 결정) ----------
  //  볼 변화·회전이 클수록 상대가 떨어질 곳을 잘못 보고(예측 등급 ↓) 늦게 움직여요. 처음 보는 서브(js/core/adapt.js)도 예측이 떨어져요
  SERVE_READ: {
    MOVE: 0.012, SPIN: 0.007,       // 1마다 예측 등급이 이만큼 낮아짐 (볼 변화 50 → 0.6등급)
    MOVE_T: 0.0008, SPIN_T: 0.0005, // 1마다 이만큼(초) 늦게 움직임 (볼 변화 50 → 0.04초)
    NEW: 1.5,                       // 전혀 모르는 서브면 예측 등급이 이만큼 낮아짐
  },
  //  know = 그 서브에 얼마나 익숙한지 0~1. 리시버에게 붙일 값 { blind 서브 전 예측 ↓, fool 서브 후 예측 ↓, react 늦어지는 시간 }
  serveRead(prof, know = 1) {
    const S = this.SERVE_READ, blind = S.NEW * (1 - know);
    return { blind, fool: blind + prof.move * S.MOVE + prof.spin * S.SPIN, react: prof.move * S.MOVE_T + prof.spin * S.SPIN_T };
  },

  REACTION: 0.25,  // 서브를 보고 움직이기 시작하기까지 걸리는 시간(초)

  // 서브 결과 등급 (배구 기록 방식)
  GRADES: {
    '#': { label: '완벽', desc: '세터에게 정확히 연결! 상대는 모든 공격을 쓸 수 있어요.' },
    '+': { label: '좋음', desc: '세터가 조금만 움직이면 돼요. 속공도 가능해요.' },
    '!': { label: '보통', desc: '세터가 많이 움직여야 해요. 속공은 어려워요.' },
    '-': { label: '나쁨', desc: '겨우 연결. 상대는 높은 공 공격만 할 수 있어요.' },
    '/': { label: '넘어감', desc: '리시브가 바로 우리 코트로 넘어왔어요. 찬스볼!' },
    '=': { label: '범실', desc: '리시브 실패! 서브 에이스!' },
  },

  // =================================================================
  //  CPU 리시브 시스템 (메모 3장)
  //  리시버 능력치(1~20). 아래 계산은 등급(tierOf, js/core/players.js: V-리그 보통 선수 = 0)으로 해요:
  //    skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 궤적 예측
  //  신체(cm): height 키, wingspan 윙스팬, jump 점프력
  // =================================================================

  // ---------- 세 겹 원: 몸쪽 / 리시브 범위 / 다이빙 범위 (반지름, m) ----------
  //  몸쪽: 기본 리시브, 확률 높음
  //  리시브 범위: 사이드 리시브·니드롭 (키·윙스팬, 반사신경·민첩성이 넓혀 줌)
  //  다이빙 범위: 다이빙·롤링·한손 리시브. 몸 크기보다 수비 능력(반사신경·민첩성)이 더 많이 정해요 (12/26 사용자 결정)
  receiveRanges(r) {
    const body = 0.45;
    const quick = tierOf(r.reflex) + tierOf(r.agility);
    const recv = 1.1 + (r.wingspan - 185) * 0.006 + (r.height - 185) * 0.004 + quick * 0.02;
    const dive = recv + 0.47 + quick * 0.06
      + (r.wingspan - 185) * 0.003 + (r.height - 185) * 0.002 + (r.jump - 50) * 0.006;
    const R = Math.max(body + 0.2, recv);
    const D = Math.max(R + 0.3, dive);
    // 수비 인지 범위: "내 공"이라고 알아채고 움직이는 범위. 궤적 예측이 높을수록 넓음
    const aware = D + 0.9 + tierOf(r.predict) * 0.12;
    return { body, recv: R, dive: D, aware };
  },

  // ---------- 달리던 힘으로 더 멀리 (다이빙·팬케이크) ----------
  //  한 스텝 이상 움직이면서 몸을 던지면, 달리던 방향으로만 더 멀리 닿아요. 멈춰 있었거나 역동작이면 그대로예요 (12/26 사용자 결정)
  SLIDE: {
    STEP: 0.7,   // 이만큼(m)은 움직여야 해요 (한 스텝)
    FULL: 1.4,   // 이만큼(m) 움직이면 최대로 늘어나요
    MAX: 0.3,    // 최대로 늘어나는 거리(m)
    LAST: 0.2,   // 마지막 이 시간(초) 동안 움직인 쪽 = 달리던 방향
    MOVING: 0.1, // 그동안 이만큼(m)은 움직였어야 달리는 중으로 쳐요
  },
  slideReach(m, landing) {
    const S = this.SLIDE;
    if (m.wf || m.moved < S.STEP) return 0;
    const a = m.track[Math.max(0, m.track.length - 1 - Math.round(S.LAST / m.dt))];
    const vx = m.end.x - a.x, vy = m.end.y - a.y, v = Math.hypot(vx, vy), d = dist(m.end, landing);
    if (v < S.MOVING || !d) return 0;
    const same = (vx * (landing.x - m.end.x) + vy * (landing.y - m.end.y)) / (v * d); // 공이 달리던 쪽이면 1, 옆이면 0, 뒤면 음수
    return S.MAX * Math.min(1, m.moved / S.FULL) * Math.max(0, same);
  },

  // ---------- 팬케이크: 다이빙으로도 안 닿는 공을, 손등을 바닥에 깔아 받아요 (12/26 사용자 결정) ----------
  //  모든 선수가 할 수 있고, 성공 확률은 수비 능력을 따라가요. 느린 공(팁·연타·원터치·플로터)에만 돼요.
  PANCAKE: {
    REACH: 0.3,              // 다이빙보다 더 닿는 거리(m)
    BASE: 0.4,               // 느린 공일 때 성공 확률 (수비 능력이 모두 보통인 선수)
    REFLEX: 0.05, AGILITY: 0.05, SKILL: 0.03, // 등급 1마다
    MIN: 0.05, MAX: 0.85,
    SLOW: 8, FAST: 18,       // 공 속도(m/초): 8 이하면 그대로, 빨라질수록 줄다가 18 이상이면 못 해요
  },
  pancakeChance(r, speed) {
    const K = this.PANCAKE;
    if (!(speed < K.FAST)) return 0; // 속도를 모르면(NaN 등) 안 해요
    const able = K.BASE + tierOf(r.reflex) * K.REFLEX + tierOf(r.agility) * K.AGILITY + tierOf(r.skill) * K.SKILL;
    return Math.max(K.MIN, Math.min(K.MAX, able)) * Math.min(1, (K.FAST - speed) / (K.FAST - K.SLOW));
  },

  // 오버핸드로 닿는 높이(m): 키+윙스팬 → 스탠딩 리치, 여기에 점프력을 더하면 점프 리치
  overReach(r) {
    const stand = (r.height * 1.32 + (r.wingspan - r.height) / 2) / 100;
    return { stand, jump: stand + r.jump / 100 };
  },

  // 움직이는 속도(m/초): 스텝이 좋을수록 빨라서 받을 수 있는 곳이 넓어짐
  moveSpeed(r) {
    return 1.8 + tierOf(r.step) * 0.12;
  },

  // 리시브 구역별 리시브 점수 감소
  ZONE: {
    body: { label: '몸쪽', how: '기본 리시브', penalty: 0 },
    recv: { label: '리시브 범위', how: '사이드 리시브·니드롭', penalty: 10 },
    dive: { label: '다이빙 범위', how: '다이빙·롤링·한손 리시브', penalty: 24 },
    pancake: { label: '다이빙 범위 바로 밖', how: '팬케이크', penalty: 50 }, // 겨우 손등에 맞히는 거라 나쁨(-) 근처가 가장 많아요
    over: { label: '머리 위', how: '오버핸드 리시브', penalty: 10 },        // 키+윙스팬 높이 안 = 리시브 범위와 같음
    overJump: { label: '머리 위 높이', how: '점프해서 한 손 오버핸드', penalty: 24 }, // 점프해야 닿음 = 한손 리시브처럼
  },
  ZONE_ORDER: ['body', 'recv', 'dive'],
  OVER_MIN_H: 1.2, // 공이 이 높이(m)보다 낮으면 오버핸드 대신 보통 리시브

  // ---------- 미스커뮤니케이션 ----------
  //  두 선수의 수비 인지 범위가 겹친 곳 가운데의 좁은 띠(두 선수에게서 거의 똑같이 먼 곳)에 공이 떨어지면 범실 확률이 생김
  //  띠의 너비와 확률은 그 선수들의 팀워크 평균(내림값)이 높을수록 줄어듦 (12/27 사용자 결정)
  MISCOMM: {
    WIDTH: 0.8,        // 띠의 너비(m): 팀워크가 보통일 때 (등급 0)
    WIDTH_STAT: 0.1, WIDTH_MIN: 0.1, //   등급 1마다 이만큼 좁아짐 (LV1 → 1.1m, LV7 → 0.8m, LV13 → 0.4m)
    WIDTH_MAX: 0.5,    // 아무리 넓어도 겹친 곳 너비의 절반까지만
    CHANCE: 0.2,       // 띠에 떨어졌을 때 확률: 팀워크가 보통일 때 (등급 0)
    CHANCE_STAT: 0.03, CHANCE_MIN: 0.01, // 등급 1마다 이만큼 낮아짐 (LV1 → 30%, LV7 → 19%, LV13 → 8%)
  },
  // 선수들의 팀워크 = 평균의 내림값 (6과 7이면 6)
  teamworkOf(list) { return Math.floor(list.reduce((a, r) => a + r.teamwork, 0) / list.length); },
  miscommWidth(lv) { const M = this.MISCOMM; return Math.max(M.WIDTH_MIN, M.WIDTH - tierOf(lv) * M.WIDTH_STAT); },
  miscommChance(lv) { const M = this.MISCOMM; return Math.max(M.CHANCE_MIN, M.CHANCE - tierOf(lv) * M.CHANCE_STAT); },
  // 공(p)이 두 선수 사이의 띠에 떨어지는지. a, b = { x, y, aware(수비 인지 범위), teamwork }
  //  가운데 선 = 두 선수에게서 거리가 똑같은 점들. 거기서 띠 너비의 절반 안이면 true
  inMiscommBand(a, b, p) {
    const gap = dist(a, b), da = dist(a, p), db = dist(b, p);
    if (da > a.aware || db > b.aware) return false;
    if (gap < 1e-6) return true; // 같은 자리에 서 있으면 누구 공인지 늘 애매함
    const overlap = Math.min(a.aware + b.aware - gap, 2 * a.aware, 2 * b.aware); // 겹친 곳의 너비
    const width = Math.min(this.miscommWidth(this.teamworkOf([a, b])), overlap * this.MISCOMM.WIDTH_MAX);
    return Math.abs(da * da - db * db) / (2 * gap) <= width / 2;
  },
  // 서로 미룰 수 있는 선수들: 공에 가장 가까운 선수와, 그 선수와의 띠에 공이 떨어진 선수들. 없으면 빈 목록
  //  list = [{ i, x, y, aware, teamwork }]
  miscommGroup(list, p) {
    if (list.length < 2) return [];
    const near = list.reduce((m, r) => (dist(r, p) < dist(m, p) ? r : m));
    const others = list.filter((r) => r !== near && this.inMiscommBand(near, r, p));
    return others.length ? [near, ...others] : [];
  },
  MISCOMM_TYPES: { collide: 0.15, barely: 0.15 }, // 충돌, 간신히 받기 (드물게). 나머지는 "서로 미루다 실패"
  COLLIDE_PENALTY: 30,
  BARELY_PENALTY: 6,
  BARELY_REFLEX: 9, // 이 반사신경 이상인 선수가 있어야 "간신히 받기"가 생김

  // ---------- 자동 위치 잡기 ----------
  //  선수들의 수비 인지 범위로 코트 전체를 최대한 덮도록 서는 자리를 정함
  //  순서는 지킴: 0·1·2 = 뒷줄 왼쪽·가운데·오른쪽, 3·4·5 = 앞줄 왼쪽·가운데·오른쪽
  //  (같은 줄 안에서 왼쪽→오른쪽 순서, 같은 칸에서 앞줄이 뒷줄보다 네트 쪽)
  autoPosition(receivers) {
    const aw = receivers.map((r) => this.receiveRanges(r).aware);
    // 같은 범위들이면 답이 늘 같아서, 한 번 계산한 자리는 기억해 두고 다시 써요 (계산이 꽤 오래 걸려서)
    const key = aw.join(',');
    const memo = this._posMemo || (this._posMemo = new Map());
    if (memo.has(key)) return memo.get(key).map((q) => ({ ...q }));
    const res = this._autoPosition(aw);
    if (memo.size > 500) memo.clear();
    memo.set(key, res);
    return res.map((q) => ({ ...q }));
  },
  _autoPosition(aw) {
    const gx = [], gy = []; // 코트를 0.5m 칸으로 나눈 점들
    for (let x = 0.25; x < this.COURT_W; x += 0.5) for (let y = 0.25; y < this.NET_Y; y += 0.5) { gx.push(x); gy.push(y); }
    const N = gx.length;
    // 한 번에 한 명만 옮겨 보니까, 나머지 5명 몫(덮은 사람 수, 가장 가까운 거리)은 한 번만 계산해 두고 다시 써요
    const cover = new Uint8Array(N), close = new Float64Array(N);
    const others = (pos, me) => {
      cover.fill(0); close.fill(99);
      for (let i = 0; i < pos.length; i++) {
        if (i === me) continue;
        const { x, y } = pos[i], a = aw[i];
        for (let k = 0; k < N; k++) {
          const dx = gx[k] - x, dy = gy[k] - y;
          const d = Math.sqrt(dx * dx + dy * dy); // Math.hypot 보다 훨씬 빨라요
          if (d <= a) cover[k]++;
          if (d < close[k]) close[k] = d;
        }
      }
    };
    // me 가 (px, py)에 설 때 점수. others(pos, me) 를 먼저 불러 둬야 해요
    const score = (me, px, py) => {
      const a = aw[me];
      let sc = 0;
      for (let k = 0; k < N; k++) {
        const dx = gx[k] - px, dy = gy[k] - py;
        const d = Math.sqrt(dx * dx + dy * dy);
        const n = d <= a ? cover[k] + 1 : cover[k];
        if (n >= 1) sc += 1;
        if (n >= 2) sc -= 0.05 * (n - 1); // 겹치는 곳은 미스커뮤니케이션 위험이 있어서 조금 줄임
        sc -= (d < close[k] ? d : close[k]) * 0.06; // 같은 조건이면 맡은 곳 한가운데에 서도록
      }
      return sc;
    };
    const ok = (p) => p.every((q) => q.x >= 0.3 && q.x <= 8.7 && q.y >= 0.5 && q.y <= 8.3)
      && p[0].x < p[1].x && p[1].x < p[2].x && p[3].x < p[4].x && p[4].x < p[5].x
      && p[0].y < p[3].y && p[1].y < p[4].y && p[2].y < p[5].y;
    // 코트를 6칸으로 나눈 한가운데에서 시작해서 조금씩 옮겨 가며 더 좋은 자리를 찾음
    let pos = [[1.5, 2.25], [4.5, 2.25], [7.5, 2.25], [1.5, 6.75], [4.5, 6.75], [7.5, 6.75]].map(([x, y]) => ({ x, y }));
    others(pos, 0);
    let best = score(0, pos[0].x, pos[0].y);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
    for (let step = 1.0; step >= 0.1; step /= 2) {
      let improved = true;
      while (improved) {
        improved = false;
        for (let i = 0; i < pos.length; i++) {
          others(pos, i);
          for (const [dx, dy] of dirs) {
            const me = { x: pos[i].x + dx * step, y: pos[i].y + dy * step };
            const tryPos = pos.map((q, j) => (j === i ? me : q));
            if (!ok(tryPos)) continue;
            const sc = score(i, me.x, me.y);
            if (sc > best + 1e-9) { best = sc; pos = tryPos; improved = true; }
          }
        }
      }
    }
    return pos.map((q) => ({ x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10 }));
  },

  // ---------- 궤적 예측 1: 서브 전 예측 범위 ----------
  //  서버가 정한 서브 범위(목표 원)를 보고 리시버가 "여기 오겠다" 예측하는 원
  //  예측이 높을수록: 원이 크고, 원 중심이 서버의 목표 중심과 가까울 가능성이 높음
  preServePrediction(r, target, serverRadius, rand = Math.random) {
    const P = tierOf(r.predict) - (r.blind || 0);
    const radius = serverRadius * (1.2 + P * 0.08);
    const maxOff = 0.3 + Math.max(0, 5 - P) * 0.35; // 예측 14.5 부터는 가장 정확함
    const off = maxOff * rand();
    const ang = rand() * Math.PI * 2;
    return { x: target.x + Math.cos(ang) * off, y: target.y + Math.sin(ang) * off, r: radius };
  },

  // ---------- 궤적 예측 2: 서브 후 낙하 예상 범위 ----------
  //  서브를 치는 순간 새로 보이는 원. 공이 떨어질 때가 가까워질수록 작아짐
  //  c0 = 처음 예상 중심, c1 = 마지막 예상 중심 (실제 낙하 지점과 조금 다를 수 있음)
  //  예측이 높을수록 처음부터 실제 낙하 지점에 가깝고, 마지막에 틀릴 확률도 낮음
  //  first = 처음 예상의 기준점 (보통은 실제 낙하 지점, 네트 맞고 넘어온 공은 원래 가려던 곳)
  postPrediction(r, landing, rand = Math.random, first = landing) {
    const P = tierOf(r.predict) - (r.fool || 0), far = Math.max(0, 5 - P); // far = 예측이 얼마나 모자란지 (14.5 부터는 0)
    const e0 = (0.4 + far * 0.18) * Math.sqrt(rand());
    const a0 = rand() * Math.PI * 2;
    const c0 = { x: first.x + Math.cos(a0) * e0, y: first.y + Math.sin(a0) * e0 };
    let c1 = { x: landing.x, y: landing.y };
    if (rand() < 0.55 - P * 0.06) {           // 예측 1 → 76%, 7 → 53%, 13 → 31%, 20 → 4% 확률로 마지막 예상이 틀림
      const e1 = (0.3 + far * 0.09) * (0.4 + 0.6 * rand()); // 틀리는 거리: 예측 1 → 최대 1.1m, 14.5 부터 최대 0.3m
      const a1 = rand() * Math.PI * 2;
      c1 = { x: landing.x + Math.cos(a1) * e1, y: landing.y + Math.sin(a1) * e1 };
    }
    return { c0, c1, r0: 1.4 + far * 0.12, r1: 0.25 + far * 0.03 };
  },

  // 비행 진행도 p(0~1)일 때의 낙하 예상 원
  predAt(post, p) {
    const k = Math.min(1, Math.max(0, p));
    const e = k * k * (3 - 2 * k); // 처음엔 천천히, 중간에 빠르게 바뀜
    return {
      x: post.c0.x + (post.c1.x - post.c0.x) * e,
      y: post.c0.y + (post.c1.y - post.c0.y) * e,
      r: post.r0 + (post.r1 - post.r0) * k,
    };
  },

  // ---------- 역동작 ----------
  //  조건1: (리시버 → 서브 전 예측 중심) 선에서 좌우 45°를 벗어난 곳에 낙하 예상 지점의 "최초" 중심이 생기면 역동작
  //  조건1을 충족해도 그 중심이 서브 전 예측 범위 안이면 역동작 확률이 줄어듦
  //  역동작이면 민첩성에 따라 잠깐 멈추고, 민첩성이 낮으면 넘어질 수도 있음 (넘어지면 못 받음)
  WRONG_FOOT_ANGLE: 45,
  WRONG_FOOT_INSIDE_CHANCE: 0.4, // 서브 전 예측 범위 안이면 이 확률로만 역동작
  WRONG_FOOT_PENALTY: 8,         // 역동작이면 리시브 점수 감소
  checkWrongFoot(pos, pre, c0, r, rand = Math.random) {
    if (!pre || dist(pos, pre) < 0.3) return null; // 예측 중심 바로 위에 서 있으면 방향을 정할 수 없음
    const a1 = Math.atan2(pre.y - pos.y, pre.x - pos.x);
    const a2 = Math.atan2(c0.y - pos.y, c0.x - pos.x);
    let diff = Math.abs(a2 - a1) * 180 / Math.PI;
    if (diff > 180) diff = 360 - diff;
    if (diff <= this.WRONG_FOOT_ANGLE) return null;
    const insidePre = dist(c0, pre) <= pre.r;
    if (insidePre && rand() >= this.WRONG_FOOT_INSIDE_CHANCE) return null;
    const fall = rand() < Math.max(0, 1 - tierOf(r.agility)) * 0.08; // 민첩성 1 → 36%, 5 → 16%, 7 → 6%, 9 이상 → 0%
    return { angle: diff, insidePre, stop: 0.375 - tierOf(r.agility) * 0.035, fell: fall };
  },

  // 민첩성: 상태이상(당황) 회복이 빨라서 당황 감점이 줄어듦 (민첩성 1 → 101%, 7 → 78%, 14 → 52%)
  panicScale(r) {
    return 0.8 - tierOf(r.agility) * 0.06;
  },

  // ---------- 한 선수의 움직임 미리 계산 ----------
  //  낙하 예상 중심을 몸 앞에 두려고 따라감. 역동작이면 잠깐 멈추고, 넘어지면 못 움직임
  simulateMover(i, r, landing, pre, T, rand, first, chase = false) {
    const post = this.postPrediction(r, landing, rand, first || landing);
    const ranges = this.receiveRanges(r);
    const start = { x: r.x, y: r.y };
    const wf = this.checkWrongFoot(start, pre, post.c0, r, rand);
    const go = this.REACTION + (r.delay || 0) + (r.react || 0) * this.turnScale(r) + (wf ? wf.stop : 0); // delay = 블록 뛰고 내려오는 시간 같은 추가 지연
    const speed = this.moveSpeed(r);
    const DT = 1 / 30;
    const pos = { ...start };
    const track = [{ ...pos }];
    let moved = 0;
    for (let t = DT; t <= T + 1e-9; t += DT) {
      if (!(wf && wf.fell) && t > go) {
        const c = this.predAt(post, t / T);
        if (chase || !this.isFarOut(c)) { // 확실히 아웃으로 보이는 공은 더 따라가지 않음 (chase = 나가도 꼭 살려야 하는 공)
          const dx = c.x - pos.x, dy = c.y - pos.y, d = Math.hypot(dx, dy);
          if (d > ranges.body * 0.5) {
            const step = Math.min(speed * DT, d - ranges.body * 0.5);
            pos.x += (dx / d) * step; pos.y += (dy / d) * step; moved += step;
          }
        }
      }
      track.push({ ...pos });
    }
    return { i, r, pre, post, ranges, start, wf, track, dt: DT, moved, end: { ...pos } };
  },

  // 땅에 떨어지는 공: 몸쪽 / 리시브 범위 / 다이빙 범위 / 팬케이크 중 어디인지. speed = 공 속도(m/초)
  //  cut = 스파이크처럼 강한 공이라 다이빙으로 닿는 거리가 줄어드는 만큼(m) (js/core/rally.js SPIKE_DIG)
  groundZone(m, landing, speed, cut = 0) {
    const d = dist(m.end, landing);
    if (d <= m.ranges.body) return 'body';
    if (d <= m.ranges.recv) return 'recv';
    const dive = m.ranges.dive + this.slideReach(m, landing);
    if (d <= dive - cut) return 'dive';
    return d <= dive + this.PANCAKE.REACH && this.pancakeChance(m.r, speed) > 0 ? 'pancake' : null;
  },

  // 머리 위로 지나가는 공: 키+윙스팬 높이 안이면 오버핸드, 점프해야 닿으면 점프 한 손 오버핸드
  //  ballAt(p) = 비행 진행도 p일 때 공의 바닥 위치 {x, y}
  //  공 높이 = 낙하 지점까지 남은 거리 × descent(떨어지는 기울기). 예: 0.55면 2m 앞에서 1.1m 높이
  overZone(m, ballAt, T, landing, descent, canJump = true) {
    if (!ballAt) return null;
    const reach = this.overReach(m.r);
    let jumpHit = null;
    for (let p = 0.5; p <= 1.0001; p += 0.01) {
      const g = ballAt(p);
      const b = { x: g.x, y: g.y, h: dist(g, landing) * descent };
      if (b.h < this.OVER_MIN_H) continue;
      const pos = m.track[Math.min(m.track.length - 1, Math.round((p * T) / m.dt))];
      if (Math.hypot(b.x - pos.x, b.y - pos.y) > m.ranges.recv) continue; // 몸 옆 리시브 범위 안으로 지나가야 함
      if (b.h <= reach.stand) return { zone: 'over', p, point: b, pos };
      if (canJump && b.h <= reach.jump && !jumpHit) jumpHit = { zone: 'overJump', p, point: b, pos };
    }
    return jumpHit;
  },

  // 한 선수가 받을 수 있는 가장 좋은 방법 { zone, contact(오버핸드면 공을 맞힌 곳) }
  bestZone(m, landing, ballAt, T, descent = 0.55, speed, cut = 0) {
    const g = this.groundZone(m, landing, speed, cut);
    const o = this.overZone(m, ballAt, T, landing, descent, !cut);
    const pen = (z) => (z ? this.ZONE[z].penalty : 999);
    if (o && pen(o.zone) < pen(g)) return { zone: o.zone, contact: o };
    return { zone: g, contact: null };
  },

  // ---------- 리시브 한 번 전체 계산 ----------
  //  서브를 치는 순간 공이 떨어질 때까지 선수들의 움직임을 미리 계산해 둡니다. (화면은 이걸 다시 보여줌)
  //  receivers: 상대 선수들, landing: 실제 낙하 지점, pres: 선수별 서브 전 예측 원
  //  opts: { flight(초), power, timing, move, spin, floaty(플로터 계열), penalty, receiverPenalty(i),
  //          chase 우리 블록에 맞은 공이라 나가면 실점 (아웃으로 보여도 끝까지 쫓아감),
  //          ballAt(p) 공의 바닥 위치, descent 공이 떨어지는 기울기, ballSpeed 공 속도(m/초, 없으면 팬케이크 안 함) }
  planReceive(receivers, landing, pres, opts, rand = Math.random) {
    const T = opts.flight;
    // 수비 인지 범위에 공이 들어오는 선수는 모두 움직임 (아무도 없으면 가장 가까운 선수)
    //  opts.skip = 리시브하지 않는 선수 번호들 (토스 자리로 뛰어가는 세터)
    const skip = opts.skip || [];
    const can = receivers.map((r, i) => i).filter((i) => !skip.includes(i));
    let involved = can.filter((i) => dist(receivers[i], landing) <= this.receiveRanges(receivers[i]).aware);
    if (!involved.length) {
      involved = [can.map((i) => ({ i, d: dist(receivers[i], landing) })).sort((a, b) => a.d - b.d)[0].i];
    }
    const movers = involved.map((i) => this.simulateMover(i, receivers[i], landing, pres ? pres[i] : null, T, rand, opts.firstGuess, opts.chase));
    const tracks = {}, wfs = {};
    movers.forEach((m) => { tracks[m.i] = m.track; wfs[m.i] = m.wf; });

    // 받는 선수 = 공에 가장 가까이 간 선수 (넘어진 선수는 빼고)
    const up = movers.filter((m) => !(m.wf && m.wf.fell));
    const pool = up.length ? up : movers;
    let main = pool.slice().sort((a, b) => dist(a.end, landing) - dist(b.end, landing))[0];

    const plan = {
      idx: main.i, pre: main.pre, post: main.post, ranges: main.ranges, start: main.start,
      track: main.track, tracks, wfs, dt: main.track.length > 1 ? 1 / 30 : 1 / 30,
      wrongFoot: main.wf, moveDist: main.moved, involved,
      thinksIn: this.isIn(main.post.c1), actualIn: this.isIn(landing),
      zone: null, contact: null, touched: false, miscomm: null, notes: [],
    };
    const setMain = (m) => {
      main = m;
      Object.assign(plan, { idx: m.i, pre: m.pre, post: m.post, ranges: m.ranges, start: m.start, track: m.track,
        wrongFoot: m.wf, moveDist: m.moved });
    };

    movers.forEach((m) => {
      if (!m.wf) return;
      const who = movers.length > 1 ? `${m.r.name}: ` : '';
      plan.notes.push(who + (m.wf.fell ? '역동작에 걸려 넘어졌어요! 공을 못 받아요'
        : `역동작! ${m.wf.stop.toFixed(2)}초 멈칫${m.wf.insidePre ? ' (예측 범위 안이라 확률↓였는데 걸림)' : ''}`));
    });
    if (main.wf && main.wf.fell) { plan.grade = '='; return plan; }

    if (!plan.thinksIn && !opts.chase) {
      if (plan.actualIn) plan.notes.push('아웃으로 판단하고 안 받았는데 라인에 걸려 인!');
      else plan.notes.push('아웃으로 보고 공을 보냄 (판단 정확)');
      plan.grade = '=';
      return plan;
    }

    let best = this.bestZone(main, landing, opts.ballAt, T, opts.descent, opts.ballSpeed, opts.reachCut);

    // 미스커뮤니케이션: 공이 두 선수의 수비 인지 범위가 겹친 곳 가운데 띠에 떨어졌을 때 (위 MISCOMM)
    //  같이 받으려는 선수끼리만 생겨요. 블록에 뜬 선수(delay > 0)는 이미 블록을 했으니 서로 미룰 일이 없어서 빼요
    const talkers = this.miscommGroup(involved.filter((i) => !(receivers[i].delay > 0))
      .map((i) => ({ i, x: receivers[i].x, y: receivers[i].y, aware: this.receiveRanges(receivers[i]).aware, teamwork: receivers[i].teamwork })), landing)
      .map((r) => r.i).sort((a, b) => a - b);
    if (talkers.length && best.zone) {
      const list = talkers.map((i) => receivers[i]);
      const lv = this.teamworkOf(list), chance = this.miscommChance(lv);
      if (rand() < chance) {
        const names = list.map((r) => r.name).join('·');
        const canBarely = list.some((r) => r.reflex >= this.BARELY_REFLEX);
        const roll = rand();
        let type = 'push';
        if (roll < this.MISCOMM_TYPES.collide) type = 'collide';
        else if (roll < this.MISCOMM_TYPES.collide + this.MISCOMM_TYPES.barely && canBarely) type = 'barely';
        plan.miscomm = { type, chance, lv, names, who: talkers };
        if (type === 'push') {
          plan.notes.push(`미스커뮤니케이션! ${names} 서로 미루다 리시브 실패 (팀워크 LV${lv})`);
          plan.grade = '=';
          return plan;
        }
        if (type === 'collide') {
          plan.notes.push(`미스커뮤니케이션! ${names} 동시에 달려들다 충돌 (부상 위험, 팀워크 LV${lv})`);
        } else {
          // 서로 미루다 수비 스텝이 좋은 선수가 늦게 간신히 받음 → 한 단계 나쁜 방법으로 처리
          const taker = movers.filter((m) => talkers.includes(m.i) && !(m.wf && m.wf.fell)).sort((a, b) => b.r.step - a.r.step)[0];
          if (taker && taker !== main) setMain(taker);
          best = this.bestZone(main, landing, opts.ballAt, T, opts.descent, opts.ballSpeed, opts.reachCut);
          if (best.zone) {
            const k = this.ZONE_ORDER.indexOf(best.zone);
            if (k >= 0) best.zone = this.ZONE_ORDER[Math.min(2, k + 1)];
            else if (best.zone === 'over') best.zone = 'overJump';
          }
          plan.notes.push(`미스커뮤니케이션! 서로 미루다 ${main.r.name} 선수가 간신히 받음 (팀워크 LV${lv})`);
        }
      }
    }

    plan.zone = best.zone;
    plan.contact = best.contact;
    if (plan.zone === 'pancake') { // 손이 바닥에 먼저 들어가야 해요. 늦으면 못 받은 것
      const chance = this.pancakeChance(main.r, opts.ballSpeed);
      plan.pancake = { chance, ok: rand() < chance };
      if (!plan.pancake.ok) plan.zone = null;
    }
    if (!plan.zone) {
      plan.notes.push(plan.pancake ? '팬케이크를 했지만 손이 한발 늦음' : '다이빙 범위 밖이라 닿지 못함');
      plan.grade = '=';
      return plan;
    }
    if (!plan.actualIn && opts.chase) plan.notes.push('블록 맞고 나가는 공을 끝까지 쫓아감');
    else if (!plan.actualIn && !plan.contact) plan.notes.push('아웃 공을 인으로 잘못 보고 받아 버렸어요!');
    else if (!plan.actualIn) plan.notes.push('아웃될 공을 머리 위에서 받아 버렸어요!');
    const z = this.ZONE[plan.zone];
    plan.notes.push(`${z.label}에서 ${z.how}`);
    const outsidePre = main.pre && dist(landing, main.pre) > main.pre.r;
    if (outsidePre) plan.notes.push('서브 전 예측 범위 밖으로 와서 리시브 ↓');

    let extra = opts.receiverPenalty ? opts.receiverPenalty(main.i) : 0;
    if (plan.miscomm && plan.miscomm.type === 'collide') extra += this.COLLIDE_PENALTY;
    if (plan.miscomm && plan.miscomm.type === 'barely') extra += this.BARELY_PENALTY;
    const res = this.judgeReception(main.r, {
      ...opts, zone: plan.zone, moveDist: main.moved, wrongFoot: !!main.wf, outsidePre, extra,
    }, rand);
    plan.touched = true;
    plan.grade = res.grade;
    plan.quality = res.quality;
    return plan;
  },

  // 서브 리시브는 닿기만 하면 리시브 점수가 이보다 낮을 때만 에이스예요 (다른 공은 -3). 그 위는 바로 넘어가는 공(/)
  SERVE_FAIL: -19,

  // ---------- 받는 점수에 능력치가 들어가는 만큼 (등급 1마다 점수) ----------
  //  서브는 팔로 정확히 보내는 리시브 기술이 가장 중요하고, 상대 공격은 빨라서 반사신경과 민첩성도 크게 봐요 (12/30 사용자 결정: 리시브 수치는 하나로)
  //  BASE = 모든 능력치가 보통인 선수의 점수. HIT_QUICK = 빠른 공격(속공)일수록 리시브 기술 대신 반사신경이 더 중요해져요
  TOUCH: {
    PASS: { BASE: 73, skill: 6.5, step: 0.8, reflex: 0.5, agility: 0 }, // 서브, 쉽게 넘어온 공
    HIT: { BASE: 73, skill: 3, step: 0.8, reflex: 3, agility: 2 },      // 스파이크·팁·블록 맞고 온 공
    HIT_QUICK: { skill: -1.5, reflex: 1.5 },
  },
  // 볼 변화·회전에 얼마나 흔들리는지 (1 = 보통 리시버). 반사신경과 민첩성이 좋으면 갑자기 바뀐 공에 맞춰 고쳐 받아요 (12/30 사용자 결정)
  TURN: { MID: 0.9, PER: 0.2, MIN: 0.4, MAX: 1.6 }, // MID = 보통 리시버의 두 능력치 평균 등급
  turnScale(r) {
    const K = this.TURN, able = (tierOf(r.reflex) + tierOf(r.agility)) / 2;
    return Math.max(K.MIN, Math.min(K.MAX, 1 + (K.MID - able) * K.PER));
  },

  // 리시브 판정 (공에 닿았을 때 등급 정하기)
  //  r: 리시버, o: { zone, moveDist, wrongFoot, outsidePre, power, timing, move, spin, floaty, penalty, extra, hit 상대 공격인지, quick 공격이 빠른 정도, failAt·overAt 이보다 낮으면 범실·바로 넘어감 }
  judgeReception(r, o, rand = Math.random) {
    const W = o.hit ? this.TOUCH.HIT : this.TOUCH.PASS, quick = o.hit ? o.quick || 0 : 0, Q = this.TOUCH.HIT_QUICK;
    let q = W.BASE;
    for (const k of ['skill', 'step', 'reflex', 'agility']) q += tierOf(r[k]) * (W[k] + (Q[k] || 0) * quick);
    if (o.floaty) q += 5 + tierOf(r.reflex); // 플로터·하이브리드는 더 ↑
    q -= o.power * 0.5;                // 서브가 셀수록 어려움
    q -= o.moveDist * o.moveDist * 3;  // 많이 움직일수록 어려움
    q -= this.ZONE[o.zone].penalty;    // 몸쪽 > 리시브 범위 > 다이빙 범위
    if (o.wrongFoot) q -= this.WRONG_FOOT_PENALTY;
    if (o.outsidePre) q -= 5;          // 예측 못 한 곳으로 옴
    if (o.timing === 'perfect') q -= 6; // 퍼펙트 타이밍은 더 날카로운 서브
    q -= ((o.move || 0) * 0.17 + (o.spin || 0) * 0.085) * this.turnScale(r); // 볼 변화(흔들리는 공)와 회전. 예측과 반응도 나빠져요 (SERVE_READ)
    q -= o.penalty || 0;               // 하이브리드 콤보, 갑작스러운 서브 같은 특수 효과
    q -= o.extra || 0;                 // 이 리시버만의 감점 (당황)
    q += gaussian(rand) * 14;          // 운

    let grade;
    // 팬케이크는 살짝 떠오르기만 해서 보통(!) 아니면 나쁨(-)이에요. 닿는지는 이미 확률(pancakeChance)로 정했으니 여기서 또 범실이 나지는 않아요
    if (o.zone === 'pancake') q = Math.max(6, Math.min(35.9, q));
    if (q >= 50) grade = '#';
    else if (q >= 36) grade = '+';
    else if (q >= 22) grade = '!';
    else if (q < (o.failAt ?? -3)) grade = '='; // 스파이크는 더 쉽게 튕겨 나가고(js/core/rally.js SPIKE_DIG), 서브는 덜 나가요(SERVE_FAIL)
    else if (q >= (o.overAt ?? 6)) grade = '-';
    else grade = '/';
    return { grade, quality: q };
  },

  // 코트 밖으로 0.8m 넘게 벗어나 보이면 "확실히 아웃"
  isFarOut(p) {
    const M = 0.8;
    return p.x < -M || p.x > this.COURT_W + M || p.y < -M || p.y > this.NET_Y + 1;
  },

  // 공이 코트 안에 떨어졌는지 (라인에 걸치면 인)
  isIn(p) {
    return this.outBy(p) <= 0 && p.y <= this.NET_Y;
  },
  // 사이드라인·뒷라인에서 벗어난 거리(m): 0 이하면 인 (안쪽이면 음수). 라인에 걸치면 인이라 공 반지름만큼 봐줘요
  outBy(p) {
    const BALL = 0.1;
    return Math.max(-p.x, p.x - this.COURT_W, -p.y) - BALL;
  },
};

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function randomInCircle(c, r, rand) {
  const ang = rand() * Math.PI * 2;
  const rr = Math.sqrt(rand()) * r;
  return { x: c.x + Math.cos(ang) * rr, y: c.y + Math.sin(ang) * rr };
}

function gaussian(rand) {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

if (typeof module !== 'undefined') module.exports = { RULES, dist };
