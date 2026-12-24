// =====================================================================
//  그리기 파일 (2D 캔버스 · 시점: 탑뷰(원) / 비스듬히 · 중계 · 입체 도트(도트 선수))
//  - 게임 상태(js/core/)를 "읽기만" 해서 코트·선수·공·원들을 그려요. 상태를 바꾸지 않아요.
//  - 선수·공 위치 계산은 js/core/scene.js 에 있어요. 여기는 "어떻게 보이게 할지"만.
//  - 그래픽을 도트 그림 / 2.5D / 다른 엔진으로 바꿀 때는 이 파일을 새로 만들면 돼요.
// =====================================================================

// 결과 기호별 색 (우리 서버 입장: 노랑 = 아주 좋음, 빨강 = 아쉬움)
const GRADE_COLOR = {
  '=': '#ffd23f', '/': '#7be07b', '-': '#b6e3a8', '!': '#cfd6e0',
  '+': '#ff9f5a', '#': '#ff5d5d', 'E': '#a58bff',
};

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
  // 범위별로 보여줄지: 서브 전 예측, 낙하 예상, 리시브 범위, 다이빙 범위, 수비 인지 범위, 겹친 곳, 토스 공격 자리, 공격 목표
  layers: { pre: true, post: true, rng: true, dive: true, aware: true, mc: true, toss: true, atk: true, ...load('vb_layers_v1', {}) },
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
  cam: CAMS[load('vb_cam_v1', 'top')] ? load('vb_cam_v1', 'top') : 'top', // 시점
};
const tiltOn = () => !floorPass && display.cam !== 'top';     // 원근(멀리 있는 게 작게) 시점인지: 탑뷰만 아니에요
const topSide = () => !floorPass && display.cam === 'top' && landMode; // 가로 화면 탑뷰: 코트를 눕혀서 네트가 세로로
const sideView = () => topSide() || (tiltOn() && !!CAMS[display.cam].side); // 우리 팀 · 상대 팀이 화면 왼쪽 · 오른쪽인 시점인지
const real3d = () => !!CAMS[display.cam].real;      // 높이도 진짜 입체로 계산하는지 (입체 도트)
// 그래픽카드로 그리는 시점 (입체 도트): 준비됐으면 그 시점을 그리는 것, 아니면 null
const GL_VIEWS = {
  hd: { src: 'js/view/hd2d.js', get: () => (typeof hd2d !== 'undefined' ? hd2d : null) },
};
function glView(id = display.cam) {
  const v = GL_VIEWS[id] && GL_VIEWS[id].get();
  return v && v.ready ? v : null;
}
const arenaOn = () => display.arena && tiltOn() && !real3d(); // 도트 경기장을 그릴지 (탑뷰는 단색 코트, 입체 도트는 따로 그려요)
// 시점 바꾸기 (코트 오른쪽 위 🎥 버튼, 키보드 V)
//  가로 화면(폰 가로 · PC, js/view/layout.js)과 세로 화면은 시점을 따로 기억해요 (가로는 처음에 중계 시점)
let landMode = false;
function setCam(id) {
  if (!CAMS[id]) return;
  display.cam = id;
  save(landMode ? 'vb_cam_land_v1' : 'vb_cam_v1', id);
  swapViewChanged();
  loadGl(id);
  resize();
}
// 입체 파일(Three.js 약 0.5MB)은 입체 도트 시점을 처음 고를 때만 불러와요. 준비되기 전에는 비스듬한 그림으로 보여요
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
function loadGl(id) {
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
function tiltRaw(x, y, hw = 0, C = CAMS[display.cam]) {
  const phi = camPitch(C);
  const c = Math.cos(phi), s = Math.sin(phi);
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
  } else {
    // 중계 시점: 화면 비율에 맞춰 카메라 높이를 8~14m 사이에서 골라요
    //  (화면이 덜 길쭉할수록 높이 올려서 코트가 위아래로 더 보이게)
    const C = CAMS[display.cam];
    if (C.side) {
      C.DIST = TV_WIDE[display.cam].DIST; C.yaw = 0; C.pan = 0;
      C.HEIGHT = fitSideHeight(C, w / h);
    }
    const { u0, u1, v0, v1 } = viewBox();
    tilt.F = Math.min(w / (u1 - u0), h / (v1 - v0));
    tilt.ox = -u0 * tilt.F; tilt.oy = -v0 * tilt.F;
    cw = (u1 - u0) * tilt.F; ch = (v1 - v0) * tilt.F;
    // 가로 화면 배치와 중계 시점에서는 캔버스를 코트 칸 전체 크기로 두고 코트를 가운데에 (남는 곳도 바닥색으로 채워져요)
    if ((landMode && !real3d()) || C.side) {
      tilt.ox += (w - cw) / 2; tilt.oy += (h - ch) / 2;
      cw = w; ch = h;
    }
    scale = tilt.F / tiltRaw(4.5, 9).d;
    if (C.side) tvCamFit(); // 실제 중계처럼 줌인: 여기서 맞춘 코트 전체 화면을 기억해 둬요 (js/view/tvcam.js)
  }
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  for (const id in GL_VIEWS) { const v = glView(id); if (v) v.resize(cw, ch, dpr, id === display.cam); }
  // 코트 위 지시 창이 네트에 맞춰 붙도록 네트 높이(%)를 알려줘요 (style.css .court-ov)
  const wrap = document.getElementById('courtWrap');
  if (wrap) {
    wrap.style.setProperty('--net', ((P(4.5, 9).Y / ch) * 100).toFixed(2) + '%');
    wrap.style.setProperty('--netx', ((P(4.5, 9).X / cw) * 100).toFixed(2) + '%');
    wrap.classList.toggle('side-cam', sideView());
  }
  if (typeof placeOverlays === 'function') placeOverlays();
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

// ---------- 그리기 ----------
// 단색 코트 (탑뷰, 도트 경기장을 껐을 때). 색은 도트 경기장 바닥과 같아요 (js/view/arena.js FLOOR_COLOR)
function drawPlainCourt(W, H) {
  ctx.fillStyle = FLOOR_COLOR.free[1]; // 바깥(프리존)
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = FLOOR_COLOR.back[1];
  rectM(0, 0, 9, 18);
  ctx.fillStyle = FLOOR_COLOR.front[1]; // 어택 라인 안쪽
  rectM(0, 6, 9, 6);

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.08);
  rectM(0, 0, 9, 18, true);
  for (const y of [6, 12]) {
    line(0, y, 9, y); // 어택 라인, 코트 밖은 점선으로 1.75m
    for (let i = 0; i < 5; i++) { const d = 0.2 + i * 0.35; line(-d, y, -d - 0.15, y); line(9 + d, y, 9.15 + d, y); }
  }
  if (tiltOn()) line(0, 9, 9, 9); // 가운데 선 (탑뷰는 네트 띠에 가려요)
}

