// =====================================================================
//  시점(카메라) 파일: 코트 좌표(m) → 화면 자리
//  - 시점 4가지(CAMS)와 바꾸기, 화면 크기 맞추기(resize), 코트 좌표 ↔ 화면 자리(P · toCourt), 입체 도트의 바닥 그림판
//  - 무엇을 보여줄지 켜고 끄는 값(display)도 여기 있어요. 그리는 일은 js/view/draw.js 가 해요.
// =====================================================================

// 화면에 보이는 영역(m): 코트 바깥 여유 공간 포함
const VIEW = { x0: -2.2, x1: 11.2, y0: -3, y1: 21.4 };

// ---------- 시점 (카메라) ----------
//  top  = 위에서 내려다보는 탑뷰. 12/24 사용자: 캐릭터 대신 초창기처럼 원(옷 색 + 등번호)으로, 경기장 그림도 없이 단색 코트 (색은 다른 시점과 같게). 주심·감독도 원.
//         가로 화면에서는 코트를 눕혀요 (중계 시점처럼 우리 팀이 왼쪽). 공 높이는 화면 위쪽으로 VZ 만큼 올려서 보여요
//  VZ = 높이 방향 크기 (선수·공 높이·네트가 같이 커져서 서로 맞아요). 12/19 사용자 결정: 처음 크기(1.5배 키우기 전)로
//  tilt = 비스듬한 시점 (훕랜드처럼 아래쪽 팀 뒤 높은 곳에서 비스듬히 내려다봄). 먼 쪽 코트가 조금 작아 보여요
//         선수(도트 그림)는 카메라 쪽을 향해 세워서 붙여요
//  DIST·HEIGHT = 카메라가 아래쪽 엔드라인 뒤 몇 m, 높이 몇 m 에 있는지 (코트 가운데를 봐요)
const CAMS = {
  top: { label: '탑뷰', VZ: 0.45 },
  tilt: { label: '비스듬히', VZ: 1.0, DIST: 10, HEIGHT: 30 }, // 12/19 사용자: 3등신은 머리가 커서 더 커 보여 조금 줄였어요 (1.2 → 1.0)
  // 12/21 사용자: TV 중계 화면처럼 가로로. 카메라가 x=9 쪽 사이드라인 바깥 DIST m, 높이 HEIGHT m 에서 코트 가운데를 봐요.
  //  네트가 화면 가운데에 세로로 서고, 우리 팀(y 9~18)이 화면 왼쪽이에요.
  //  왼쪽 팀이 오른쪽을 볼 때 그 팀의 오른쪽(1번 자리)이 카메라에 가까운 게 실제와 맞아요 (12/23 사용자: 전에는 x=0 쪽에서 봐서 앞뒤가 거울처럼 뒤집혀 있었어요)
  //  slide = 카메라가 고개를 돌리지(yaw) 않고 레일을 타듯 좌우로 pan m 미끄러져요. 그래서 사이드라인이 늘 수평이에요 (12/23 입체 도트, 12/24 중계도: 사용자)
  //  DIST·HEIGHT·yaw·pan 은 js/view/tvcam.js 가 매 프레임 바꿔요
  tv: { label: '중계', VZ: 1.0, DIST: 8, HEIGHT: 8, yaw: 0, pan: 0, slide: true, side: true },
  // 12/23 옥토패스식 2.5D 시험판 (js/view/hd2d.js, Three.js): 진짜 입체 경기장에 도트 선수를 세워요. 구도는 중계 시점과 같아요
  hd: { label: '입체 도트', VZ: 1.12, DIST: 8, HEIGHT: 8, yaw: 0, pan: 0, slide: true, side: true, real: true },
};
const CAM_IDS = Object.keys(CAMS);

// 입체 도트 시점에서 바닥에 붙일 그림판 (코트 좌표 m, PPM = 1m 에 몇 칸)
const FLOOR_PASS = { x0: -5, y0: -6, x1: 14, y1: 24, PPM: 36, pen: new FloorPen() };
let floorPass = null; // 그림판에 그리는 중이면 원래 ctx·scale 을 담아 둬요 (floorBegin)

