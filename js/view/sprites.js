// =====================================================================
//  도트 선수 그림 파일 (그림만, 게임 상태는 읽기만 해요)
//  - 선수 한 명을 작은 픽셀 그림(키 186cm ≈ 31칸, 머리가 큰 2~3등신)으로 그린 뒤 크게 늘려서 코트에 붙여요.
//  - 부위 조합: 피부색 · 머리 모양 · 머리 색 · 헤어밴드 (번호는 js/core/looks.js lookOf)
//              + 키(몸 길이) + 팀 유니폼 색 + 등번호
//  - 동작: 뼈대(골반·목·팔꿈치·손·무릎·발) 위치를 동작의 "주요 장면"마다 정해 두고(SKEL),
//          장면과 장면 사이는 뼈대를 조금씩 옮겨서 사이 그림을 만들어요(ANIM). 그래서 부드럽게 움직여요.
//          새 동작을 넣을 때는 뼈대 위치와 장면 순서만 적으면 돼요.
//  - 방향: 앞(얼굴이 보임) · 뒤(등번호가 보임) · 옆(오른쪽, 왼쪽은 좌우 뒤집기) 세 가지를 그려요.
//  - 3D 시점(js/view/view3d.js)도 같은 뼈대와 동작을 써요.
//  - 한 번 그린 그림은 기억해 두고(캐시) 다시 써요.
//  - 나중에 진짜 도트 이미지(그림 파일)로 바꿀 때는 이 파일의 drawSpriteFrame 만 바꾸면 돼요.
// =====================================================================

const SPR = {
  PX_PER_CM: 1 / 4.3,   // 키 1cm 당 픽셀 (186cm → 43px)
  MIN_PX: 36, MAX_PX: 48,
  SKIN: ['#f9dcc2', '#efc6a2', '#dba97e', '#b97f55', '#8c5837', '#5e3a26'],
  HAIR: ['#1c1613', '#3a2a1f', '#5a3e2b', '#86603f', '#d1ad6a', '#93402a', '#ecdcaa'],
  BAND: [null, '#f4f4f4', '#1d2026', 'kit'],
  SHOE: '#f4f5f7', PAD: '#2a2e36', SOCK: '#f0f0f0', EYE: '#1b1b26', MOUTH: '#c9545e', BLUSH: '#f5a097',
  IRIS: ['#3b2a20', '#4a3426', '#2f4a7a', '#5b3a22', '#3d6a4a', '#6a3a26', '#4a5f8a'], // 눈동자 색 (머리 색 번호로 골라요)
};

// ---------- 3등신 비율 ----------
//  동작 뼈대(SKEL)는 보통 사람 비율로 적어 두고, 그릴 때 3등신(큰 머리·짧은 팔다리)으로 바꿔요 (chibi).
//  LEG 다리 길이 배율, TORSO 몸통 배율, HEAD 목→머리 가운데 배율, ARM 팔 길이 배율, HEAD_R 머리 반지름(키 비율), SHOULDER 어깨 반폭
const CHIBI = { LEG: 0.66, TORSO: 0.84, HEAD: 1.85, ARM: 0.72, HEAD_R: 0.2, SHOULDER: 0.12 };
function chibi(k) {
  const sc = (v, m) => [v[0] * m, v[1] * m, v[2] * m];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const P = sc(k.P, CHIBI.LEG);
  const N = add(P, sc(sub(k.N, k.P), CHIBI.TORSO));
  const H = add(N, sc(sub(k.H, k.N), CHIBI.HEAD));
  const out = { P, N, H, KR: sc(k.KR, CHIBI.LEG), FR: sc(k.FR, CHIBI.LEG), KL: sc(k.KL, CHIBI.LEG), FL: sc(k.FL, CHIBI.LEG) };
  for (const [sd, sg] of [['R', 1], ['L', -1]]) {
    const S0 = add(k.N, [sg * 0.105, 0.035, 0]), S1 = add(N, [sg * CHIBI.SHOULDER, 0.03, 0]);
    out['E' + sd] = add(S1, sc(sub(k['E' + sd], S0), CHIBI.ARM));
    out['W' + sd] = add(S1, sc(sub(k['W' + sd], S0), CHIBI.ARM));
  }
  return out;
}

// ---------- 뼈대 (키를 1로 본 비율) ----------
//  [s, y, f] : s = 선수 기준 오른쪽(+), y = 위쪽이 음수(발바닥 0, 머리 꼭대기 -1), f = 선수가 보는 앞쪽(+)
//  E 팔꿈치, W 손, K 무릎, F 발 은 오른쪽 것만 적으면 왼쪽은 좌우를 뒤집어 만들어요 (EL, WL, KL, FL 로 따로 적을 수도 있어요)
const JOINTS = ['P', 'N', 'H', 'ER', 'WR', 'KR', 'FR', 'EL', 'WL', 'KL', 'FL'];
function skel(o) {
  const m = (v) => v && [-v[0], v[1], v[2]];
  return {
    P: o.P, N: o.N, H: o.H || [o.N[0], o.N[1] - 0.12, o.N[2] + 0.01],
    ER: o.ER || o.E, WR: o.WR || o.W, KR: o.KR || o.K, FR: o.FR || o.F,
    EL: o.EL || m(o.E), WL: o.WL || m(o.W), KL: o.KL || m(o.K), FL: o.FL || m(o.F),
  };
}
// 왼쪽 ↔ 오른쪽 바꾸기 (달리기 다음 박자, 반대쪽 리시브)
function skelMirror(k) {
  const m = (v) => [-v[0], v[1], v[2]];
  return { P: m(k.P), N: m(k.N), H: m(k.H), ER: m(k.EL), WR: m(k.WL), KR: m(k.KL), FR: m(k.FL), EL: m(k.ER), WL: m(k.WR), KL: m(k.KR), FL: m(k.FR) };
}
// 두 장면 사이 (w = 0 이면 a, 1 이면 b)
function skelLerp(a, b, w) {
  if (w <= 0 || a === b) return a;
  if (w >= 1) return b;
  const out = {};
  for (const j of JOINTS) out[j] = [0, 1, 2].map((i) => a[j][i] + (b[j][i] - a[j][i]) * w);
  return out;
}

const SKEL = {};
SKEL.stand = skel({ P: [0, -0.47, 0], N: [0, -0.775, 0], E: [0.15, -0.6, 0], W: [0.15, -0.46, 0.02], K: [0.065, -0.24, 0.01], F: [0.07, 0, 0] });
// 기본 자세 (배구 준비 자세: 무릎 굽히고 손은 앞으로) — 숨쉬듯 살짝 오르내림
SKEL.ready0 = skel({ P: [0, -0.41, -0.03], N: [0, -0.71, 0.07], E: [0.16, -0.56, 0.08], W: [0.11, -0.47, 0.17], K: [0.10, -0.21, 0.09], F: [0.12, 0, 0] });
SKEL.ready1 = skel({ P: [0, -0.395, -0.03], N: [0, -0.695, 0.075], E: [0.16, -0.545, 0.085], W: [0.11, -0.455, 0.175], K: [0.10, -0.205, 0.095], F: [0.12, 0, 0] });
// 달리기 4장면 (사이 그림까지 8장)
SKEL.run0 = skel({ P: [0, -0.45, 0.02], N: [0, -0.76, 0.09],
  ER: [0.14, -0.6, -0.08], WR: [0.13, -0.49, -0.13], EL: [-0.14, -0.6, 0.07], WL: [-0.12, -0.52, 0.15],
  KR: [0.06, -0.27, 0.12], FR: [0.06, -0.06, 0.17], KL: [-0.06, -0.21, -0.05], FL: [-0.06, -0.08, -0.17] });
SKEL.run1 = skel({ P: [0, -0.47, 0.02], N: [0, -0.78, 0.09], E: [0.14, -0.6, 0], W: [0.13, -0.48, 0.04],
  KR: [0.06, -0.24, 0.04], FR: [0.06, 0, 0], KL: [-0.06, -0.29, 0.03], FL: [-0.06, -0.13, -0.07] });
SKEL.run2 = skelMirror(SKEL.run0);
SKEL.run3 = skelMirror(SKEL.run1);
// 옆으로 걷기 (사이드 스텝): 다리 벌리기 ↔ 모으기
SKEL.shuffle0 = skel({ P: [0, -0.39, -0.02], N: [0, -0.69, 0.07], E: [0.17, -0.55, 0.08], W: [0.12, -0.47, 0.17], K: [0.14, -0.2, 0.07], F: [0.21, 0, 0] });
SKEL.shuffle1 = skel({ P: [0, -0.43, -0.02], N: [0, -0.73, 0.07], E: [0.16, -0.57, 0.08], W: [0.11, -0.48, 0.17], K: [0.07, -0.22, 0.07], F: [0.07, -0.03, 0] });
// 언더핸드 리시브: 무릎 굽히고 두 팔을 모아 앞으로 (플랫폼)
SKEL.recvPrep = skel({ P: [0, -0.36, -0.03], N: [0, -0.66, 0.09], E: [0.15, -0.53, 0.1], W: [0.08, -0.44, 0.19], K: [0.12, -0.19, 0.1], F: [0.15, 0, 0] });
SKEL.recv = skel({ P: [0, -0.33, -0.03], N: [0, -0.62, 0.10], E: [0.07, -0.46, 0.16], W: [0.02, -0.37, 0.25], K: [0.13, -0.17, 0.10], F: [0.16, 0, 0] });
// 몸 옆으로 온 공 받기 (선수의 왼쪽으로 팔을 뻗음. 오른쪽은 좌우 뒤집기)
SKEL.recvSide = skel({ P: [-0.03, -0.32, -0.02], N: [-0.06, -0.61, 0.07],
  ER: [-0.02, -0.48, 0.14], WR: [-0.1, -0.39, 0.19], EL: [-0.16, -0.5, 0.07], WL: [-0.14, -0.38, 0.15],
  KR: [0.09, -0.21, 0.05], FR: [0.13, 0, 0], KL: [-0.17, -0.17, 0.06], FL: [-0.24, 0, 0] });
// 디그 (스파이크 받기): 더 낮게
SKEL.dig = skel({ P: [0, -0.28, -0.04], N: [0, -0.56, 0.14], E: [0.07, -0.38, 0.19], W: [0.02, -0.29, 0.28], K: [0.16, -0.15, 0.12], F: [0.2, 0, 0] });
// 토스 · 오버핸드
SKEL.setPrep = skel({ P: [0, -0.42, 0], N: [0, -0.74, 0.03], E: [0.14, -0.82, 0.06], W: [0.07, -0.92, 0.08], K: [0.09, -0.2, 0.07], F: [0.10, 0, 0] });
SKEL.set = skel({ P: [0, -0.45, 0], N: [0, -0.77, 0.02], E: [0.14, -0.88, 0.05], W: [0.06, -1.0, 0.07], K: [0.08, -0.22, 0.05], F: [0.10, 0, 0] });
SKEL.setOut = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0.01], E: [0.11, -0.96, 0.04], W: [0.07, -1.1, 0.05], K: [0.07, -0.23, 0.03], F: [0.09, 0, 0] });
// 스파이크: 도움닫기 3걸음 → 뛰어오르기 → 팔 뒤로 → 때리기 → 내려오기
SKEL.approach1 = skel({ P: [0, -0.45, 0.02], N: [0, -0.75, 0.1],
  ER: [0.14, -0.6, -0.04], WR: [0.13, -0.5, -0.07], EL: [-0.14, -0.6, 0.05], WL: [-0.12, -0.51, 0.1],
  KR: [0.06, -0.26, 0.11], FR: [0.06, -0.04, 0.15], KL: [-0.06, -0.22, -0.04], FL: [-0.06, -0.06, -0.14] });
SKEL.approach2 = skel({ P: [0, -0.40, 0.02], N: [0, -0.69, 0.12],
  E: [0.13, -0.6, -0.16], W: [0.11, -0.56, -0.27],
  KL: [-0.06, -0.24, 0.16], FL: [-0.06, -0.02, 0.24], KR: [0.06, -0.18, -0.08], FR: [0.06, -0.08, -0.22] });
SKEL.approach = skel({ P: [0, -0.36, 0], N: [0, -0.64, 0.12], E: [0.12, -0.52, -0.12], W: [0.10, -0.42, -0.22], K: [0.08, -0.18, 0.12], F: [0.09, 0, 0] });
SKEL.rise = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0.03], E: [0.13, -0.92, 0.04], W: [0.10, -1.06, 0.06], K: [0.06, -0.25, 0.02], F: [0.06, -0.02, -0.03] });
SKEL.cock = skel({ P: [0, -0.47, 0], N: [0, -0.79, -0.02],
  ER: [0.14, -0.94, -0.06], WR: [0.12, -1.07, -0.12], EL: [-0.10, -0.88, 0.10], WL: [-0.07, -1.0, 0.14],
  K: [0.06, -0.28, 0.08], F: [0.07, -0.1, -0.07] });
