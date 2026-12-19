// =====================================================================
//  도트 선수 그림 파일 (그림만, 게임 상태는 읽기만 해요)
//  - 선수 한 명을 작은 픽셀 그림(키 186cm ≈ 30픽셀)으로 그린 뒤 크게 늘려서 코트에 붙여요.
//  - 부위 조합: 피부색 · 머리 모양 · 머리 색 · 헤어밴드 (번호는 js/core/looks.js lookOf)
//              + 키(몸 길이) + 팀 유니폼 색 + 등번호
//  - 동작: 뼈대(골반·목·팔꿈치·손·무릎·발) 위치를 동작마다 정해 두고, 그 뼈대에 살을 붙여서 그려요.
//          그래서 새 동작을 넣을 때는 뼈대 위치만 적으면 돼요 (아래 SKEL).
//  - 방향: 앞(얼굴이 보임) · 뒤(등번호가 보임) · 옆(오른쪽, 왼쪽은 좌우 뒤집기) 세 가지를 그려요.
//  - 한 번 그린 그림은 기억해 두고(캐시) 다시 써요.
//  - 나중에 진짜 도트 이미지(그림 파일)로 바꿀 때는 이 파일의 drawSpriteFrame 만 바꾸면 돼요.
// =====================================================================

const SPR = {
  PX_PER_CM: 1 / 6.2,   // 키 1cm 당 픽셀 (186cm → 30px)
  MIN_PX: 25, MAX_PX: 34,
  SKIN: ['#f7d8bb', '#edc4a0', '#d9a77c', '#b77d53', '#8a5636', '#5c3926'],
  HAIR: ['#17120f', '#33241b', '#553a28', '#80583a', '#c9a462', '#8d3d28', '#e8d6a4'],
  BAND: [null, '#f2f2f2', '#1d2026', 'kit'],
  OUTLINE: [20, 22, 28],
  SHOE: '#f2f4f6', PAD: '#2a2e36', EYE: '#1b1b22',
};

// ---------- 뼈대 (키를 1로 본 비율) ----------
//  [s, y, f] : s = 선수 기준 오른쪽(+), y = 위쪽이 음수(발바닥 0, 머리 꼭대기 -1), f = 선수가 보는 앞쪽(+)
//  E 팔꿈치, W 손, K 무릎, F 발 은 오른쪽 것만 적으면 왼쪽은 좌우를 뒤집어 만들어요 (EL, WL, KL, FL 로 따로 적을 수도 있어요)
function skel(o) {
  const m = (v) => v && [-v[0], v[1], v[2]];
  return {
    P: o.P, N: o.N, H: o.H || [o.N[0], o.N[1] - 0.115, o.N[2] + 0.01],
    ER: o.ER || o.E, WR: o.WR || o.W, KR: o.KR || o.K, FR: o.FR || o.F,
    EL: o.EL || m(o.E), WL: o.WL || m(o.W), KL: o.KL || m(o.K), FL: o.FL || m(o.F),
  };
}
// 왼쪽 ↔ 오른쪽 바꾸기 (달리기 다음 박자)
function skelMirror(k) {
  const m = (v) => [-v[0], v[1], v[2]];
  return { P: m(k.P), N: m(k.N), H: m(k.H), ER: m(k.EL), WR: m(k.WL), KR: m(k.KL), FR: m(k.FL), EL: m(k.ER), WL: m(k.WR), KL: m(k.KR), FL: m(k.FR) };
}

