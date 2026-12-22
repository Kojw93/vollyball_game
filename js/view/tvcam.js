// =====================================================================
//  중계 카메라 파일 (중계 시점에서 공을 따라가며 줌인)
//  - 실제 TV 중계처럼: 서브할 때는 서버 쪽을 비추고, 랠리 중에는 공을 따라 카메라가 좌우로 돌아가요.
//  - 지시를 고르는 동안(서브 지시, 상대 서브 받기 전, 선발 고르기)과 선수 모드의 타이밍 맞추기 때는 코트 전체를 보여줘요.
//  - 게임 상태는 읽기만 해요. 카메라 값(CAMS.tv 의 DIST·HEIGHT·yaw, tilt)만 바꾸고, 그리는 건 js/view/draw.js 가 해요.
//  - 끄고 켜기: "코트에 보일 것"의 "공 따라 줌인" (display.tvZoom). 끄면 늘 코트 전체
// =====================================================================

const TV_FOLLOW = {
  DIST: 16, HEIGHT: 10.5, // 줌인 카메라 자리: 사이드라인에서 몇 m 밖, 몇 m 높이 (실제 중계처럼 멀리서 당겨 찍어요)
  WIDE_M: 16.5,  // 코트 가운데 깊이에서 화면 너비에 들어오는 길이 (m). 작을수록 더 크게 보여요
  TALL_M: 8.2,   // 화면 높이에 적어도 들어와야 하는 길이 (m). 납작한 화면에서 위아래가 잘리지 않게
  PAN: 0.5,      // 공이 네트에서 멀어진 만큼 카메라가 따라가는 비율 (1 = 공이 늘 화면 가운데)
  EDGE: 0.12,    // 공이 화면 가장자리에서 적어도 이만큼(화면 비율) 안쪽에 있게
  LEAD: 0.35,    // 공이 이만큼(초) 뒤에 갈 곳을 미리 봐요 (카메라맨처럼)
  AHEAD: 0.8,    // 높이 뜬 공이 화면 위로 나가지 않게 미리 보는 시간 (초)
  TILT_UP: 0.16, // 높이 뜬 공을 보려고 카메라를 드는 한도 (화면 높이 비율)
  MIN_K: 0.7,    // 그래도 모자라면 이만큼까지 넓게 잡아요 (1 = 그대로)
  CENTER_Y: 0.58, // 코트 가운데가 화면 위에서 어디쯤 (0 = 맨 위, 1 = 맨 아래)
  SOFT: 0.32,    // 따라가는 부드러움 (초). 클수록 느긋하게
};

const tvCam = { wide: null, cur: null, t: null };
const tvSide = () => tiltOn() && !!CAMS[display.cam].side;

// 지금 무엇을 비출지: 'wide'(코트 전체) | 'follow'(공)
function tvShot() {
  if (!display.tvZoom || (game.autoPlay && game.autoPlay.fast)) return 'wide';
  switch (game.phase) {
    case 'aim': return game.autoPlay ? 'follow' : 'wide';     // 서브 지시를 고르는 중
    case 'oppServe': return game.oppWait ? 'wide' : 'follow'; // 상대 서브 받기 전에 고르는 중
    case 'toss': return isCoach() ? 'follow' : 'wide';        // 선수 모드: 목표 원을 보고 타이밍을 맞춰야 해요
    case 'announce': case 'flight': case 'receive': case 'rally': case 'result': return 'follow';
    default: return 'wide';
  }
}

// 지금부터 dt 초 뒤의 공 (미터, 화면에 맞게 코트 돌린 뒤). 모르면 지금 공
function tvBallAt(dt) {
  let b = null;
  const s = game.shot;
  if (game.phase === 'rally') b = rallyBallPos(Math.min(rallyT() + dt, s.tl.end));
  else if (game.phase === 'flight' && s) b = ballPath(s, Math.min(s.flightEnd, (now() - game.phaseStart + dt) / s.flight));
  else {
    const list = ballView().balls;
    b = list[list.length - 1];
  }
  if (!b) b = game.phase === 'announce' ? { ...SERVER_SPOT, h: 2 } : { x: 4.5, y: 9, h: 0 }; // 서브를 고르는 동안은 공이 없어서 서버를 비춰요
  return flipped ? { x: 9 - b.x, y: 18 - b.y, h: b.h } : b;
}

// 카메라 c 로 찍으면 (x, y, h)가 화면 어디에 보이는지
//  c = { DIST, HEIGHT, yaw, k, ox, oy }: k = 코트 가운데 깊이에서 1m 가 몇 픽셀, ox·oy = 카메라가 보는 점의 화면 위치
const tvDepth = (c) => Math.hypot(c.DIST + 4.5, c.HEIGHT);
function tvProject(c, { x, y, h }) {
  const F = c.k * tvDepth(c);
  const r = tiltRaw(x, y, 0, { side: true, DIST: c.DIST, HEIGHT: c.HEIGHT, yaw: c.yaw });
  return { X: c.ox + r.u * F, Y: c.oy + r.v * F - (h * F * CAMS.tv.VZ) / r.d };
}