SKEL.hit = skel({ P: [0, -0.47, 0], N: [0, -0.77, 0.06],
  ER: [0.12, -0.97, 0.08], WR: [0.08, -1.04, 0.2], EL: [-0.13, -0.62, 0.02], WL: [-0.11, -0.50, 0.03],
  K: [0.06, -0.25, 0.06], F: [0.06, -0.06, -0.04] });
SKEL.tipHit = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0.03],
  ER: [0.11, -0.99, 0.05], WR: [0.07, -1.13, 0.1], EL: [-0.13, -0.64, 0.02], WL: [-0.11, -0.52, 0.03],
  K: [0.06, -0.25, 0.06], F: [0.06, -0.06, -0.04] });
SKEL.follow = skel({ P: [0, -0.46, 0], N: [0, -0.75, 0.08],
  ER: [0.12, -0.70, 0.12], WR: [0.06, -0.55, 0.18], EL: [-0.14, -0.6, 0], WL: [-0.12, -0.48, 0.02],
  K: [0.07, -0.24, 0.05], F: [0.07, -0.03, -0.02] });
SKEL.land = skel({ P: [0, -0.37, -0.02], N: [0, -0.67, 0.08], E: [0.16, -0.54, 0.06], W: [0.15, -0.42, 0.1], K: [0.11, -0.19, 0.1], F: [0.12, 0, 0] });
// 블록
SKEL.blockPrep = skel({ P: [0, -0.40, 0], N: [0, -0.71, 0.02], E: [0.13, -0.75, 0.06], W: [0.10, -0.86, 0.08], K: [0.09, -0.20, 0.06], F: [0.10, 0, 0] });
SKEL.blockUp = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0.01], E: [0.10, -1.0, 0.05], W: [0.08, -1.21, 0.08], K: [0.07, -0.24, 0.02], F: [0.07, -0.01, 0] });
// 몸 던지기 (팔을 쭉 뻗은 모습, 옆으로 눕혀서 그려요)
SKEL.stretch = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0], E: [0.08, -0.93, 0.02], W: [0.05, -1.08, 0.03], K: [0.06, -0.24, 0], F: [0.07, 0, 0] });
// 서브
SKEL.serveHold = skel({ P: [0, -0.47, 0], N: [0, -0.775, 0.01], ER: [0.15, -0.6, 0], WR: [0.15, -0.46, 0.02],
  EL: [-0.12, -0.62, 0.08], WL: [-0.05, -0.56, 0.16], K: [0.07, -0.24, 0.01], F: [0.08, 0, 0] });
SKEL.tossUp = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0], ER: [0.14, -0.62, -0.04], WR: [0.14, -0.5, -0.08],
  EL: [-0.1, -0.88, 0.07], WL: [-0.06, -1.04, 0.09], K: [0.07, -0.24, 0.01], F: [0.08, 0, 0] });
SKEL.tossCock = skel({ P: [0, -0.47, 0], N: [0, -0.79, -0.02], ER: [0.14, -0.92, -0.06], WR: [0.12, -1.06, -0.12],
  EL: [-0.1, -0.9, 0.08], WL: [-0.06, -1.05, 0.1], K: [0.07, -0.24, 0.01], F: [0.08, 0, 0] });
SKEL.underHit = skel({ P: [0, -0.43, 0], N: [0, -0.73, 0.06], ER: [0.12, -0.56, 0.1], WR: [0.06, -0.5, 0.22],
  EL: [-0.12, -0.6, 0.06], WL: [-0.08, -0.52, 0.12], K: [0.09, -0.22, 0.07], F: [0.1, 0, 0] });
// 기쁨 · 아쉬움
SKEL.cheer0 = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0], E: [0.2, -0.93, 0], W: [0.24, -1.1, 0], K: [0.07, -0.23, 0], F: [0.08, 0, 0] });
SKEL.cheer1 = skel({ P: [0, -0.44, 0], N: [0, -0.75, 0.02], E: [0.19, -0.73, 0.04], W: [0.14, -0.84, 0.07], K: [0.09, -0.22, 0.04], F: [0.1, 0, 0] });
SKEL.sad = skel({ P: [0, -0.42, -0.04], N: [0, -0.7, 0.1], H: [0, -0.8, 0.16], E: [0.13, -0.55, 0.1], W: [0.1, -0.36, 0.12], K: [0.09, -0.21, 0.1], F: [0.1, 0, 0] });

// ---------- 동작 = 장면 순서 ----------
//  [기준 순간에서 지난 시간(초), 장면 이름, 몸 눕히는 각도(라디안)]  (js/core/scene.js poseAt 의 q 기준)
const ANIM = {
  receive: [[-0.4, 'recvPrep'], [-0.12, 'recv'], [0.2, 'recv'], [0.35, 'ready0']],
  dig: [[-0.4, 'recvPrep'], [-0.1, 'dig'], [0.22, 'dig'], [0.35, 'ready0']],
  over: [[-0.35, 'setPrep'], [-0.05, 'set'], [0.1, 'setOut'], [0.3, 'ready0']],
  overJump: [[-0.45, 'land'], [-0.3, 'setPrep'], [-0.05, 'set'], [0.1, 'setOut'], [0.3, 'land'], [0.4, 'ready0']],
  set: [[-0.4, 'setPrep'], [-0.05, 'set'], [0.08, 'setOut'], [0.3, 'ready0']],
  setJump: [[-0.45, 'land'], [-0.35, 'setPrep'], [-0.05, 'set'], [0.08, 'setOut'], [0.3, 'land'], [0.4, 'ready0']],
  // 공이 날아가기 시작하는 순간(0)에 때리는 그림이 나오게
  spike: [[-0.75, 'approach1'], [-0.6, 'approach2'], [-0.45, 'approach'], [-0.3, 'rise'], [-0.12, 'cock'], [-0.05, 'cock'],
    [0, 'hit'], [0.08, 'hit'], [0.18, 'follow'], [0.32, 'land'], [0.45, 'ready0']],
  tip: [[-0.75, 'approach1'], [-0.6, 'approach2'], [-0.45, 'approach'], [-0.3, 'rise'], [-0.12, 'cock'], [-0.05, 'cock'],
    [0, 'tipHit'], [0.18, 'tipHit'], [0.32, 'land'], [0.45, 'ready0']],
  block: [[-0.45, 'blockPrep'], [-0.3, 'blockPrep'], [-0.15, 'blockUp'], [0.3, 'blockUp'], [0.42, 'land'], [0.5, 'ready0']],
  dive: [[-0.35, 'recvPrep', 0], [-0.12, 'recvSide', 0.5], [0.05, 'stretch', 1.45], [0.75, 'stretch', 1.5], [0.95, 'land', 0.3], [1.1, 'ready0', 0]],
  fall: [[0, 'stand', 0], [0.15, 'stand', 0.8], [0.3, 'stretch', 1.55], [1.2, 'stretch', 1.55], [1.4, 'land', 0.3], [1.6, 'ready0', 0]],
  serveOver: [[0, 'hit'], [0.08, 'hit'], [0.2, 'follow'], [0.45, 'stand']],
  serveUnder: [[0, 'underHit'], [0.3, 'underHit'], [0.45, 'stand']],
  tossOver: [[0, 'serveHold'], [0.25, 'tossUp'], [0.5, 'tossCock'], [1, 'tossCock']],
  tossJump: [[0, 'serveHold'], [0.25, 'tossUp'], [0.55, 'approach2'], [0.8, 'approach'], [0.9, 'rise'], [1, 'cock']],
  tossUnder: [[0, 'serveHold'], [0.5, 'serveHold'], [0.62, 'ready0'], [1, 'ready0']], // 팔을 내렸다가, 때리는 순간 앞으로 들어 올려요
};
function animTrack(keys, q) {
  if (q <= keys[0][0]) return { a: keys[0][1], b: keys[0][1], w: 0, rot: keys[0][2] || 0 };
  for (let k = 0; k < keys.length - 1; k++) {
    const A = keys[k], B = keys[k + 1];
    if (q < B[0]) {
      const w = (q - A[0]) / (B[0] - A[0]);
      return { a: A[1], b: B[1], w, rot: (A[2] || 0) + ((B[2] || 0) - (A[2] || 0)) * w };
    }
  }
  const L = keys[keys.length - 1];
  return { a: L[1], b: L[1], w: 0, rot: L[2] || 0 };
}
// 같은 장면들을 빙글빙글 (달리기·숨쉬기)
function animCycle(names, phase) {
  const n = names.length, x = ((phase % n) + n) % n, k = Math.floor(x);
  return { a: names[k], b: names[(k + 1) % n], w: x - k, rot: 0 };
}

// ---------- 지금 동작 → 장면 ----------
//  pose = js/core/scene.js poseAt 의 값 (null 이면 기본 자세/달리기), move = 'run' | 'shuffle' | null, clock = 애니메이션 시계(초)
//  돌려주는 값: { a, b, w (두 장면 사이 어디쯤), rot (몸 눕히는 각도, 방향은 그리는 쪽이 공 쪽으로), hop (제자리 뛰기 m),
//               reach (옆 리시브: 공이 있는 쪽 코트 x 부호, 없으면 0) }
function spriteFrame(pose, move, clock, seed) {
  const done = (f, extra = {}) => ({ hop: 0, reach: 0, face: faceOf(pose), sy: squashOf(pose), ...f, ...extra });
  if (!pose) {
    if (move === 'shuffle') return done(animCycle(['shuffle0', 'shuffle1'], clock * 5 + seed * 2));
    if (move) return done(animCycle(['run0', 'run1', 'run2', 'run3'], clock * 8 + seed * 4));
    const f = animCycle(['ready0', 'ready1'], clock * 1.4 + seed * 2);
    f.w = 0.5 - 0.5 * Math.cos(f.w * Math.PI); // 부드럽게
    return done(f);
  }
  const q = pose.q;
  switch (pose.kind) {
    case 'receive': case 'dig': {
      const f = animTrack(ANIM[pose.kind], q);
      // 공이 몸 옆(45cm 넘게)으로 오면 옆으로 팔을 뻗어 받아요
      if (Math.abs(pose.side || 0) > 0.45) {
        const sw = (n) => (n === 'recv' || n === 'dig' ? 'recvSide' : n);
        return done({ ...f, a: sw(f.a), b: sw(f.b) }, { reach: Math.sign(pose.side) });
      }
      return done(f);
    }
    case 'over': case 'overJump': case 'set': case 'setJump': case 'spike': case 'tip': case 'block':
      return done(animTrack(ANIM[pose.kind], q));
    case 'dive': return done(animTrack(ANIM.dive, q), { reach: Math.sign(pose.side || 1) });
    case 'fall': return done(animTrack(ANIM.fall, q));
    case 'serveHold': return done({ a: 'serveHold', b: 'serveHold', w: 0, rot: 0 });
    case 'serveToss':
      if (UNDER_SERVES.includes(pose.serve)) return done(animTrack(ANIM.tossUnder, q));
      return done(animTrack(JUMP_SERVES.includes(pose.serve) ? ANIM.tossJump : ANIM.tossOver, q));
    case 'serve':
      return done(animTrack(UNDER_SERVES.includes(pose.serve) ? ANIM.serveUnder : ANIM.serveOver, q));
    case 'cheer': {
      const b = Math.abs(Math.sin(clock * 6 + seed * 3));
      return done(animCycle(['cheer0', 'cheer1'], clock * 3 + seed * 2), { hop: 0.15 * b, sy: b < 0.15 ? 0.9 : 1 + 0.06 * b });
    }
    case 'sad': return done({ a: 'sad', b: 'sad', w: 0, rot: 0 });
    case 'watch': return done({ a: 'watch', b: 'watch', w: 0, rot: 0 }); // 후보 선수: 허리에 손을 얹고 서서 봐요
    default: return done({ a: 'ready0', b: 'ready0', w: 0, rot: 0 });
  }
}
// 장면 → 뼈대 (mirror = 좌우 뒤집기)
function frameSkelRaw(fr, mirror = false) {
  const k = skelLerp(SKEL[fr.a] || SKEL.stand, SKEL[fr.b] || SKEL.stand, fr.w);
  return mirror ? skelMirror(k) : k;
}
// 3D 시점용 (3등신 비율로 바꾼 뼈대)
function frameSkel(fr, mirror = false) { return chibi(frameSkelRaw(fr, mirror)); }