// 화면에 무엇을 보여줄지 (계산에는 영향 없음)
const display = {
  showRecv: load('vb_showrecv_v1', true), // 리시브 원들을 화면에 보여줄지 (전체 켜기/끄기)
  // 범위별로 보여줄지: 서브 전 예측, 낙하 예상, 리시브 범위, 다이빙 범위, 수비 인지 범위, 서로 미룰 수 있는 띠, 토스 공격 자리, 공격 목표, 공격 범위, 말풍선
  layers: { pre: true, post: true, rng: true, dive: true, aware: true, mc: true, toss: true, atk: true, reach: true, talk: true, ...load('vb_layers_v1', {}) },
  // 코트 체인지(2세트 뒤, 5세트 동전 던지기와 8점)를 화면에 보여줄지. 중계 시점은 실제 중계처럼 처음부터 켜져 있고,
  //  다른 시점은 우리 팀이 늘 아래에 있도록 처음엔 꺼져 있어요
  tvFlip: load('vb_tvflip_v1', true),
  flip: load('vb_flip_v1', false),
  tvZoom: load('vb_tvzoom_v1', true), // 중계 시점에서 실제 중계처럼 줌인 (js/view/tvcam.js)
  shadow: 'gym', // 그림자 방식: 'gym' 실제 체육관처럼 여러 방향으로 옅게 (12/23 사용자가 비교 사진을 보고 고름) | 'one' 한 방향으로 또렷하게
  light: load('vb_light_v1', true), // 입체 도트 시점의 조명과 그림자 (js/view/hd2d.js)
  blur: load('vb_blur_v1', true),   // 입체 도트 시점의 앞뒤 흐림
  bloom: load('vb_bloom_v1', true), // 입체 도트 시점의 빛 번짐
  slowmo: load('vb_slowmo_v1', true), // 입체 도트 시점의 퍼펙트 스파이크 슬로모션·확대 (js/view/drama.js)
  streak: load('vb_streak_v1', true), // 입체 도트 시점의 공 빛줄기
  crowd: load('vb_crowd_v1', true), // 관중 (js/view/people.js)
  bench: load('vb_bench_v1', true), // 감독 · 코치 · 후보 선수 (js/view/bench.js)
  arena: load('vb_arena_v1', true), // 도트 경기장 배경 (js/view/arena.js). 끄면 단색 코트
  paint: load('vb_paint_v1', false), // 홈 경기장을 도트 대신 예쁜 그림으로 (js/view/homes.js)
  ads: load('vb_ads_v1', false), // 바닥 광고 (중계 · 입체 도트). 12/26 사용자: 기능만 넣고 처음에는 꺼 두기
  cam: CAMS[load('vb_cam_v1', 'top')] ? load('vb_cam_v1', 'top') : 'top', // 시점
};
const tiltOn = () => !floorPass && display.cam !== 'top';     // 원근(멀리 있는 게 작게) 시점인지: 탑뷰만 아니에요
const topSide = () => !floorPass && display.cam === 'top' && landMode; // 가로 화면 탑뷰: 코트를 눕혀서 네트가 세로로
const real3d = () => !!CAMS[display.cam].real;      // 높이도 진짜 입체로 계산하는지 (입체 도트)
// 그래픽카드로 그리는 시점 (입체 도트): 준비됐으면 그 시점을 그리는 것, 아니면 null
const GL_VIEWS = {
  hd: { src: 'js/view/hd2d.js', get: () => (typeof hd2d !== 'undefined' ? hd2d : null) },
};
function glView(id = display.cam) {
  const v = GL_VIEWS[id] && GL_VIEWS[id].get();
  return v && v.ready ? v : null;
}
// 중계 시점은 선수를 2D 로 그리지만, 홈 경기장 그림은 입체 도트의 그래픽카드 캔버스를 뒤에 깔아서 보여줘요 (안 되는 기기에서는 js/view/arena.js 도트 경기장)
const glBack = () => (display.cam === 'tv' && display.arena ? glView('hd') : null);
const glFor = (id) => (id === 'tv' ? 'hd' : id); // 그 시점에 필요한 입체 파일
const arenaOn = () => display.arena && tiltOn() && !real3d(); // 도트 경기장을 그릴지 (탑뷰는 단색 코트, 입체 도트는 따로 그려요)
// 시점 바꾸기 (코트 오른쪽 위 🎥 버튼, 키보드 V)
//  가로 화면(폰 가로 · PC, js/view/layout.js)과 세로 화면은 시점을 따로 기억해요 (가로는 처음에 중계 시점)
let landMode = false;
let portMode = false; // 세로 화면 경기: 코트가 화면을 꽉 채워요 (js/view/layout.js)
// 세로 화면에서 코트를 놓는 자리 (픽셀): 위 점수판, 아래 중계 글과 버튼, 양옆 버튼 줄을 비워요
const PORT = { TOP: 84, BOTTOM: 185, SIDE: 40, TV: 0.66 }; // TV = 옆에서 보는 시점은 화면 위쪽 이만큼 안에 코트를 놓아요
function setCam(id) {
  if (!CAMS[id]) return;
  display.cam = id;
  save(landMode ? 'vb_cam_land_v1' : 'vb_cam_v1', id);
  swapViewChanged();
  loadGl(id);
  resize();
}
// 입체 파일(Three.js 약 0.5MB)은 입체 도트나 중계 시점을 처음 고를 때만 불러와요. 준비되기 전에는 비스듬한 그림으로 보여요
const glLoads = {};
function loadScript(src) {
  return glLoads[src] || (glLoads[src] = new Promise((ok, no) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = ok;
    el.onerror = no;
    document.body.appendChild(el);
  }));
}
function loadGl(cam) {
  const id = glFor(cam);
  const v = GL_VIEWS[id];
  if (!v || v.asked) return;
  v.asked = true;
  loadScript('js/lib/three.min.js').then(() => loadScript(v.src)).then(() => {
    if (!v.get().init()) throw new Error('WebGL 을 쓸 수 없어요');
    resize();
  }).catch((e) => {
    console.warn(id + ' 시점을 켜지 못했어요', e);
    v.asked = false;
    delete glLoads['js/lib/three.min.js']; delete glLoads[v.src];
    if (id === 'hd' && display.cam === 'hd') { setCam('tv'); renderCam(); } // 안 되는 기기에서는 중계 시점으로
  });
}
setTimeout(() => loadGl(display.cam), 0);
function nextCam() { setCam(CAM_IDS[(CAM_IDS.indexOf(display.cam) + 1) % CAM_IDS.length]); }