const SKEL = {};
SKEL.stand = skel({ P: [0, -0.47, 0], N: [0, -0.775, 0], E: [0.15, -0.6, 0], W: [0.15, -0.46, 0.02], K: [0.065, -0.24, 0.01], F: [0.07, 0, 0] });
// 기본 자세 (배구 준비 자세: 무릎 굽히고 손은 앞으로) 2박자
SKEL.ready0 = skel({ P: [0, -0.41, -0.03], N: [0, -0.71, 0.07], E: [0.16, -0.56, 0.08], W: [0.11, -0.47, 0.17], K: [0.10, -0.21, 0.09], F: [0.12, 0, 0] });
SKEL.ready1 = skel({ P: [0, -0.40, -0.03], N: [0, -0.70, 0.07], E: [0.16, -0.555, 0.08], W: [0.11, -0.465, 0.17], K: [0.10, -0.21, 0.09], F: [0.12, 0, 0] });
// 달리기 4박자
SKEL.run0 = skel({ P: [0, -0.45, 0.02], N: [0, -0.76, 0.09],
  ER: [0.14, -0.6, -0.08], WR: [0.13, -0.49, -0.13], EL: [-0.14, -0.6, 0.07], WL: [-0.12, -0.52, 0.15],
  KR: [0.06, -0.27, 0.12], FR: [0.06, -0.06, 0.17], KL: [-0.06, -0.21, -0.05], FL: [-0.06, -0.08, -0.17] });
SKEL.run1 = skel({ P: [0, -0.47, 0.02], N: [0, -0.78, 0.09], E: [0.14, -0.6, 0], W: [0.13, -0.48, 0.04],
  KR: [0.06, -0.24, 0.04], FR: [0.06, 0, 0], KL: [-0.06, -0.29, 0.03], FL: [-0.06, -0.13, -0.07] });
SKEL.run2 = skelMirror(SKEL.run0);
SKEL.run3 = skelMirror(SKEL.run1);
// 언더핸드 리시브: 무릎 굽히고 두 팔을 모아 앞으로 (플랫폼)
SKEL.recvPrep = skel({ P: [0, -0.36, -0.03], N: [0, -0.66, 0.09], E: [0.15, -0.53, 0.1], W: [0.08, -0.44, 0.19], K: [0.12, -0.19, 0.1], F: [0.15, 0, 0] });
SKEL.recv = skel({ P: [0, -0.33, -0.03], N: [0, -0.62, 0.10], E: [0.07, -0.46, 0.16], W: [0.02, -0.37, 0.25], K: [0.13, -0.17, 0.10], F: [0.16, 0, 0] });
// 토스 · 오버핸드
SKEL.setPrep = skel({ P: [0, -0.42, 0], N: [0, -0.74, 0.03], E: [0.14, -0.82, 0.06], W: [0.07, -0.92, 0.08], K: [0.09, -0.2, 0.07], F: [0.10, 0, 0] });
SKEL.set = skel({ P: [0, -0.45, 0], N: [0, -0.77, 0.02], E: [0.14, -0.88, 0.05], W: [0.06, -1.0, 0.07], K: [0.08, -0.22, 0.05], F: [0.10, 0, 0] });
SKEL.setOut = skel({ P: [0, -0.47, 0], N: [0, -0.78, 0.01], E: [0.11, -0.96, 0.04], W: [0.07, -1.1, 0.05], K: [0.07, -0.23, 0.03], F: [0.09, 0, 0] });
// 스파이크: 도움닫기 → 뛰어오르기 → 팔 뒤로 → 때리기 → 내려오기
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
// 몸 던지기 (팔을 쭉 뻗은 모습, 화면에서 옆으로 눕혀서 그려요)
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
SKEL.cheer1 = skel({ P: [0, -0.46, 0], N: [0, -0.77, 0], E: [0.19, -0.75, 0.02], W: [0.15, -0.86, 0.05], K: [0.08, -0.23, 0.02], F: [0.09, 0, 0] });
SKEL.sad = skel({ P: [0, -0.42, -0.04], N: [0, -0.7, 0.1], H: [0, -0.8, 0.16], E: [0.13, -0.55, 0.1], W: [0.1, -0.36, 0.12], K: [0.09, -0.21, 0.1], F: [0.1, 0, 0] });