// ---------- 표정 · 통통 튀기 ----------
//  표정: normal 기본 · focus 집중 · shout 기합 · happy 기쁨 · sad 아쉬움 · ouch 아야
function faceOf(pose) {
  if (!pose) return 'normal';
  const q = pose.q;
  switch (pose.kind) {
    case 'cheer': return 'happy';
    case 'sad': return 'sad';
    case 'fall': return 'ouch';
    case 'dive': return q > 0.05 && q < 0.8 ? 'ouch' : 'focus';
    case 'spike': case 'block': return q > -0.1 && q < 0.2 ? 'shout' : 'focus';
    case 'serve': return q < 0.2 ? 'shout' : 'normal';
    case 'serveToss': case 'receive': case 'dig': case 'set': case 'setJump': case 'over': case 'overJump': case 'tip': return 'focus';
    default: return 'normal';
  }
}
// 점프 전 웅크릴 때 납작하게, 뛰어오를 때 길쭉하게, 착지할 때 다시 납작하게 (sy = 세로 배율)
function squashOf(pose) {
  if (!pose) return 1;
  const T = { spike: [-0.42, 0.3], tip: [-0.42, 0.3], block: [-0.3, 0.42], setJump: [-0.35, 0.3], overJump: [-0.3, 0.3] }[pose.kind];
  if (!T) return 1;
  const q = pose.q, bump = (c, w) => Math.max(0, 1 - Math.abs(q - c) / w);
  return 1 - 0.12 * bump(T[0] - 0.04, 0.09) + 0.1 * bump(T[0] + 0.1, 0.1) - 0.12 * bump(T[1] + 0.03, 0.08);
}

// ---------- 색 ----------
function hexRgb(c) {
  if (!c || c[0] !== '#') return [128, 128, 128];
  if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
}
const shade = (rgb, k) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// ---------- 3x5 숫자 (등번호) ----------
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];

// ---------- 그림 한 장 그리기 (작은 픽셀 캔버스) ----------
//  dir = 'front' | 'back' | 'side' (side = 오른쪽을 봄), k = 뼈대 (frameSkel, 3등신으로 바꾼 것), face = 표정
//  모양: 3등신 (큰 머리, 짧은 팔다리), 큰 눈·눈썹·볼·입, 숱 많은 머리, 진한 외곽선 (12/19 사용자 예시 그림 느낌)
// ---------- 도트 그림 (2D) ----------
//  예시 그림처럼: 키 약 30칸, 머리가 키의 절반 넘게 크고, 테두리는 진한 검은색,
//  얼굴은 앞머리 아래에 작게, 눈은 진한 눈꺼풀 + 큰 눈동자 + 반짝임.
//  머리는 한 칸씩 직접 찍은 틀(HEAD_T)로 그리고, 몸·팔다리는 뼈대로 그려요.
//  (3D 시점은 위의 CHIBI 비율을 그대로 써요)
const DOT = {
  PX_PER_CM: 1 / 6,       // 키 1cm 당 칸 (186cm → 31칸, 머리는 키와 상관없이 같은 크기)
  MIN_PX: 27, MAX_PX: 34,
  NECK_ROW: 15,           // 머리 틀에서 목이 붙는 줄
  TORSO: 0.56,            // 목~발 중 몸통(바지 포함) 비율, 나머지는 다리
  OUT: [20, 14, 24],      // 테두리 색 (거의 검정)
};
// 머리 틀 글자: o 테두리, H 머리카락, h 머리 그늘, L 머리 윤기, S 피부, k 피부 그늘, . 빈칸
//  앞·뒤는 왼쪽 절반(가운데 줄 포함 10칸)만 적고 오른쪽은 거울로 만들어요 → 19칸
const HEAD_T = {
  front: [
    '......oooo',
    '....ooHHHH',
    '...oHHHHHH',
    '..oHHHHHLL',
    '.oHHHLLLHH',
    '.oHHHHHHHH',
    'oHHHHHHHHH',
    'oHHHHHHHHH',
    'oHHHHhHHHh',
    'oHHHhSHHhS',
    'oHHhSSShSS',
    'oHhSSSSSSS',
    'oHhSSSSSSS',
    'oHhSSSSSSS',
    'oHhkSSSSSS',
    '.oHhoSSSSS',
    '.oHo.ooooo',
    '..o.......',
  ],
  back: [
    '......oooo',
    '....ooHHHH',
    '...oHHHHHH',
    '..oHHHHHLL',
    '.oHHHLLLHH',
    '.oHHHHHHHH',
    'oHHHHHHHHH',
    'oHHHHHHHHH',
    'oHHHHHHHHH',
    'oHHHHHHHHH',
    'oHHHHHHHhH',
    'oHHHHHHhHH',
    'oHHhHHHhHH',
    'oHHhHHhHHH',
    'oHhHHHhHHh',
    '.oHhHhHHhH',
    '.oHo.oHhoo',
    '..o...oo..',
  ],
  side: [ // 오른쪽을 봐요 (왼쪽은 그림째 뒤집기)
    '....ooooooo......',
    '..ooHHHHHHHoo....',
    '.oHHHHHHHHHHHo...',
    'oHHHHHHLLLHHHHo..',
    'oHHHHLLHHHHHHHHo.',
    'oHHHHHHHHHHHHHHo.',
    'oHHHHHHHHHHHHHHHo',
    'oHHHHHHHHHHhHHHHo',
    'oHHHHHHHHHhShHHho',
    'oHHHHHHHHhSSShHSo',
    'oHHHHHHHhSSSSSSSo',
    'oHHhHHHhSSSSSSSSo',
    'oHHhHHhSSSSSSSSSo',
    'oHHhHHhSSSSSSSSo.',
    '.oHhHHhkSSSSSSo..',
    '.oHHhhooSSSSSo...',
    '..oHo...ooooo....',
    '...o.............',
  ],
};
const HEAD_NECK_COL = { front: 9, back: 9, side: 9 };
// 눈 모양 (왼쪽 눈 기준, 오른쪽 눈은 거울). K 눈꺼풀, I 눈동자, i 눈동자 진하게, w 흰자, * 반짝임, . 피부
//  l 눈동자 아래쪽(밝게). 4×4칸, 맨 위 줄은 앞머리에 닿아요
const EYES = {
  normal: ['KKKK', 'i*Ii', 'iIIi', '.ll.'],
  focus: ['....', 'KKKK', 'i*Ii', '.ll.'],
  shout: ['KK..', 'KKKK', 'i*Ii', '.ll.'],
  happy: ['....', '.KK.', 'K..K', '....'],
  sad: ['..KK', 'KKK.', 'i*I.', '.l..'],
  ouch: ['KK..', '..KK', 'KK..', '....'],
};
function fullTemplate(dir) {
  const t = HEAD_T[dir];
  if (dir === 'side') return t.map((r) => r.split(''));
  return t.map((r) => (r + r.slice(0, 9).split('').reverse().join('')).split(''));
}