// 지금 시점에서 코트 체인지를 보여주는지
const swapOn = () => (CAMS[display.cam].side ? display.tvFlip : display.flip);
// 코트 체인지 중에 안 보여주는 시점·설정으로 바꾸면 걸어가는 모습은 건너뛰어요
function swapViewChanged() { if (game.phase === 'swap' && !swapOn()) endSwap(); }
// 지금 코트가 바뀌어 있는지 (우리 팀이 위쪽, 중계 시점은 오른쪽). 언제 바꾸는지는 js/core/match.js courtSwapped
//  계산(js/core)은 늘 우리 팀이 아래인 좌표 그대로이고, 화면에 그릴 때만 180° 돌려요
let flipped = false;
const courtFlipped = () => swapOn() && courtSwapped();

const canvas = document.getElementById('court');
let ctx = canvas.getContext('2d');
let scale = 20, dpr = 1; // scale = 1m 가 몇 픽셀인지 (비스듬한 시점은 코트 가운데 기준)
const tilt = { F: 1, ox: 0, oy: 0 }; // 비스듬한 시점: 화면 맞추기 값
const flat = { ox: 0, oy: 0 }; // 탑뷰: 코트 그림이 시작하는 곳 (가로 화면은 캔버스가 화면 전체라 가운데로 옮겨요)

