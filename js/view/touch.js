// =====================================================================
//  공과 손 맞추기 파일 (12/23 사용자: 공과 동작이 따로 노는 느낌)
//  - 계산에서는 공이 바닥 근처에서 받아지거나 손보다 높은 곳에서 토스돼서, 그대로 그리면 공이 손에 안 닿아요.
//    그래서 보이는 공만, 닿는 순간에 그림 속 손(팔)을 지나가게 길을 살짝 구부려요. 경기 계산과 결과는 그대로예요.
//  - 블록에 맞은 공은 공격수 손 → 블로커 손 → 튕긴 길로 보여줘요 (공 구간의 via, js/core/rally.js).
//  - 닿는 순간 앞뒤로는 선수가 보는 방향도 고정해요. 공이 몸 가까이 오면 보는 방향이 휙휙 바뀌어서 손 위치가 달라지거든요.
//  - js/core/scene.js 의 rallyBallPos · flightBallPos 가 여기 값을 써요. 탑뷰는 선수가 원이라 안 써요.
// =====================================================================

const TOUCH = {
  VIA: 0.07,   // 공격수 손에서 블로커 손까지 가는 시간 (초)
  STEP: 0.45,  // 스파이크: 손이 공에 오도록 선수를 뒤로 옮겨 보여주는 시간 (초, 앞뒤로 부드럽게)
  HIT_H: 2.6,  // 스파이크 공은 적어도 이 높이(m)에서 맞아요 (네트 2.24m 를 넘어가게)
  NET_H: 2.42, // 네트를 넘어가는 공은 적어도 이 높이(m)로 넘어가요 (네트 2.24m + 공 반지름)
  OWN: 0.35,   // 넘어온 공은 받는 팀 코트 안으로 적어도 이만큼(m) 들어와서 팔에 닿아요 (네트 바로 앞에서 받을 때)
  BACK: 0.9,   // 그때 받는 선수를 네트에서 뒤로 옮겨 보여주는 거리는 많아야 이만큼 (m)
  FAR: 2.2,    // 공이 선수에게서 이만큼(m)보다 멀면 안 맞춰요
};

// 그림마다 공이 닿는 자리 [가로, 세로] (그림 왼쪽 위에서 몇 칸). recv · dig(낮게) · reach(옆으로) = 모은 팔 위, set = 두 손 사이 위, hit · tip · serveHit = 손끝, block = 네트 쪽 손, hold = 공 든 손, tossUp = 띄우는 손, underHit = 아래에서 치는 주먹
//  그림을 새로 만들면 여기도 재서 넣어요. 없는 그림은 HAND_ANY 를 써요
const HANDS = {
  real: { side_recv: [79, 34], side_set: [28, 5], side_spike: [68, 3], side_block: [35, 6],
    front_recv: [64, 45], front_set: [26, 5], front_spike: [74, 4], front_block: [25, 5],
    back_recv: [54, 52], back_set: [27, 4], back_spike: [73, 3], back_block: [32, 4] },
  avatar: {
    side_recv: [68, 57], side_set: [47, 9], side_block: [63, 12], side_dig: [62, 72], side_hit: [27, 0], side_hold: [62, 66], side_reach: [90, 56], side_serveHit: [18, 7], side_tip: [23, 5], side_tossUp: [67, 14], side_underHit: [64, 61],
    side_hitL: [68, 3], side_tipL: [69, 12], side_serveHitL: [63, 4], side_tossUpL: [78, 27], side_underHitL: [66, 63],
    front_recv: [30, 82], front_set: [33, 13], front_block: [52, 9], front_dig: [33, 86], front_hit: [8, 2], front_hold: [29, 75], front_reach: [84, 63], front_serveHit: [7, 3], front_tip: [8, 18], front_tossUp: [75, 18], front_underHit: [64, 67],
    back_recv: [26, 67], back_set: [34, 16], back_block: [57, 11], back_dig: [35, 80], back_hit: [52, 3], back_hold: [27, 66], back_reach: [83, 66], back_serveHit: [57, 7], back_tip: [51, 1], back_tossUp: [4, 18], back_underHit: [55, 51] },
  baek: { side_recv: [62, 67], side_set: [48, 0], side_hit: [88, 22], side_block: [68, 4],
    front_recv: [26, 86], front_set: [35, 9], front_hit: [81, 7], front_block: [78, 7],
    back_recv: [60, 58], back_set: [34, 4], back_hit: [93, 15], back_block: [60, 3] },
  ink: { side_recv: [70, 53], side_set: [44, 4], side_hit: [91, 19], side_block: [65, 8],
    front_recv: [59, 54], front_set: [33, 8], front_hit: [82, 17], front_block: [66, 6],
    back_recv: [10, 59], back_set: [30, -1], back_hit: [74, 15], back_block: [53, 0] },
  tsu: { side_recv: [67, 49], side_set: [38, 5], side_hit: [82, 25], side_block: [61, 4],
    front_recv: [63, 63], front_set: [35, 6], front_hit: [83, 17], front_block: [67, 6],
    back_recv: [30, 66], back_set: [29, 0], back_hit: [67, 5], back_block: [48, 0] },
  hwang: { side_recv: [57, 58], side_set: [41, 7], side_hit: [77, 23], side_block: [59, 9],
    front_recv: [55, 68], front_set: [30, 9], front_hit: [67, 11], front_block: [62, 10],
    back_recv: [72, 53], back_set: [38, 9], back_hit: [69, 9], back_block: [66, 5] },
};
const HAND_ANY = { recv: [0.3, 0.55], set: [0, 1.05], hit: [0.4, 0.95], block: [0.15, 1.08] }; // [앞으로, 높이] 키의 비율
const HAND_OF = { receive: 'recv', dig: 'recv', over: 'set', overJump: 'set', set: 'set', setJump: 'set', spike: 'hit', tip: 'hit', block: 'block' };
const RECV_KINDS = ['receive', 'dig', 'over', 'overJump']; // 넘어온 공을 받는 동작 (js/core/rally.js recvPoseOf)