function draw() {
  dramaClock(); // 퍼펙트 스파이크 슬로모션 (js/view/drama.js)
  // 리그 · 시나리오 메뉴처럼 코트가 숨어 있으면 캔버스 크기가 0이에요. 그릴 게 없으니 건너뛰어요
  if (!canvas.width || !canvas.height) return;
  flipped = courtFlipped();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = canvas.width / dpr, H = canvas.height / dpr;
  tvCamUpdate(W, H); // 중계 시점: 실제 중계처럼 줌인 (js/view/tvcam.js)

  const gl = glView(), hd = !!gl; // 입체 도트: 코트·네트·선수·공은 뒤쪽 캔버스(js/view/hd2d.js)가 그리고, 여기서는 그 위에 원·글자만 그려요
  if (hd) ctx.clearRect(0, 0, W, H);
  else if (arenaOn()) drawArena(W, H); // 도트 바닥 · 광고판 · 관중석 (js/view/arena.js)
  else drawPlainCourt(W, H);

  if (hd) floorBegin(); // 입체 도트: 여기부터 바닥에 붙는 원·선은 바닥 그림판에 그려요

  // 지난 서브 낙하 지점
  const swapping = game.phase === 'swap'; // 코트 체인지: 선수들이 반대쪽으로 걸어가는 중 (원·표시는 숨겨요)
  if (!swapping) for (const h of game.history) {
    ctx.fillStyle = GRADE_COLOR[h.key];
    ctx.globalAlpha = 0.55;
    circle(h.x, h.y, 0.16, true);
  }
  ctx.globalAlpha = 1;

  // 네트 바로 앞: 이 서브로는 떨어뜨릴 수 없는 곳 (감독 모드는 지정을 골랐을 때만)
  if (game.phase === 'aim' && game.profile && (!isCoach() || game.order.how === 'spot')) {
    const g = game.profile.minGap;
    ctx.fillStyle = 'rgba(20,30,50,0.35)';
    rectM(0, RULES.NET_Y - g, 9, g);
  }

  // 목표 원
  if (game.target && game.phase !== 'result' && !inRally()) drawTarget();
  if (game.phase === 'result' && game.target && !inRally()) {
    ctx.globalAlpha = 0.35; drawTarget(); ctx.globalAlpha = 1;
  }

  // 수비 인지 범위 겹친 곳, 궤적 예측 원들 (서브 전 예측 범위, 서브 후 낙하 예상 범위)
  // (랠리 중에는 서브 리시브 때의 원들은 숨겨요)
  const oppServing = game.phase === 'oppServe';
  if (display.showRecv && !inRally() && !oppServing && !swapping) { if (display.layers.mc) drawOverlap(); drawPredictions(); }

  const rt = inRally() ? rallyT() : 0;
  const rangeMark = inRally() ? activeMarks(rt).find((m) => m.type === 'range') : null;

  drawSetterRun(oppServing);

  // 선수 목록 (우리 → 상대). 먼저 바닥에 붙는 것(원·그림자·자리 고리)을 다 그리고, 그다음 선수를 먼 쪽부터 세워요
  const people = [];
  game.our.forEach((p, i) => {
    const pos = ourPos(i);
    const active = rangeMark && rangeMark.team === 'our' && rangeMark.idx === i;
    people.push({ team: 'our', i, p, pos, front: isFrontRow(posOf(match.rot.our, i)),
      hi: (!inRally() && !oppServing && !swapping && i === game.serverIdx) || active,
      ranges: display.showRecv && ((rangeMark && rangeMark.team === 'our') || oppServing), active,
      facing: inRally() ? 'our:' + i : null, badge: posOf(match.rot.our, i),
      tags: inRally() ? rallyTags('our:' + i, rt) : [] });
  });
  game.opp.forEach((_, i) => {
    const pos = receiverPos(i);
    const active = inRally() ? !!(rangeMark && rangeMark.team === 'opp' && rangeMark.idx === i)
      : oppServing ? i === match.rot.opp[0]
      : !!(game.shot && game.shot.rec && game.shot.rec.receiverIndex === i);
    const tags = [];
    if (game.panic[i]) tags.push('😵 당황');
    if (inRally()) tags.push(...rallyTags('opp:' + i, rt));
    else { const st = receiverStatus(i); if (st) tags.push(st); }
    people.push({ team: 'opp', i, p: game.opp[i], pos, front: isFrontRow(posOf(match.rot.opp, i)), hi: active,
      ranges: display.showRecv && !oppServing && !swapping && (!inRally() || (rangeMark && rangeMark.team === 'opp')), active,
      facing: inRally() ? 'opp:' + i : swapping ? null : i, badge: posOf(match.rot.opp, i), tags });
  });

  for (const e of people) { // 교체로 들어오는 선수: 구석에서 자기 자리까지 (js/view/bench.js)
    const w = subWalkOf(e.team, e.i);
    if (w) Object.assign(e, walkIn(w, e.pos));
  }
  for (const e of people) { // 스파이크: 손이 공에 오게 선수를 살짝 뒤로 (js/view/touch.js)
    const step = touchStep(e.team, e.i);
    if (step) e.pos = { ...e.pos, x: e.pos.x + step.x, y: e.pos.y + step.y };
  }
  // 선수마다 지금 동작 (도트 그림과 입체 도트가 같이 써요)
  for (const e of people) Object.assign(e, actorState(e));

  // 바닥: 리시브 원, 그림자, 전위/후위 고리, 서버·공 다루는 선수 노란 고리, 보는 방향
  for (const e of people) {
    if (e.ranges) drawRanges(e.pos, e.p, e.active);
    if (tiltOn() || hd) drawFloorMarks(e, hd && display.light); // 입체 도트에서 조명을 켜면 선수 모양 그림자가 따로 있어요. 탑뷰는 원에 다 있어요
    if (e.facing != null) drawFacing(e.pos, e.facing);
  }
  const mainBalls = hd ? ballView().balls.filter((b) => b.alpha === 1) : [];
  if (hd) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    if (!display.light) for (const b of mainBalls) circle(b.x, b.y, 0.16, true); // 공 그림자
    floorEnd();
  }
  spriteBoxes = [];
  if (hd) {
    // 입체 도트: 선수·네트·공은 뒤쪽 캔버스에
    gl.render([...people, ...benchPlayers()], mainBalls, flipped);
    for (const e of people) spriteBoxes.push(box3d(e));
  } else if (!tiltOn()) { // 탑뷰: 네트는 바닥에 그린 띠, 선수는 원
    drawNet();
    drawTopStaff();
    for (const e of [...benchPlayers(), ...people]) drawTopPlayer(e); // benchPlayers = 교체되어 걸어 나가는 선수
  } else {
    // 선수 세우기: 화면에서 먼 쪽(위)부터. 비스듬한 시점은 네트도 같이 순서대로
    const order = people.map((e) => ({ e, Y: P(e.pos.x, e.pos.y).Y }));
    if (CAMS[display.cam].side) {
      // 중계 시점: 네트가 앞뒤로 길게 서 있어서, 1m 씩 잘라 선수들 사이 깊이 순서대로 그려요
      const xs = flipped ? [9.9, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -0.9] : [-0.9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9.9];
      for (let k = 0; k + 1 < xs.length; k++) {
        const a = Math.min(xs[k], xs[k + 1]), b = Math.max(xs[k], xs[k + 1]);
        order.push({ net: [a, b], Y: P((a + b) / 2, RULES.NET_Y).Y - 0.01 });
      }
    } else order.push({ net: true, Y: P(4.5, RULES.NET_Y).Y });
    if (arenaOn()) for (const o of arenaProps()) order.push({ prop: o, Y: arenaP(o.x, o.y, 0).Y }); // 심판대 · 벤치 · 카메라
    for (const e of benchPlayers()) order.push({ e, Y: P(e.pos.x, e.pos.y).Y }); // 후보 선수 (js/view/bench.js)
    // 앉은 코치: 뒤에서 보면 의자 등받이에 가리고, 옆에서 보면 의자보다 앞
    for (const o of benchStaff()) order.push({ staff: o, Y: arenaP(o.x, o.y, 0).Y + (o.how === 'seat' ? (CAMS[display.cam].side ? -0.5 : 0.5) : 0) });
    order.sort((a, b) => a.Y - b.Y);
    for (const o of order) {
      if (o.prop) { drawProp(o.prop); if (o.prop.art === 'refStand') drawReferee(); } // 주심은 심판대 위에 (js/view/people.js)
      else if (o.net) drawNet(o.net === true ? null : o.net);
      else if (o.staff) drawBenchStaff(o.staff);
      else if (o.e.bench) { benchShade(P(o.e.pos.x, o.e.pos.y)); drawSpritePlayer(o.e); }
      else { drawSpritePlayer(o.e); drawName(o.e.pos, o.e.p); } // 이름은 그 선수 바로 다음에: 앞(아래)에 선 선수가 뒤 선수 이름을 덮어요
    }
  }

  // 글자: 체력 막대, 자리 번호, 상태 글자 (선수 그림에 안 가리게 맨 위에). 이름은 위에서 선수와 같이 그렸어요
  for (const e of people) {
    if (!inRally() && !swapping) drawStamina(e.pos, e.p);
    if (!inRally() && !swapping) drawPosBadge(e.pos, e.badge, e.p);
    drawTags(e.pos, e.tags, e.p);
  }
  if (inRally()) drawRallyMarks(rt);

  // 공 (입체 도트에서는 지나온 길과 낙하 지점만)
  drawBall(hd);
  drawHoverRing(); // 마우스를 올린 선수 (js/view/hover.js)

  if (swapping) drawSwapBanner(W);
  drawAnnounce(); // 선수 자율: 고른 서브 글자
  drawOppAnnounce(); // 상대 서브: 누가 무슨 서브
  if (game.autoPlay && game.autoPlay.fast) drawFastCover(W, H); // 결과만 보기: 코트를 가리고 점수만
  if (clock.paused && !replay.on) drawPaused(W, H); // 랠리 다시 보기에서는 멈춘 장면이 잘 보이게 안 가려요
}