// 원근 시점: 한 점(m, 돌린 뒤, hw = 높이 m) → 카메라 기준 (u, v, 거리)
//  카메라는 (4.5, 18 + DIST) 위 HEIGHT m 에서 코트 가운데 바닥을 내려다봐요
//  중계(side) 카메라는 (-DIST, 9) 위 HEIGHT m 에서 코트 가운데를 봐요 (앞 = +x, 화면 오른쪽 = 상대 코트 쪽 -y)
function camPitch(C = CAMS[display.cam]) { return Math.atan2(C.HEIGHT, (C.side ? 4.5 : 9) + C.DIST); }
const pitch = { C: null, H: 0, D: 0, c: 1, s: 0 }; // tiltRaw 가 기억해 두는 내려다보는 각도
function tiltRaw(x, y, hw = 0, C = CAMS[display.cam]) {
  if (C !== pitch.C || C.HEIGHT !== pitch.H || C.DIST !== pitch.D) { // 카메라가 움직였을 때만 각도를 다시 계산 (한 화면에 수천 번 불려요)
    const phi = camPitch(C);
    Object.assign(pitch, { C, H: C.HEIGHT, D: C.DIST, c: Math.cos(phi), s: Math.sin(phi) });
  }
  const { c, s } = pitch;
  let rf = C.side ? 9 - x + C.DIST : 18 + C.DIST - y; // 카메라에서 앞으로 떨어진 거리
  let lat = C.side ? 9 - y : x - 4.5; // 화면 오른쪽으로 떨어진 거리
  if (C.pan) lat -= C.pan; // 카메라가 옆으로 미끄러졌으면
  if (C.yaw) { // 카메라를 좌우로 돌렸으면 (중계 줌인)
    const cy = Math.cos(C.yaw), sy = Math.sin(C.yaw);
    [rf, lat] = [rf * cy + lat * sy, lat * cy - rf * sy];
  }
  const rz = hw - C.HEIGHT;
  const d = rf * c - rz * s;
  const up = rf * s + rz * c;
  return { u: lat / d, v: -up / d, d };
}

// 보이는 영역의 네 모서리 + 먼 쪽 선수 머리 높이까지 들어가게 맞춘 화면 범위 (카메라 좌표)
function viewBox(C = CAMS[display.cam]) {
  const VZ = C.VZ;
  const pts = [];
  for (const x of [VIEW.x0, VIEW.x1]) for (const y of [VIEW.y0 + 0.6, VIEW.y1]) {
    const r = tiltRaw(x, y, 0, C);
    pts.push([r.u, r.v]);
    if (y < 9 || C.side) {
      if (C.real) { const q = tiltRaw(x, y, 2.8 * VZ, C); pts.push([q.u, q.v]); }
      else pts.push([r.u, r.v - (2.8 * VZ) / r.d]);
    }
  }
  return {
    u0: Math.min(...pts.map((q) => q[0])), u1: Math.max(...pts.map((q) => q[0])),
    v0: Math.min(...pts.map((q) => q[1])), v1: Math.max(...pts.map((q) => q[1])),
  };
}
// 옆에서 보는 시점에서 코트 전체를 볼 때 카메라 자리. 입체 도트는 멀리서 당겨 찍어요 (가까우면 높은 물건이 바깥으로 기울어 보여서)
const TV_WIDE = { tv: { DIST: 8, HEIGHT: 8 }, hd: { DIST: 20, HEIGHT: 10 } };
function fitSideHeight(C, aspect) {
  const { HEIGHT, DIST } = TV_WIDE[display.cam], top = HEIGHT + (DIST > 10 ? 10 : 6);
  for (let H = HEIGHT; H < top; H += 0.5) {
    const b = viewBox({ ...C, HEIGHT: H });
    if ((b.u1 - b.u0) / (b.v1 - b.v0) <= aspect) return H;
  }
  return top;
}