// 닿는 순간 한 번: 선수가 보는 방향과 손 자리(코트 미터). look = 그때 보는 곳
//  pose = 그 순간 동작, hand = 손 종류 (HAND_ANY)
function touchAt(...a) {
  const pass = floorPass; // 입체 도트에서 바닥을 그리는 중이면 화면 좌표(P)가 바닥 그림판 것이라, 잠깐 끄고 재요
  floorPass = false;
  try { return measureTouch(...a); } finally { floorPass = pass; }
}
function measureTouch(team, i, kind, pos, look, pose = { kind, q: 0, side: 0 }, hand = HAND_OF[kind]) {
  const p = game[team][i], e = { team, i, p };
  const a = P(pos.x, pos.y), b = P(look.x, look.y), net = P(RULES.COURT_W / 2, RULES.NET_Y);
  const dx = Math.abs(b.X - a.X) > a.k * 0.3 ? b.X - a.X : net.X - a.X;
  const face = dx < 0 ? -1 : 1;
  let dir = facingDir(e, pos, look);
  if (HAND_OF[kind] === 'recv' && dir === 'back') dir = face < 0 ? 'left' : 'right'; // 등을 보이면 모은 팔이 몸에 가려서 공이 등에 붙어 보여요
  const { s, art, flipX } = spritePick(p, kitOf(team, p), dir, spriteFrame(pose, null, 0, 0), face, face);
  const at = art && (HANDS[art.folder] || {})[art.key], any = HAND_ANY[hand];
  const k = heightM(p) / s.H; // 그림 한 칸이 몇 m
  const side = at ? (at[0] - s.ax) * k * (flipX ? -1 : 1) : any[0] * heightM(p) * face; // 화면 오른쪽으로 몇 m
  const h = (at ? (s.ay - at[1]) * k : any[1] * heightM(p)) + poseLift(pose, p);
  // 화면 오른쪽 = 옆에서 보는 시점은 코트 y 가 작은 쪽, 나머지는 x 가 큰 쪽 (코트를 뒤집으면 반대)
  const r = flipped ? -side : side;
  return { x: pos.x + (CAMS[display.cam].side ? 0 : r), y: pos.y - (CAMS[display.cam].side ? r : 0), h, dir, face };
}