function drawSpriteFrame(look, kit, num, heightCm, dir, raw, face = 'normal') {
  const H = Math.max(DOT.MIN_PX, Math.min(DOT.MAX_PX, Math.round((heightCm || 180) * DOT.PX_PER_CM)));
  const W = 34, HT = H + 12;
  const cx = Math.floor(W / 2), by = HT - 3;
  const buf = new Uint8ClampedArray(W * HT * 4);
  const ids = new Uint8Array(W * HT);
  let curId = 1;
  const put = (x, y, rgb, id = curId) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= HT) return;
    const o = (y * W + x) * 4;
    buf[o] = rgb[0]; buf[o + 1] = rgb[1]; buf[o + 2] = rgb[2]; buf[o + 3] = 255;
    ids[y * W + x] = id;
  };
  const OUT = DOT.OUT;
  const side = dir === 'side';
  // 뼈대(키 1 기준) → 칸 단위. 다리·몸통·팔을 따로 늘이고 줄여서 3등신 비율로
  const body = H - DOT.NECK_ROW;               // 목 ~ 발
  const torsoPx = Math.round(body * DOT.TORSO), legPx = body - torsoPx;
  const k0 = raw;
  const sL = legPx / 0.47, sT = torsoPx / 0.305, sA = torsoPx / 0.34, sX = 26;
  const v3 = (v, sy) => [v[0] * sX, v[1] * sy, v[2] * sX];
  const P = v3(k0.P, sL);
  const N = [P[0] + (k0.N[0] - k0.P[0]) * sX, P[1] + (k0.N[1] - k0.P[1]) * sT, P[2] + (k0.N[2] - k0.P[2]) * sX];
  const pr = (v) => {
    if (dir === 'front') return { x: cx - v[0], y: by + v[1], d: v[2] };
    if (dir === 'back') return { x: cx + v[0], y: by + v[1], d: -v[2] };
    return { x: cx + v[2], y: by + v[1], d: -v[0] };
  };
  // 색
  let hair = hexRgb(SPR.HAIR[look.hairColor] || SPR.HAIR[0]);
  if (hair[0] + hair[1] + hair[2] < 120) hair = mix(hair, [78, 66, 86], 0.4); // 검은 머리는 테두리와 구분되게 살짝 밝게
  const C = {
    H: hair, h: shade(hair, 0.72), L: mix(hair, [255, 245, 230], 0.4),
    S: hexRgb(SPR.SKIN[look.skin] || SPR.SKIN[1]),
  };
  C.k = shade(C.S, 0.88);
  const skin = C.S;
  const jersey = hexRgb(kit.fill), ink = hexRgb(kit.text), shorts = shade(jersey, 0.5);
  const pad = [86, 92, 106], sock = hexRgb(SPR.SOCK);
  const shoe = mix(jersey, [255, 255, 255], 0.15), sole = [245, 245, 248];
  const iris = hexRgb(SPR.IRIS[look.hairColor % SPR.IRIS.length]);
  const EYEC = { K: [34, 20, 30], I: mix(iris, [255, 255, 255], 0.12), i: shade(iris, 0.55), l: mix(iris, [255, 255, 255], 0.5), w: [255, 255, 255], '*': [255, 255, 255] };
  const mouthC = hexRgb(SPR.MOUTH), blush = hexRgb(SPR.BLUSH);
  const bandC = SPR.BAND[look.band] === 'kit' ? ink : SPR.BAND[look.band] ? hexRgb(SPR.BAND[look.band]) : null;

  // 두께 있는 선. 먼저 테두리(검정)를 한 칸 두껍게 그리고 그 위에 색을 칠해요 → 부위마다 검은 선으로 나뉘어요
  const line = (a, b, th, fn) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      fn(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, t, th);
    }
  };
  const blob = (x, y, th, rgb, id) => {
    const r0 = -Math.floor((th - 1) / 2);
    for (let i = 0; i < th; i++) for (let j = 0; j < th; j++) {
      if (th >= 4 && (i === 0 || i === th - 1) && (j === 0 || j === th - 1)) continue;
      put(x + r0 + i, y + r0 + j, rgb, id);
    }
  };
  const seg = (a, b, th, colorAt, id) => {
    line(a, b, th + 2, (x, y, t, tt) => blob(x, y, tt, OUT, 0));
    line(a, b, th, (x, y, t, tt) => blob(x, y, tt, colorAt(t), id));
  };
  const disc = (x, y, r, rgb, id, outline = true) => {
    const R = outline ? r + 1 : r;
    for (let j = Math.floor(-R - 1); j <= Math.ceil(R + 1); j++) for (let i = Math.floor(-R - 1); i <= Math.ceil(R + 1); i++) {
      const dd = (i + 0.5) * (i + 0.5) + (j + 0.5) * (j + 0.5);
      if (outline && dd <= R * R && dd > r * r) put(x + i, y + j, OUT, 0);
      else if (dd <= r * r) put(x + i, y + j, rgb, id);
    }
  };
  // 사다리꼴 (테두리 포함)
  const quad = (tx, ty, tw, bx, byy, bw, rgbAt, id, outline = true) => {
    const y0 = Math.round(ty), y1 = Math.round(byy);
    for (let y = y0 - (outline ? 1 : 0); y <= y1 + (outline ? 1 : 0); y++) {
      const t = y1 > y0 ? Math.max(0, Math.min(1, (y - y0) / (y1 - y0))) : 0;
      const c = tx + (bx - tx) * t, w = tw + (bw - tw) * t;
      const xa = Math.round(c - w), xb = Math.round(c + w) - 1;
      for (let x = xa - (outline ? 1 : 0); x <= xb + (outline ? 1 : 0); x++) {
        const edge = x < xa || x > xb || y < y0 || y > y1;
        put(x, y, edge ? OUT : rgbAt(x, y), edge ? 0 : id);
      }
    }
  };

  const parts = [];
  const n = pr(N), p = pr(P);
  // 다리
  const thL = H >= 30 ? 3 : 2;
  const hipW = side ? 0 : 2;
  for (const sd of ['R', 'L']) {
    const sg = sd === 'R' ? 1 : -1;
    const hip = pr([P[0] + sg * hipW, P[1] + 1, P[2]]);
    const knee = pr(v3(k0['K' + sd], sL)), foot = pr(v3(k0['F' + sd], sL));
    const d = (knee.d + foot.d) / 2 - 3;
    parts.push({ d, draw: () => {
      const far = side && d < -3;
      const sk = far ? shade(skin, 0.85) : skin, so = far ? shade(sock, 0.85) : sock;
      // 발 (신발): 앞으로 조금 길게
      const fx = Math.round(foot.x), fy = Math.round(foot.y);
      const fw = side ? 4 : 3, f0 = side ? fx - 1 : fx - 1;
      for (let i = -1; i <= fw; i++) for (let j = -1; j <= 1; j++) put(f0 + i, fy + j, OUT, 0);
      seg(hip, knee, thL, () => sk, sd === 'R' ? 2 : 3);
      seg(knee, { x: foot.x, y: foot.y - 1 }, thL, (t) => (t > 0.6 ? so : sk), sd === 'R' ? 2 : 3);
      // 무릎 보호대
      const r0 = -Math.floor((thL - 1) / 2);
      for (let i = 0; i < thL; i++) put(knee.x + r0 + i, knee.y, far ? shade(pad, 0.9) : pad, 4);
      for (let i = 0; i < fw; i++) put(f0 + i, fy, i === 0 && !side ? sole : shoe, 5);
    } });
  }
  // 몸통 (유니폼 + 바지)
  parts.push({ d: 0, draw: () => {
    const tw = side ? 3 : 4.5, bw = side ? 3 : 4;
    const hemY = p.y - 1;
    quad(n.x, n.y, tw, p.x, p.y + 1, bw, (x, y) => (y >= hemY ? shorts : jersey), 6);
    // 목 (V넥) · 뒷목 줄
    if (dir === 'front') { put(n.x, n.y, skin, 0); put(n.x - 1, n.y, ink, 0); put(n.x + 1, n.y, ink, 0); put(n.x, n.y + 1, ink, 0); }
    else if (dir === 'back') { for (let i = -2; i <= 2; i++) put(n.x + i, n.y, ink, 0); }
    // 바지 사이 (앞·뒤)
    if (!side) put(p.x, p.y + 1, OUT, 0);
    // 번호
    if (dir === 'back' && num != null) {
      const s = String(num).slice(0, 2);
      const small = false;
      const w = s.length * 4 - 1;
      const x0 = Math.round(n.x - w / 2 + (s.length === 1 ? 0 : 0)), y0 = Math.round(n.y + (small ? 2 : 1));
      const rows = Math.min(5, Math.round(hemY - y0));
      if (rows >= 4) [...s].forEach((ch, ci) => {
        const g = DIGITS[+ch] || DIGITS[0];
        for (let r = 0; r < 5; r++) {
          const rr = rows >= 5 ? r : Math.min(3, r - (r > 2 ? 1 : 0)); // 칸이 모자라면 가운데 줄을 빼요
          if (rows < 5 && r === 2) continue;
          for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') put(x0 + ci * 4 + c, y0 + rr, ink, 0);
        }
      });
    }
  } });
  // 팔 (짧고 통통, 손은 동그랗게). 머리 위로 올린 손은 머리 옆으로 비켜서 보여요
  for (const sd of ['R', 'L']) {
    const sg = sd === 'R' ? 1 : -1;
    const shV = [N[0] + sg * (side ? 0.5 : 3.5), N[1] + 1.5, N[2]];
    const S0 = [k0.N[0] + sg * 0.105, k0.N[1] + 0.035, k0.N[2]];
    const arm = (v) => {
      const out = [shV[0] + (v[0] - S0[0]) * sX * 0.9, shV[1] + (v[1] - S0[1]) * sA, shV[2] + (v[2] - S0[2]) * sX * 0.9];
      const up = N[1] - out[1]; // 목보다 몇 칸 위인지
      if (up > 0 && !side) out[0] += sg * Math.min(5, up * 0.8);
      if (up > 0 && side) out[2] -= Math.min(2, up * 0.3);
      return out;
    };
    const sh = pr(shV), el = pr(arm(k0['E' + sd])), wr = pr(arm(k0['W' + sd]));
    const d = (el.d + wr.d) / 2 + (side ? -sg * 2 : 0.5);
    parts.push({ d, draw: () => {
      const far = side && sg > 0;
      const sk = far ? shade(skin, 0.85) : skin, jj = far ? shade(jersey, 0.85) : jersey;
      seg(sh, el, 2, (t) => (t < 0.5 ? jj : sk), sd === 'R' ? 8 : 9);
      seg(el, wr, 2, () => sk, sd === 'R' ? 8 : 9);
      disc(wr.x, wr.y, 1.6, sk, sd === 'R' ? 8 : 9);
    } });
  }
  // 머리 (직접 찍은 틀) + 머리 모양 + 얼굴
  const hOff = [(k0.H[0] - k0.N[0]) * sX * 0.6, 0, (k0.H[2] - k0.N[2] - 0.01) * sX * 0.6];
  const hd = pr([N[0] + hOff[0], N[1], N[2] + hOff[2]]);
  parts.push({ d: 0.5, draw: () => {
    const T = fullTemplate(dir);
    const ox = Math.round(hd.x) - HEAD_NECK_COL[dir], oy = Math.round(hd.y) - DOT.NECK_ROW;
    const style = look.hair;
    const tw = T[0].length;
    // 머리 모양 바꾸기 (틀을 고쳐요)
    if (style === 4) { // 숏컷: 옆머리를 짧게
      for (let r = 14; r < T.length; r++) for (let c = 0; c < tw; c++) {
        const inSide = side ? c < 7 : c < 3 || c > tw - 4;
        if (inSide && 'Hhko'.includes(T[r][c]) && !(side && c >= 6)) T[r][c] = '.';
      }
    }
    if (style === 3) { // 단발: 옆머리를 넓고 일자로
      const add = side ? [[15, 1, 6], [16, 1, 6]] : [[15, 0, 3], [16, 0, 3], [15, tw - 3, tw], [16, tw - 3, tw]];
      for (const [r, c0, c1] of add) for (let c = c0; c < c1; c++) T[r][c] = 'H';
      if (dir === 'back') for (let c = 1; c < tw - 1; c++) { T[16][c] = 'H'; }
      for (let c = 0; c < tw; c++) if (T[17][c] !== '.') T[17][c] = '.';
    }
    // 뒤로 묶은 머리 (틀 뒤에 그려요)
    const tailC = (t) => (t > 0.5 ? C.h : C.H);
    const hx = ox + (side ? 8 : 9), top = oy;
    const tailFront = []; // 머리 앞에 그릴 것 (땋은 머리 앞으로 넘긴 것)
    if (style === 0) { // 높이 묶은 포니테일
      if (side) seg({ x: hx - 8, y: top + 3 }, { x: hx - 10, y: top + 13 }, 3, tailC, 11);
      else if (dir === 'back') seg({ x: hx, y: top + 3 }, { x: hx, y: top + 21 }, 3, tailC, 11);
      else { seg({ x: hx + 7, y: top + 1 }, { x: hx + 11, y: top + 12 }, 3, tailC, 11); }
      if (dir === 'back') disc(hx, top + 2, 2, C.h, 11);
    }
    if (style === 1) { // 낮게 묶은 포니테일
      if (side) seg({ x: hx - 7, y: top + 12 }, { x: hx - 8, y: top + 20 }, 3, tailC, 11);
      else if (dir === 'back') seg({ x: hx, y: top + 12 }, { x: hx, y: top + 22 }, 3, tailC, 11);
    }
    if (style === 2) { // 똥머리
      if (side) disc(hx - 5, top - 1, 3, C.H, 11); else disc(hx, top - 2, 3.2, C.H, 11);
    }
    if (style === 5) { // 땋은 머리 (앞모습은 어깨 앞으로)
      const braid = (a, b) => seg(a, b, 3, (t) => (Math.floor(t * 8) % 2 ? C.h : C.H), 11);
      if (side) braid({ x: hx - 7, y: top + 10 }, { x: hx - 8, y: top + 24 });
      else if (dir === 'back') braid({ x: hx, y: top + 10 }, { x: hx, y: top + 25 });
      else tailFront.push(() => braid({ x: hx - 7, y: top + 13 }, { x: hx - 7, y: top + 24 }));
    }
    // 틀 찍기
    for (let r = 0; r < T.length; r++) for (let c = 0; c < tw; c++) {
      const ch = T[r][c];
      if (ch === '.') continue;
      const cc = side ? c : c; // 앞·뒤·옆 모두 그대로 (왼쪽 보기는 붙일 때 뒤집어요)
      put(ox + cc, oy + r, ch === 'o' ? OUT : C[ch], 0);
    }
    // 헤어밴드
    if (bandC) for (let c = 0; c < tw; c++) {
      for (const r of [5, 6]) if ('HhL'.includes(T[r][c])) put(ox + c, oy + r, r === 6 ? shade(bandC, 0.85) : bandC, 0);
    }
    // 얼굴
    if (dir !== 'back') {
      const pat = EYES[face] || EYES.normal;
      const eyeAt = (x0, y0, mirror, cols) => {
        for (let r = 0; r < pat.length; r++) for (let c = 0; c < 4; c++) {
          const ch = pat[r][mirror ? 3 - c : c];
          if (ch === '.' || !cols.includes(c)) continue;
          put(x0 + c, y0 + r, EYEC[ch], 0);
        }
      };
      if (side) {
        eyeAt(ox + 12, oy + 10, true, [0, 1, 2]);
        put(ox + 11, oy + 14, blush, 0); put(ox + 12, oy + 14, blush, 0);
      } else {
        eyeAt(ox + 4, oy + 10, false, [0, 1, 2, 3]);
        eyeAt(ox + 11, oy + 10, true, [0, 1, 2, 3]);
        if (face === 'normal' || face === 'sad') { put(ox + 3, oy + 11, EYEC.K, 0); put(ox + 15, oy + 11, EYEC.K, 0); } // 속눈썹 끝
        if (face === 'focus' || face === 'shout') { put(ox + 3, oy + 12, EYEC.K, 0); put(ox + 15, oy + 12, EYEC.K, 0); }
        put(ox + 3, oy + 14, blush, 0); put(ox + 4, oy + 14, blush, 0); put(ox + 14, oy + 14, blush, 0); put(ox + 15, oy + 14, blush, 0);
      }
      const mx = side ? ox + 14 : ox + 9, my = oy + 14;
      if (face === 'happy') { put(mx, my, mouthC, 0); if (!side) { put(mx - 1, my, EYEC.K, 0); put(mx + 1, my, EYEC.K, 0); } }
      else if (face === 'shout') { put(mx, my, EYEC.K, 0); put(mx, my + 1, mouthC, 0); }
      else if (face === 'ouch' || face === 'sad') { put(mx, my, EYEC.K, 0); if (face === 'ouch' && !side) { put(mx - 1, my + 1, EYEC.K, 0); put(mx + 1, my + 1, EYEC.K, 0); } }
      else if (face === 'normal') put(mx, my, shade(skin, 0.7), 0);
    }
    tailFront.forEach((f) => f());
  } });

  parts.sort((a, b) => a.d - b.d).forEach((pt) => pt.draw());

  // 명암: 부위의 오른쪽 가장자리는 어둡게 (빛이 왼쪽 위에서 와요)
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= HT ? -1 : buf[(y * W + x) * 4 + 3] ? ids[y * W + x] : -1);
  const out = new Uint8ClampedArray(buf);
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const id = ids[y * W + x], o = (y * W + x) * 4;
    if (!buf[o + 3] || !id) continue;
    let kk = 1;
    if (at(x + 1, y) !== id) kk = 0.8;
    else if (at(x - 1, y) !== id && at(x, y - 1) !== id) kk = 1.12;
    if (kk !== 1) for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(buf[o + c] * kk));
  }
  // 바깥 테두리: 빠진 곳 채우기
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    if (buf[o + 3]) continue;
    let nb = false;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < HT && buf[(yy * W + xx) * 4 + 3] && !(buf[(yy * W + xx) * 4] === OUT[0] && buf[(yy * W + xx) * 4 + 1] === OUT[1] && buf[(yy * W + xx) * 4 + 2] === OUT[2])) { nb = true; break; }
    }
    if (!nb) continue;
    out[o] = OUT[0]; out[o + 1] = OUT[1]; out[o + 2] = OUT[2]; out[o + 3] = 255;
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = HT;
  c.getContext('2d').putImageData(new ImageData(out, W, HT), 0, 0);
  return { canvas: c, H, ax: cx + 0.5, ay: by + 1 };
}

