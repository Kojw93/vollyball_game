// =====================================================================
//  중계 카메라 파일 (중계 시점에서 카메라가 어디를 얼마나 크게 비출지)
//  - 서브할 때는 코트 전체가 보이게 덜 당겨 찍고, 서브한 공이 떨어지면 당겨서 가운데에 거의 고정 (12/22, 12/23 사용자).
//    카메라는 돌리지 않고 옆으로만 미끄러져서 코트가 늘 수평이에요 (CAMS 의 slide).
//    공이 화면 밖으로 나갈 만큼 많이 벗어날 때만 그만큼 살짝 따라가요. 크기(줌)는 랠리 내내 똑같아요.
//  - 처음 판(PR 39)은 공을 계속 따라다녀서 멀미가 났어요. 다시 많이 움직이게 만들지 않도록 조심해요.
//  - 지시를 고르는 동안(서브 지시, 상대 서브 받기 전, 선발 고르기)과 선수 모드의 타이밍 맞추기 때는 코트 전체를 보여줘요.
//  - 전체 보기나 서버 쪽으로 갈 때는 미끄러지지 않고 화면이 바로 바뀌어요 (중계에서 카메라를 바꾸는 것처럼).
//  - 게임 상태는 읽기만 해요. 카메라 값(CAMS.tv · CAMS.hd 의 DIST·HEIGHT·yaw·pan, tilt)만 바꾸고, 그리는 건 js/view/draw.js 가 해요.
//  - 카메라가 멈춰 있으면 경기장 배경(js/view/arena.js)을 다시 안 그려도 돼서 화면도 가벼워요.
//  - 끄고 켜기: "코트에 보일 것"의 "실제 중계처럼 줌인" (display.tvZoom). 끄면 늘 코트 전체
// =====================================================================

const TV_FOLLOW = {
  DIST: 16, HEIGHT: 10.5, // 줌인 카메라 자리: 사이드라인에서 몇 m 밖, 몇 m 높이 (실제 중계처럼 멀리서 당겨 찍어요)
  WIDE_M: 20,    // 코트 가운데 깊이에서 화면 너비에 들어오는 길이 (m). 작을수록 더 크게 보여요
  TALL_M: 10,    // 화면 높이에 적어도 들어와야 하는 길이 (m). 납작한 화면에서 위아래가 잘리지 않게
  CENTER_Y: 0.66, // 코트 가운데가 화면 위에서 어디쯤 (0 = 맨 위, 1 = 맨 아래)
  SERVER_X: 0.24, // 서브할 때 서버가 화면 옆에서 어디쯤 (0 = 화면 끝, 0.5 = 가운데)
  EDGE: 0.02,    // 공이 화면 끝에서 이만큼(화면 비율) 안쪽까지 오면 그때부터 따라가요
  LEAD: 0.5,     // 공이 이만큼(초) 뒤에 갈 곳까지 미리 봐요 (갑자기 휙 돌지 않게)
  SOFT: 0.45,    // 움직이는 부드러움 (초). 클수록 느긋하게
};

// 서브 화면 (12/23 사용자): 코트 전체가 보이게 덜 당겨 찍고, 서브한 공이 떨어지기 시작하면 천천히 랠리 크기로 당겨요
const TV_SERVE = {
  WIDE_M: 27,    // 화면 너비에 들어오는 길이 (m). 랠리 때는 TV_FOLLOW.WIDE_M
  CENTER_Y: 0.6, // 코트 가운데가 화면 위에서 어디쯤
  PAN: 1,        // 서버 쪽으로 옆으로 옮기는 길이 (m)
  FALL: 0.5,     // 서브가 이만큼 날아가면(0~1) 당기기 시작해요
  SOFT: 0.9,     // 당기는 부드러움 (초)
};

// wide = 코트 전체 화면 값, cur = 지금 카메라, vel = 움직이는 빠르기, shot = 지금 비추는 것
const tvCam = { wide: null, cur: null, vel: null, t: null, shot: null };
const tvSide = () => tiltOn() && !!CAMS[display.cam].side;