// 코트 체인지 자막: 코트 한가운데 (선수들은 코트 밖으로 돌아가서 안 가려요)
function drawSwapBanner(W) {
  const u = Math.max(14, Math.min(26, W / 36));
  const sub = match.midSwap ? `${match.setNo}세트 ${match.score.our} : ${match.score.opp}` : `${match.setNo - 1}세트 끝 → ${match.setNo}세트`;
  const c = P(4.5, 9), bw = u * 11, bh = u * 3, bx = c.X - bw / 2, by = c.Y - bh / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.88)';
  roundRect(bx, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `800 ${Math.round(u)}px sans-serif`;
  ctx.fillText('🔄 코트 체인지', c.X, by + bh * 0.35);
  ctx.fillStyle = '#eef3fa';
  ctx.font = `${Math.round(u * 0.62)}px sans-serif`;
  ctx.fillText(sub, c.X, by + bh * 0.74);
}

// 일시정지: 코트를 살짝 어둡게 하고 가운데 글자
function drawPaused(W, H) {
  ctx.fillStyle = 'rgba(10,16,28,0.35)';
  ctx.fillRect(0, 0, W, H);
  boxLabel('⏸ 일시정지 · ▶ 를 누르면 계속', 4.5, 9, '#fff'); // 코트 가운데 (미터)
}

// 결과만 보기로 넘기는 중: 코트를 어둡게 가리고 지금 점수
function drawFastCover(W, H) {
  ctx.fillStyle = 'rgba(10,16,28,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('결과만 보기로 진행 중…', W / 2, H / 2 - 40);
  ctx.font = '700 30px sans-serif';
  ctx.fillText(`${match.setNo}세트  ${match.score.our} : ${match.score.opp}`, W / 2, H / 2 + 4);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#b8c6da';
  ctx.fillText(`세트 ${TEAM_NAME.our} ${match.sets.our} : ${match.sets.opp} ${TEAM_NAME.opp}`, W / 2, H / 2 + 42);
}