// ---------- 서브: 들고 있기 → 띄우기 → 때리기 ----------
const SERVE_BALL = {
  LIFT: 0.1, UP: 0.2,          // 위에서 치는 서브: 이때부터 공 든 손을 올려서, 이때 손을 떠나요 (띄우는 시간의 비율)
  UNDER_UP: 0.55, UNDER_H: 0.4, // 아래에서 치는 서브: 이때 살짝 띄워요, 띄우는 높이(m)
  G: 9.8, MAX: 2.2,            // 띄운 공이 떨어지는 빠르기(m/초²), 손보다 이만큼(m)까지만 높이
};
const serveHand = (id) => (UNDER_SERVES.includes(id) ? 'recv' : 'hit');
const serverAt = (team, i) => (team === 'our' ? ourServeSpot(i) : oppServeSpot(i));
// 서버의 손 자리. pose = 서브 동작. 서브하는 내내 네트 쪽 앞을 봐요
function serverHand(team, i, pose, hand) {
  const S = serverAt(team, i);
  return touchAt(team, i, pose.kind, S, { x: S.x, y: S.y + (team === 'our' ? -5 : 5) }, pose, hand);
}
const serveHit = (team, i, serve) => serverHand(team, i, { kind: 'serve', q: 0, serve }, serveHand(serve));
// 서브 전에 보이는 공 (sv = js/core/scene.js servingNow)
ballShow.serve = ({ team, i, serve, q, T }) => {
  const w = subWalkOf(team, i) || backWalkOf(team, i); // 교체로 들어오거나 서브 자리로 돌아가는 서버: 공을 들고 걸어와요 (js/view/bench.js)
  if (w) { const { pos } = walkIn(w, serverAt(team, i)); return { x: pos.x, y: pos.y, h: 0.9 }; }
  if (!touchOn()) return null;
  const B = SERVE_BALL, under = UNDER_SERVES.includes(serve), hold = serverHand(team, i, { kind: 'serveHold', q: 0 }, 'recv');
  const from = under ? B.UNDER_UP : B.UP;
  if (q <= (under ? from : B.LIFT)) return hold;
  const up = under ? hold : serverHand(team, i, { kind: 'serveToss', q: 0.25, serve }, 'set');
  if (q < from) return shifted(hold, minus(up, hold), (q - B.LIFT) / (from - B.LIFT));
  const u = (q - from) / (1 - from), high = under ? B.UNDER_H : Math.min(B.MAX, (B.G * Math.pow((1 - from) * T, 2)) / 8);
  const b = shifted(up, minus(serveHit(team, i, serve), up), u);
  return { ...b, h: b.h + high * 4 * u * (1 - u) };
};

// 몸을 던지거나 공을 놓치는 선수: 공이 온 쪽이 아니라 공이 떨어지는 쪽(to)을 봐요 (12/25 사용자: 못 받아도 공 쪽으로 몸을 날려야 함)
//  화면에서 공이 거의 몸 앞뒤에 떨어지면 공이 온 쪽(from)을 봐요
function reachFace(pos, to, from) {
  const pass = floorPass;
  floorPass = false; // touchAt 과 같은 이유
  const a = P(pos.x, pos.y), dx = P(to.x, to.y).X - a.X, face = Math.sign(Math.abs(dx) > a.k * 0.15 ? dx : P(from.x, from.y).X - a.X) || 1;
  floorPass = pass;
  return { dir: face < 0 ? 'left' : 'right', face };
}

