// =====================================================================
//  도트 선수 그림 파일 (그림만, 게임 상태는 읽기만 해요)
//  - 선수 한 명을 작은 픽셀 그림(키 186cm ≈ 43픽셀)으로 그린 뒤 크게 늘려서 코트에 붙여요.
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
  SHOE: '#f4f5f7', PAD: '#2a2e36', SOCK: '#f0f0f0', EYE: '#1b1b26', MOUTH: '#b5585a', BLUSH: '#f29a8c',
};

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
  spike: [[-0.75, 'approach1'], [-0.6, 'approach2'], [-0.45, 'approach'], [-0.3, 'rise'], [-0.12, 'cock'], [-0.02, 'cock'],
    [0.06, 'hit'], [0.18, 'follow'], [0.32, 'land'], [0.45, 'ready0']],
  tip: [[-0.75, 'approach1'], [-0.6, 'approach2'], [-0.45, 'approach'], [-0.3, 'rise'], [-0.12, 'cock'], [-0.02, 'cock'],
    [0.06, 'tipHit'], [0.18, 'tipHit'], [0.32, 'land'], [0.45, 'ready0']],
  block: [[-0.45, 'blockPrep'], [-0.3, 'blockPrep'], [-0.15, 'blockUp'], [0.3, 'blockUp'], [0.42, 'land'], [0.5, 'ready0']],
  dive: [[-0.35, 'recvPrep', 0], [-0.12, 'recvSide', 0.5], [0.05, 'stretch', 1.45], [0.75, 'stretch', 1.5], [0.95, 'land', 0.3], [1.1, 'ready0', 0]],
  fall: [[0, 'stand', 0], [0.15, 'stand', 0.8], [0.3, 'stretch', 1.55], [1.2, 'stretch', 1.55], [1.4, 'land', 0.3], [1.6, 'ready0', 0]],
  serveOver: [[0, 'cock'], [0.06, 'hit'], [0.2, 'follow'], [0.45, 'stand']],
  serveUnder: [[0, 'serveHold'], [0.08, 'underHit'], [0.3, 'underHit'], [0.45, 'stand']],
  tossOver: [[0, 'serveHold'], [0.25, 'tossUp'], [0.5, 'tossCock'], [1, 'tossCock']],
  tossJump: [[0, 'serveHold'], [0.25, 'tossUp'], [0.55, 'approach2'], [0.82, 'approach'], [1, 'rise']],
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
  const done = (f, extra = {}) => ({ hop: 0, reach: 0, ...f, ...extra });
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
      if (pose.serve === 'under' || pose.serve === 'side') return done({ a: 'serveHold', b: 'serveHold', w: 0, rot: 0 });
      return done(animTrack(JUMP_SERVES.includes(pose.serve) ? ANIM.tossJump : ANIM.tossOver, q));
    case 'serve':
      return done(animTrack(pose.serve === 'under' || pose.serve === 'side' ? ANIM.serveUnder : ANIM.serveOver, q));
    case 'cheer': return done(animCycle(['cheer0', 'cheer1'], clock * 3 + seed * 2), { hop: 0.12 * Math.abs(Math.sin(clock * 6 + seed * 3)) });
    case 'sad': return done({ a: 'sad', b: 'sad', w: 0, rot: 0 });
    default: return done({ a: 'ready0', b: 'ready0', w: 0, rot: 0 });
  }
}
// 장면 → 뼈대 (mirror = 좌우 뒤집기)
function frameSkel(fr, mirror = false) {
  const k = skelLerp(SKEL[fr.a] || SKEL.stand, SKEL[fr.b] || SKEL.stand, fr.w);
  return mirror ? skelMirror(k) : k;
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
//  dir = 'front' | 'back' | 'side' (side = 오른쪽을 봄), k = 뼈대 (frameSkel)
function drawSpriteFrame(look, kit, num, heightCm, dir, k) {
  const H = Math.max(SPR.MIN_PX, Math.min(SPR.MAX_PX, Math.round((heightCm || 180) * SPR.PX_PER_CM)));
  const W = Math.round(H * 0.74) + 6, HT = Math.round(H * 1.3) + 6;
  const cx = Math.floor(W / 2), by = HT - 2;
  const buf = new Uint8ClampedArray(W * HT * 4);
  const ids = new Uint8Array(W * HT); // 픽셀마다 어느 부위인지 (명암 넣을 때 써요). 0 = 무늬(명암 없음)
  let curId = 1;
  const put = (x, y, rgb, id = curId) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= HT) return;
    const o = (y * W + x) * 4;
    buf[o] = rgb[0]; buf[o + 1] = rgb[1]; buf[o + 2] = rgb[2]; buf[o + 3] = 255;
    ids[y * W + x] = id;
  };
  // 뼈대 점 → 픽셀 (x, y) + 깊이 d (화면 쪽으로 가까울수록 큼)
  const pr = (v, ds = 0, dy = 0) => {
    const s = v[0] + ds, y = v[1] + dy, f = v[2];
    if (dir === 'front') return { x: cx - s * H, y: by + y * H, d: f };
    if (dir === 'back') return { x: cx + s * H, y: by + y * H, d: -f };
    return { x: cx + f * H, y: by + y * H, d: -s };
  };
  const side = dir === 'side';
  const skin = hexRgb(SPR.SKIN[look.skin] || SPR.SKIN[1]);
  const hair = hexRgb(SPR.HAIR[look.hairColor] || SPR.HAIR[0]);
  const hairHi = mix(hair, [255, 240, 210], 0.28);
  const jersey = hexRgb(kit.fill);
  const ink = hexRgb(kit.text);
  const shorts = shade(jersey, 0.5);
  const pad = hexRgb(SPR.PAD), shoe = hexRgb(SPR.SHOE), sock = hexRgb(SPR.SOCK);
  const bandC = SPR.BAND[look.band] === 'kit' ? ink : SPR.BAND[look.band] ? hexRgb(SPR.BAND[look.band]) : null;

  // 굵은 선 (팔·다리). rgb2 = 시작 쪽 split 비율만큼 다른 색 (소매), rgb3 = 끝 쪽 split3 뒤로 다른 색 (양말)
  const seg = (a, b, th, rgb, rgb2 = null, split = 0, rgb3 = null, split3 = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
    const r0 = -Math.floor((th - 1) / 2);
    for (let s = 0; s <= n; s++) {
      const t = s / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      const c = rgb2 && t < split ? rgb2 : rgb3 && t > split3 ? rgb3 : rgb;
      for (let i = 0; i < th; i++) for (let j = 0; j < th; j++) {
        if (th >= 3 && (i === 0 || i === th - 1) && (j === 0 || j === th - 1)) continue; // 모서리를 깎아 둥글게
        put(x + r0 + i, y + r0 + j, c);
      }
    }
  };
  // 사다리꼴 (위쪽 가운데·반폭 → 아래쪽 가운데·반폭)
  const quad = (tx, ty, tw, bx, byy, bw, rgb, id) => {
    const y0 = Math.round(ty), y1 = Math.round(byy);
    for (let y = y0; y <= y1; y++) {
      const t = y1 > y0 ? (y - y0) / (y1 - y0) : 0;
      const c = tx + (bx - tx) * t, w = tw + (bw - tw) * t;
      for (let x = Math.round(c - w); x <= Math.round(c + w) - 1 + (side ? 1 : 0); x++) put(x, y, rgb, id);
    }
  };
  const disc = (x, y, r, rgb, test = null, id) => {
    for (let j = Math.floor(-r - 1); j <= Math.ceil(r + 1); j++) for (let i = Math.floor(-r - 1); i <= Math.ceil(r + 1); i++) {
      if ((i + 0.5) * (i + 0.5) + (j + 0.5) * (j + 0.5) <= r * r && (!test || test(i, j))) put(x + i, y + j, rgb, id);
    }
  };

  const thA = Math.max(2, Math.round(H / 14)), thL = Math.max(3, Math.round(H / 10));
  const shW = side ? 0.012 : 0.105, hipW = side ? 0.01 : 0.055;
  const parts = [];
  // 다리 (허벅지·무릎 보호대·정강이·양말·신발)
  for (const sd of ['R', 'L']) {
    const sg = sd === 'R' ? 1 : -1;
    const hip = pr(k.P, sg * hipW, 0.02), knee = pr(k['K' + sd]), foot = pr(k['F' + sd]);
    const d = (knee.d + foot.d) / 2 - 0.05;
    parts.push({ d, draw: () => {
      curId = sd === 'R' ? 2 : 3;
      const far = d < -0.02 && side;
      const sk = far ? shade(skin, 0.82) : skin;
      seg(hip, knee, thL, sk);
      seg(knee, foot, Math.max(2, thL - 1), sk, null, 0, far ? shade(sock, 0.85) : sock, 0.72);
      // 무릎 보호대: 무릎 바로 아래 두 줄
      curId = 4;
      const pc = far ? shade(pad, 0.85) : pad;
      for (let j = 0; j < 2; j++) for (let i = 0; i < thL; i++) put(knee.x - Math.floor((thL - 1) / 2) + i, knee.y + j, pc);
      // 신발 (팀 색 줄)
      curId = 5;
      const fw = side ? 4 : 3, fx = foot.x - 1;
      for (let i = 0; i < fw; i++) { put(fx + i, foot.y, shoe); put(fx + i, foot.y - 1, i === 1 ? jersey : shoe); }
    } });
  }
  // 몸통 (유니폼) + 바지
  const n = pr(k.N), p = pr(k.P);
  parts.push({ d: 0, draw: () => {
    const tw = (side ? 0.055 : 0.12) * H, bw = (side ? 0.058 : 0.082) * H;
    curId = 6;
    quad(n.x, n.y + 1, tw, p.x, p.y, bw, jersey);
    // 옆구리 무늬 (팀 글자색 줄)
    if (!side) {
      const y0 = Math.round(n.y + 0.08 * H), y1 = Math.round(p.y - 1);
      for (let y = y0; y <= y1; y++) {
        const t = (y - n.y) / Math.max(1, p.y - n.y), c = n.x + (p.x - n.x) * t, w = tw + (bw - tw) * t;
        put(Math.round(c - w), y, ink, 0); put(Math.round(c + w) - 1, y, ink, 0);
      }
    }
    // 목 (V넥)
    if (dir === 'front') { put(n.x - 1, n.y + 1, skin, 0); put(n.x, n.y + 1, skin, 0); put(n.x - 1, n.y + 2, ink, 0); put(n.x, n.y + 2, ink, 0); }
    else if (!side) { for (let i = -2; i <= 1; i++) put(n.x + i, n.y + 1, ink, 0); }
    // 바지 (아랫단 줄)
    curId = 7;
    const sh0 = p.y - 0.01 * H, sh1 = p.y + 0.075 * H;
    quad(p.x, sh0, bw + 0.3, p.x, sh1, bw + 0.8, shorts);
    for (let x = Math.round(p.x - bw - 0.8); x <= Math.round(p.x + bw + 0.8) - 1 + (side ? 1 : 0); x++) put(x, Math.round(sh1), ink, 0);
    // 등번호 (앞 · 뒤)
    if (!side && num != null) {
      const s = String(num).slice(0, 2);
      const big = H >= 40 && dir === 'back';
      const cw = big ? 4 : 3, chh = big ? 6 : 5;
      const w = s.length * (cw + 1) - 1;
      const x0 = Math.round((n.x + p.x) / 2 - w / 2), y0 = Math.round(n.y + (dir === 'front' ? 4 : 3));
      [...s].forEach((ch, ci) => {
        const g = DIGITS[+ch] || DIGITS[0];
        for (let r = 0; r < chh; r++) for (let c = 0; c < cw; c++) {
          const gr = Math.min(4, Math.floor(r * 5 / chh)), gc = Math.min(2, Math.floor(c * 3 / cw));
          if (g[gr * 3 + gc] === '1') put(x0 + ci * (cw + 1) + c, y0 + r, ink, 0);
        }
      });
    }
  } });
  // 팔 (짧은 소매)
  for (const sd of ['R', 'L']) {
    const sg = sd === 'R' ? 1 : -1;
    const sh = pr(k.N, sg * shW, 0.035), el = pr(k['E' + sd]), wr = pr(k['W' + sd]);
    const d = (el.d + wr.d) / 2 + (side ? -sg * 0.05 : 0.01);
    parts.push({ d, draw: () => {
      curId = sd === 'R' ? 8 : 9;
      const far = side && sg > 0;
      const sk = far ? shade(skin, 0.82) : skin;
      seg(sh, el, thA + 1, sk, far ? shade(jersey, 0.82) : jersey, 0.45);
      seg(el, wr, thA, sk);
    } });
  }
  // 머리
  const hd = pr(k.H);
  parts.push({ d: 0.001, draw: () => {
    curId = 10;
    seg(n, hd, 3, skin);
    const r = H * 0.128;
    const hx = Math.round(hd.x), hy = Math.round(hd.y);
    const style = look.hair;
    // 뒤로 묶은 머리 (머리 뒤쪽에 먼저 그리면 머리에 가려요)
    curId = 11;
    const tail = (x0, y0, x1, y1, th) => seg({ x: x0, y: y0 }, { x: x1, y: y1 }, th, hair);
    if (side) {
      if (style === 0) { tail(hx - r * 0.9, hy - r * 0.5, hx - r * 1.6, hy + r * 0.4, 3); tail(hx - r * 1.6, hy + r * 0.4, hx - r * 1.5, hy + r * 1.3, 2); }
      if (style === 1) tail(hx - r * 0.9, hy + r * 0.2, hx - r * 1.2, hy + r * 1.7, 3);
      if (style === 5) tail(hx - r * 0.8, hy + r * 0.2, hx - r * 1.0, hy + r * 2.7, 3);
      if (style === 2) disc(hx - r * 0.85, hy - r * 0.55, r * 0.5, hair);
    } else if (dir === 'front') {
      if (style === 2) disc(hx, hy - r * 1.0, r * 0.5, hair);
      if (style === 0 || style === 1) { put(hx - r - 1, hy + r * 0.2, hair); put(hx + r, hy + r * 0.2, hair); }
    }
    curId = 10;
    disc(hx, hy, r, skin);
    // 머리카락
    curId = 11;
    if (dir === 'back') {
      disc(hx, hy, r, hair);
      if (style === 0) tail(hx, hy - r * 0.3, hx, hy + r * 1.6, 3);
      if (style === 1) tail(hx, hy + r * 0.4, hx, hy + r * 1.8, 3);
      if (style === 5) { tail(hx, hy + r * 0.4, hx, hy + r * 2.8, 3); for (let j = 1; j < 6; j++) put(hx + (j % 2 ? 0 : -1), hy + r * 0.4 + j * r * 0.42, shade(hair, 0.7), 0); }
      if (style === 2) disc(hx, hy - r * 0.8, r * 0.5, hair);
      if (style === 3) quad(hx, hy, r, hx, hy + r * 1.05, r, hair);
    } else if (dir === 'front') {
      // 앞머리: 모양마다 조금씩 달라요
      const fringe = style === 3 ? -0.12 : style === 4 ? -0.35 : -0.2;
      disc(hx, hy, r, hair, (i, j) => j < r * fringe - (Math.abs(i + 0.5) < r * 0.3 && style !== 3 ? 1 : 0)
        || (Math.abs(i + 0.5) > r * 0.66 && j < r * (style === 3 ? 1.0 : style === 4 ? 0 : 0.4)));
      if (style === 3) { quad(hx - r + 0.5, hy, 1, hx - r + 0.5, hy + r * 1.0, 1, hair); quad(hx + r - 0.5, hy, 1, hx + r - 0.5, hy + r * 1.0, 1, hair); }
      // 얼굴: 눈(2칸) · 볼 · 입
      const ey = hy + Math.round(r * 0.12);
      const ex = Math.max(2, Math.round(r * 0.42));
      const eye = hexRgb(SPR.EYE);
      for (const x of [hx - ex - 1, hx + ex]) { put(x, ey, eye, 0); put(x, ey + 1, eye, 0); }
      put(hx - ex - 2, ey + 2, hexRgb(SPR.BLUSH), 0); put(hx + ex + 1, ey + 2, hexRgb(SPR.BLUSH), 0);
      put(hx - 1, ey + 3, hexRgb(SPR.MOUTH), 0); put(hx, ey + 3, hexRgb(SPR.MOUTH), 0);
    } else {
      disc(hx, hy, r, hair, (i, j) => j < -r * (style === 4 ? 0.4 : 0.25) || i < r * 0.05);
      if (style === 3) quad(hx - r * 0.5, hy, r * 0.5, hx - r * 0.5, hy + r * 1.0, r * 0.5, hair);
      const eye = hexRgb(SPR.EYE);
      const ex = hx + Math.round(r * 0.5), ey = hy + Math.round(r * 0.12);
      put(ex, ey, eye, 0); put(ex, ey + 1, eye, 0);
      put(hx + Math.round(r), ey + 1, skin, 10); // 코
      put(ex, ey + 3, hexRgb(SPR.MOUTH), 0);
    }
    // 머리 윤기 (왼쪽 위)
    for (let j = -Math.round(r); j < 0; j++) for (let i = -Math.round(r); i < 0; i++) {
      const x = hx + i, y = hy + j;
      if (x < 0 || y < 0 || x >= W || y >= HT || ids[y * W + x] !== 11) continue;
      const dd = Math.hypot(i + r * 0.35, j + r * 0.55);
      if (dd > r * 0.28 && dd < r * 0.45) put(x, y, hairHi, 0);
    }
    // 헤어밴드
    if (bandC) {
      const yb = hy - Math.round(r * 0.45);
      for (let x = Math.round(hx - r); x <= Math.round(hx + r) - 1; x++) if ((x - hx + 0.5) ** 2 + (yb - hy + 0.5) ** 2 <= r * r + 1) put(x, yb, bandC, 0);
    }
  } });

  parts.sort((a, b) => a.d - b.d).forEach((pt) => pt.draw());

  // 명암: 부위의 오른쪽 가장자리는 어둡게, 위쪽 가장자리는 밝게 (빛이 왼쪽 위에서 와요)
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= HT ? -1 : buf[(y * W + x) * 4 + 3] ? ids[y * W + x] : -1);
  const shadeBuf = new Uint8ClampedArray(buf);
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const id = ids[y * W + x], o = (y * W + x) * 4;
    if (!buf[o + 3] || !id) continue;
    let kk = 1;
    if (at(x + 1, y) !== id && at(x + 1, y) !== 0) kk = 0.8;
    else if (at(x, y - 1) !== id && at(x, y - 1) !== 0) kk = 1.12;
    if (kk !== 1) for (let c = 0; c < 3; c++) shadeBuf[o + c] = Math.min(255, Math.round(buf[o + c] * kk));
  }
  // 테두리: 빈 칸 중에 그림과 맞닿은 칸을 그 부위의 아주 어두운 색으로 (검은 선보다 부드러워요)
  const out = new Uint8ClampedArray(shadeBuf);
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    if (buf[o + 3]) continue;
    let nb = -1;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < HT && buf[(yy * W + xx) * 4 + 3]) { nb = (yy * W + xx) * 4; break; }
    }
    if (nb < 0) continue;
    out[o] = Math.round(buf[nb] * 0.3 + 8); out[o + 1] = Math.round(buf[nb + 1] * 0.3 + 8); out[o + 2] = Math.round(buf[nb + 2] * 0.3 + 14);
    out[o + 3] = 255;
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = HT;
  c.getContext('2d').putImageData(new ImageData(out, W, HT), 0, 0);
  return { canvas: c, H, ax: cx + 0.5, ay: by + 1 }; // ax, ay = 발바닥 가운데 (붙이는 기준점)
}