// ---------- 동작 → 그림 한 장 ----------
//  pose = js/core/scene.js poseAt 의 값 (null 이면 기본 자세/달리기), moving = 달리는 중, clock = 애니메이션 시계(초)
//  돌려주는 값: { name: SKEL 이름, rot: 몸을 기울이는 각도(라디안, + = 공 쪽으로 눕기), hop: 제자리 뛰기 높이(m) }
function spriteFrame(pose, moving, clock, seed) {
  const f = (name, rot = 0, hop = 0) => ({ name, rot, hop });
  if (!pose) {
    if (moving) return f('run' + (Math.floor(clock * 9 + seed * 4) % 4));
    return f('ready' + (Math.floor(clock * 2.2 + seed * 2) % 2));
  }
  const q = pose.q;
  const sideSign = pose.sideScreen || 1;
  switch (pose.kind) {
    case 'receive': return f(q < -0.15 ? 'recvPrep' : q <= 0.2 ? 'recv' : 'ready0');
    case 'over': case 'overJump': return f(q < -0.12 ? 'setPrep' : q <= 0.18 ? 'set' : 'ready0');
    case 'set': case 'setJump': return f(q < -0.15 ? 'setPrep' : q < 0.08 ? 'set' : q < 0.25 ? 'setOut' : 'ready0');
    case 'spike': case 'tip':
      return f(q < -0.42 ? 'approach' : q < -0.15 ? 'rise' : q < 0 ? 'cock'
        : q < 0.12 ? (pose.kind === 'tip' ? 'tipHit' : 'hit') : q < 0.3 ? 'follow' : 'land');
    case 'block': return f(q < -0.3 ? 'blockPrep' : q < 0.34 ? 'blockUp' : 'land');
    case 'dive':
      if (q < -0.12) return f('recvPrep', 0.55 * sideSign);
      if (q < 0.75) return f('stretch', 1.5 * sideSign);
      return f('land');
    case 'fall':
      if (q < 0.12) return f('stand', 0.7 * sideSign);
      if (q < 1.25) return f('stand', 1.55 * sideSign);
      return f('land');
    case 'serveHold': return f('serveHold');
    case 'serveToss':
      if (pose.serve === 'under' || pose.serve === 'side') return f('serveHold');
      return f(q < 0.35 ? 'tossUp' : 'tossCock');
    case 'serve':
      if (pose.serve === 'under' || pose.serve === 'side') return f(q < 0.2 ? 'underHit' : 'stand');
      return f(q < 0.12 ? 'hit' : q < 0.3 ? 'follow' : 'stand');
    case 'cheer': return f('cheer' + (Math.floor(clock * 4 + seed * 2) % 2), 0, 0.12 * Math.abs(Math.sin(clock * 7 + seed * 3)));
    case 'sad': return f('sad');
    default: return f('ready0');
  }
}

// ---------- 색 ----------
function hexRgb(c) {
  if (!c || c[0] !== '#') return [128, 128, 128];
  if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
}
const shade = (rgb, k) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));

// ---------- 3x5 숫자 (등번호) ----------
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];