// 이 랠리에서 공이 닿는 순간들. 공 구간(tl.balls)마다 시작할 때 얼마나 옮길지(add)와 블로커 손(via)
let touchMemo = { tl: null };
function rallyTouches(tl) {
  const view = display.cam + flipped + realBody;
  if (touchMemo.tl === tl && touchMemo.view === view && touchMemo.n === tl.balls.length) return touchMemo;
  const faces = [], add = [], via = [];
  //  from = 공이 계산에서 닿는 자리
  const touch = (key, kind, t, look, side = 0, from = null) => {
    const [team, n] = key.split(':'), i = +n;
    const pos = tlPos(tl, key, t), h = touchAt(team, i, kind, pos, look, { kind, q: 0, side });
    const f = { key, kind, t, dir: h.dir, face: h.face };
    faces.push(f);
    if (RECV_KINDS.includes(kind) && from) {
      // 네트 바로 앞에서 받으면 앞으로 뻗은 팔이 네트를 넘어가서, 공이 넘어오기도 전에 받는 것처럼 보여요 (12/27 사용자)
      //  그래서 공은 받는 팀 코트로 넘어오게 두고, 선수를 네트에서 조금 물러난 자리에 보여줘요
      const own = team === 'our' ? 1 : -1, gap = (y) => (y - RULES.NET_Y) * own; // 네트에서 받는 팀 쪽으로 몇 m
      const back = Math.min(TOUCH.BACK, Math.max(TOUCH.OWN, gap(from.y)) - gap(h.y));
      if (gap(h.y) < TOUCH.OWN && back > 0) {
        f.step = { x: 0, y: back * own };
        return { ...h, y: h.y + back * own };
      }
    }
    if (HAND_OF[kind] !== 'hit') return h;
    // 스파이크: 팔을 앞으로 뻗은 그림이라, 공을 앞으로 옮기면 네트를 넘어가 버려요. 대신 선수가 공 뒤에서 때리게 해요
    f.step = { x: pos.x - h.x, y: pos.y - h.y };
    return { ...pos, h: Math.max(TOUCH.HIT_H, h.h) };
  };
  tl.balls.forEach((b, k) => {
    const q = (tl.poses || []).find((o) => !o.decoy && Math.abs(o.t - b.t0) < 0.02 && (o.kind === 'serve' || (o.kind !== 'block' && HAND_OF[o.kind])));
    const from = segAt(b, 0);
    add[k] = null;
    if (q && q.kind === 'serve') {
      const [team, n] = q.key.split(':'), h = serveHit(team, +n, q.serve);
      faces.push({ key: q.key, kind: 'serve', t: b.t0, dir: h.dir, face: h.face });
      add[k] = minus(h, from);
    } else if (q) {
      const pos = tlPos(tl, q.key, b.t0);
      const turned = tl.marks.find((m) => m.type === 'face' && m.key === q.key && b.t0 >= m.t0 && b.t0 <= m.t1); // 세터가 몸을 돌린 쪽
      const look = turned ? { x: pos.x + turned.dir.x * 3, y: pos.y + turned.dir.y * 3 }
        : HAND_OF[q.kind] === 'hit' ? { x: b.to.x, y: netAhead(q.key.split(':')[0], b.to.y) } // 블록에 막혀 되돌아오는 공이어도 네트 쪽을 보고 때려요
        : /^set/.test(q.kind) ? b.to
        : k ? tl.balls[k - 1].from : ourServeSpot(); // 받을 때는 공이 온 쪽
      if (dist(pos, from) < TOUCH.FAR) add[k] = minus(touch(q.key, q.kind, b.t0, look, q.side, from), from);
    }
    via[k] = b.via ? touch(b.via, 'block', b.t0, from) : null;
  });
  for (const o of tl.poses || []) { // 몸을 던지거나 놓친 공
    if (!o.to || !(o.miss || fliesIn(o.kind))) continue;
    const b = tl.balls.filter((s) => s.t0 < o.t - 0.02).pop();
    faces.push({ key: o.key, kind: o.kind, t: o.t, down: o.down, ...reachFace(tlPos(tl, o.key, o.t - 0.35), o.to, b ? b.from : ourServeSpot()) });
  }
  touchMemo = { tl, view, n: tl.balls.length, faces, add, via, gap: [] };
  return touchMemo;
}
// 네트 너머의 y: 이미 너머면 그대로, 아니면 네트 3m 뒤
const netAhead = (team, y) => (team === 'our' ? Math.min(y, RULES.NET_Y - 3) : Math.max(y, RULES.NET_Y + 3));
const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, h: a.h - b.h });
// 공 b 를 u 만큼은 d0, v 만큼은 d1 쪽으로 옮긴 자리
const shifted = (b, d0, u, d1, v) => {
  const f = (k) => b[k] + (d0 ? d0[k] * u : 0) + (d1 ? d1[k] * v : 0);
  return { ...b, x: f('x'), y: f('y'), h: f('h') };
};
// 네트를 뚫고 지나가는 것처럼 보이는 공: 네트 위에서 가장 많이, 양 끝은 그대로 들어 올려요
//  at(u) = 구간의 u(0~1)에서 보이는 공. 돌려주는 값 { u 네트를 넘는 때, up 올릴 높이 m } 또는 null (안 넘거나, 이미 충분히 높거나, 네트에 걸리는 공)
function netGap(at) {
  const N = 40, NET = RULES.NET_Y;
  const end = at(1);
  if (Math.abs(end.y - NET) < 0.35 && end.h > 1.5) return null; // 네트에 걸려서 끝나는 공
  let a = at(0);
  for (let i = 1; i <= N; i++) {
    const b = at(i / N);
    if ((a.y - NET) * (b.y - NET) < 0) {
      const w = (NET - a.y) / (b.y - a.y), h = a.h + (b.h - a.h) * w;
      return h < TOUCH.NET_H ? { u: (i - 1 + w) / N, up: TOUCH.NET_H - h } : null;
    }
    a = b;
  }
  return null;
}
function overNet(b, gap, u) {
  if (!gap) return b;
  const v = Math.max(0, Math.min(1, u < gap.u ? u / gap.u : (1 - u) / (1 - gap.u)));
  return { ...b, h: b.h + gap.up * Math.sin((v * Math.PI) / 2) };
}
const touchOn = () => display.cam !== 'top';