// ---------- 화면 크기 맞추기 ----------
function resize() {
  if (typeof applyLayout === 'function') applyLayout(); // 가로 화면 배치인지 먼저 정해요 (js/view/layout.js)
  // 중계 시점은 가로로 길어서, 코트 칸만 화면 너비까지 넓혀요 (style.css body.tvcam #stage)
  document.body.classList.toggle('tvcam', !!(tiltOn() && CAMS[display.cam].side));
  const stage = document.getElementById('stage');
  const w = stage.clientWidth, h = stage.clientHeight;
  dpr = window.devicePixelRatio || 1;
  let cw, ch;
  if (!tiltOn()) {
    let vw = VIEW.x1 - VIEW.x0, vh = VIEW.y1 - VIEW.y0;
    if (topSide()) [vw, vh] = [vh, vw];
    scale = Math.min(w / vw, h / vh);
    cw = vw * scale; ch = vh * scale;
    flat.ox = flat.oy = 0;
    if (landMode) { flat.ox = (w - cw) / 2; flat.oy = (h - ch) / 2; cw = w; ch = h; }
    if (portMode) {
      const room = h - PORT.TOP - PORT.BOTTOM;
      scale = Math.min((w - PORT.SIDE * 2) / 9, room / 18);
      flat.ox = w / 2 - (4.5 - VIEW.x0) * scale;
      flat.oy = PORT.TOP + room / 2 - (9 - VIEW.y0) * scale;
      cw = w; ch = h;
    }
  } else {
    // 중계 시점: 화면 비율에 맞춰 카메라 높이를 8~14m 사이에서 골라요
    //  (화면이 덜 길쭉할수록 높이 올려서 코트가 위아래로 더 보이게)
    const C = CAMS[display.cam];
    if (C.side) {
      C.DIST = TV_WIDE[display.cam].DIST; C.yaw = 0; C.pan = 0;
      C.HEIGHT = fitSideHeight(C, w / h);
    }
    const { u0, u1, v0, v1 } = viewBox();
    const top = portMode && !C.side ? PORT.TOP - 20 : 0;
    const room = !portMode ? h : C.side ? h * PORT.TV : h - top - PORT.BOTTOM + 40;
    tilt.F = Math.min(w / (u1 - u0), room / (v1 - v0));
    tilt.ox = -u0 * tilt.F; tilt.oy = -v0 * tilt.F;
    cw = (u1 - u0) * tilt.F; ch = (v1 - v0) * tilt.F;
    // 가로 화면 배치와 중계 시점에서는 캔버스를 코트 칸 전체 크기로 두고 코트를 가운데에 (남는 곳도 바닥색으로 채워져요)
    if (((landMode || portMode) && !real3d()) || C.side) {
      tilt.ox += (w - cw) / 2; tilt.oy += top + (room - ch) / 2;
      cw = w; ch = h;
    }
    scale = tilt.F / tiltRaw(4.5, 9).d;
    if (C.side) tvCamFit(); // 실제 중계처럼 줌인: 여기서 맞춘 코트 전체 화면을 기억해 둬요 (js/view/tvcam.js)
  }
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  for (const id in GL_VIEWS) { const v = glView(id); if (v) v.resize(cw, ch, dpr, id === display.cam || (id === 'hd' && !!glBack())); }
}

