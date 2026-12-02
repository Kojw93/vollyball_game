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

  // ---------- 네트 관련 ----------
  // 조준 가능한 가장 네트 가까운 곳: 네트에서 minGap(m) 만큼 떨어진 곳까지만
  //  → "너무 네트 앞에 떨어지는 비현실적인 서브"를 막아요
  clampTarget(t, minGap) {
    return { x: t.x, y: Math.min(t.y, this.NET_Y - minGap) };
  },

  // 이번 서브가 네트에 걸릴 확률
  //  기본(서브 종류 + 타점 + 강약) + 강하게 칠 때 네트 가까이 노리면 더 올라감
  netChance(profile, target) {
    let p = profile.netChance;
    const d = this.NET_Y - target.y; // 네트에서 목표까지 거리(m)
    if (profile.mode === 'strong' && d < 4) p += (4 - d) * 0.04;
    return Math.min(0.6, p);
  },

  // 떨어지는 지점이 네트 바로 앞이면: 아주 가까우면 네트, 아니면 갈 수 있는 가장 가까운 곳으로
  fixLanding(landing, minGap) {
    const limit = this.NET_Y - minGap;
    if (landing.y <= limit) return { landing, net: false };
    if (landing.y > this.NET_Y - minGap * 0.4) return { landing: { x: landing.x, y: this.NET_Y + 0.15 }, net: true };
    return { landing: { x: landing.x, y: limit }, net: false };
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
  //  리시버 능력치(1~10):
  //    skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 궤적 예측
  //  신체(cm): height 키, wingspan 윙스팬, jump 점프력
  // =================================================================

  // ---------- 세 겹 원: 몸쪽 / 리시브 범위 / 다이빙 범위 (반지름, m) ----------
  //  몸쪽: 기본 리시브, 확률 높음
  //  리시브 범위: 사이드 리시브·니드롭 (키·윙스팬, 반사신경·민첩성이 넓혀 줌)
  //  다이빙 범위: 다이빙·롤링·한손 리시브 (키·윙스팬·점프력이 넓혀 줌)
  receiveRanges(r) {
    const body = 0.45;
    const recv = 0.9 + (r.wingspan - 185) * 0.006 + (r.height - 185) * 0.004
      + r.reflex * 0.02 + r.agility * 0.02;
    const dive = recv + 0.5 + (r.wingspan - 185) * 0.006 + (r.height - 185) * 0.004 + (r.jump - 50) * 0.012;
    const R = Math.max(body + 0.2, recv);
    return { body, recv: R, dive: Math.max(R + 0.3, dive) };
  },

  // 움직이는 속도(m/초): 스텝이 좋을수록 빨라서 받을 수 있는 곳이 넓어짐
  moveSpeed(r) {
    return 1.2 + r.step * 0.12;
  },

  // 리시브 구역별 리시브 점수 감소
  ZONE: {
    body: { label: '몸쪽', how: '기본 리시브', penalty: 0 },
    recv: { label: '리시브 범위', how: '사이드 리시브·니드롭', penalty: 10 },
    dive: { label: '다이빙 범위', how: '다이빙·롤링·한손 리시브', penalty: 24 },
  },

  // ---------- 궤적 예측 1: 서브 전 예측 범위 ----------
  //  서버가 정한 서브 범위(목표 원)를 보고 리시버가 "여기 오겠다" 예측하는 원
  //  예측이 높을수록: 원이 크고, 원 중심이 서버의 목표 중심과 가까울 가능성이 높음
  preServePrediction(r, target, serverRadius, rand = Math.random) {
    const P = r.predict;
    const radius = serverRadius * (0.8 + P * 0.08);
    const maxOff = 0.3 + (10 - P) * 0.35;
    const off = maxOff * rand();
    const ang = rand() * Math.PI * 2;
    return { x: target.x + Math.cos(ang) * off, y: target.y + Math.sin(ang) * off, r: radius };
  },

  // ---------- 궤적 예측 2: 서브 후 낙하 예상 범위 ----------
  //  서브를 치는 순간 새로 보이는 원. 공이 떨어질 때가 가까워질수록 작아짐
  //  c0 = 처음 예상 중심, c1 = 마지막 예상 중심 (실제 낙하 지점과 조금 다를 수 있음)
  //  예측이 높을수록 처음부터 실제 낙하 지점에 가깝고, 마지막에 틀릴 확률도 낮음
  postPrediction(r, landing, rand = Math.random) {
    const P = r.predict;
    const e0 = (0.4 + (10 - P) * 0.18) * Math.sqrt(rand());
    const a0 = rand() * Math.PI * 2;
    const c0 = { x: landing.x + Math.cos(a0) * e0, y: landing.y + Math.sin(a0) * e0 };
    let c1 = { x: landing.x, y: landing.y };
    if (rand() < 0.85 - P * 0.06) {           // 예측 1 → 79%, 5 → 55%, 10 → 25% 확률로 마지막 예상이 틀림
      const e1 = (0.3 + (10 - P) * 0.09) * (0.4 + 0.6 * rand()); // 틀리는 거리: 예측 1 → 최대 1.1m, 10 → 최대 0.3m
      const a1 = rand() * Math.PI * 2;
      c1 = { x: landing.x + Math.cos(a1) * e1, y: landing.y + Math.sin(a1) * e1 };
    }
    return { c0, c1, r0: 1.4 + (10 - P) * 0.12, r1: 0.25 + (10 - P) * 0.03 };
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
    const fall = rand() < Math.max(0, 6 - r.agility) * 0.08; // 민첩성 1 → 40%, 5 → 8%, 6 이상 → 0%
    return { angle: diff, insidePre, stop: 0.55 - r.agility * 0.035, fell: fall };
  },

  // 민첩성: 상태이상(당황) 회복이 빨라서 당황 감점이 줄어듦 (민첩성 1 → 104%, 10 → 50%)
  panicScale(r) {
    return 1.1 - r.agility * 0.06;
  },

  // ---------- 리시브 한 번 전체 계산 ----------
  //  서브를 치는 순간 공이 떨어질 때까지 리시버의 움직임을 미리 계산해 둡니다. (화면은 이걸 다시 보여줌)
  //  receivers: 상대 선수들, landing: 실제 낙하 지점, pres: 선수별 서브 전 예측 원
  //  opts: { flight(초), power, timing, move, spin, floaty(플로터 계열), penalty, receiverPenalty(i) }
  planReceive(receivers, landing, pres, opts, rand = Math.random) {
    const T = opts.flight;
    const order = receivers.map((r, i) => ({ i, d: dist(r, landing) })).sort((a, b) => a.d - b.d);
    const idx = order[0].i;
    const seam = order[1] && order[1].d - order[0].d < 0.8; // 두 선수 사이(심)
    const r = receivers[idx];
    const pre = pres ? pres[idx] : null;
    const post = this.postPrediction(r, landing, rand);
    const ranges = this.receiveRanges(r);
    const start = { x: r.x, y: r.y };
    const wf = this.checkWrongFoot(start, pre, post.c0, r, rand);
    const go = this.REACTION + (wf ? wf.stop : 0);
    const speed = this.moveSpeed(r);

    // 움직임: 낙하 예상 중심을 몸 앞에 두려고 따라감
    const DT = 1 / 30;
    const pos = { ...start };
    const track = [{ ...pos }];
    let moved = 0;
    for (let t = DT; t <= T + 1e-9; t += DT) {
      if (!(wf && wf.fell) && t > go) {
        const c = this.predAt(post, t / T);
        if (!this.isFarOut(c)) { // 확실히 아웃으로 보이는 공은 더 따라가지 않음
          const dx = c.x - pos.x, dy = c.y - pos.y, d = Math.hypot(dx, dy);
          if (d > ranges.body * 0.5) {
            const step = Math.min(speed * DT, d - ranges.body * 0.5);
            pos.x += (dx / d) * step; pos.y += (dy / d) * step; moved += step;
          }
        }
      }
      track.push({ ...pos });
    }

    const plan = { idx, pre, post, ranges, start, track, dt: DT, wrongFoot: wf, moveDist: moved, seam,
      thinksIn: this.isIn(post.c1), actualIn: this.isIn(landing), zone: null, touched: false, notes: [] };

    if (wf) plan.notes.push(wf.fell ? '역동작에 걸려 넘어졌어요! 공을 못 받아요'
      : `역동작! ${wf.stop.toFixed(2)}초 멈칫${wf.insidePre ? ' (예측 범위 안이라 확률↓였는데 걸림)' : ''}`);
    if (wf && wf.fell) { plan.grade = '='; return plan; }

    if (!plan.thinksIn) {
      if (plan.actualIn) plan.notes.push('아웃으로 판단하고 안 받았는데 라인에 걸려 인!');
      else plan.notes.push('아웃으로 보고 공을 보냄 (판단 정확)');
      plan.grade = '=';
      return plan;
    }

    const d = dist(pos, landing);
    plan.zone = d <= ranges.body ? 'body' : d <= ranges.recv ? 'recv' : d <= ranges.dive ? 'dive' : null;
    if (!plan.zone) {
      plan.notes.push('다이빙 범위 밖이라 닿지 못함');
      plan.grade = '=';
      return plan;
    }
    if (!plan.actualIn) plan.notes.push('아웃 공을 인으로 잘못 보고 받아 버렸어요!');
    const z = this.ZONE[plan.zone];
    plan.notes.push(`${z.label}에서 ${z.how}`);
    const outsidePre = pre && dist(landing, pre) > pre.r;
    if (outsidePre) plan.notes.push('서브 전 예측 범위 밖으로 와서 리시브 ↓');

    const res = this.judgeReception(r, {
      ...opts, zone: plan.zone, moveDist: moved, wrongFoot: !!wf, outsidePre, seam,
      extra: opts.receiverPenalty ? opts.receiverPenalty(idx) : 0,
    }, rand);
    plan.touched = true;
    plan.grade = res.grade;
    plan.quality = res.quality;
    return plan;
  },

  // 리시브 판정 (공에 닿았을 때 등급 정하기)
  //  r: 리시버, o: { zone, moveDist, wrongFoot, outsidePre, seam, power, timing, move, spin, floaty, penalty, extra }
  judgeReception(r, o, rand = Math.random) {
    let q = 34 + r.skill * 6.5;        // 리시브 기술
    q += r.step * 0.8;                 // 스텝: 리시브 확률 소폭 ↑
    q += r.reflex * 0.5;               // 반사신경: 모든 서브 조금 ↑
    if (o.floaty) q += r.reflex * 1.0; //   플로터·하이브리드는 더 ↑
    q -= o.power * 0.5;                // 서브가 셀수록 어려움
    q -= o.moveDist * o.moveDist * 3;  // 많이 움직일수록 어려움
    q -= this.ZONE[o.zone].penalty;    // 몸쪽 > 리시브 범위 > 다이빙 범위
    if (o.wrongFoot) q -= this.WRONG_FOOT_PENALTY;
    if (o.outsidePre) q -= 5;          // 예측 못 한 곳으로 옴
    if (o.seam) q -= 8;                // 두 선수 사이(심)에 떨어지면 서로 미룸
    if (o.timing === 'perfect') q -= 6; // 퍼펙트 타이밍은 더 날카로운 서브
    q -= (o.move || 0) * 0.2;          // 볼 변화(흔들리는 공)
    q -= (o.spin || 0) * 0.1;          // 회전
    q -= o.penalty || 0;               // 하이브리드 콤보, 갑작스러운 서브 같은 특수 효과
    q -= o.extra || 0;                 // 이 리시버만의 감점 (당황)
    q += gaussian(rand) * 14;          // 운

    let grade;
    if (q >= 50) grade = '#';
    else if (q >= 36) grade = '+';
    else if (q >= 22) grade = '!';
    else if (q >= 6) grade = '-';
    else if (q >= -3) grade = '/';
    else grade = '=';
    return { grade, quality: q };
  },

  // 코트 밖으로 0.8m 넘게 벗어나 보이면 "확실히 아웃"
  isFarOut(p) {
    const M = 0.8;
    return p.x < -M || p.x > this.COURT_W + M || p.y < -M || p.y > this.NET_Y + 1;
  },

  // 공이 코트 안에 떨어졌는지 (라인에 걸치면 인)
  isIn(p) {
    const BALL = 0.1;
    return p.x >= -BALL && p.x <= this.COURT_W + BALL && p.y >= -BALL && p.y <= this.NET_Y;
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