// 랠리 중 t 초에 보이는 공
ballShow.rally = (t) => {
  const tl = game.shot.tl, balls = tl.balls;
  let k = 0;
  balls.forEach((b, n) => { if (b.t0 <= t) k = n; });
  const s = balls[k], at = (tt) => segAt(s, Math.max(0, Math.min(s.qEnd, (tt - s.t0) / s.dur)));
  if (!touchOn()) return at(t);
  const memo = rallyTouches(tl), len = Math.max(1e-3, segEnd(s) - s.t0);
  if (memo.gap[k] === undefined) memo.gap[k] = netGap((u) => bentBall(memo, k, s, at, len, s.t0 + u * len));
  return overNet(bentBall(memo, k, s, at, len, t), memo.gap[k], (t - s.t0) / len);
};
// 닿는 자리만 맞춘 공 (네트 높이는 아직)
function bentBall({ add, via, tl: { balls } }, k, s, at, len, t) {
  // 끝은 다음 구간이 시작하는 자리(손)에 맞춰요. 계산에서 두 구간이 떨어져 있어도(빗나간 토스) 공이 순간이동하지 않아요
  const after = balls[k + 1], next = after ? minus(shifted(segAt(after, 0), add[k + 1], 1), at(segEnd(s))) : null;
  const bend = (u) => (s.path ? u * u * u : u); // 서브는 휘는 모양이 남도록 끝에서만 맞춰요
  if (via[k] && len > TOUCH.VIA) {
    const T = TOUCH.VIA, past = t - s.t0;
    if (past < T) { // 공격수 손 → 블로커 손
      const a = shifted(at(s.t0), add[k], 1), w = Math.max(0, past / T);
      return shifted(a, minus(via[k], a), w);
    }
    const u = Math.min(1, (past - T) / (len - T));
    return shifted(at(t), minus(via[k], at(s.t0 + T)), 1 - u, next, u);
  }
  const u = Math.max(0, Math.min(1, (t - s.t0) / len));
  return shifted(at(t), add[k], 1 - u, next, bend(u));
}