// 미터 → 화면 픽셀. h = 바닥에서의 높이(m). 코트가 바뀌어 있으면 코트 가운데를 기준으로 180° 돌려요
//  돌려주는 값: { X, Y, k } k = 그 자리에서 1m 가 몇 픽셀인지
function P(x, y, h = 0) {
  if (flipped) { x = 9 - x; y = 18 - y; }
  if (floorPass) return { X: (x - FLOOR_PASS.x0) * scale, Y: (y - FLOOR_PASS.y0) * scale, k: scale };
  if (!tiltOn()) {
    const [a, b] = topSide() ? [VIEW.y1 - y, x - VIEW.x0] : [x - VIEW.x0, y - VIEW.y0];
    return { X: flat.ox + a * scale, Y: flat.oy + (b - h * CAMS.top.VZ) * scale, k: scale };
  }
  if (real3d()) {
    // 입체 도트: 높이도 카메라로 진짜 투영해요 (위로 갈수록 멀어 보이는 것까지)
    const r = tiltRaw(x, y, h * CAMS[display.cam].VZ), g = h ? tiltRaw(x, y) : r;
    return { X: tilt.ox + r.u * tilt.F, Y: tilt.oy + r.v * tilt.F, k: tilt.F / g.d };
  }
  const r = tiltRaw(x, y), k = tilt.F / r.d;
  return { X: tilt.ox + r.u * tilt.F, Y: tilt.oy + r.v * tilt.F - h * k * CAMS[display.cam].VZ, k };
}
// 높이 1m 가 화면에서 몇 픽셀인지 (선수 키·점프)
const vzAt = (pt) => pt.k * CAMS[display.cam].VZ;
// 미터로 정한 네모 (x, y 에서 w, h 만큼) 칠하기·테두리 (돌려도 맞게)
function rectM(x, y, w, h, stroke = false, pad = 0) {
  if (!tiltOn()) {
    const a = P(x, y), b = P(x + w, y + h);
    const args = [Math.min(a.X, b.X), Math.min(a.Y, b.Y), Math.abs(b.X - a.X) + pad, Math.abs(b.Y - a.Y) + pad];
    stroke ? ctx.strokeRect(...args) : ctx.fillRect(...args);
    return;
  }
  ctx.beginPath();
  [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b], i) => {
    const q = P(a, b); i ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y);
  });
  ctx.closePath();
  if (stroke) ctx.stroke();
  else { ctx.fill(); if (pad) { ctx.lineWidth = pad; ctx.strokeStyle = ctx.fillStyle; ctx.stroke(); } }
}
// 화면 픽셀 → 미터 (터치한 곳, 바닥 기준)
function toCourt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const X = clientX - rect.left, Y = clientY - rect.top;
  let x, y;
  if (!tiltOn()) {
    const a = (X - flat.ox) / scale, b = (Y - flat.oy) / scale;
    [x, y] = topSide() ? [b + VIEW.x0, VIEW.y1 - a] : [a + VIEW.x0, b + VIEW.y0];
  }
  else {
    const C = CAMS[display.cam];
    const phi = camPitch(C);
    const c = Math.cos(phi), s = Math.sin(phi);
    const u = (X - tilt.ox) / tilt.F, v = (Y - tilt.oy) / tilt.F;
    const rf = (C.HEIGHT * (c - v * s)) / (s + v * c);
    const d = rf * c + C.HEIGHT * s;
    if (C.side) {
      const cy = Math.cos(C.yaw), sy = Math.sin(C.yaw), lat = u * d + (C.pan || 0);
      x = 9 + C.DIST - (rf * cy - lat * sy);
      y = 9 - (rf * sy + lat * cy);
    }
    else { x = 4.5 + u * d; y = 18 + C.DIST - rf; }
  }
  return flipped ? { x: 9 - x, y: 18 - y } : { x, y };
}

// ---------- 바닥 그림판 (입체 도트 시점) ----------
//  바닥에 붙는 원·선·그림자를 위에서 본 그림으로 적은 다음, js/view/hd2d.js 가 입체 바닥에 붙여요.
//  그동안은 ctx·scale·P() 가 이 그림판 기준이 돼서, 그리는 함수(circle·line·rectM …)를 그대로 써요. 글자는 모아 뒀다가 화면에 써요
function floorBegin() {
  const F = FLOOR_PASS;
  floorPass = { ctx, scale, labels: [] };
  ctx = F.pen; // 캔버스 대신 바닥 펜: 그림이 아니라 점의 자리와 색만 적어요 (js/view/floorpen.js)
  ctx.clear();
  scale = F.PPM;
}
function floorEnd() {
  const { labels } = floorPass;
  ({ ctx, scale } = floorPass);
  floorPass = null;
  for (const [text, x, y, color, h, alpha] of labels) { ctx.globalAlpha = alpha; label(text, x, y, color, h); }
  ctx.globalAlpha = 1;
}