// ---------- 그림 한 장 그리기 (작은 픽셀 캔버스) ----------
//  dir = 'front' | 'back' | 'side' (side = 오른쪽을 봄)
function drawSpriteFrame(look, kit, num, heightCm, dir, name) {
  const H = Math.max(SPR.MIN_PX, Math.min(SPR.MAX_PX, Math.round((heightCm || 180) * SPR.PX_PER_CM)));
  const W = Math.round(H * 0.72) + 6, HT = Math.round(H * 1.3) + 5;
  const cx = Math.floor(W / 2), by = HT - 2;
  const buf = new Uint8ClampedArray(W * HT * 4);
  const put = (x, y, rgb) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= HT) return;
    const o = (y * W + x) * 4;
    buf[o] = rgb[0]; buf[o + 1] = rgb[1]; buf[o + 2] = rgb[2]; buf[o + 3] = 255;
  };
  const k = SKEL[name] || SKEL.stand;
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
  const jersey = hexRgb(kit.fill);
  const ink = hexRgb(kit.text);
  const shorts = shade(jersey, 0.55);
  const pad = hexRgb(SPR.PAD), shoe = hexRgb(SPR.SHOE);
  const bandC = SPR.BAND[look.band] === 'kit' ? ink : SPR.BAND[look.band] ? hexRgb(SPR.BAND[look.band]) : null;

  // 굵은 선 (팔·다리)
  const seg = (a, b, th, rgb, rgb2 = null, split = 0) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
    const r0 = -Math.floor((th - 1) / 2);
    for (let s = 0; s <= n; s++) {
      const t = s / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      const c = rgb2 && t < split ? rgb2 : rgb;
      for (let i = 0; i < th; i++) for (let j = 0; j < th; j++) put(x + r0 + i, y + r0 + j, c);
    }
  };
  // 네모 (위쪽 가운데·폭, 아래쪽 가운데·폭)
  const quad = (tx, ty, tw, bx, byy, bw, rgb) => {
    const y0 = Math.round(ty), y1 = Math.round(byy);
    for (let y = y0; y <= y1; y++) {
      const t = y1 > y0 ? (y - y0) / (y1 - y0) : 0;
      const c = tx + (bx - tx) * t, w = tw + (bw - tw) * t;
      for (let x = Math.round(c - w); x <= Math.round(c + w) - 1 + (side ? 1 : 0); x++) put(x, y, rgb);
    }
  };
  const disc = (x, y, r, rgb, test = null) => {
    for (let j = Math.floor(-r - 1); j <= Math.ceil(r + 1); j++) for (let i = Math.floor(-r - 1); i <= Math.ceil(r + 1); i++) {
      if ((i + 0.5) * (i + 0.5) + (j + 0.5) * (j + 0.5) <= r * r && (!test || test(i, j))) put(x + i, y + j, rgb);
    }
  };

  const thA = Math.max(2, Math.round(H / 15)), thL = Math.max(2, Math.round(H / 11));
  const shW = side ? 0.012 : 0.105, hipW = side ? 0.01 : 0.055;
  const parts = [];
  // 다리
  for (const sd of ['R', 'L']) {
    const sg = sd === 'R' ? 1 : -1;
    const hip = pr(k.P, sg * hipW, 0.02), knee = pr(k['K' + sd]), foot = pr(k['F' + sd]);
    const d = (knee.d + foot.d) / 2 - 0.05;
    parts.push({ d, draw: () => {
      const far = d < -0.02 && side;
      const sk = far ? shade(skin, 0.8) : skin;
      seg(hip, knee, thL, sk);
      seg(knee, foot, Math.max(2, thL - 1), sk);
      for (let i = 0; i < thL; i++) put(knee.x - Math.floor((thL - 1) / 2) + i, knee.y, far ? shade(pad, 0.8) : pad); // 무릎 보호대
      // 신발
      const fw = side ? 3 : 2;
      for (let i = 0; i < fw; i++) put(foot.x - (side ? 1 : 1) + i, foot.y, shoe), put(foot.x - 1 + i, foot.y - 1, shoe);
    } });
  }
  // 몸통 (유니폼) + 바지
  const n = pr(k.N), p = pr(k.P);
  parts.push({ d: 0, draw: () => {
    const tw = (side ? 0.05 : 0.118) * H, bw = (side ? 0.055 : 0.08) * H;
    quad(n.x, n.y + 1, tw, p.x, p.y, bw, jersey);
    quad(p.x, p.y, bw + 0.3, p.x, p.y + 0.075 * H, bw + 0.6, shorts);
    // 등번호 (앞 · 뒤)
    if (!side && num != null) {
      const s = String(num).slice(0, 2);
      const w = s.length * 4 - 1;
      const x0 = Math.round((n.x + p.x) / 2 - w / 2), y0 = Math.round(n.y + 2 + (dir === 'front' ? 1 : 0));
      [...s].forEach((ch, ci) => {
        const g = DIGITS[+ch] || DIGITS[0];
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') put(x0 + ci * 4 + c, y0 + r, ink);
      });
    }
  } });
  // 팔
  for (const sd of ['R', 'L']) {
    const sg = sd === 'R' ? 1 : -1;
    const sh = pr(k.N, sg * shW, 0.03), el = pr(k['E' + sd]), wr = pr(k['W' + sd]);
    const d = (el.d + wr.d) / 2 + (side ? 0 : 0.01) - (side ? sg * 0.0 : 0);
    const dd = side ? d - sg * 0.05 : d;
    parts.push({ d: dd, draw: () => {
      const far = side && sg > 0;
      const sk = far ? shade(skin, 0.8) : skin;
      seg(sh, el, thA, sk, far ? shade(jersey, 0.8) : jersey, 0.5);
      seg(el, wr, thA, sk);
    } });
  }
  // 머리
  const hd = pr(k.H);
  parts.push({ d: 0.001, draw: () => {
    seg(n, hd, 2, skin);
    const r = H * 0.122;
    const hx = Math.round(hd.x), hy = Math.round(hd.y);
    const style = look.hair;
    // 뒤로 묶은 머리 (머리 뒤쪽에 먼저 그리면 머리에 가려요)
    const tail = (x0, y0, x1, y1, th) => seg({ x: x0, y: y0 }, { x: x1, y: y1 }, th, hair);
    if (side) {
      if (style === 0) tail(hx - r * 0.9, hy - r * 0.5, hx - r * 1.7, hy + r * 0.9, 2);
      if (style === 1) tail(hx - r * 0.9, hy + r * 0.2, hx - r * 1.2, hy + r * 1.6, 2);
      if (style === 5) tail(hx - r * 0.8, hy + r * 0.2, hx - r * 1.0, hy + r * 2.6, 2);
      if (style === 2) disc(hx - r * 0.85, hy - r * 0.6, r * 0.5, hair);
    } else if (dir === 'front') {
      if (style === 2) disc(hx, hy - r * 1.0, r * 0.5, hair);
      if (style === 0) { put(hx - r - 1, hy - r * 0.2, hair); put(hx + r, hy - r * 0.2, hair); }
    }
    disc(hx, hy, r, skin);
    // 머리카락
    if (dir === 'back') {
      disc(hx, hy, r, hair);
      if (style === 0) tail(hx, hy - r * 0.2, hx, hy + r * 1.5, 2);
      if (style === 1) tail(hx, hy + r * 0.4, hx, hy + r * 1.7, 2);
      if (style === 5) tail(hx, hy + r * 0.4, hx, hy + r * 2.7, 2);
      if (style === 2) disc(hx, hy - r * 0.8, r * 0.5, hair);
      if (style === 3) quad(hx, hy, r, hx, hy + r * 1.05, r, hair);
    } else if (dir === 'front') {
      disc(hx, hy, r, hair, (i, j) => j < -r * 0.2 || Math.abs(i + 0.5) > r * 0.62 && j < r * (style === 3 ? 1.0 : 0.35));
      if (style === 3) { quad(hx - r + 0.5, hy, 1, hx - r + 0.5, hy + r * 1.0, 1, hair); quad(hx + r - 0.5, hy, 1, hx + r - 0.5, hy + r * 1.0, 1, hair); }
      // 눈
      const ey = hy + Math.round(r * 0.15);
      const ex = Math.max(1, Math.round(r * 0.42));
      put(hx - ex - 1, ey, hexRgb(SPR.EYE)); put(hx + ex, ey, hexRgb(SPR.EYE));
    } else {
      disc(hx, hy, r, hair, (i, j) => j < -r * 0.25 || i < r * 0.05);
      if (style === 3) quad(hx - r * 0.5, hy, r * 0.5, hx - r * 0.5, hy + r * 1.0, r * 0.5, hair);
      put(hx + Math.round(r * 0.45), hy + Math.round(r * 0.15), hexRgb(SPR.EYE));
    }
    // 헤어밴드
    if (bandC) {
      const yb = hy - Math.round(r * 0.45);
      for (let x = Math.round(hx - r); x <= Math.round(hx + r) - 1; x++) if ((x - hx + 0.5) ** 2 + (yb - hy + 0.5) ** 2 <= r * r + 1) put(x, yb, bandC);
    }
  } });

  parts.sort((a, b) => a.d - b.d).forEach((pt) => pt.draw());

  // 테두리: 빈 칸 중에 그림과 맞닿은 칸을 어둡게
  const out = new Uint8ClampedArray(buf);
  for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    if (buf[o + 3]) continue;
    const hit = (xx, yy) => xx >= 0 && yy >= 0 && xx < W && yy < HT && buf[(yy * W + xx) * 4 + 3];
    if (hit(x - 1, y) || hit(x + 1, y) || hit(x, y - 1) || hit(x, y + 1)) {
      out[o] = SPR.OUTLINE[0]; out[o + 1] = SPR.OUTLINE[1]; out[o + 2] = SPR.OUTLINE[2]; out[o + 3] = 235;
    }
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = HT;
  c.getContext('2d').putImageData(new ImageData(out, W, HT), 0, 0);
  return { canvas: c, H, ax: cx + 0.5, ay: by + 1 }; // ax, ay = 발바닥 가운데 (붙이는 기준점)
}

