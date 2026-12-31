// =====================================================================
//  장면 파일 (계산만, 화면은 몰라요)
//  - "지금 이 순간" 선수·공이 어디에 있고 어느 쪽을 보는지 계산해요.
//  - 그리는 쪽(js/view/draw.js)은 여기서 위치를 받아서 그리기만 해요.
//    그림을 도트 → 2.5D → 다른 엔진으로 바꿔도 이 계산은 그대로 쓰면 돼요.
//  - 좌표는 전부 미터(m). 높이 h 도 미터.
// =====================================================================

// 우리 선수 위치: 서브 전에는 수비 자리(서버는 서브 자리), 랠리 중에는 타임라인
function ourPos(i) {
  if (inRally()) return tlPos(game.shot.tl, 'our:' + i, rallyT());
  if (game.phase === 'swap') return swapPos('our:' + i);
  if (game.phase === 'oppServe') return earlyPos('our', i, serveMotionT()); // 상대 서브를 받을 자리. 세터와 앞줄 미들·아포짓은 서브 동작이 시작되면 뛰어요
  // 우리 서브가 날아가는 동안: 서버가 베이스 자리로 들어와요 (js/core/game.js ourSwitchPos). 랠리 없이 끝나면(에이스·범실) 결과 화면에서도 그대로 이어져요
  const sh = game.shot;
  if (['flight', 'receive', 'result'].includes(game.phase) && sh && sh.hitAt != null && !sh.oppServe) return ourSwitchPos(i, now() - sh.hitAt);
  return i === game.serverIdx ? ourServeSpot(i) : game.ourStand[i];
}

// 리시버 위치 (서브가 날아오는 동안 미리 계산해 둔 움직임을 그대로 보여줌)
function receiverPos(i) {
  const base = game.opp[i];
  const shot = game.shot;
  const plan = shot && shot.rec && shot.rec.plan;
  const tr = plan && plan.tracks[i];
  if (inRally()) return { ...base, ...tlPos(shot.tl, 'opp:' + i, rallyT()) };
  if (game.phase === 'swap') return { ...base, ...swapPos('opp:' + i) };
  if (game.phase === 'oppServe') return { ...base, ...(i === match.rot.opp[0] ? oppServeSpot(i) : game.oppStand[i]) };
  if (!tr) {
    // 미리 뛰는 선수들: 우리 서버가 서브 동작을 시작하면 뛰어요. 서브가 네트에 걸려도(리시브 계산이 없음) 뛰던 대로 가요
    const t = game.phase === 'toss' ? serveMotionT() : shot && shot.motion != null && !shot.oppServe ? shot.motion + now() - shot.hitAt : 0;
    return t > 0 ? { ...base, ...earlyPos('opp', i, t) } : base;
  }
  const k = Math.min(tr.length - 1, Math.floor((now() - game.phaseStart) / plan.dt));
  if (game.phase === 'flight') return { ...base, ...tr[k] };
  const end = tr[tr.length - 1];
  // 받는 선수: 리시브 범위·다이빙·오버핸드로 받으면 공 쪽으로 몸을 뻗는 모습
  if (plan.idx === i && plan.touched && plan.zone !== 'body') {
    const target = shot.hitPoint || shot.landing;
    const p = game.phase === 'result' ? 1 : Math.min(1, (now() - game.phaseStart) / 0.25);
    const d = dist(end, target) || 1;
    const kk = (reachStep(plan, end, target) / d) * p;
    return { ...base, x: end.x + (target.x - end.x) * kk, y: end.y + (target.y - end.y) * kk };
  }
  // 못 받고 몸을 던진 선수도 공 쪽으로 날아가요
  if (plan.idx === i && !plan.touched && plan.actualIn && !(plan.wfs[i] && plan.wfs[i].fell)) {
    const d = dist(end, shot.landing), slide = game.phase === 'result' ? 1 : Math.min(1, (now() - game.phaseStart) / 0.25);
    const kk = fliesIn(planPose(plan, false, d)) ? (diveStep(end, shot.landing) / d) * slide : 0;
    return { ...base, x: end.x + (shot.landing.x - end.x) * kk, y: end.y + (shot.landing.y - end.y) * kk };
  }
  return { ...base, ...end };
}