// 한 번 그린 그림 기억하기 (사이 그림은 1/4 단위로 나눠서 기억해요)
const spriteCache = new Map();
function spriteImage(p, kit, dir, fr, mirror) {
  const look = lookOf(baseOf(p));
  const wq = Math.round(fr.w * 4) / 4;
  const a = wq >= 1 ? fr.b : fr.a, b = fr.b, w = wq >= 1 ? 0 : wq;
  const key = [look.skin, look.hair, look.hairColor, look.band, kit.fill, kit.text, p.num, p.height || 180, dir, a, w ? b : '', w, mirror ? 'm' : ''].join('|');
  let s = spriteCache.get(key);
  if (!s) {
    if (spriteCache.size > 6000) spriteCache.clear();
    s = drawSpriteFrame(look, kit, p.num, p.height, dir, frameSkel({ a, b, w }, mirror));
    spriteCache.set(key, s);
  }
  return s;
}

// 코트 위에 선수 한 명 붙이기
//  X, Y = 발 위치(화면 픽셀), pxPerM = 키 방향으로 1미터가 몇 픽셀인지, dir = 'front'|'back'|'left'|'right',
//  fr = spriteFrame 결과, sideScreen = 공이 화면에서 어느 쪽인지(+ 오른쪽, 몸 눕히기·옆 리시브 방향)
//  돌려주는 값: 화면에서 그림이 차지한 네모 (마우스로 선수를 고를 때 써요)
function blitSprite(p, kit, X, Y, pxPerM, dir, fr, sideScreen = 1) {
  const d = dir === 'left' || dir === 'right' ? 'side' : dir;
  // 옆 리시브 그림은 선수의 왼쪽으로 팔을 뻗어요: 앞모습이면 화면 오른쪽, 뒷모습이면 화면 왼쪽
  const mirror = fr.reach ? (d === 'front' ? sideScreen < 0 : d === 'back' ? sideScreen > 0 : false) : false;
  const s = spriteImage(p, kit, d, fr, mirror);
  const heightM = (p.height || 180) / 100;
  const k = (heightM * pxPerM) / s.H; // 작은 그림 1픽셀 → 화면 픽셀
  const rot = (fr.rot || 0) * (sideScreen < 0 ? -1 : 1);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(X, Y);
  if (rot) {
    // 눕기: 골반 쯤을 기준으로 돌려요. 눕는 만큼 몸을 바닥 쪽으로 내려요
    const pivot = s.H * 0.45 * k;
    ctx.translate(0, -pivot * (1 - Math.min(1, Math.abs(rot) / 1.5) * 0.75));
    ctx.rotate(rot);
    ctx.translate(0, pivot);
  }
  if (dir === 'left') ctx.scale(-1, 1);
  ctx.drawImage(s.canvas, -s.ax * k, -s.ay * k, s.canvas.width * k, s.canvas.height * k);
  ctx.restore();
  const w = s.H * 0.32 * k, h = s.H * 1.05 * k;
  return { x0: X - w, x1: X + w, y0: Y - h, y1: Y + 2 };
}