// 공이 이보다 위로 가면 안 돼요 (위에서 몇 픽셀). 가로 화면에서는 점수판 · 버튼 줄에 공이 가리지 않게 그 아래로
function tvTopLine(X, W, H) {
  const pad = Math.max(8, H * 0.05);
  if (!landMode) return pad;
  if (X < 350) return 70 + pad;      // 왼쪽 위 점수판
  if (X > W - 312) return 40 + pad;  // 오른쪽 위 버튼 줄
  return pad;
}

// 공을 따라가는 카메라가 있어야 할 곳
function tvFollowTarget(W, H) {
  const T = TV_FOLLOW;
  const c = { DIST: T.DIST, HEIGHT: T.HEIGHT, yaw: 0, ox: W / 2, oy: H * T.CENTER_Y, k: Math.min(W / T.WIDE_M, H / T.TALL_M) };
  const D = T.DIST + 4.5;
  const near = tvBallAt(0), lead = tvBallAt(T.LEAD);
  c.yaw = Math.atan(((9 - lead.y) * T.PAN) / D);
  // 공이 화면 옆으로 나가면 그만큼 더 돌려요
  const F = c.k * tvDepth(c);
  for (const b of [lead, near]) {
    const X = tvProject(c, b).X, lo = W * T.EDGE, hi = W * (1 - T.EDGE);
    const over = X < lo ? X - lo : X > hi ? X - hi : 0;
    if (over) c.yaw += Math.atan((over / F) * (tvDepth(c) / D));
  }
  // 높이 뜬 공: 화면 위로 나갈 것 같으면 카메라를 조금 들고, 그래도 모자라면 조금 넓게 잡아요
  let need = 0, line = 0; // 모자란 픽셀, 그때 공이 넘지 말아야 할 높이(위에서 몇 픽셀)
  for (let q = 0; q <= T.AHEAD + 1e-6; q += T.AHEAD / 4) {
    const b = tvProject(c, tvBallAt(q)), top = tvTopLine(b.X, W, H);
    if (top - b.Y > need) { need = top - b.Y; line = top; }
  }
  if (need > 0) {
    const up = Math.min(need, H * T.TILT_UP);
    c.oy += up;
    if (need > up) c.k *= Math.max(T.MIN_K, (c.oy - line) / (c.oy - line + need - up));
  } else {
    // 앞쪽(카메라 쪽) 사이드라인 밖으로 나가는 공: 화면 아래로 나가지 않게 카메라를 조금 내려요
    const low = Math.max(tvProject(c, near).Y, tvProject(c, lead).Y) - (H - (landMode ? 60 : 12));
    if (low > 0) c.oy -= Math.min(low, H * T.TILT_UP);
  }
  return c;
}

function tvApply(c) {
  const C = CAMS.tv;
  C.DIST = c.DIST; C.HEIGHT = c.HEIGHT; C.yaw = c.yaw;
  tilt.F = c.k * tvDepth(c); tilt.ox = c.ox; tilt.oy = c.oy;
  scale = c.k;
}

// draw.js resize 가 코트 전체 화면을 맞춘 다음에 불러요: 그 값을 "전체 보기"로 기억해요
function tvCamFit() {
  const C = CAMS.tv;
  tvCam.wide = { DIST: C.DIST, HEIGHT: C.HEIGHT, yaw: 0, k: scale, ox: tilt.ox, oy: tilt.oy };
  tvCam.cur = null; // 화면 크기가 바뀌면 부드럽게 옮기지 않고 바로 맞춰요
}

// 매 프레임 그리기 전에 (draw.js draw)
function tvCamUpdate(W, H) {
  if (!tvSide() || !tvCam.wide) return;
  const to = tvShot() === 'follow' ? tvFollowTarget(W, H) : tvCam.wide;
  const t = now(), dt = tvCam.t == null ? 0 : t - tvCam.t;
  tvCam.t = t;
  if (!tvCam.cur || dt < 0 || dt > 1) tvCam.cur = { ...to };
  else {
    // 게임 시계를 따라가서, 느리게·빠르게·일시정지에도 카메라가 같이 맞아요
    const a = 1 - Math.exp(-dt / TV_FOLLOW.SOFT);
    for (const key in to) tvCam.cur[key] += (to[key] - tvCam.cur[key]) * a;
  }
  tvApply(tvCam.cur);
}