// 굵은 글자. 크기를 정수로 맞춰요: 카메라가 움직이는 동안(서브 직후) 크기가 매번 달라지면 글자를 새로 만드느라 느려요
const fontOf = (min, px) => `700 ${Math.max(min, Math.round(px))}px sans-serif`;
// 로테이션 자리 번호 (1~6) 작은 동그라미: 서브 전에만 보여요
function drawPosBadge(pos, n, p) {
  let c = P(pos.x - 0.42, pos.y, heightM(p) * 0.98);
  if (!tiltOn()) { c = P(pos.x, pos.y); c.X -= c.k * 0.42; c.Y -= c.k * 0.42; } // 탑뷰: 원의 왼쪽 위
  const R = Math.max(6, 0.21 * c.k);
  ctx.fillStyle = 'rgba(10,18,32,0.85)';
  ctx.beginPath(); ctx.arc(c.X, c.Y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = n === 1 ? '#ffd23f' : 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = n === 1 ? '#ffd23f' : '#ffffff';
  ctx.font = fontOf(8, c.k * 0.28);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(n, c.X, c.Y + 0.5);
}

// ---------- 랠리 그리기 (js/core/rally.js 의 타임라인) ----------
const TAG_BLOCK_H = 3.45; // m
function drawTags(p, tags, player) {
  if (!tags.length) return;
  const block = tags.some((s) => s.includes('🙌')); // 블록 글자는 뻗은 손 위로: 손에 맞는 공을 가리지 않게
  const c = P(p.x, p.y, !tiltOn() ? 1.65 : block ? TAG_BLOCK_H : heightM(player) + 0.55); // 탑뷰는 원 바로 위
  ctx.fillStyle = '#ffd23f';
  ctx.font = fontOf(9, c.k * 0.36);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tags.join(' '), c.X, c.Y);
}
// 글자 + 어두운 배경
function boxLabel(text, x, y, color, h = 0) {
  const c = P(x, y, h);
  ctx.font = fontOf(9, scale * 0.34);
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(10,18,32,0.75)';
  roundRect(c.X - w / 2, c.Y - scale * 0.25, w, scale * 0.5, 6); ctx.fill();
  label(text, x, y, color, h);
}
function drawRallyMarks(t) {
  const tl = game.shot.tl;
  for (const m of activeMarks(t)) {
    if (m.layer && !display.layers[m.layer]) continue;
    if (m.type === 'spot') {
      ctx.strokeStyle = m.on ? '#ffd23f' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = m.on ? 2.5 : 1.5;
      dashed(true); circle(m.x, m.y, 0.5, false); dashed(false);
      const up = m.y < RULES.NET_Y ? -0.85 : 0.85;
      boxLabel(m.label + ' 자리', m.x, m.y + up, m.on ? '#ffd23f' : 'rgba(255,255,255,0.8)');
    } else if (m.type === 'circle') {
      ctx.strokeStyle = m.color; ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(255,107,74,0.15)';
      circle(m.x, m.y, m.r, true); circle(m.x, m.y, m.r, false);
    } else if (m.type === 'line') {
      ctx.strokeStyle = m.color; ctx.lineWidth = 2;
      if (m.dash) dashed(true);
      line(m.x1, m.y1, m.x2, m.y2);
      dashed(false);
    } else if (m.type === 'x') {
      drawX(m.x, m.y, m.k || 0.25, m.color, 3);
    } else if (m.type === 'text') {
      let { x, y } = m, h = 0;
      // 선수를 따라다니는 글자: 위쪽(dy < 0)이면 머리 위, 아래쪽이면 발밑
      if (m.follow) { const p = tlPos(tl, m.follow, t); x = p.x; y = p.y; if (m.dy < 0) h = tiltOn() ? 2.9 : 2.2; else y += m.dy; }
      if (m.box) boxLabel(m.text, x, y, m.color, h);
      else label(m.text, x, y, m.color, h);
    }
  }
}

// ---------- 리시브 원 그리기 ----------
const PRE_COLOR = '#7fd3ff';   // 서브 전 예측 범위
const POST_COLOR = '#c59bff';  // 서브 후 낙하 예상 범위

function dashed(on) { ctx.setLineDash(on ? [scale * 0.18, scale * 0.14] : []); }

// 세 겹 원: 몸쪽(안) / 리시브 범위(가운데) / 다이빙 범위(바깥, 점선)
function drawRanges(pos, r, active) {
  const rg = RULES.receiveRanges(r);
  const L = display.layers;
  ctx.globalAlpha = active ? 0.9 : 0.4;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  if (L.rng) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    circle(pos.x, pos.y, rg.recv, true);
    circle(pos.x, pos.y, rg.recv, false);
  }
  if (L.dive) {
    dashed(true);
    circle(pos.x, pos.y, rg.dive, false);
    dashed(false);
  }
  // 수비 인지 범위 (가장 바깥, 점점이)
  if (L.aware) {
    ctx.globalAlpha = active ? 0.7 : 0.3;
    ctx.setLineDash([2, scale * 0.2]);
    circle(pos.x, pos.y, rg.aware, false);
    dashed(false);
  }
  ctx.globalAlpha = 1;
}

// 수비 인지 범위가 두 명 이상 겹치는 곳 = 미스커뮤니케이션이 생길 수 있는 곳 (초록)
function drawOverlap() {
  const G = OVERLAP_GRID;
  const cells = overlapCells();
  ctx.fillStyle = 'rgba(70,230,110,0.28)';
  for (const [x, y] of cells) rectM(x - G / 2, y - G / 2, G, G, false, 0.5);
}

// 선수 시야 방향 (공 또는 서버 쪽을 봄)
function drawFacing(pos, key) {
  const look = lookAt(pos, key);
  const dx = look.x - pos.x, dy = look.y - pos.y, d = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  line(pos.x + (dx / d) * 0.42, pos.y + (dy / d) * 0.42, pos.x + (dx / d) * 0.7, pos.y + (dy / d) * 0.7);
}

function drawX(x, y, k, color, width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  const c = P(x, y), K = k * c.k;
  ctx.beginPath(); ctx.moveTo(c.X - K, c.Y - K); ctx.lineTo(c.X + K, c.Y + K);
  ctx.moveTo(c.X + K, c.Y - K); ctx.lineTo(c.X - K, c.Y + K); ctx.stroke();
}

function label(text, x, y, color, h = 0) {
  if (floorPass) { floorPass.labels.push([text, x, y, color, h, ctx.globalAlpha]); return; }
  const c = P(x, y, h);
  ctx.fillStyle = color;
  ctx.font = fontOf(9, scale * 0.32);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.X, c.Y);
}