// 우리 서브가 날아가는 동안 (p = 0~1) 보이는 공: 서버 손에서 시작해서 받는 선수 팔에서 끝나요
let flightMemo = { shot: null };
function flightTouch(s) {
  const view = display.cam + flipped, plan = s.rec && s.rec.plan;
  if (flightMemo.shot === s && flightMemo.view === view) return flightMemo;
  const hit = serveHit('our', game.serverIdx, s.serveId);
  flightMemo = { shot: s, view, add: null, i: -1, hit, start: minus(hit, ballPath(s, 0)) };
  const kind = plan && plan.touched && planPose(plan, false, dist(receiverEnd(plan.idx), s.hitPoint || s.landing));
  if (kind && HAND_OF[kind]) {
    const i = plan.idx, pos = receiverEnd(i), end = ballPath(s, s.flightEnd);
    if (dist(pos, end) < TOUCH.FAR) {
      const h = touchAt('opp', i, kind, pos, ourServeSpot(), { kind, q: 0, side: (s.hitPoint || s.landing).x - pos.x });
      Object.assign(flightMemo, { i, kind, dir: h.dir, face: h.face, add: minus(h, end) });
    }
  }
  // 몸을 던지거나 놓친 공 (못 받는 순간의 동작은 js/core/scene.js poseAt 과 같게)
  const idx = plan && plan.idx, miss = plan && !plan.touched && plan.actualIn, to = s.hitPoint || s.landing;
  if (miss || fliesIn(kind)) {
    const end = receiverEnd(idx);
    Object.assign(flightMemo, { i: idx, kind: kind || planPose(plan, false, dist(end, to)), miss: true, ...reachFace(end, to, ourServeSpot()) });
  }
  return flightMemo;
}
ballShow.flight = (s, p) => {
  if (!touchOn()) return ballPath(s, p);
  const memo = flightTouch(s), end = s.flightEnd, bent = (u) => shifted(ballPath(s, u * end), memo.start, 1 - u, memo.add, u * u * u);
  if (memo.gap === undefined) memo.gap = s.netCord || s.outcome === 'net' ? null : netGap(bent);
  const u = Math.max(0, p) / end;
  return overNet(bent(u), memo.gap, u);
};

// 지금 이 선수를 얼마나 옮겨 보여줄지 { x, y } (스파이크 때 공 뒤로, 네트 바로 앞에서 받을 때 네트에서 뒤로), 없으면 null
function touchStep(team, i) {
  if (!touchOn() || !inRally()) return null;
  const t = rallyT(), key = team + ':' + i;
  const f = rallyTouches(game.shot.tl).faces.find((o) => o.step && o.key === key && Math.abs(t - o.t) < TOUCH.STEP);
  if (!f) return null;
  const v = 1 - Math.abs(t - f.t) / TOUCH.STEP, w = v * v * (3 - 2 * v);
  return { x: f.step.x * w, y: f.step.y * w };
}
// 지금 이 선수가 공에 닿는 동작 중이면 고정할 방향 { dir, face }, 아니면 null (js/view/draw.js actorState)
//  동작이 시작할 때부터 끝날 때까지 같은 쪽을 봐요. 공만 보면 스파이크하러 뛰는 동안 등 뒤에서 오는 토스를 보느라 네트를 등져요 (12/24 사용자)
function touchFace(team, i) {
  if (!touchOn()) return null;
  const sv = servingNow();
  if (sv) return sv.team === team && sv.i === i ? serverHand(team, i, { kind: 'serveHold', q: 0 }, 'recv') : null;
  if (!game.shot) return null;
  if (inRally()) {
    const t = rallyT(), key = team + ':' + i;
    let best = null; // 두 동작이 겹치면 나중 것 (js/core/scene.js poseAt 과 같게)
    for (const f of rallyTouches(game.shot.tl).faces) {
      const w = POSE_WIN[f.kind], q = poseClock(f, t);
      if (f.key === key && q >= w[0] && q <= w[1] && (!best || f.t > best.t)) best = f;
    }
    return best;
  }
  if (team === 'opp' && (game.phase === 'receive' || game.phase === 'result')) { const f = flightTouch(game.shot); return f.miss && f.i === i && poseAt(team, i) ? f : null; } // 못 받은 선수는 끝까지 그쪽
  if (game.phase !== 'flight') return null;
  if (team === 'our') return i === game.serverIdx && now() - game.phaseStart <= POSE_WIN.serve[1] ? flightTouch(game.shot).hit : null;
  const f = flightTouch(game.shot), left = game.shot.flight * game.shot.flightEnd - (now() - game.phaseStart);
  return f.i === i && left <= -POSE_WIN[f.kind][0] ? f : null;
}