// 지금 무엇을 비출지: 'wide'(코트 전체) | 'serve'(서버 쪽) | 'court'(가운데 고정, 공이 많이 벗어나면 따라감)
function tvShot() {
  const s = tvBaseShot();
  return s === 'court' && CAMS[display.cam].slide && tvServeRising() ? 'serve' : s;
}
// 서브한 공이 아직 올라가는 중인지
function tvServeRising() {
  if (game.phase === 'flight') return flightProgress() < TV_SERVE.FALL;
  if (game.phase !== 'rally' || match.serving !== 'opp') return false;
  const first = game.shot.tl.balls[0]; // 상대 서브는 랠리의 첫 번째 공 길이에요
  return !!first && rallyT() < first.t0 + first.dur * TV_SERVE.FALL;
}
function tvBaseShot() {
  if (!display.tvZoom || (game.autoPlay && game.autoPlay.fast)) return 'wide';
  switch (game.phase) {
    case 'aim': return game.autoPlay ? 'serve' : 'wide';     // 서브 지시를 고르는 중
    case 'oppServe': return game.oppWait ? 'wide' : 'serve'; // 상대 서브 받기 전에 고르는 중
    case 'toss': return isCoach() ? 'serve' : 'wide';        // 선수 모드: 목표 원을 보고 타이밍을 맞춰야 해요
    case 'announce': return 'serve';
    case 'flight': case 'receive': case 'rally': case 'result': return 'court';
    default: return 'wide';
  }
}

// 코트를 뒤집어 보는 중이면 자리도 같이 돌려요
const tvTurned = (b) => (flipped ? { x: 9 - b.x, y: 18 - b.y, h: b.h } : b);

// 지금부터 dt 초 뒤의 공 (미터, 화면에 맞게 코트 돌린 뒤). 모르면 지금 공
function tvBallAt(dt) {
  let b = null;
  const s = game.shot;
  if (game.phase === 'rally') b = rallyBallPos(Math.min(rallyT() + dt, s.tl.end));
  else if (game.phase === 'flight' && s) b = flightBallPos(s, Math.min(s.flightEnd, (now() - game.phaseStart + dt) / s.flight));
  else {
    const list = ballView().balls;
    b = list[list.length - 1];
  }
  return tvTurned(b || { x: 4.5, y: 9, h: 0 });
}

// 카메라 c 로 찍으면 (x, y, h)가 화면 어디에 보이는지
//  c = { DIST, HEIGHT, yaw, k, ox, oy }: k = 코트 가운데 깊이에서 1m 가 몇 픽셀, ox·oy = 카메라가 보는 점의 화면 위치
const tvDepth = (c) => Math.hypot(c.DIST + 4.5, c.HEIGHT);
function tvProject(c, { x, y, h }) {
  const F = c.k * tvDepth(c);
  const { VZ, real } = CAMS[display.cam];
  const r = tiltRaw(x, y, real ? h * VZ : 0, { side: true, DIST: c.DIST, HEIGHT: c.HEIGHT, yaw: c.yaw, pan: c.pan });
  return { X: c.ox + r.u * F, Y: c.oy + r.v * F - (real ? 0 : (h * F * VZ) / r.d) };
}

// 공이나 서버가 화면 왼쪽에서 X 픽셀 자리에 보이도록 카메라를 돌려요
function tvTurnTo(c, b, X) {
  if (CAMS[display.cam].slide) { // 돌리지 않고 옆으로 미끄러져요
    const a = tvProject(c, b).X, one = tvProject({ ...c, pan: c.pan + 1 }, b).X - a; // 1m 옮기면 화면에서 몇 픽셀
    c.pan += (X - a) / one;
    return;
  }
  for (let n = 0; n < 4; n++) c.yaw += Math.atan((tvProject(c, b).X - X) / (c.k * (c.DIST + 4.5)));
}

const tvServerSpot = () => ({ ...(game.phase === 'oppServe' || (game.phase === 'rally' && match.serving === 'opp') ? oppServeSpot() : ourServeSpot()), h: 0 });