function drawPredictions() {
  // 토스 중: 받을 것 같은 선수(목표 중심에서 가장 가까운 선수)의 서브 전 예측 범위만
  if (game.phase === 'toss' && game.pres) {
    if (!display.layers.pre) return;
    const near = game.opp.map((r, i) => ({ i, d: game.form.opp.early[i] ? 99 : dist(r, game.target) })).sort((a, b) => a.d - b.d)[0].i;
    game.pres.forEach((pr, i) => {
      if (i !== near) return;
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = PRE_COLOR; ctx.lineWidth = 1.5;
      dashed(true); circle(pr.x, pr.y, pr.r, false); dashed(false);
      drawX(pr.x, pr.y, 0.12, PRE_COLOR, 1.5);
      label(game.opp[i].num, pr.x + 0.3, pr.y - 0.3, PRE_COLOR);
      ctx.globalAlpha = 1;
    });
    return;
  }
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  if (!plan) return;
  const pre = plan.pre;

  // 서브 친 뒤: 받는 선수의 서브 전 예측 범위
  if (pre && display.layers.pre) {
    ctx.strokeStyle = PRE_COLOR; ctx.lineWidth = 2;
    dashed(true); circle(pre.x, pre.y, pre.r, false); dashed(false);
    drawX(pre.x, pre.y, 0.15, PRE_COLOR);
    label('서브 전 예측', pre.x, pre.y + pre.r + 0.3, PRE_COLOR);

    // 역동작 판정선: 리시버 → 서브 전 예측 중심, 좌우 45°
    const st = plan.start;
    const a = Math.atan2(pre.y - st.y, pre.x - st.x);
    const L = 3.2;
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = plan.wrongFoot ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = 1.2;
    dashed(true);
    for (const s of [-1, 1]) {
      const b = a + s * RULES.WRONG_FOOT_ANGLE * Math.PI / 180;
      line(st.x, st.y, st.x + Math.cos(b) * L, st.y + Math.sin(b) * L);
    }
    dashed(false);
    ctx.globalAlpha = 1;
  }

  // 서브 후 낙하 예상 범위: 공이 떨어질 때가 가까울수록 작아짐
  if (!display.layers.post) return;
  const p = flightProgress();
  const c = RULES.predAt(plan.post, p);
  ctx.fillStyle = 'rgba(197,155,255,0.15)';
  circle(c.x, c.y, c.r, true);
  ctx.strokeStyle = POST_COLOR; ctx.lineWidth = 2;
  circle(c.x, c.y, c.r, false);
  drawX(c.x, c.y, 0.15, POST_COLOR);
  // 최초 낙하 예상 중심 (역동작 판정에 쓰인 점)
  ctx.fillStyle = POST_COLOR;
  circle(plan.post.c0.x, plan.post.c0.y, 0.09, true);
  if (game.phase !== 'flight') label(plan.thinksIn ? '낙하 예측 (인)' : '낙하 예측 (아웃)', c.x, c.y + c.r + 0.3, POST_COLOR);
}

// 서브 전: 리시브하는 팀의 세터가 서브 동작이 시작되면 뛰어갈 길 (점선 화살표, js/core/formation.js)
function drawSetterRun(oppServing) {
  if (inRally() || !game.form) return;
  const ours = oppServing;
  if (!ours && !['aim', 'announce', 'toss'].includes(game.phase)) return;
  const f = game.form[ours ? 'our' : 'opp'];
  if (!f || f.runner == null) return;
  const from = ours ? ourPos(f.runner) : receiverPos(f.runner);
  const to = flip(ours ? 'our' : 'opp', RALLY_RULES.SETTER_SPOT);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([scale * 0.15, scale * 0.12]);
  line(from.x, from.y, to.x, to.y);
  ctx.setLineDash([]);
  circle(to.x, to.y, 0.22, false);
  ctx.fillStyle = 'rgba(255, 210, 63, 0.9)';
  circle(to.x, to.y, 0.07, true);
  ctx.restore();
}

function line(x1, y1, x2, y2) {
  const a = P(x1, y1), b = P(x2, y2);
  ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke();
}
// 바닥에 그린 원 (비스듬한 시점에서는 납작한 타원으로 보여요)
function circle(x, y, r, fill) {
  ctx.beginPath();
  if (!tiltOn()) {
    const c = P(x, y);
    ctx.arc(c.X, c.Y, r * scale, 0, Math.PI * 2);
  } else {
    const n = Math.max(16, Math.min(48, Math.round(r * 24)));
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, q = P(x + Math.cos(a) * r, y + Math.sin(a) * r);
      k ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y);
    }
    ctx.closePath();
  }
  fill ? ctx.fill() : ctx.stroke();
}

function drawNet(part = null) {
  if (tiltOn()) { arenaOn() ? drawArenaNet(part) : drawNetTilt(part); return; }
  const NY = RULES.NET_Y;
  const Y0 = NY - 0.175, Y1 = NY + 0.175; // 탑뷰 네트 띠의 두께 (m)
  ctx.fillStyle = 'rgba(20,20,20,0.35)';
  rectM(-0.5, Y0, 10, Y1 - Y0);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  for (let x = -0.5; x <= 9.5; x += 0.25) line(x, Y0, x, Y1);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.1);
  line(-0.5, Y0, 9.5, Y0);
  ctx.fillStyle = '#ddd';
  for (const px of [-0.9, 9.6]) rectM(px, NY - 0.35, 0.3, 0.7);
}