// 코트 체인지 중 선수 위치 (js/core/game.js startSwap). ahead = 이만큼(m) 앞서간 자리 (보는 방향용)
function swapPos(key, ahead = 0) {
  const { pts, len } = game.swap.paths[key];
  let d = Math.min(len, (now() - game.phaseStart) * game.swap.speed + ahead);
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1], L = dist(a, b);
    if (d <= L && L > 0) return { x: a.x + ((b.x - a.x) * d) / L, y: a.y + ((b.y - a.y) * d) / L };
    d -= L;
  }
  return { ...pts[pts.length - 1] };
}
// 코트 체인지 중 보는 곳: 가는 쪽. 다 왔으면 네트 쪽
function swapLook(key, pos) {
  const q = swapPos(key, 1);
  return dist(q, pos) > 0.3 ? q : { x: pos.x, y: RULES.NET_Y };
}

// 서브 비행 진행도 0~1 (비행 중이 아니면 1)
function flightProgress() {
  if (!game.shot) return 0;
  if (game.phase !== 'flight') return 1;
  return Math.min(game.shot.flightEnd, (now() - game.phaseStart) / game.shot.flight);
}

// ---------- 랠리 타임라인 (js/core/rally.js) ----------
// 지금 시각에 보이는 글자·원·선
function activeMarks(t) {
  return game.shot.tl.marks.filter((m) => t >= m.t0 && t <= m.t1);
}
function rallyTags(key, t) {
  return activeMarks(t).filter((m) => m.type === 'tag' && m.key === key).map((m) => m.text);
}
// 화면 쪽(js/view/touch.js)이 채워 넣는 "보이는 공" 계산: 공이 그림 속 손에 닿게 길을 살짝 구부려요. 비어 있으면 계산 그대로
const ballShow = { rally: null, flight: null, serve: null };
const flightBallPos = (s, p) => (ballShow.flight ? ballShow.flight(s, p) : ballPath(s, p));
function rallyBallPos(t) {
  if (ballShow.rally) return ballShow.rally(t);
  const balls = game.shot.tl.balls;
  let s = balls[0];
  for (const b of balls) if (b.t0 <= t) s = b;
  return segAt(s, Math.max(0, Math.min(s.qEnd, (t - s.t0) / s.dur)));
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

// 서브 전 서버: { team, i, serve 서브 종류, q 0(공을 들고 있음)~1(때리는 순간), T 띄우는 데 걸리는 시간(초) }, 서브 전이 아니면 null
function servingNow() {
  const t = now() - game.phaseStart, ph = game.phase;
  if (ph === 'oppServe') {
    const T = MATCH_RULES.OPP_ANNOUNCE;
    return { team: 'opp', i: match.rot.opp[0], serve: game.pending && game.pending.prof && game.pending.prof.id, q: game.oppWait ? 0 : Math.min(1, t / T), T };
  }
  if (ph !== 'aim' && ph !== 'announce' && ph !== 'toss') return null;
  // 링이 다 줄어들기 전에, 노란 원과 겹칠 때(감독 모드는 정해진 순간) 때려요. 그 순간에 공이 손에 오게 맞춰요
  const at = isCoach() && game.auto ? 1 + game.auto.e : 1;
  const T = (game.ringTime || 1) * Math.max(0.1, 1 - at / RULES.RING_START);
  return { team: 'our', i: game.serverIdx, serve: game.serveId, q: ph === 'toss' ? Math.min(1, t / T) : 0, T };
}

// 지금 공 모습: cross = 낙하 지점 X 표시 (없으면 null)
//  balls = 그릴 공들 (지나온 길 잔상 → 지금 공 순서). rot = 줄무늬 회전 (null 이면 줄무늬 없음), alpha = 진하기
function ballView() {
  const out = { cross: null, balls: [] };
  const add = (x, y, h, rot = null, alpha = 1) => out.balls.push({ x, y, h, rot, alpha });
  const t = now() - game.phaseStart;
  const held = servingNow();
  if (held) {
    // 서버가 공을 들고 있거나 띄우는 중
    const b = ballShow.serve && ballShow.serve(held);
    const S = held.team === 'our' ? ourServeSpot(held.i) : oppServeSpot(held.i), d = held.team === 'our' ? -0.3 : 0.3;
    if (b) add(b.x, b.y, b.h);
    else add(S.x + d, S.y + d, 1.2 + Math.sin(held.q * Math.PI * 0.85) * 3);
  } else if (game.phase === 'flight') {
    const s = game.shot;
    const p = Math.min(s.flightEnd, t / s.flight);
    // 지나온 길(잔상)을 그려서 휘거나 흔들리는 게 보이게
    for (let q = 0.02; q < p - 0.01; q += 0.02) {
      const b = flightBallPos(s, q);
      add(b.x, b.y, b.h, null, 0.06 + (q / p) * 0.3);
    }
    const b = flightBallPos(s, p);
    add(b.x, b.y, b.h, ballRotation(s, t));
  } else if (inRally()) {
    // 랠리 중 공: 지금 날아가는 구간 + 지나온 길
    const rt = rallyT();
    const balls = game.shot.tl.balls;
    let s = balls[0];
    for (const b of balls) if (b.t0 <= rt) s = b;
    const q = Math.max(0, Math.min(s.qEnd, (rt - s.t0) / s.dur));
    for (let k = 0.04; k < q - 0.02; k += 0.04) {
      const b = rallyBallPos(s.t0 + k * s.dur);
      add(b.x, b.y, b.h, null, 0.1 + (k / q) * 0.25);
    }
    const b = rallyBallPos(rt);
    add(b.x, b.y, b.h);
  } else if (game.phase === 'receive' || game.phase === 'result') {
    const s = game.shot;
    if (!s) return out;
    const p = game.phase === 'result' ? 1 : Math.min(1, t / s.passT);
    const st = s.hitPoint || s.landing;
    const x = st.x + (s.dest.x - st.x) * p;
    const y = st.y + (s.dest.y - st.y) * p;
    const startH = s.outcome === 'net' ? 1.6 : s.hitPoint ? s.hitPoint.h : 0;
    const endH = 0;
    const h = startH * (1 - p) + endH * p + s.arc * 4 * p * (1 - p);
    out.cross = { x: s.landing.x, y: s.landing.y }; // 낙하 지점 표시
    add(x, y, h);
  }
  return out;
}

// 선수가 바라보는 곳 (공 또는 서버 쪽). 랠리 중이면 key = 'opp:2' 같은 타임라인 키, 아니면 상대 선수 번호
function lookAt(pos, key) {
  let look = game.phase === 'oppServe' ? { x: pos.x, y: RULES.COURT_L } : ourServeSpot(); // 상대 서브 전: 상대 선수는 네트 쪽을 봐요
  if (game.shot && game.phase === 'flight') look = ballPath(game.shot, flightProgress());
  if (inRally()) {
    // 랠리: 공을 봐요. 세터는 토스하러 출발하면 네트 기준 오른쪽으로 몸을 돌림
    const t = rallyT();
    const face = activeMarks(t).find((m) => m.type === 'face' && m.key === key);
    look = face ? { x: pos.x + face.dir.x, y: pos.y + face.dir.y } : rallyBallPos(t);
  }
  return look;
}

// 지금 리시버 상태 글자 (역동작 / 넘어짐)
function receiverStatus(i) {
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  if (!plan) return null;
  const mc = plan.miscomm;
  if (mc && game.phase !== 'flight' && (mc.who || plan.involved).includes(i)) {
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

// 미스커뮤니케이션이 생길 수 있는 띠 (두 선수의 수비 인지 범위가 겹친 곳의 가운데, rules.js miscommGroup)
//  코트를 OVERLAP_GRID(m) 칸으로 나눠서 띠에 들어가는 칸의 가운데 점 목록. 선수 자리가 바뀌면 다시 계산해요
const OVERLAP_GRID = 0.1;
let overlapCache = null;
function overlapCells() {
  const G = OVERLAP_GRID;
  if (!overlapCache) {
    overlapCache = [];
    // 자리는 미리 뛰는 선수가 다 뛰어간 자리로
    const at = game.opp.map((r, i) => ({ i, ...earlyPos('opp', i, 99), aware: RULES.receiveRanges(r).aware, teamwork: r.teamwork }));
    for (let x = G / 2; x < RULES.COURT_W; x += G) {
      for (let y = G / 2; y < RULES.NET_Y; y += G) {
        const skip = game.form ? earlySkip(game.form.opp.early, game.form.opp.runner, { x, y }) : []; // 이곳에 떨어지는 서브를 안 받는 선수
        const near = at.filter((q) => !skip.includes(q.i) && dist(q, { x, y }) <= q.aware);
        if (RULES.miscommGroup(near, { x, y }).length) overlapCache.push([x, y]);
      }
    }
  }
  return overlapCache;
}

// ---------- 선수 동작 (도트 그림용) ----------
//  "지금 이 선수가 무슨 동작을 하는지"만 계산해요. 어떤 그림으로 보일지는 js/view/sprites.js 가 정해요.
//  돌려주는 값: null(특별한 동작 없음: 기본 자세나 달리기) 또는
//   { kind, q, side, serve }
//    kind = receive(언더 리시브) dig(디그) over(오버핸드 리시브) overJump(점프 오버핸드) dive(몸 던지기) pancake(팬케이크) set(토스) setJump(점프 토스)
//           spike(스파이크) tip(팁) block(블록) serve(서브 때림) serveHold(서브 전 공 들고) serveToss(공 띄우기) fall(넘어짐)
//           cheer(득점 기쁨) sad(실점)
//    q = 기준 순간(공에 닿는 순간·뛰는 순간)에서 지난 시간(초). 기준 순간 전이면 음수. serveToss 는 0~1 (공을 얼마나 띄웠는지)
//    side = 공이 몸의 어느 쪽에 있었는지 (코트 x 차이, 몸 던지는 방향), serve = 서브 종류
const POSE_WIN = {
  receive: [-0.4, 0.35], dig: [-0.4, 0.35], over: [-0.35, 0.3], overJump: [-0.45, 0.4], dive: [-0.35, 0.8], pancake: [-0.35, 1.2],
  set: [-0.4, 0.3], setJump: [-0.45, 0.4], spike: [-0.75, 0.45], tip: [-0.75, 0.45],
  block: [-0.45, 0.5], serve: [-0.05, 0.45], fall: [0, 1.6],
};
// 뛰었다가 발이 바닥에 닿을 때까지 (초, 아래 poseLift 의 끝)
const LAND_T = { block: 0.42, spike: 0.34, tip: 0.34 };
const JUMP_SERVES = ['jumpFloat', 'jumpSpike'];
const UNDER_SERVES = ['under', 'side', 'highBall', 'banana']; // 아래나 옆에서 치는 서브 (js/core/serves.js FLIGHT 의 contact 가 낮은 것)

function poseAt(team, i) {
  const key = team + ':' + i;
  if (inRally()) {
    const tl = game.shot.tl, rt = rallyT();
    let best = null, air = null;
    for (const e of tl.poses || []) {
      if (e.key !== key || !POSE_WIN[e.kind]) continue;
      const w = POSE_WIN[e.kind], q = poseClock(e, rt);
      if (LAND_T[e.kind] && q >= 0 && q < LAND_T[e.kind]) air = e;
      if (q >= w[0] && q <= w[1] && (!best || e.t > best.t)) best = e;
    }
    // 뛴 선수가 바로 다음 동작(블록 뒤 수비 등)을 해야 하면, 공중에서 자세가 바뀌지 않게 조금 빨리 내려온 다음에 해요
    if (air && best && best !== air) {
      const land = LAND_T[air.kind], quick = Math.max(0.18, Math.min(land, best.t - air.t - 0.15)), q = rt - air.t;
      if (q < quick) return { kind: air.kind, q: (q * land) / quick, side: 0, serve: null };
    }
    if (best) return { kind: best.kind, q: poseClock(best, rt), side: best.side || 0, serve: best.serve || null };
    // 랠리가 끝나면 득점한 팀은 기뻐하고, 실점한 팀은 아쉬워해요
    const tEnd = tl.end - RALLY_RULES.END_SHOW;
    if (tl.win && tl.win.team && rt > tEnd + 0.15) return { kind: tl.win.team === team ? 'cheer' : 'sad', q: rt - tEnd };
    return null;
  }
  const t = now() - game.phaseStart;
  // 서버
  const sv = servingNow();
  if (sv && sv.team === team && sv.i === i) return sv.q > 0 ? { kind: 'serveToss', q: sv.q, serve: sv.serve } : { kind: 'serveHold', q: 0 };
  if (team === 'our' && i === game.serverIdx) {
    if (game.phase === 'flight' && t <= POSE_WIN.serve[1] && game.shot) return { kind: 'serve', q: t, serve: game.shot.serveId };
  }
  // 우리 서브를 받는 상대 리시버 (랠리 전)
  const plan = team === 'opp' && game.shot && !game.shot.oppServe && game.shot.rec && game.shot.rec.plan;
  if (plan && ['flight', 'receive', 'result'].includes(game.phase)) {
    const wf = plan.wfs && plan.wfs[i];
    if (wf && wf.fell) {
      const q = game.phase === 'flight' ? poseClock(poseOf(key, 'fall', RULES.REACTION, game.opp[i]), t) : 0.8;
      return q >= 0 ? { kind: 'fall', q } : null;
    }
    if (i !== plan.idx) return null;
    const hp = game.shot.hitPoint || game.shot.landing, me = receiverPos(i);
    const kind = plan.touched || plan.actualIn ? planPose(plan, false, dist(receiverEnd(i), hp)) : null;
    if (!kind) return null;
    const tc = game.shot.flight * (game.shot.flightEnd ?? 1);
    const q = game.phase === 'flight' ? t - tc : game.phase === 'receive' ? t : 0.2;
    const w = POSE_WIN[kind];
    return q >= w[0] && q <= w[1] ? { kind, q, side: hp ? hp.x - me.x : 0 } : null;
  }
  return null;
}

// 동작 때문에 몸이 바닥에서 뜬 높이(m). p = 선수 (점프력 jump cm)
function poseLift(pose, p) {
  if (!pose) return 0;
  const J = ((p && p.jump) || 50) / 100;
  const arc = (q, t0, t1, k) => { const w = (q - t0) / (t1 - t0); return w > 0 && w < 1 ? J * k * 4 * w * (1 - w) : 0; };
  switch (pose.kind) {
    // 3등신이라 팔이 짧아서, 손이 네트 위로 올라가도록 실제 점프력보다 높이 뛰어 보여요 (화면만)
    case 'spike': case 'tip': return arc(pose.q, -0.42, 0.34, 1.7);
    case 'block': return arc(pose.q, -0.3, 0.42, 1.15);
    case 'setJump': return arc(pose.q, -0.35, 0.3, 0.6);
    case 'overJump': return arc(pose.q, -0.3, 0.3, 0.7);
    case 'serve': return JUMP_SERVES.includes(pose.serve) ? J * (pose.serve === 'jumpSpike' ? 1.3 : 0.8) * Math.max(0, 1 - Math.pow(Math.max(0, pose.q) / 0.34, 2)) : 0;
    case 'serveToss': return JUMP_SERVES.includes(pose.serve) && pose.q > 0.85 ? J * (pose.serve === 'jumpSpike' ? 1.3 : 0.8) * Math.sin(((pose.q - 0.85) / 0.15) * Math.PI / 2) : 0;
    default: return 0;
  }
}