// 한 번 그린 그림 기억하기
const spriteCache = new Map();
function spriteImage(p, kit, dir, name) {
  const look = lookOf(baseOf(p));
  const key = [look.skin, look.hair, look.hairColor, look.band, kit.fill, kit.text, p.num, p.height || 180, dir, name].join('|');
  let s = spriteCache.get(key);
  if (!s) {
    if (spriteCache.size > 4000) spriteCache.clear();
    s = drawSpriteFrame(look, kit, p.num, p.height, dir, name);
    spriteCache.set(key, s);
  }
  return s;
}

// 코트 위에 선수 한 명 붙이기
//  X, Y = 발 위치(화면 픽셀), px = 1미터가 몇 픽셀인지 (키 방향), dir = 'front'|'back'|'left'|'right', fr = spriteFrame 결과
//  돌려주는 값: 화면에서 그림이 차지한 네모 (마우스로 선수를 고를 때 써요)
function blitSprite(p, kit, X, Y, pxPerM, dir, fr) {
  const d = dir === 'left' || dir === 'right' ? 'side' : dir;
  const s = spriteImage(p, kit, d, fr.name);
  const heightM = (p.height || 180) / 100;
  const k = (heightM * pxPerM) / s.H; // 작은 그림 1픽셀 → 화면 픽셀
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(X, Y);
  if (fr.rot) {
    // 눕기: 골반 쯤을 기준으로 돌려요. 눕는 만큼 몸을 바닥 쪽으로 내려요
    const pivot = s.H * 0.45 * k;
    ctx.translate(0, -pivot * (1 - Math.min(1, Math.abs(fr.rot) / 1.5) * 0.75));
    ctx.rotate(fr.rot);
    ctx.translate(0, pivot);
  }
  if (dir === 'left') ctx.scale(-1, 1);
  ctx.drawImage(s.canvas, -s.ax * k, -s.ay * k, s.canvas.width * k, s.canvas.height * k);
  ctx.restore();
  const w = s.H * 0.32 * k, h = s.H * 1.05 * k;
  return { x0: X - w, x1: X + w, y0: Y - h, y1: Y + 2 };
}