// 비스듬한 시점의 네트: 바닥에서 세워진 그물 (여자부 네트 높이 2.24m)
//  part = [x0, x1]: 그 구간만 그려요 (중계 시점에서 선수와 깊이 순서를 맞출 때)
function drawNetTilt(part = null) {
  const NY = RULES.NET_Y, TOP = 2.24, BOT = 1.24;
  const [X0, X1] = part || [-0.9, 9.9];
  const L = Math.max(-0.5, X0), R = Math.min(9.5, X1); // 그물 부분
  const seg2 = (a, b) => { ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke(); };
  // 기둥
  ctx.strokeStyle = '#d9dde3';
  for (const px of [-0.9, 9.9]) {
    if (px < X0 - 1e-6 || px > X1 + 1e-6) continue;
    const g = P(px, NY); ctx.lineWidth = Math.max(2, g.k * 0.12); seg2(g, P(px, NY, 2.55));
  }
  if (R <= L) return;
  // 그물
  const q = [P(L, NY, TOP), P(R, NY, TOP), P(R, NY, BOT), P(L, NY, BOT)];
  ctx.fillStyle = 'rgba(15,18,24,0.3)';
  ctx.beginPath(); q.forEach((c, i) => (i ? ctx.lineTo(c.X, c.Y) : ctx.moveTo(c.X, c.Y))); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let x = -0.5; x <= 9.5 + 1e-6; x += 0.25) if (x >= L - 1e-6 && x <= R + 1e-6) seg2(P(x, NY, BOT), P(x, NY, TOP));
  for (let h = BOT; h <= TOP + 1e-6; h += 0.25) seg2(P(L, NY, h), P(R, NY, h));
  // 위·아래 띠
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, scale * 0.08);
  seg2(P(L, NY, TOP), P(R, NY, TOP));
  ctx.lineWidth = Math.max(1, scale * 0.04);
  seg2(P(L, NY, BOT), P(R, NY, BOT));
  // 안테나 (빨강·흰색 줄무늬, 사이드라인 위)
  ctx.lineWidth = Math.max(2, scale * 0.06);
  for (const ax of [0, 9]) {
    if (ax < X0 - 1e-6 || ax > X1 + 1e-6) continue;
    for (let k = 0; k < 8; k++) {
      ctx.strokeStyle = k % 2 ? '#ffffff' : '#e8413c';
      seg2(P(ax, NY, TOP - 0.2 + k * 0.1), P(ax, NY, TOP - 0.1 + k * 0.1));
    }
  }
}

function drawTarget() {
  const { x, y } = game.target;
  ctx.fillStyle = 'rgba(255,210,63,0.25)';
  circle(x, y, game.radius, true);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  circle(x, y, game.radius, false);
  ctx.fillStyle = '#ffd23f';
  circle(x, y, 0.08, true);

  if (game.phase === 'toss' && !isCoach()) { // 줄어드는 타이밍 링은 선수 모드에서만
    const e = (game.ring - game.radius) / game.radius;
    const ok = Math.abs(e) <= RULES.GOOD_WINDOW;
    ctx.strokeStyle = ok ? '#3ecf7a' : '#ffffff';
    ctx.lineWidth = ok ? 5 : 3;
    circle(x, y, game.ring, false);
  }
}

// 팀 옷 색 (js/core/teams.js teamKits). 리베로는 다른 색 옷 (실제 규칙)
const ROW_EDGE = { front: '#ffffff', back: '#14181f' }; // 원 가장자리: 전위 = 흰색, 후위 = 검은색
const isFrontRow = (posNo) => posNo >= 2 && posNo <= 4; // 2·3·4번 자리가 전위
// 밝은 바탕이면 검은 글자, 어두우면 흰 글자
function inkOn(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170 ? '#14181f' : '#ffffff';
}
let kitMemo = { key: '', kits: null }; // 선수마다 매 화면 불러서, 팀이 그대로면 지난번 것을 써요
function kitOf(team, p) {
  const key = game.teams.our + '|' + game.teams.opp;
  if (kitMemo.key !== key) kitMemo = { key, kits: teamKits(game.teams) };
  const k = kitMemo.kits[team];
  if (isLibero(p)) return { fill: k.libero, text: inkOn(k.libero) };
  return { fill: k.main, text: k.text };
}
// 선수 아래 작은 체력 막대 (절반 아래 노랑, 30% 아래 빨강)
function drawStamina(pos, p) {
  const f = Math.max(0, Math.min(1, p.stamina / staminaMax(p)));
  const c = P(pos.x, pos.y);
  const w = 0.7 * c.k, h = 0.09 * c.k + 1;
  // 이름(drawName) 바로 아래. 화면 기준이라 코트를 뒤집어도 선수 아래쪽이에요
  const left = c.X - w / 2, top = nameTop(c) + Math.max(9, c.k * 0.26) + 2; // 화면에서 왼쪽부터 차요
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = f < SQUAD_RULES.CPU_SUB_LOW ? '#ff5d5d' : f < SQUAD_RULES.LOW ? '#ffd23f' : '#5fd08a';
  ctx.fillRect(left, top, w * f, h);
}
// 선수 키(m)
const heightM = (p) => ((p && p.height) || 180) / 100;

// 선수 발밑 바닥 표시: 그림자, 전위(흰색)/후위(검은색) 고리, 서버·공 다루는 선수 노란 고리
function drawFloorMarks(e, lit = false) {
  const { pos } = e;
  if (!lit) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    circle(pos.x, pos.y, 0.3, true);
  }
  ctx.strokeStyle = e.front ? ROW_EDGE.front : ROW_EDGE.back;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = Math.max(1.5, scale * 0.06);
  circle(pos.x, pos.y, 0.42, false);
  ctx.globalAlpha = 1;
  if (e.hi) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    circle(pos.x, pos.y, 0.55, false);
  }
}