// 지금 비출 것(shot)에 맞는 카메라 자리
function tvTarget(shot, W, H) {
  if (shot === 'wide') return tvCam.wide;
  const T = TV_FOLLOW;
  const c = { DIST: T.DIST, HEIGHT: T.HEIGHT, yaw: 0, pan: 0, ox: W / 2, oy: H * T.CENTER_Y, k: Math.min(W / T.WIDE_M, H / T.TALL_M) };
  if (shot === 'serve' && CAMS[display.cam].slide) {
    const S = TV_SERVE, left = tvTurned(tvServerSpot()).y > 9; // y 가 큰 쪽이 화면 왼쪽
    return { ...c, k: Math.min(W / S.WIDE_M, H / (T.TALL_M * S.WIDE_M / T.WIDE_M)), oy: H * S.CENTER_Y, pan: left ? -S.PAN : S.PAN };
  }
  if (shot === 'serve') {
    const s = tvTurned(tvServerSpot());
    tvTurnTo(c, s, W * (s.y > 9 ? T.SERVER_X : 1 - T.SERVER_X)); // y 가 큰 쪽이 화면 왼쪽
    return c;
  }
  // 가운데 고정. 공이 화면 끝을 넘어갈 것 같을 때만, 공이 끝에 걸릴 만큼만 돌려요
  const lo = W * T.EDGE, hi = W * (1 - T.EDGE);
  for (const b of [tvBallAt(T.LEAD), tvBallAt(0)]) {
    const X = tvProject(c, b).X;
    if (X < lo) tvTurnTo(c, b, lo);
    else if (X > hi) tvTurnTo(c, b, hi);
  }
  // 앞쪽 사이드라인 밖 멀리 떨어지는 공은 화면 아래로 나가지 않게 카메라를 조금 내려요
  const low = Math.max(tvProject(c, tvBallAt(T.LEAD)).Y, tvProject(c, tvBallAt(0)).Y) - H * (1 - T.EDGE);
  if (low > 0) c.oy -= Math.min(low, H * 0.15);
  return c;
}

function tvApply(c) {
  const C = CAMS[display.cam];
  C.DIST = c.DIST; C.HEIGHT = c.HEIGHT; C.yaw = c.yaw; C.pan = c.pan || 0;
  tilt.F = c.k * tvDepth(c); tilt.ox = c.ox; tilt.oy = c.oy;
  scale = c.k;
}

// camera.js resize 가 코트 전체 화면을 맞춘 다음에 불러요: 그 값을 "전체 보기"로 기억해요
function tvCamFit() {
  const C = CAMS[display.cam];
  tvCam.wide = { DIST: C.DIST, HEIGHT: C.HEIGHT, yaw: 0, pan: 0, k: scale, ox: tilt.ox, oy: tilt.oy };
  tvCam.cur = null; // 화면 크기가 바뀌면 부드럽게 옮기지 않고 바로 맞춰요
}

// 매 프레임 그리기 전에 (draw.js draw)
function tvCamUpdate(W, H) {
  if (!tvSide() || !tvCam.wide) return;
  if (portMode) H *= PORT.TV; // 세로 화면: 아래쪽은 지시 창 자리라 코트를 위쪽에 (js/view/camera.js PORT)
  const shot = tvShot(), to = tvTarget(shot, W, H);
  const t = now(), dt = tvCam.t == null ? 0 : t - tvCam.t;
  const cut = shot !== tvCam.shot && shot !== 'court'; // 전체 보기 · 서버 쪽으로는 화면을 바로 바꿔요
  tvCam.t = t;
  tvCam.shot = shot;
  if (!tvCam.cur || cut || dt < 0 || dt > 1) {
    tvCam.cur = { ...to };
    tvCam.vel = {};
  } else {
    // 천천히 출발해서 천천히 멈춰요 (게임 시계를 따라가서 느리게·빠르게·일시정지에도 맞아요)
    const slide = CAMS[display.cam].slide;
    const w = 2 / (slide ? TV_SERVE.SOFT : TV_FOLLOW.SOFT), e = Math.exp(-w * dt);
    let still = true;
    for (const key in to) {
      const d = tvCam.cur[key] - to[key], v = tvCam.vel[key] || 0, q = (v + w * d) * dt;
      tvCam.cur[key] = to[key] + (d + q) * e;
      tvCam.vel[key] = (v - w * q) * e;
      const px = key === 'yaw' ? tvCam.cur.k * (tvCam.cur.DIST + 4.5) : key === 'pan' ? tvCam.cur.k : 1; // 각도는 화면 픽셀로 바꿔서 봐요
      if (Math.abs(tvCam.cur[key] - to[key]) * px > 0.3 || Math.abs(tvCam.vel[key]) * px > 3) still = false;
    }
    if (still) { tvCam.cur = { ...to }; tvCam.vel = {}; } // 거의 다 왔으면 딱 멈춰요
  }
  tvApply(dramaZoom(tvCam.cur)); // 퍼펙트 스파이크: 살짝 크게 (js/view/drama.js)
}