// 한 번 그린 그림 기억하기 (사이 그림은 1/4 단위로 나눠서 기억해요)
const spriteCache = new Map();
function spriteImage(p, kit, dir, fr, mirror) {
  const look = lookOf(baseOf(p));
  const wq = Math.round(fr.w * 4) / 4;
  const a = wq >= 1 ? fr.b : fr.a, b = fr.b, w = wq >= 1 ? 0 : wq;
  const face = fr.face || 'normal';
  const key = [look.skin, look.hair, look.hairColor, look.band, kit.fill, kit.text, p.num, p.height || 180, dir, a, w ? b : '', w, mirror ? 'm' : '', face].join('|');
  let s = spriteCache.get(key);
  if (!s) {
    if (spriteCache.size > 6000) spriteCache.clear();
    s = drawSpriteFrame(look, kit, p.num, p.height, dir, frameSkelRaw({ a, b, w }, mirror), face);
    spriteCache.set(key, s);
  }
  return s;
}

// ---------- AI 그림 선수 ----------
//  힉스필드(이미지 AI)로 만든 동작 그림을 코드 도트 대신 붙여요. 지금은 백채림·인쿠시·츠바키 선수.
//  그림: img/players/<폴더>/<방향>_<동작>.png (방향 front/back/side). 진짜 도트(묶음마다 색 48개를 같이 써요).
//  그림 크기와 발 위치(가로 칸)는 ART_SETS. 만드는 법: AI 시트를 잘라 칸마다 가장 많은 색으로 채우고 바깥 테두리를 검게
//  그림이 아직 안 불러와졌거나 없는 동작이면 코드 도트로 그려요.
// 그림 묶음(폴더)마다: man = 그림 크기와 발 위치, H = 선수 키에 맞출 칸 수
//  baek(백채림) = 12/22 다른 선수들과 같은 그림체로 다시 만듦 (사용자: 백채림만 그림체가 달라서). 만드는 법은 인쿠시·츠바키와 같아요
//    두 번째 판: 실제 사진 참고(뒤로 묶은 꽁지머리, 앞머리 없음, 한쪽 팔 긴 토시). 첫 판은 옛 그림을 참고해서 도트가 굵고 피부가 붉었어요
//    옛 그림(3등신 72칸, q_ 비스듬한 앞모습)은 지웠어요. 파일은 프로젝트 파일 players/ 에 남아 있어요
//  ink(인쿠시)·tsu(츠바키) = 12/21, 사진 참고 귀여운 3등신. 키 약 119칸(그림 원래 칸 크기 그대로라 백채림보다 촘촘해요)
//    front_ 16개, back_ 14개, side_ 달리기 2개. 비스듬한 앞모습(q_)은 없어서 옆을 볼 때 정면 그림을 써요
//  hwang(황연주) = 12/21, 같은 방법. 단발, 팔꿈치 보호대
//  12/21 중계 시점용: 다섯 묶음 모두 side_ 16개(오른쪽을 보는 비스듬한 옆모습, 3/4) 추가. 옆을 볼 때 정면 대신 이걸 써요
//  real = 12/24 시험: 실제 신체 비율(약 7등신) 선수 하나. 켜면(realBody) 모든 선수가 이 그림을 써요. 12/20 에 만들어 둔 그림을 다시 씀
//  avatar = 12/21, 자기 그림이 없는 선수 모두가 쓰는 기본 선수(상대팀 전부). 파란 옷을 그린 뒤 팀 옷 색으로 바꿔 칠해요(ART_TINT)
const ART_SETS = {
  baek: { H: 114, man: {"front_ready":{"w":57,"h":124,"ax":28.6,"jx":29.1,"jy":76.1,"jw":27},"front_recv":{"w":50,"h":124,"ax":25.3,"jx":25.6,"jy":71.9,"jw":26},"front_set":{"w":70,"h":124,"ax":33.7,"jx":35.2,"jy":76.6,"jw":28},"front_fists":{"w":55,"h":124,"ax":26.5,"jx":27.8,"jy":78.7,"jw":25},"front_spike":{"w":95,"h":120,"ax":41.5,"jx":52.9,"jy":67.5,"jw":25},"front_block":{"w":87,"h":124,"ax":43.5,"jx":43.7,"jy":72.2,"jw":29},"front_jump":{"w":88,"h":124,"ax":44.0,"jx":44.3,"jy":72.2,"jw":28},"front_cheer":{"w":88,"h":124,"ax":47.3,"jx":44.3,"jy":71.9,"jw":27},"front_recvPrep":{"w":59,"h":111,"ax":29.5,"jx":29.6,"jy":62.5,"jw":21},"front_setOut":{"w":65,"h":108,"ax":32.5,"jx":32.8,"jy":55.5,"jw":25},"front_follow":{"w":87,"h":120,"ax":31.1,"jx":45.9,"jy":63.0,"jw":26},"front_hit":{"w":82,"h":118,"ax":29.1,"jx":45.9,"jy":58.3,"jw":48},"front_land":{"w":83,"h":117,"ax":41.1,"jx":41.6,"jy":65.3,"jw":23},"front_blockPrep":{"w":71,"h":118,"ax":36.0,"jx":36.0,"jy":64.8,"jw":22},"front_approach":{"w":88,"h":118,"ax":49.6,"jx":44.1,"jy":63.2,"jw":24},"front_sad":{"w":53,"h":117,"ax":28.6,"jx":28.3,"jy":65.1,"jw":21},"back_ready":{"w":63,"h":116,"ax":30.2,"jx":24.7,"jy":62.5,"jw":30},"back_recv":{"w":68,"h":118,"ax":27.8,"jx":24.2,"jy":64.2,"jw":30},"back_set":{"w":68,"h":120,"ax":34.0,"jx":33.7,"jy":65.6,"jw":28},"back_fists":{"w":59,"h":121,"ax":29.5,"jx":28.9,"jy":66.9,"jw":26},"back_spike":{"w":93,"h":124,"ax":35.5,"jx":43.8,"jy":63.2,"jw":29},"back_block":{"w":65,"h":125,"ax":25.6,"jx":31.1,"jy":65.4,"jw":28},"back_jump":{"w":81,"h":124,"ax":40.5,"jx":40.6,"jy":65.4,"jw":27},"back_cheer":{"w":70,"h":124,"ax":35.6,"jx":36.4,"jy":66.6,"jw":23},"back_recvPrep":{"w":88,"h":118,"ax":45.0,"jx":44.0,"jy":66.8,"jw":24},"back_setOut":{"w":78,"h":120,"ax":39.0,"jx":38.7,"jy":64.0,"jw":28},"back_approach":{"w":70,"h":120,"ax":39.5,"jx":37.8,"jy":64.8,"jw":28},"back_hit":{"w":95,"h":122,"ax":37.5,"jx":48.8,"jy":61.0,"jw":33},"back_land":{"w":97,"h":121,"ax":48.5,"jx":47.0,"jy":67.7,"jw":31},"back_blockPrep":{"w":80,"h":122,"ax":39.0,"jx":38.7,"jy":67.7,"jw":28},"side_runA":{"w":65,"h":122,"ax":40.7,"jx":36.6,"jy":68.6,"jw":39},"side_runB":{"w":72,"h":122,"ax":44.9,"jx":39.9,"jy":67.8,"jw":44},"side_ready":{"w":60,"h":121,"ax":30.2,"jx":28.4,"jy":71.7,"jw":31},"side_recv":{"w":69,"h":121,"ax":27.5,"jx":26.7,"jy":76.0,"jw":30},"side_set":{"w":73,"h":118,"ax":40.2,"jx":40.5,"jy":65.2,"jw":46},"side_fists":{"w":69,"h":117,"ax":36.0,"jx":36.0,"jy":71.3,"jw":30},"side_spike":{"w":88,"h":113,"ax":36.2,"jx":47.8,"jy":66.3,"jw":27},"side_block":{"w":74,"h":123,"ax":34.0,"jx":42.9,"jy":70.6,"jw":46},"side_jump":{"w":77,"h":118,"ax":33.5,"jx":42.3,"jy":67.1,"jw":45},"side_cheer":{"w":81,"h":118,"ax":42.7,"jx":44.0,"jy":67.6,"jw":50},"side_recvPrep":{"w":73,"h":114,"ax":29.5,"jx":34.0,"jy":66.0,"jw":53},"side_setOut":{"w":71,"h":122,"ax":36.5,"jx":36.0,"jy":66.8,"jw":45},"side_follow":{"w":85,"h":118,"ax":26.1,"jx":42.1,"jy":61.4,"jw":39},"side_hit":{"w":88,"h":120,"ax":27.5,"jx":43.9,"jy":61.5,"jw":79},"side_land":{"w":77,"h":116,"ax":39.3,"jx":38.2,"jy":65.5,"jw":72},"side_blockPrep":{"w":73,"h":122,"ax":32.9,"jx":33.6,"jy":68.4,"jw":25},"side_approach":{"w":100,"h":118,"ax":55.1,"jx":51.4,"jy":60.6,"jw":89},"side_sad":{"w":56,"h":123,"ax":27.8,"jx":27.0,"jy":66.5,"jw":26},"side_stand":{"w":58,"h":125,"ax":30.8,"jx":30,"jy":68.5,"jw":26},"front_stand":{"w":56,"h":127,"ax":28.6,"jx":28.3,"jy":75.1,"jw":21}} },
  ink: { H: 109, man: {"front_ready":{"w":60,"h":119,"ax":29.4,"jx":30.1,"jy":70.1,"jw":27},"front_recv":{"w":68,"h":120,"ax":32.2,"jx":31.8,"jy":75.3,"jw":27},"front_set":{"w":66,"h":119,"ax":32.8,"jx":33.3,"jy":70.1,"jw":26},"front_fists":{"w":54,"h":119,"ax":28.2,"jx":29.5,"jy":72.0,"jw":28},"front_spike":{"w":87,"h":119,"ax":35.3,"jx":48.3,"jy":64.1,"jw":26},"front_block":{"w":73,"h":122,"ax":31.9,"jx":36.3,"jy":68.8,"jw":26},"front_jump":{"w":81,"h":107,"ax":40.5,"jx":41.0,"jy":68.8,"jw":29},"front_cheer":{"w":81,"h":122,"ax":40.5,"jx":40.5,"jy":71.3,"jw":25},"front_recvPrep":{"w":92,"h":114,"ax":45.4,"jx":46.0,"jy":69.8,"jw":24},"front_setOut":{"w":76,"h":115,"ax":38.8,"jx":38.2,"jy":66.1,"jw":24},"front_follow":{"w":87,"h":114,"ax":33.8,"jx":46.7,"jy":63.2,"jw":29},"front_hit":{"w":84,"h":114,"ax":35.3,"jx":46.5,"jy":60.4,"jw":31},"front_land":{"w":73,"h":116,"ax":37.0,"jx":36.5,"jy":66.6,"jw":23},"front_blockPrep":{"w":79,"h":118,"ax":39.5,"jx":39.6,"jy":66.4,"jw":25},"front_approach":{"w":72,"h":119,"ax":39.6,"jx":36.0,"jy":66.1,"jw":24},"front_sad":{"w":51,"h":118,"ax":26.8,"jx":25.5,"jy":66.3,"jw":31},"back_ready":{"w":57,"h":114,"ax":28.5,"jx":28.2,"jy":67.7,"jw":26},"back_recv":{"w":64,"h":114,"ax":34.3,"jx":41.2,"jy":62.6,"jw":23},"back_set":{"w":59,"h":118,"ax":29.5,"jx":29.0,"jy":68.0,"jw":25},"back_fists":{"w":55,"h":114,"ax":29.3,"jx":31.4,"jy":67.5,"jw":25},"back_spike":{"w":71,"h":112,"ax":31.7,"jx":39.4,"jy":55.2,"jw":28},"back_block":{"w":60,"h":121,"ax":30.0,"jx":29.5,"jy":67.2,"jw":24},"back_jump":{"w":82,"h":112,"ax":38.5,"jx":41.0,"jy":63.4,"jw":24},"back_cheer":{"w":66,"h":118,"ax":30.5,"jx":30.6,"jy":67.6,"jw":24},"back_recvPrep":{"w":95,"h":110,"ax":47.5,"jx":47.1,"jy":66.7,"jw":25},"back_setOut":{"w":65,"h":113,"ax":32.5,"jx":32.3,"jy":65.7,"jw":23},"back_approach":{"w":53,"h":113,"ax":29.2,"jx":27.2,"jy":63.8,"jw":23},"back_hit":{"w":76,"h":110,"ax":32.2,"jx":36.0,"jy":54.4,"jw":21},"back_land":{"w":73,"h":108,"ax":35.5,"jx":31.4,"jy":66.2,"jw":22},"back_blockPrep":{"w":60,"h":112,"ax":29.8,"jx":30.8,"jy":64.8,"jw":30},"side_runA":{"w":64,"h":116,"ax":45.4,"jx":26.4,"jy":65.6,"jw":8},"side_runB":{"w":65,"h":116,"ax":48.1,"jx":16.3,"jy":74.0,"jw":10},"side_ready":{"w":63,"h":120,"ax":32.3,"jx":29.4,"jy":79.0,"jw":19},"side_recv":{"w":77,"h":120,"ax":32.2,"jx":33.5,"jy":73.2,"jw":24},"side_set":{"w":68,"h":120,"ax":37.3,"jx":39.1,"jy":70.4,"jw":22},"side_fists":{"w":69,"h":120,"ax":36.5,"jx":38.9,"jy":72.6,"jw":24},"side_spike":{"w":89,"h":119,"ax":38.7,"jx":50.0,"jy":66.3,"jw":23},"side_block":{"w":69,"h":124,"ax":33.0,"jx":41.4,"jy":69.9,"jw":23},"side_jump":{"w":75,"h":124,"ax":31.2,"jx":42.3,"jy":69.8,"jw":23},"side_cheer":{"w":74,"h":123,"ax":39.5,"jx":40.5,"jy":70.7,"jw":23},"side_recvPrep":{"w":73,"h":114,"ax":31.4,"jx":33.3,"jy":71.2,"jw":20},"side_setOut":{"w":77,"h":122,"ax":43.8,"jx":44.1,"jy":67.1,"jw":22},"side_follow":{"w":115,"h":120,"ax":59.2,"jx":72.7,"jy":62.0,"jw":28},"side_hit":{"w":91,"h":122,"ax":34.5,"jx":51.1,"jy":63.0,"jw":26},"side_land":{"w":80,"h":122,"ax":38.1,"jx":43.7,"jy":66.0,"jw":25},"side_blockPrep":{"w":74,"h":122,"ax":35.6,"jx":39.1,"jy":69.0,"jw":30},"side_approach":{"w":107,"h":122,"ax":80.0,"jx":66.4,"jy":66.5,"jw":25},"side_sad":{"w":55,"h":122,"ax":33.7,"jx":33.2,"jy":68.1,"jw":23},"side_stand":{"w":61,"h":125,"ax":39.7,"jx":39.2,"jy":71.1,"jw":23},"front_stand":{"w":56,"h":122,"ax":30.8,"jx":29.5,"jy":70.3,"jw":31}} },
  tsu: { H: 109, man: {"front_ready":{"w":64,"h":119,"ax":33.5,"jx":33.2,"jy":68.9,"jw":35},"front_recv":{"w":71,"h":118,"ax":29.8,"jx":29.5,"jy":77.4,"jw":24},"front_set":{"w":70,"h":118,"ax":34.8,"jx":35.0,"jy":73.3,"jw":28},"front_fists":{"w":61,"h":118,"ax":31.2,"jx":32.2,"jy":76.0,"jw":32},"front_spike":{"w":91,"h":118,"ax":33.4,"jx":45.2,"jy":68.9,"jw":27},"front_block":{"w":74,"h":122,"ax":36.8,"jx":38.1,"jy":69.4,"jw":27},"front_jump":{"w":92,"h":122,"ax":46.0,"jx":46.2,"jy":69.4,"jw":28},"front_cheer":{"w":88,"h":122,"ax":43.8,"jx":44.6,"jy":68.7,"jw":31},"front_recvPrep":{"w":62,"h":117,"ax":32.1,"jx":31.0,"jy":67.5,"jw":32},"front_setOut":{"w":65,"h":117,"ax":32.2,"jx":32.5,"jy":65.7,"jw":27},"front_follow":{"w":86,"h":120,"ax":29.0,"jx":42.2,"jy":67.9,"jw":26},"front_hit":{"w":84,"h":118,"ax":28.6,"jx":41.3,"jy":65.7,"jw":25},"front_land":{"w":74,"h":116,"ax":33.8,"jx":37.9,"jy":66.3,"jw":25},"front_blockPrep":{"w":78,"h":119,"ax":39.0,"jx":39.0,"jy":67.0,"jw":24},"front_approach":{"w":63,"h":119,"ax":39.0,"jx":31.5,"jy":66.2,"jw":23},"front_sad":{"w":52,"h":115,"ax":27.9,"jx":27.3,"jy":64.1,"jw":23},"back_ready":{"w":59,"h":114,"ax":30.4,"jx":29.7,"jy":59.7,"jw":23},"back_recv":{"w":61,"h":112,"ax":31.0,"jx":30.5,"jy":60.8,"jw":23},"back_set":{"w":58,"h":118,"ax":29.0,"jx":29.0,"jy":66.7,"jw":22},"back_fists":{"w":58,"h":116,"ax":29.3,"jx":29.0,"jy":59.8,"jw":22},"back_spike":{"w":64,"h":110,"ax":25.5,"jx":34.6,"jy":56.8,"jw":23},"back_block":{"w":53,"h":122,"ax":26.5,"jx":26.5,"jy":65.8,"jw":21},"back_jump":{"w":63,"h":116,"ax":31.5,"jx":31.5,"jy":58.3,"jw":21},"back_cheer":{"w":62,"h":115,"ax":28.0,"jx":28.5,"jy":59.0,"jw":21},"back_recvPrep":{"w":89,"h":112,"ax":44.5,"jx":44.5,"jy":59.0,"jw":23},"back_setOut":{"w":66,"h":114,"ax":33.0,"jx":33.0,"jy":57.1,"jw":24},"back_approach":{"w":87,"h":116,"ax":45.2,"jx":43.0,"jy":57.0,"jw":22},"back_hit":{"w":69,"h":116,"ax":28.4,"jx":33.5,"jy":54.6,"jw":25},"back_land":{"w":82,"h":114,"ax":41.6,"jx":41.1,"jy":57.3,"jw":22},"back_blockPrep":{"w":74,"h":117,"ax":37.0,"jx":37.5,"jy":57.8,"jw":23},"side_runA":{"w":68,"h":116,"ax":44.1,"jx":31.9,"jy":62.1,"jw":13},"side_runB":{"w":68,"h":116,"ax":45.4,"jx":44.6,"jy":64.3,"jw":18},"side_ready":{"w":55,"h":119,"ax":26.3,"jx":20.2,"jy":72.6,"jw":17},"side_recv":{"w":74,"h":119,"ax":28.0,"jx":29.8,"jy":70.3,"jw":24},"side_set":{"w":65,"h":119,"ax":32.4,"jx":31.3,"jy":66.5,"jw":23},"side_fists":{"w":63,"h":119,"ax":29.0,"jx":30.6,"jy":67.2,"jw":23},"side_spike":{"w":83,"h":118,"ax":24.5,"jx":40.7,"jy":64.4,"jw":23},"side_block":{"w":66,"h":123,"ax":18.8,"jx":37.0,"jy":69.9,"jw":21},"side_jump":{"w":80,"h":122,"ax":23.6,"jx":39.8,"jy":65.9,"jw":23},"side_cheer":{"w":65,"h":119,"ax":32.4,"jx":32.3,"jy":66.0,"jw":23},"side_recvPrep":{"w":86,"h":113,"ax":38.7,"jx":43.5,"jy":69.6,"jw":26},"side_setOut":{"w":76,"h":118,"ax":37.6,"jx":39.2,"jy":69.1,"jw":22},"side_follow":{"w":78,"h":120,"ax":26.6,"jx":39.6,"jy":68.0,"jw":24},"side_hit":{"w":82,"h":120,"ax":29.5,"jx":42.0,"jy":66.9,"jw":22},"side_land":{"w":80,"h":118,"ax":42.6,"jx":41.5,"jy":70.7,"jw":27},"side_blockPrep":{"w":80,"h":118,"ax":39.2,"jx":39.8,"jy":70.5,"jw":24},"side_approach":{"w":71,"h":118,"ax":38.3,"jx":37.3,"jy":70.4,"jw":21},"side_sad":{"w":59,"h":117,"ax":29.2,"jx":29.1,"jy":68.0,"jw":24},"side_stand":{"w":56,"h":112,"ax":29.2,"jx":29.1,"jy":63,"jw":24},"front_stand":{"w":61,"h":122,"ax":27.9,"jx":27.3,"jy":71.1,"jw":23}} },
  hwang: { H: 108, man: {"front_ready":{"w":59,"h":118,"ax":29.9,"jx":29.6,"jy":70.6,"jw":21},"front_recv":{"w":64,"h":118,"ax":30.3,"jx":28.6,"jy":79.4,"jw":21},"front_set":{"w":60,"h":118,"ax":30.8,"jx":30.2,"jy":72.5,"jw":26},"front_fists":{"w":59,"h":118,"ax":29.8,"jx":29.5,"jy":73.3,"jw":24},"front_spike":{"w":75,"h":117,"ax":31.1,"jx":37.9,"jy":69.2,"jw":23},"front_block":{"w":70,"h":121,"ax":31.4,"jx":37.0,"jy":70.6,"jw":24},"front_jump":{"w":89,"h":113,"ax":44.5,"jx":44.6,"jy":70.6,"jw":25},"front_cheer":{"w":85,"h":120,"ax":42.5,"jx":42.5,"jy":72.2,"jw":25},"front_recvPrep":{"w":60,"h":109,"ax":28.8,"jx":36.5,"jy":60.4,"jw":17},"front_setOut":{"w":65,"h":120,"ax":33.9,"jx":33.7,"jy":67.7,"jw":22},"front_follow":{"w":71,"h":121,"ax":26.1,"jx":36.1,"jy":67.8,"jw":23},"front_hit":{"w":68,"h":122,"ax":29.0,"jx":37.8,"jy":66.4,"jw":23},"front_land":{"w":78,"h":113,"ax":38.6,"jx":42.1,"jy":67.0,"jw":23},"front_blockPrep":{"w":73,"h":119,"ax":38.3,"jx":38.0,"jy":66.3,"jw":22},"front_approach":{"w":70,"h":118,"ax":49.5,"jx":41.7,"jy":66.7,"jw":23},"front_sad":{"w":52,"h":117,"ax":26.4,"jx":27.0,"jy":65.1,"jw":21},"back_ready":{"w":63,"h":118,"ax":32.0,"jx":31.6,"jy":62.5,"jw":21},"back_recv":{"w":81,"h":117,"ax":31.4,"jx":39.7,"jy":70.8,"jw":17},"back_set":{"w":75,"h":118,"ax":37.5,"jx":37.5,"jy":62.1,"jw":23},"back_fists":{"w":64,"h":118,"ax":30.8,"jx":32.9,"jy":62.5,"jw":21},"back_spike":{"w":80,"h":119,"ax":21.9,"jx":31.7,"jy":58.4,"jw":21},"back_block":{"w":72,"h":120,"ax":37.1,"jx":38.3,"jy":58.8,"jw":22},"back_jump":{"w":81,"h":120,"ax":38.0,"jx":41.4,"jy":60.8,"jw":21},"back_cheer":{"w":69,"h":115,"ax":31.8,"jx":31.5,"jy":61.7,"jw":22},"back_recvPrep":{"w":98,"h":108,"ax":48.5,"jx":49.1,"jy":61.3,"jw":22},"back_setOut":{"w":70,"h":113,"ax":34.5,"jx":35.0,"jy":58.4,"jw":24},"back_approach":{"w":90,"h":116,"ax":47.4,"jx":45.3,"jy":60.5,"jw":21},"back_hit":{"w":71,"h":120,"ax":31.8,"jx":36.3,"jy":61.8,"jw":24},"back_land":{"w":90,"h":116,"ax":45.8,"jx":45.2,"jy":62.3,"jw":23},"back_blockPrep":{"w":75,"h":117,"ax":36.7,"jx":37.4,"jy":62.4,"jw":23},"side_runA":{"w":68,"h":118,"ax":55.5,"jx":40.7,"jy":66.7,"jw":15},"side_runB":{"w":67,"h":118,"ax":55.5,"jx":40.7,"jy":66.7,"jw":16},"side_ready":{"w":56,"h":118,"ax":25.1,"jx":32.0,"jy":64.3,"jw":13},"side_recv":{"w":64,"h":119,"ax":27.2,"jx":29.2,"jy":74.6,"jw":21},"side_set":{"w":63,"h":118,"ax":31.7,"jx":33.1,"jy":69.6,"jw":20},"side_fists":{"w":62,"h":118,"ax":29.6,"jx":31.6,"jy":72.7,"jw":22},"side_spike":{"w":80,"h":120,"ax":30.5,"jx":38.5,"jy":66.8,"jw":22},"side_block":{"w":64,"h":121,"ax":23.4,"jx":34.6,"jy":68.1,"jw":20},"side_jump":{"w":68,"h":121,"ax":26.4,"jx":37.4,"jy":67.7,"jw":20},"side_cheer":{"w":76,"h":120,"ax":40.4,"jx":40.4,"jy":68.7,"jw":21},"side_recvPrep":{"w":63,"h":108,"ax":25.8,"jx":23.5,"jy":69.7,"jw":17},"side_setOut":{"w":62,"h":116,"ax":30.6,"jx":32.3,"jy":64.2,"jw":20},"side_follow":{"w":78,"h":115,"ax":23.2,"jx":38.2,"jy":64.3,"jw":24},"side_hit":{"w":78,"h":118,"ax":21.5,"jx":37.4,"jy":64.1,"jw":23},"side_land":{"w":69,"h":112,"ax":37.1,"jx":36.1,"jy":64.2,"jw":23},"side_blockPrep":{"w":64,"h":118,"ax":29.6,"jx":29.0,"jy":65.0,"jw":26},"side_approach":{"w":69,"h":116,"ax":43.9,"jx":36.0,"jy":64.9,"jw":20},"side_sad":{"w":55,"h":112,"ax":25.1,"jx":25.3,"jy":61.5,"jw":21},"side_stand":{"w":56,"h":117,"ax":27.1,"jx":27.3,"jy":66.5,"jw":21},"front_stand":{"w":60,"h":123,"ax":26.4,"jx":27,"jy":71.1,"jw":21}} },
  avatar: { H: 110, man: {"front_ready":{"w":55,"h":120,"ax":27.5,"jx":27.6,"jy":71.4,"jw":27},"front_recv":{"w":52,"h":120,"ax":27.3,"jx":26.8,"jy":67.3,"jw":24},"front_set":{"w":66,"h":120,"ax":34.1,"jx":33.2,"jy":73.5,"jw":28},"front_fists":{"w":52,"h":120,"ax":27.0,"jx":26.6,"jy":75.9,"jw":25},"front_spike":{"w":76,"h":116,"ax":25.3,"jx":37.7,"jy":65.6,"jw":23},"front_block":{"w":59,"h":122,"ax":27.5,"jx":29.4,"jy":70.5,"jw":27},"front_jump":{"w":79,"h":119,"ax":40.4,"jx":39.6,"jy":70.2,"jw":26},"front_cheer":{"w":76,"h":121,"ax":38.5,"jx":38.2,"jy":70.6,"jw":24},"front_recvPrep":{"w":82,"h":114,"ax":41.0,"jx":41.0,"jy":71.8,"jw":25},"front_setOut":{"w":70,"h":122,"ax":35.0,"jx":35.0,"jy":72.0,"jw":26},"front_follow":{"w":99,"h":116,"ax":43.8,"jx":55.4,"jy":65.7,"jw":25},"front_hit":{"w":86,"h":120,"ax":33.1,"jx":45.7,"jy":65.0,"jw":27},"front_land":{"w":82,"h":122,"ax":37.3,"jx":43.3,"jy":70.1,"jw":22},"front_approach":{"w":93,"h":124,"ax":50.7,"jx":48.0,"jy":71.5,"jw":24},"front_sad":{"w":55,"h":122,"ax":30.5,"jx":29.3,"jy":70.6,"jw":21},"back_ready":{"w":51,"h":120,"ax":25.1,"jx":25.8,"jy":67.3,"jw":26},"back_recv":{"w":46,"h":120,"ax":23.8,"jx":23.1,"jy":67.1,"jw":26},"back_set":{"w":69,"h":120,"ax":34.5,"jx":34.4,"jy":67.3,"jw":27},"back_fists":{"w":56,"h":120,"ax":28.0,"jx":27.8,"jy":67.2,"jw":26},"back_spike":{"w":65,"h":119,"ax":26.5,"jx":33.0,"jy":59.6,"jw":23},"back_block":{"w":60,"h":122,"ax":29.8,"jx":29.8,"jy":65.7,"jw":26},"back_jump":{"w":78,"h":122,"ax":38.8,"jx":38.9,"jy":65.7,"jw":26},"back_cheer":{"w":65,"h":122,"ax":29.5,"jx":29.3,"jy":66.2,"jw":26},"back_recvPrep":{"w":80,"h":110,"ax":41.0,"jx":40.0,"jy":62.7,"jw":24},"back_setOut":{"w":71,"h":121,"ax":35.3,"jx":35.5,"jy":64.1,"jw":25},"back_approach":{"w":52,"h":118,"ax":23.8,"jx":24.7,"jy":63.4,"jw":25},"back_land":{"w":79,"h":112,"ax":42.0,"jx":37.8,"jy":62.4,"jw":24},"back_blockPrep":{"w":66,"h":118,"ax":33.0,"jx":33.0,"jy":63.7,"jw":24},"side_runA":{"w":59,"h":121,"ax":25.8,"jx":35.3,"jy":68.0,"jw":18},"side_runB":{"w":60,"h":121,"ax":37.2,"jx":34.9,"jy":77.5,"jw":12},"side_ready":{"w":57,"h":118,"ax":29.8,"jx":34.1,"jy":62.7,"jw":21},"side_recv":{"w":72,"h":117,"ax":29.9,"jx":32.0,"jy":71.6,"jw":21},"side_set":{"w":63,"h":120,"ax":35.3,"jx":35.2,"jy":69.1,"jw":23},"side_fists":{"w":66,"h":118,"ax":32.6,"jx":35.9,"jy":73.5,"jw":24},"side_spike":{"w":86,"h":120,"ax":30.9,"jx":45.2,"jy":65.3,"jw":24},"side_block":{"w":63,"h":122,"ax":30.1,"jx":37.8,"jy":66.3,"jw":26},"side_jump":{"w":70,"h":122,"ax":27.2,"jx":38.1,"jy":67.7,"jw":23},"side_cheer":{"w":72,"h":121,"ax":41.0,"jx":39.0,"jy":67.8,"jw":23},"side_recvPrep":{"w":88,"h":116,"ax":43.3,"jx":45.1,"jy":67.4,"jw":25},"side_setOut":{"w":70,"h":124,"ax":37.9,"jx":38.0,"jy":68.3,"jw":26},"side_follow":{"w":93,"h":122,"ax":38.0,"jx":52.9,"jy":64.9,"jw":27},"side_hit":{"w":90,"h":122,"ax":37.0,"jx":51.5,"jy":64.3,"jw":27},"side_land":{"w":69,"h":122,"ax":33.9,"jx":39.8,"jy":67.4,"jw":26},"side_blockPrep":{"w":70,"h":122,"ax":33.9,"jx":34.3,"jy":67.9,"jw":24},"side_approach":{"w":77,"h":122,"ax":57.5,"jx":45.5,"jy":67.7,"jw":25},"side_sad":{"w":62,"h":123,"ax":28.2,"jx":27.8,"jy":69.5,"jw":24},"side_stand":{"w":57,"h":118,"ax":30.2,"jx":29.8,"jy":64.5,"jw":24},"front_stand":{"w":57,"h":122,"ax":28.5,"jx":27.3,"jy":70.6,"jw":21}} },
  real: { H: 110, man: {"front_ready":{"w":60,"h":106,"ax":34.6,"jx":30.5,"jy":39.0,"jw":23},"front_recv":{"w":69,"h":96,"ax":36.2,"jx":31.8,"jy":41.8,"jw":21},"front_set":{"w":49,"h":112,"ax":26.3,"jx":26.1,"jy":49.8,"jw":17},"front_spike":{"w":78,"h":108,"ax":31.8,"jx":39.8,"jy":42.0,"jw":22},"front_block":{"w":51,"h":111,"ax":27.2,"jx":29.2,"jy":54.0,"jw":17},"front_cheer":{"w":70,"h":93,"ax":38.2,"jx":40.5,"jy":43.6,"jw":17},"front_fists":{"w":53,"h":108,"ax":27.0,"jx":26.9,"jy":38.4,"jw":18},"front_sad":{"w":46,"h":107,"ax":27.3,"jx":26.4,"jy":38.3,"jw":17},"side_ready":{"w":51,"h":105,"ax":25.5,"jx":24.9,"jy":37.9,"jw":22},"side_recv":{"w":82,"h":94,"ax":36.8,"jx":38.8,"jy":39.4,"jw":20},"side_set":{"w":45,"h":114,"ax":23.4,"jx":22.9,"jy":44.6,"jw":16},"side_spike":{"w":72,"h":119,"ax":35.6,"jx":41.1,"jy":48.4,"jw":21},"side_block":{"w":45,"h":128,"ax":21.0,"jx":25.2,"jy":53.9,"jw":15},"side_recvPrep":{"w":51,"h":104,"ax":28.5,"jx":26.1,"jy":38.1,"jw":18},"side_runA":{"w":76,"h":104,"ax":66.5,"jx":46.3,"jy":39.7,"jw":18},"back_ready":{"w":60,"h":105,"ax":32.3,"jx":28.1,"jy":36.9,"jw":22},"back_recv":{"w":59,"h":107,"ax":33.2,"jx":26.3,"jy":37.6,"jw":19},"back_set":{"w":53,"h":112,"ax":27.0,"jx":26.3,"jy":43.1,"jw":19},"back_fists":{"w":56,"h":108,"ax":32.0,"jx":26.1,"jy":39.2,"jw":18},"back_spike":{"w":76,"h":107,"ax":27.5,"jx":35.3,"jy":36.9,"jw":22},"back_block":{"w":48,"h":116,"ax":25.8,"jx":31.5,"jy":54.3,"jw":18},"back_jump":{"w":61,"h":107,"ax":30.6,"jx":34.7,"jy":52.5,"jw":18},"back_approach":{"w":56,"h":99,"ax":22.3,"jx":21.7,"jy":32.5,"jw":18},"back_land":{"w":58,"h":100,"ax":23.1,"jx":30.3,"jy":36.2,"jw":17},"back_sad":{"w":41,"h":95,"ax":21.3,"jx":16.7,"jy":30.4,"jw":27},"side_jump":{"w":61,"h":107,"ax":30.6,"jx":34.7,"jy":53.7,"jw":18},"side_runB":{"w":51,"h":104,"ax":28.5,"jx":26.1,"jy":38.1,"jw":18},"front_jump":{"w":51,"h":111,"ax":27.2,"jx":29.2,"jy":54.0,"jw":17}} },
};
// 선수 이름 → 그림 묶음(폴더). 12/20 7등신도 만들어 비교했는데 사용자가 3등신으로 정했어요
const ART_PLAYERS = { '백채림': 'baek', '인쿠시': 'ink', '츠바키': 'tsu', '황연주': 'hwang' };
// 자기 그림이 없는 선수는 기본 선수 그림을 써요 (사용자 12/21: 상대팀은 전부 기본 아바타 하나로)
const ART_DEFAULT = 'avatar';
// 옷 색을 팀 색으로 바꿔 칠하는 그림 묶음. <폴더>/kit/<동작>.png = 옷 칸만 회색(밝기)으로 남긴 그림
//  칠하는 법: 회색 옷 그림 × 팀 색(곱하기) → 원래 그림 위에 덮어요.
//  그림 칸을 읽지 않고 겹쳐 그리기만 해서, 파일로 열거나 다른 주소에서 불러와도 막히지 않아요 (12/21)
const ART_TINT = { avatar: true, real: true };
// 시험: 실제 신체 비율 선수로 보기 (설정 '코트에 보일 것', 기본 꺼짐). start.html?body=real 로 열면 켜진 채로 시작해요 (js/view/start.js)
let realBody = load('vb_realbody_v1', false);
const artSetOf = (p) => (realBody ? 'real' : ART_PLAYERS[baseOf(p).name] || ART_DEFAULT);
const tintCache = new Map();
function tintedArt(im, folder, key, color) {
  const mask = artImage('img/players/' + folder + '/kit/' + key + '.png');
  if (!mask) return im; // 옷 그림을 아직 불러오는 중이면 원래 색으로
  const ck = folder + key + color;
  let c = tintCache.get(ck);
  if (c) return c;
  const w = im.naturalWidth, h = im.naturalHeight;
  const k = document.createElement('canvas');
  k.width = w; k.height = h;
  let g = k.getContext('2d');
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  g.drawImage(k, 0, 0);
  tintCache.set(ck, c);
  return c;
}
// 장면 이름(SKEL) → 그림 동작
const ART_POSE = {
  stand: 'ready', ready0: 'ready', ready1: 'ready', serveHold: 'recv', // 서브 전: 앞으로 뻗은 손 위에 공을 들고 있어요
  shuffle0: 'fists', shuffle1: 'ready', run0: 'fists', run1: 'ready', run2: 'fists', run3: 'ready',
  recvPrep: 'recvPrep', recv: 'recv', recvSide: 'recv', dig: 'recv', underHit: 'recv', stretch: 'recv',
  setPrep: 'setPrep', set: 'set', setOut: 'setOut', tossUp: 'set',
  approach1: 'approach', approach2: 'approach', approach: 'approach', rise: 'rise',
  cock: 'spike', tossCock: 'spike', hit: 'hit', tipHit: 'hit', follow: 'follow', land: 'land',
  blockPrep: 'blockPrep', blockUp: 'block', cheer0: 'cheer', cheer1: 'fists', sad: 'sad', watch: 'stand',
};
// 그 방향에 그림이 없을 때 대신 쓸 동작
const ART_FALLBACK = { setPrep: 'set', rise: 'jump', follow: 'hit', hit: 'spike', approach: 'recvPrep', recvPrep: 'ready', land: 'ready', blockPrep: 'fists', setOut: 'block', sad: 'ready', stand: 'ready', cheer: 'jump' };
const artImgs = new Map();
function artImage(src) {
  let im = artImgs.get(src);
  if (!im) {
    im = new Image();
    // 시험판 링크처럼 그림이 다른 주소에서 오면, 이 표시가 있어야 입체 도트 시점(그래픽카드)이 그림을 쓸 수 있어요
    //  (파일로 바로 열 때는 이 표시가 있으면 그림이 아예 안 나와서 빼요)
    if (location.protocol !== 'file:') im.crossOrigin = 'anonymous';
    im.src = src;
    artImgs.set(src, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
// 페이지를 열 때 그림을 전부 미리 불러와요 (처음 쓰는 동작에서 코드 도트가 잠깐 튀어나오지 않게)
function loadArtSet(folder) {
  for (const key of Object.keys(ART_SETS[folder].man)) {
    artImage('img/players/' + folder + '/' + key + '.png');
    artImage('img/players/' + folder + '/kit/' + key + '.png'); // 옷 칸 그림 (팀 색 칠하기·등번호)
  }
}
for (const folder of Object.keys(ART_SETS)) if (folder !== 'real' || realBody) loadArtSet(folder); // 시험 그림은 켰을 때만
function setRealBody(on) {
  realBody = on;
  save('vb_realbody_v1', on);
  if (on) loadArtSet('real');
}
const artLast = new WeakMap(); // 선수마다 마지막으로 그린 그림 (새 그림이 아직 안 불러와졌으면 이걸 그대로 써요)
function artFrame(p, d, fr, kit) {
  const folder = artSetOf(p);
  if (!folder) return null;
  const paint = (im, k) => (ART_TINT[folder] && kit ? tintedArt(im, folder, k, kit.fill) : im);
  const lastKey = baseOf(p);
  const { man, H } = ART_SETS[folder];
  const name = fr.w >= 0.5 ? fr.b : fr.a;
  let act = ART_POSE[name] || 'ready';
  let dir = d;
  if (d === 'side') {
    // 옆모습: 달리기는 2장으로 번갈아. 다른 동작은 옆모습 그림이 있으면(비슷한 동작 포함) 쓰고, 없으면 앞모습 그림을 써요
    // 스파이크 도움닫기는 도움닫기 그림(side_approach)이 있으면 그걸로
    if (/^approach/.test(name) && man.side_approach) act = 'approach';
    else if (/^run|^shuffle|^approach/.test(name)) act = /[13]$|approach2/.test(name) ? 'runB' : 'runA';
    else {
      let a = act;
      for (let n = 0; n < 3 && !man['side_' + a]; n++) a = ART_FALLBACK[a] || 'ready';
      if (man['side_' + a]) act = a;
      else {
        // 옆모습 그림이 없으면 비스듬한 앞모습(q_), 그것도 없으면 정면
        a = act;
        for (let n = 0; n < 3 && !man['q_' + a]; n++) a = ART_FALLBACK[a] || 'ready';
        if (man['q_' + a]) { dir = 'q'; act = a; } else dir = 'front';
      }
    }
  }
  let key = dir + '_' + act;
  for (let n = 0; n < 3 && !man[key]; n++) { act = ART_FALLBACK[act] || 'ready'; key = dir + '_' + act; }
  const im = man[key] && artImage('img/players/' + folder + '/' + key + '.png');
  if (im) { const f = { im: paint(im, key), H, key, folder, ...man[key] }; artLast.set(lastKey, f); return f; }
  // 아직 불러오는 중: 마지막 그림 → 같은 방향 준비 자세 → 그래도 없으면 코드 도트
  const ready = artImage('img/players/' + folder + '/' + dir + '_ready.png');
  return artLast.get(lastKey) || (ready ? { im: paint(ready, dir + '_ready'), H, key: dir + '_ready', folder, ...man[dir + '_ready'] } : null);
}

// 유니폼 등번호 (12/21 사용자: 그림만으로는 선수 구분이 어려워서, 실제 중계처럼 번호를 보여줘요)
//  글자를 위에 따로 쓰면 떠 보여서(사용자 12/21), 번호를 그림 칸(도트)으로 그림 안 유니폼에 찍어요.
//  - 자리: jx, jy = 그림마다 유니폼 한가운데 (ART_SETS 에 미리 계산)
//  - <폴더>/kit/<동작>.png = 유니폼 칸만 남긴 회색(밝기) 그림. 번호를 유니폼 안으로 자르고, 옷 주름 음영을 곱해요
//  - 옆모습은 가로로 좁게(비스듬히 보이니까), 등 번호는 크게
const NUM_DOTS = { // 3×5 도트 숫자
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
};
const NUM_SIZE = { front: 0.10, back: 0.14, side: 0.09, q: 0.09 }; // 번호 높이 / 그림 높이
const numScratch = [0, 1].map(() => document.createElement('canvas')); // 만드는 동안만 쓰는 그림판 (매번 새로 만들면 메모리 청소 때 화면이 멈칫해요)
const numCache = new WeakMap(); // 그림(팀 색 칠한 그림 포함)마다 → 번호·색·뒤집기별 완성 그림
function numberedArt(art, folder, num, color, flipX) {
  const mask = artImage('img/players/' + folder + '/kit/' + art.key + '.png');
  if (!mask || art.jx == null) return art.im;
  let byIm = numCache.get(art.im);
  if (!byIm) { byIm = new Map(); numCache.set(art.im, byIm); }
  const ck = num + color + (flipX ? 'm' : '');
  let c = byIm.get(ck);
  if (c) return c;
  const w = art.im.width, h = art.im.height;
  const dir = art.key.split('_')[0];
  const px = Math.max(1, Math.round((art.h * (NUM_SIZE[dir] || 0.1)) / 5)); // 숫자 한 칸 = 그림 몇 칸
  const sx = dir === 'side' || dir === 'q' ? Math.max(1, Math.round(px * 0.7)) : px; // 가로 칸 크기
  const str = String(num);
  const tw = str.length * 3 * sx + (str.length - 1) * sx, th = 5 * px;
  const x0 = Math.round(art.jx - tw / 2), y0 = Math.round(art.jy - th / 2);
  const mk = (n) => { const k = numScratch[n]; k.width = w; k.height = h; return [k, k.getContext('2d')]; }; // 크기를 넣으면 깨끗이 지워져요
  // 1) 번호 도트 (테두리 1칸 + 글자). 그림을 좌우로 뒤집어 그릴 때는 글자가 바로 보이게 미리 뒤집어 둬요
  const [L, l] = mk(0);
  if (flipX) { l.translate(w, 0); l.scale(-1, 1); }
  const lx = flipX ? w - x0 - tw : x0;
  const cells = (fn) => [...str].forEach((d, i) => {
    const bits = NUM_DOTS[d] || '';
    for (let k = 0; k < 15; k++) if (bits[k] === '1') fn(lx + i * 4 * sx + (k % 3) * sx, y0 + Math.floor(k / 3) * px);
  });
  l.fillStyle = 'rgba(20,20,30,0.55)';
  cells((x, y) => l.fillRect(x - 1, y - 1, sx + 2, px + 2));
  l.fillStyle = color;
  cells((x, y) => l.fillRect(x, y, sx, px));
  l.setTransform(1, 0, 0, 1, 0, 0);
  // 2) 유니폼 안으로 자르기
  l.globalCompositeOperation = 'destination-in';
  l.drawImage(mask, 0, 0);
  // 3) 옷 주름 음영 곱하기 (번호 칸만)
  const [M, m] = mk(1);
  m.drawImage(L, 0, 0);
  m.globalCompositeOperation = 'multiply';
  m.drawImage(mask, 0, 0);
  m.globalCompositeOperation = 'destination-in';
  m.drawImage(L, 0, 0);
  // 4) 그림 + 번호
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.drawImage(art.im, 0, 0);
  g.drawImage(M, 0, 0);
  byIm.set(ck, c);
  return c;
}

// 미리 만들어 두기 (입체 도트 시점 js/view/hd2d.js): 이 선수가 쓰는 그림 이름들, 그중 하나를 번호까지 찍어 완성한 그림
//  artReady 는 그림 파일을 아직 불러오는 중이면 null
const artKeys = (p) => Object.keys(ART_SETS[artSetOf(p)].man);
function artReady(p, kit, key, flipX) {
  const folder = artSetOf(p), dir = 'img/players/' + folder + '/';
  const im = artImage(dir + key + '.png');
  if (!im || !artImage(dir + 'kit/' + key + '.png')) return null;
  const art = { im: ART_TINT[folder] ? tintedArt(im, folder, key, kit.fill) : im, key, ...ART_SETS[folder].man[key] };
  return p.num != null ? numberedArt(art, folder, p.num, kit.text, flipX) : art.im;
}

// 지금 동작에 맞는 그림 고르기 (2D blitSprite 와 입체 도트 시점 js/view/hd2d.js 가 같이 써요)
//  돌려주는 값: s = { canvas 그림, H 선수 키 칸 수, ax·ay 발 위치 }, flipX = 좌우로 뒤집을지
function spritePick(p, kit, dir, fr, sideScreen, faceScreen) {
  const d = dir === 'left' || dir === 'right' ? 'side' : dir;
  // 옆 리시브 그림은 선수의 왼쪽으로 팔을 뻗어요: 앞모습이면 화면 오른쪽, 뒷모습이면 화면 왼쪽
  const mirror = fr.reach ? (d === 'front' ? sideScreen < 0 : d === 'back' ? sideScreen > 0 : false) : false;
  const art = artFrame(p, d, fr, kit);
  const flipX = art ? (d === 'side' ? dir === 'left' : faceScreen < 0) : dir === 'left';
  const num = p && p.num;
  const s = art
    ? { canvas: num != null ? numberedArt(art, art.folder, num, kit.text, flipX) : art.im, H: art.H, ax: art.ax, ay: art.h }
    : spriteImage(p, kit, d, fr, mirror);
  return { s, art, flipX };
}

// 코트 위에 선수 한 명 붙이기
//  X, Y = 발 위치(화면 픽셀), pxPerM = 키 방향으로 1미터가 몇 픽셀인지, dir = 'front'|'back'|'left'|'right',
//  fr = spriteFrame 결과, sideScreen = 공이 화면에서 어느 쪽인지(+ 오른쪽, 몸 눕히기·옆 리시브 방향)
//  faceScreen = 얼굴을 화면 어느 쪽으로 돌릴지(+ 오른쪽). AI 그림은 모두 화면 오른쪽을 보고 있어서, 왼쪽이면 좌우로 뒤집어요
//  돌려주는 값: 화면에서 그림이 차지한 네모 (마우스로 선수를 고를 때 써요)
function blitSprite(p, kit, X, Y, pxPerM, dir, fr, sideScreen = 1, faceScreen = 1) {
  const { s, art, flipX } = spritePick(p, kit, dir, fr, sideScreen, faceScreen);
  const heightM = (p.height || 180) / 100;
  const k = (heightM * pxPerM) / s.H; // 작은 그림 1픽셀 → 화면 픽셀
  const rot = (fr.rot || 0) * (sideScreen < 0 ? -1 : 1);
  ctx.save();
  // 도트는 칸이 또렷하게. 단 AI 그림을 작게 줄일 때는 부드럽게 줄여야 눈·입이 안 뭉개져요 (12/21)
  ctx.imageSmoothingEnabled = !!art && k < 1;
  if (art) ctx.imageSmoothingQuality = 'high';
  ctx.translate(X, Y);
  if (rot) {
    // 눕기: 골반 쯤을 기준으로 돌려요. 눕는 만큼 몸을 바닥 쪽으로 내려요
    const pivot = s.H * 0.45 * k;
    ctx.translate(0, -pivot * (1 - Math.min(1, Math.abs(rot) / 1.5) * 0.75));
    ctx.rotate(rot);
    ctx.translate(0, pivot);
  }
  if (flipX) ctx.scale(-1, 1);
  if (fr.sy && fr.sy !== 1) ctx.scale(1 / Math.sqrt(fr.sy), fr.sy); // 통통 튀기 (발바닥 기준으로 늘었다 줄었다)
  ctx.drawImage(s.canvas, -s.ax * k, -s.ay * k, s.canvas.width * k, s.canvas.height * k);
  ctx.restore();
  const w = s.H * 0.32 * k, h = s.H * 1.05 * k;
  return { x0: X - w, x1: X + w, y0: Y - h, y1: Y + 2 };
}