// 탑뷰 사람 한 명의 바탕: 그림자 + 색 원
const TOP_R = 0.42, TOP_STAFF_R = 0.5; // 원 반지름 (m): 선수 / 주심·감독 (글자가 들어가게 조금 커요)
const TOP_REF_X = 10.6; // 주심 자리: 세로 화면에서 안 잘리게 네트 기둥 쪽으로
function topDisc(pos, color, r = TOP_R) {
  const c = P(pos.x, pos.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(c.X + 0.08 * c.k, c.Y + 0.1 * c.k, r * c.k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  circle(pos.x, pos.y, r, true);
  return c;
}
// 탑뷰 주심과 감독: 원 안에 글자. 주심 = 흰 옷에 남색 테두리, 감독 = 남색 정장에 팀 색 테두리 (12/24 사용자)
function drawTopStaff() {
  const r = TOP_STAFF_R;
  const one = (o, name, fill, edge, text) => {
    const pos = arenaToCourt(o.x, o.y), c = topDisc(pos, fill, r), w = 0.08;
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(2, w * scale);
    circle(pos.x, pos.y, r - w / 2, false);
    ctx.fillStyle = text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontOf(9, scale * 0.35);
    ctx.fillText(name, c.X, c.Y + 1);
  };
  one({ x: TOP_REF_X, y: REFEREE.Y }, '주심', REFEREE.WEAR.shirt, REFEREE.WEAR.trim, REFEREE.WEAR.trim);
  const color = crowdTeams();
  for (const o of benchStaff()) if (o.how === 'stand') one(o, '감독', BENCH.SUIT.shirt, color[o.team], '#ffffff');
}

// 탑뷰 선수: 옷 색 원 + 전위/후위 띠 + 등번호, 이름은 원 아래 (도트 그림 전의 초창기 모양. 12/24 사용자: 탑뷰는 원으로)
function drawTopPlayer(e) {
  const { pos, p, kit } = e, r = TOP_R, band = 0.1;
  const c = topDisc(pos, kit.fill);
  // 가장자리 띠: 전위(흰색) / 후위(검은색). 흰 옷에서도 보이게 띠 안쪽·바깥쪽에 얇은 어두운 선
  ctx.strokeStyle = e.front ? ROW_EDGE.front : ROW_EDGE.back;
  ctx.lineWidth = band * scale;
  circle(pos.x, pos.y, r - band / 2, false);
  ctx.strokeStyle = 'rgba(10,14,20,0.55)';
  ctx.lineWidth = 1;
  circle(pos.x, pos.y, r - band, false);
  circle(pos.x, pos.y, r, false);
  if (e.hi) { // 서버 · 지금 공을 다루는 선수
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    circle(pos.x, pos.y, r + 0.1, false);
  }
  ctx.fillStyle = kit.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontOf(10, scale * 0.42);
  ctx.fillText(p.num, c.X, c.Y + 1);
  drawName(pos, p);
}

// 선수가 바라보는 곳 (코트 좌표)
function lookOfPlayer(e, pos) {
  if (game.phase === 'swap') return swapLook(e.team + ':' + e.i, pos);
  if (inRally() || e.team === 'opp') return lookAt(pos, e.facing != null ? e.facing : e.i);
  if (game.phase === 'oppServe') return OPP_SERVE_SPOT;
  return { x: pos.x, y: pos.y - 5 }; // 우리 서브 전후: 네트 쪽
}
// 선수가 화면에서 어느 쪽을 보는지: 'back'(화면 위쪽을 봄 = 등이 보임) 'front' 'left' 'right'
function facingDir(e, pos, look = lookOfPlayer(e, pos)) {
  if (e.touch) return e.touch.dir;
  const a = P(pos.x, pos.y), b = P(look.x, look.y);
  const dx = b.X - a.X, dy = b.Y - a.Y;
  if (Math.abs(dy) >= Math.abs(dx) * 0.7) return dy < 0 ? 'back' : 'front';
  return dx > 0 ? 'right' : 'left';
}

// 움직이는 빠르기: 지난번 그린 위치와 비교 (게임 시계 기준, 멈춰 있으면 그대로). { vx, vy } m/초
const motion = new Map();
function velocityOf(key, pos) {
  const t = now();
  const m = motion.get(key);
  if (!m) { motion.set(key, { x: pos.x, y: pos.y, t, vx: 0, vy: 0 }); return { vx: 0, vy: 0 }; }
  const dt = t - m.t;
  if (dt > 0.03) {
    const k = dt > 0.5 ? 0 : 0.6;
    m.vx = m.vx * (1 - k) + ((pos.x - m.x) / dt) * k;
    m.vy = m.vy * (1 - k) + ((pos.y - m.y) / dt) * k;
    m.x = pos.x; m.y = pos.y; m.t = t;
  }
  return { vx: m.vx, vy: m.vy };
}
// 달리기 / 옆으로 걷기 / 서 있음: 보는 방향과 움직이는 방향이 거의 직각이면 사이드 스텝
function moveKind(v, look, pos) {
  const sp = Math.hypot(v.vx, v.vy);
  if (sp < 0.6) return null;
  const lx = look.x - pos.x, ly = look.y - pos.y, ll = Math.hypot(lx, ly) || 1;
  const along = Math.abs((v.vx * lx + v.vy * ly) / (ll * sp));
  return along < 0.45 && sp < 4.5 ? 'shuffle' : 'run';
}

// 도트 선수 세우기 (js/view/sprites.js)
let spriteBoxes = []; // 이번 화면에서 선수 그림이 차지한 곳 (js/view/hover.js 가 마우스로 선수를 고를 때)
//  actorState: 지금 동작·보는 곳·점프 높이. sideX = 공이 코트 x 로 어느 쪽인지(+/-)
function actorState(e) {
  const { pos, p } = e;
  const pose = e.walkTo ? null : poseAt(e.team, e.i);
  const seed = ((e.i * 0.37) + (e.team === 'opp' ? 0.5 : 0)) % 1;
  const sideX = pose && pose.side ? Math.sign(pose.side) : (seed < 0.5 ? -1 : 1); // 모르면 선수마다 정해진 쪽
  const look = e.walkTo || lookOfPlayer(e, pos);
  const fr = spriteFrame(pose, moveKind(velocityOf(e.team + ':' + e.i, pos), look, pos), now(), seed);
  return { pose, look, fr, sideX, lift: poseLift(pose, p) + fr.hop, kit: kitOf(e.team, p), touch: e.walkTo ? null : touchFace(e.team, e.i) }; // touch = 공에 닿는 중이면 고정할 방향 (js/view/touch.js)
}
// 얼굴을 화면 어느 쪽으로 돌릴지 (+1 오른쪽, -1 왼쪽): 보는 곳(랠리 중엔 공)이 화면에서 왼쪽/오른쪽 어디인지.
//  거의 정면(바로 앞·뒤)이면 지난번 쪽을 그대로 써요 (좌우로 깜빡이지 않게). 처음엔 코트 가운데 쪽을 봐요
const faceMem = new Map();
function faceSide(e, pos, base) {
  const key = e.team + ':' + e.i;
  if (e.touch) { faceMem.set(key, e.touch.face); return e.touch.face; }
  const dx = P(e.look.x, e.look.y).X - base.X;
  const tol = Math.max(3, base.k * 0.5);
  let f = faceMem.get(key);
  if (Math.abs(dx) > tol) f = Math.sign(dx);
  else if (f == null) f = P(RULES.COURT_W / 2, pos.y).X >= base.X ? 1 : -1;
  faceMem.set(key, f);
  return f;
}
function drawSpritePlayer(e) {
  const { pos, p } = e;
  const base = P(pos.x, pos.y);
  const vz = vzAt(base);
  const sideScreen = flipped ? -e.sideX : e.sideX; // 공이 화면에서 어느 쪽인지 (몸 던지기·옆 리시브 방향)
  const box = blitSprite(p, e.kit, base.X, base.Y - e.lift * vz, vz, facingDir(e, pos, e.look), e.fr, sideScreen, faceSide(e, pos, base));
  if (!e.bench) spriteBoxes.push({ team: e.team, i: e.i, Y: base.Y, ...box });
}
// 입체 도트 선수가 화면에서 차지하는 네모 (마우스로 고를 때)
function box3d(e) {
  const f = P(e.pos.x, e.pos.y), hd = P(e.pos.x, e.pos.y, heightM(e.p) + e.lift);
  const w = 0.35 * f.k * CAMS[display.cam].VZ;
  return { team: e.team, i: e.i, Y: f.Y, x0: f.X - w, x1: f.X + w, y0: hd.Y, y1: f.Y + 2 };
}

// 이름이 시작하는 높이: 발 바로 아래, 탑뷰는 원 아래
const nameTop = (c) => c.Y + (tiltOn() ? 0 : c.k * 0.5) + Math.max(4, c.k * 0.12);
// 이름 (발밑): 화면에서 발 바로 아래에 써요. 코트를 뒤집어도 늘 선수 아래쪽이라 몸을 안 가려요
function drawName(pos, p) {
  const c = P(pos.x, pos.y);
  const size = Math.max(9, Math.round(c.k * 0.26)); // 정수로: 줌인 중에 크기가 매번 달라지면 글자를 새로 만드느라 느려요
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `${size}px sans-serif`;
  const Y = nameTop(c);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(10,16,28,0.7)';
  ctx.strokeText(`${p.num} ${p.name}`, c.X, Y);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText(`${p.num} ${p.name}`, c.X, Y);
}

// 공: 바닥 그림자 + 높이만큼 위로 그린 공
function drawBallAt(x, y, h, rot = null, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  if (alpha === 1) circle(x, y, 0.16, true);
  const c = P(x, y, h);
  const R = tiltOn() ? Math.max(3, c.k * 0.17 * (1 + h * 0.03)) : (0.2 + h * 0.02) * scale;
  ctx.fillStyle = '#fff6c7';
  ctx.beginPath(); ctx.arc(c.X, c.Y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2459c4';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (rot !== null && alpha === 1) {
    // 공의 줄무늬: 돌아가는 속도로 회전이 보여요 (플로터는 거의 안 돌아요)
    const rr = R * 0.9;
    ctx.beginPath();
    ctx.moveTo(c.X - Math.cos(rot) * rr, c.Y - Math.sin(rot) * rr);
    ctx.lineTo(c.X + Math.cos(rot) * rr, c.Y + Math.sin(rot) * rr);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 공 (위치는 js/core/scene.js 의 ballView)
function drawBall(hd = false) {
  const v = ballView();
  if (v.cross) {
    // 낙하 지점 표시
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    const c = P(v.cross.x, v.cross.y), L = c.X, T = c.Y, k = c.k * 0.22;
    ctx.beginPath(); ctx.moveTo(L - k, T - k); ctx.lineTo(L + k, T + k);
    ctx.moveTo(L + k, T - k); ctx.lineTo(L - k, T + k); ctx.stroke();
  }
  if (hd && display.streak) return; // 지나온 길은 빛줄기로 (js/view/hd2d.js)
  for (const b of v.balls) if (!(hd && b.alpha === 1)) drawBallAt(b.x, b.y, b.h, b.rot, b.alpha);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 서브 알림 상자 자리. 보통은 코트 너비만큼 크게, 중계 줌인 때는 서버를 안 가리게 반대쪽 아래에 작게
//  u = 글자 크기 기준 (1m 가 몇 픽셀)
function announceBox(top, tall, server) {
  const W = canvas.width / dpr, H = canvas.height / dpr;
  if (!topSide() && (!tvSide() || tvShot() === 'wide')) return { bx: W * 0.08, bw: W * 0.84, by: top, bh: scale * tall, u: scale };
  const slide = topSide() || CAMS[display.cam].slide; // 서브 때 코트 전체가 보여서, 코트를 덜 가리게 더 작게 더 아래에
  const u = slide ? Math.max(13, Math.min(28, H / 28)) : Math.max(16, Math.min(30, H / 15));
  const bw = Math.min(W * 0.44, u * 14), bh = u * tall;
  const bx = P(server.x, server.y).X < W / 2 ? W * 0.97 - bw : W * 0.03;
  return { bx, by: H - bh - (landMode ? (slide ? 46 : 64) : 8), bw, bh, u };
}

// 선수 자율: 선수가 고른 서브를 2초 동안 크게 보여줌
function drawAnnounce() {
  if (game.phase !== 'announce' || !game.announce) return;
  const { bx, by, bw, bh, u } = announceBox(P(4.5, 11.2).Y, 3.6, SERVER_SPOT);
  const mid = bx + bw / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb0c8';
  ctx.font = `${u * 0.5}px sans-serif`;
  ctx.fillText(`선수 자율 · ${game.announce.who}`, mid, by + bh * 0.25);
  ctx.fillStyle = '#ffd23f';
  ctx.font = `800 ${u * 0.85}px sans-serif`;
  ctx.fillText(game.announce.what, mid, by + bh * 0.55);
  ctx.fillStyle = '#eef3fa';
  ctx.font = `${u * 0.45}px sans-serif`;
  const left = Math.max(0, COACH.ANNOUNCE_TIME - (now() - game.phaseStart));
  ctx.fillText(`서브로 갈게요! (${left.toFixed(1)}초)`, mid, by + bh * 0.82);
}

// 상대 서브 전: 누가 무슨 서브를 하는지 상대 코트 위에 보여줌
function drawOppAnnounce() {
  if (game.phase !== 'oppServe' || !game.pending || game.oppWait) return; // 고르는 중에는 코트 위 고르기 창이 보여요
  const o = game.pending;
  const { bx, by, bw, bh, u } = announceBox(P(4.5, 1.6).Y, 3.2, OPP_SERVE_SPOT);
  const mid = bx + bw / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc6c6';
  ctx.font = `${u * 0.5}px sans-serif`;
  ctx.fillText(`🔴 상대 서브 · ${o.who}`, mid, by + bh * 0.28);
  ctx.fillStyle = '#ff9f9f';
  const text = `${o.what} ${o.stars}`;
  let fs = u * 0.8;
  ctx.font = `800 ${fs}px sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > bw - 20) { fs *= (bw - 20) / w; ctx.font = `800 ${fs}px sans-serif`; } // 상자보다 길면 글자를 줄여요
  ctx.fillText(text, mid, by + bh * 0.68);
}
