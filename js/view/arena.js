// =====================================================================
//  경기장 배경 파일 (도트 코트 바닥 · 광고판 · 관중석 · 네트 · 소품)
//  - 그림 파일 없이 코드로 도트를 찍어요. 그래서 중계 카메라가 돌거나 줌인해도 경기장이 똑같이 따라 움직여요.
//  - 순서: 작은 캔버스(화면 픽셀 ART_PX 개 = 도트 1칸)에 바닥 → 광고판 → 관중석을 찍고, 화면에 크게 늘려 붙여요.
//  - 바닥에는 광고를 넣지 않아요 (12/22 사용자: 정신없음). 광고판은 지금 경기하는 두 팀 색이고, 글자는 BOARD_TEXT 하나만, 한 판씩 건너뛰며 써요 (12/22 사용자).
//  - 주심과 관중 그림은 js/view/people.js. 감독 · 카메라맨은 아직 없어요 (그림을 만들면 arenaProps 에 넣으면 돼요).
//  - 경기장은 카메라에 붙어 있어요: 코트를 바꿔도(코트 체인지) 먼 쪽에 늘 관중석이 보여요.
//  - 색은 지금 하는 홈 경기장 색이에요 (js/view/homes.js). 중계 시점은 보통 홈 경기장 그림(js/view/hd2d.js renderBack)을 쓰고, 그래픽카드를 못 쓸 때만 여기 도트 경기장이 나와요.
//  - 탑뷰는 단색 코트라 이 파일을 안 써요 (js/view/camera.js arenaOn)
// =====================================================================

// 광고판 여섯 판 (왼쪽부터 차례로 되풀이): 왼쪽 세 판 = 화면 왼쪽 팀 색, 오른쪽 세 판 = 오른쪽 팀 색
//  문구는 한 판씩 건너뛰며 써요 (하나 쓰고 하나 비우고)
const BOARD_TEXT = 'Another Star';
// 지금 경기의 광고판. bg = 바탕(팀 옷 색), fg = 글자, line = 아래 띠. 코트를 뒤집으면 두 팀 색도 바뀌어요
function teamBoards() {
  const kits = teamKits(game.teams);
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const k = kits[(i < 3) !== flipped ? 'our' : 'opp'];
    return { bg: k.main, fg: k.text, line: shadeDot(k.main, 0.6), text: i % 2 === 0 ? BOARD_TEXT : '' };
  });
}
// 시점마다 문구가 뒤쪽 벽 가운데에 오게 광고판을 옆으로 미는 길이 (m). 중계 시점은 네트가 판 사이에 와서 그대로
const BOARD_SHIFT = { tilt: 15.65, tv: 0 };

// 경기장 모양 (미터). 카메라마다 광고판이 서는 자리가 조금 달라요 (좁은 화면에서도 보이게 당겨 놓았어요)
const ARENA_RING = {
  tilt: { x0: -4.6, x1: 13.6, y0: -3.6, y1: Infinity },
  tv: { x0: -Infinity, x1: 13.4, y0: -7.5, y1: 25.5 },
};
const FLOOR_BOX = { x: -20, y: -12, w: 38, h: 44, ppm: 20 }; // 바닥 그림이 덮는 곳, 1m 에 도트 몇 칸
const WALL_PPM = 32; // 세워진 그림(광고판·의자·소품)은 1m 에 도트 몇 칸
const AD_W = 5.5; // 광고판 하나의 너비 (m). 중계 시점의 먼 쪽 벽(33m)에 딱 6개
const NET_PAD = '#2456a6'; // 네트 기둥 보호대
const NET_TOP = 2.24; // 여자부 네트 높이 (m)

// ---------- 색 도우미 (0xAABBGGRR 정수로 다뤄요 (Int32Array: 이 형식이 가장 빨라요). hexRgb 는 js/view/sprites.js) ----------
const packRgb = (r, g, b) => 0xff000000 | (b << 16) | (g << 8) | r;
const packHex = (c) => packRgb(...hexRgb(c));
const shadeDot = (c, f) => '#' + hexRgb(c).map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')).join('');
// 두 색 섞기 (t = 0~256, 256 이면 전부 b)
function mix32(a, b, t) {
  const s = 256 - t;
  const rb = ((a & 0xff00ff) * s + (b & 0xff00ff) * t) >>> 8 & 0xff00ff;
  const g = ((a & 0xff00) * s + (b & 0xff00) * t) >>> 8 & 0xff00;
  return 0xff000000 | rb | g;
}
// 늘 같은 자리에 같은 무늬가 나오는 무작위 수 (0~1)
function dotNoise(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// ---------- 그림(텍스처) 만들기 ----------
function dotCanvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  paint(g, (color, x, y, rw, rh) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); });
  return c;
}
// 멀리 있는 곳은 도트가 뭉개지지 않게, 절반씩 줄인 그림도 미리 만들어 둬요
function texOf(data, w, h, ppm) {
  const levels = [{ data, w, h, ppm }];
  while (levels.length < 4) {
    const a = levels[levels.length - 1];
    const W = a.w >> 1, H = Math.max(1, a.h >> 1), out = new Int32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * 2 * a.w + x * 2, j = i + (a.h > 1 ? a.w : 0);
      out[y * W + x] = mix32(mix32(a.data[i], a.data[i + 1], 128), mix32(a.data[j], a.data[j + 1], 128), 128);
    }
    levels.push({ data: out, w: W, h: H, ppm: a.ppm / 2 });
  }
  return levels;
}
const canvasPixels = (c) => new Int32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
const canvasTex = (c, ppm) => texOf(canvasPixels(c), c.width, c.height, ppm);
// 화면에서 1m 가 도트 k 칸일 때 알맞은 크기의 그림
function texLevel(levels, k) {
  let i = 0;
  while (i < levels.length - 1 && levels[i].ppm > k * 1.5) i++;
  return levels[i];
}
// 광고판: 화면 크기보다 크거나 같은 것 중 가장 작은 그림
function boardLevel(levels, k) {
  let i = levels.length - 1;
  while (i > 0 && levels[i].ppm < k * 0.97) i--;
  return levels[i];
}
// 글자를 도트로: 작게 쓴 다음 흐릿한 가장자리를 잘라 내요
function dotText(g, text, cx, cy, size, color) {
  const w = g.canvas.width, h = g.canvas.height;
  const t = dotCanvas(w, h, (q) => {
    q.font = `900 ${size}px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`;
    q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillStyle = color;
    q.fillText(text, cx, cy);
    const im = q.getImageData(0, 0, w, h), rgb = hexRgb(color);
    for (let i = 0; i < im.data.length; i += 4) {
      const on = im.data[i + 3] > 110;
      [im.data[i], im.data[i + 1], im.data[i + 2]] = rgb;
      im.data[i + 3] = on ? 255 : 0;
    }
    q.putImageData(im, 0, 0);
  });
  g.drawImage(t, 0, 0);
}

// 광고판은 글자가 있어서, 줄인 그림을 쓰면 획이 빠져요. 그래서 크기마다 글자를 새로 써요 (큰 것부터)
function boardTex(ads) {
  return [32, 26, 21, 17, 14, 11, 8].map((ppm) => {
    const f = ppm / 32, AW = Math.round(AD_W * ppm), H = Math.round(31 * f);
    const px = (v) => Math.max(1, Math.round(v * f));
    const c = dotCanvas(AW * ads.length, H, (g, r) => ads.forEach((ad, i) => {
      const x = i * AW;
      r(ad.bg, x, 0, AW, H);
      r(shadeDot(ad.bg, 0.86), x, px(18), AW, H - px(18));
      r(ad.line, x, H - px(2) - px(3), AW, px(3));
      r('#10141f', x, H - px(2), AW, px(2));
      r(shadeDot(ad.bg, 1.25), x, 0, AW, 1);
      if (ad.text) dotText(g, ad.text, x + AW / 2, Math.round(13 * f), Math.round(23 * f), ad.fg);
      r('#10141f', x, 0, px(2), H); // 판과 판 사이
    }));
    // glow = 바닥에 비칠 색 (세로줄마다 판 바탕색만. 글자는 안 비쳐요)
    const glow = new Int32Array(c.width);
    ads.forEach((ad, i) => glow.fill(packHex(ad.bg), i * AW, (i + 1) * AW));
    return { data: canvasPixels(c), glow, w: c.width, h: H, ppm: AW / AD_W };
  });
}
// 의자 한 줄 (18m 마다 되풀이): 의자 등받이, 아래는 계단참. row 가 뒤로 갈수록 어두워요
const SEAT_TILE = 18, AISLES = [0, 9], AISLE_W = 1.25;
function seatTex(row, light, colors) {
  const W = SEAT_TILE * WALL_PPM, H = 40;
  return canvasTex(dotCanvas(W, H, (g, r) => {
    const c = (hex, f = 1) => shadeDot(hex, light * f);
    r(c('#5b6479'), 0, 0, W, H);
    r(c('#444c60'), 0, 16, W, H - 16);
    r(c('#7d879c'), 0, 21, W, 1); // 계단참 모서리
    r(c('#363d50'), 0, 0, W, 17);
    for (let x = 0; x + 16 <= W; x += 16) {
      const seed = dotNoise(x + 7, row * 31 + 3);
      const base = colors[seed < 0.1 ? 1 : 0];
      r(c('#1b2136'), x + 1, 1, 14, 15);
      r(c(base), x + 2, 2, 12, 13);
      r(c(base, 1.3), x + 3, 2, 10, 2);
      r(c(base, 0.72), x + 2, 11, 12, 4);
      r(c(base, 0.72), x + 12, 4, 2, 9);
    }
    // 계단 통로
    for (const a of AISLES) {
      const x = a * WALL_PPM, w = AISLE_W * WALL_PPM;
      r(c('#6b7488'), x, 0, w, H);
      for (let y = 0; y < H; y += 8) { r(c('#9aa4b8'), x + 2, y, w - 4, 2); r(c('#4a5267'), x + 2, y + 6, w - 4, 2); }
      r(c('#2a3044'), x, 0, 2, H); r(c('#2a3044'), x + w - 2, 0, 2, H);
      r(c('#e0b542'), x + 4, 0, 3, 2); r(c('#e0b542'), x + w - 7, 0, 3, 2); // 계단 불빛
    }
  }), WALL_PPM);
}
// 관중석 맨 앞 벽: 난간과 낮은 벽
function frontWallTex() {
  const W = 6 * WALL_PPM, H = 40;
  return canvasTex(dotCanvas(W, H, (g, r) => {
    r('#232c47', 0, 0, W, H);
    r('#1a2238', 0, 2, W, 12);
    r('#a7b1c6', 0, 0, W, 2);
    r('#69748e', 0, 7, W, 1);
    for (let x = 0; x < W; x += 32) r('#8792aa', x, 0, 2, 14);
    r('#33406a', 0, 14, W, 2);
    for (let x = 0; x < W; x += 96) r('#1c243c', x, 16, 1, H - 16);
  }), WALL_PPM);
}
// 1층과 2층 사이: 복도(출입구)와 위쪽 띠 (글자 없이 색만)
function ribbonTex() {
  const W = 24 * WALL_PPM, H = 84;
  return canvasTex(dotCanvas(W, H, (g, r) => {
    r('#1c2236', 0, 0, W, H);
    ['#d5dae3', '#1b1f2b', '#d5dae3', '#1b1f2b'].forEach((bg, i) => {
      const x = i * 192;
      r(bg, x, 3, 192, 33);
      r('#0f1320', x, 3, 2, 33);
    });
    r('#4c5876', 0, 0, W, 2);
    r('#0f1320', 0, 36, W, 4);
    for (let x = 60; x < W; x += 192) { // 출입구
      r('#0c101b', x, 48, 56, 36); r('#b88f4a', x + 4, 52, 48, 32); r('#8a6a3c', x + 4, 66, 48, 18);
      r('#3ecf7a', x + 20, 42, 16, 5);
    }
  }), WALL_PPM);
}
// 맨 뒤 벽과 천장: 기둥과 조명
function backWallTex() {
  const W = 12 * WALL_PPM, H = 256;
  return canvasTex(dotCanvas(W, H, (g, r) => {
    r('#10162a', 0, 0, W, H);
    r('#151d34', 0, 120, W, 136);
    for (let x = 0; x < W; x += 192) { r('#1d2742', x, 0, 12, H); r('#0b101f', x + 12, 0, 4, H); }
    r('#243052', 0, 116, W, 4);
    for (let x = 40; x < W; x += 96) { r('#6d7ba3', x - 2, 88, 44, 12); r('#f3f0d8', x, 90, 40, 7); } // 조명
  }), WALL_PPM);
}

// 바닥 색 [어두움, 보통, 밝음, 빛]: 지금 경기장 색 (js/view/homes.js). 단색 코트(탑뷰, 경기장을 껐을 때)도 여기 '보통' 색을 써요 (js/view/draw.js drawPlainCourt)
const floorShades = new Map();
function floorColor() {
  const { id, floor } = courtNow();
  let c = floorShades.get(id);
  if (!c) {
    const [front, back, free] = floor.map((hex) => [0.95, 1, 1.04, 1.08].map((f) => shadeDot(hex, f)));
    floorShades.set(id, c = { front, back, free });
  }
  return c;
}
// 바닥: 앞 구역(어택 라인 안)은 진하게, 뒤 구역은 연하게, 바깥은 파랗게. 은은한 조명 빛과 매트 이음선
function floorTex() {
  const { x: X0, y: Y0, w, h, ppm } = FLOOR_BOX;
  const W = w * ppm, H = h * ppm, out = new Int32Array(W * H);
  const zone = (names) => names.map(packHex); // [어두움, 보통, 밝음, 빛]
  const color = floorColor(), FRONT = zone(color.front), BACK = zone(color.back), FREE = zone(color.free);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X0 + (i + 0.5) / ppm, y = Y0 + (j + 0.5) / ppm;
    const court = x > 0 && x < 9 && y > 0 && y < 18;
    const pal = court ? (y > 6 && y < 12 ? FRONT : BACK) : FREE;
    // 천장 조명이 비친 자리: 4.5m 마다 둥근 빛. 도트 점묘로 부드럽게 번져요
    const lx = ((x + 20.25) % 4.5) - 2.25, ly = ((y + 18) % 6) - 3;
    const glow = Math.max(0, 1 - Math.hypot(lx / 1.9, ly / 2.6));
    const lv = 1 + glow * 1.9 + (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16 - 0.5;
    let c = pal[Math.max(1, Math.min(3, Math.floor(lv + 0.2)))];
    if (dotNoise(i, j) < 0.02) c = pal[0];
    if (!court && (i % (3 * ppm) === 0)) c = pal[0]; // 매트 이음선
    out[j * W + i] = c;
  }
  return texOf(out, W, H, ppm);
}

// 처음 그릴 때 한 번만 만들어요
let arenaArt = null;
let propIms = null; // 소품 그림 (중계 시점은 배경이 그림이어도 소품은 여기 것을 써요)
const propSet = () => propIms || (propIms = propArt());
function buildArena() {
  const rows = [], seats = courtNow().seats.map((c) => [c, shadeDot(c, 1.35)]); // 층마다 [의자 색, 가끔 섞이는 색]
  // off = 광고판에서 몇 m 뒤, h = 꼭대기 높이 (m). 가까운 것부터
  rows.push({ off: 0, h: 0.97, tex: null, board: true });
  rows.push({ off: 1.8, h: 1.25, tex: frontWallTex() });
  for (let i = 0; i < 8; i++) rows.push({ off: 2.5 + i * 0.85, h: 1.45 + i * 0.45, tex: seatTex(i, 0.9 - i * 0.03, seats[0]), tier: 0, kind: i % CROWD.KINDS });
  rows.push({ off: 9.8, h: 7.0, tex: ribbonTex() });
  for (let i = 0; i < 7; i++) rows.push({ off: 10.6 + i * 0.85, h: 7.3 + i * 0.55, tex: seatTex(i + 20, 0.6 - i * 0.03, seats[1]), tier: 1, kind: i % CROWD.KINDS });
  rows.push({ off: 17.5, h: 19, tex: backWallTex() });
  arenaArt = { id: courtNow().id, rows, floor: floorTex() };
  boardKey = arenaKey = '';
}

// ---------- 소품 그림 ----------
//  1m = 32칸, 발밑 가운데가 서 있는 자리. 선수 그림처럼 어두운 테두리를 둘러요
function propSprite(w, h, paint) {
  const c = dotCanvas(w + 2, h + 2, (g, r) => { g.translate(1, 1); paint(r, g); });
  const g = c.getContext('2d'), im = g.getImageData(0, 0, w + 2, h + 2), src = new Uint8ClampedArray(im.data);
  const on = (x, y) => x >= 0 && y >= 0 && x < w + 2 && y < h + 2 && src[(y * (w + 2) + x) * 4 + 3] > 0;
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) {
    if (on(x, y) || !(on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) continue;
    im.data.set([18, 20, 32, 255], (y * (w + 2) + x) * 4);
  }
  g.putImageData(im, 0, 0);
  return c;
}
function propArt() {
  return {
    // 주심이 올라서는 심판대 (사다리 + 발판 + 등받이 난간)
    refStand: propSprite(34, 93, (r) => { // 발판 = 38번째 줄 (바닥에서 55칸 = 1.7m, js/view/people.js REFEREE.STAND)
      r('#8b95a8', 4, 2, 3, 40); r('#8b95a8', 27, 2, 3, 40); r('#c3cbd8', 4, 2, 1, 40); r('#c3cbd8', 27, 2, 1, 40);
      r('#aeb7c6', 4, 2, 26, 3); r('#8b95a8', 4, 16, 26, 2);
      r('#dfe5ee', 1, 38, 32, 3); r('#7a8498', 1, 41, 32, 3);
      r(NET_PAD, 3, 44, 7, 47); r(NET_PAD, 24, 44, 7, 47);
      r('#4f86d8', 3, 44, 2, 47); r('#4f86d8', 24, 44, 2, 47);
      for (let y = 48; y < 91; y += 7) { r('#c3cbd8', 10, y, 14, 2); r('#69748a', 10, y + 2, 14, 1); }
      r('#2b3145', 1, 90, 11, 3); r('#2b3145', 22, 90, 11, 3);
    }),
    // 방송 카메라 (삼각대)
    camera: propSprite(34, 56, (r) => {
      r('#2a2f3e', 6, 4, 20, 13); r('#454c60', 6, 4, 20, 3); r('#1b1f2b', 6, 13, 20, 4);
      r('#1b1f2b', 0, 7, 6, 8); r('#79b7e8', 0, 9, 2, 4); // 렌즈
      r('#e5484d', 21, 8, 3, 2); r('#5a6278', 26, 7, 6, 5); r('#454c60', 12, 0, 10, 4);
      r('#5a6278', 14, 17, 5, 8);
      for (let k = 0; k < 30; k++) {
        const s = Math.round(k * 0.43);
        r('#454c60', 13 - s, 25 + k, 3, 1); r('#5a6278', 15, 25 + k, 3, 1); r('#454c60', 17 + s, 25 + k, 3, 1);
      }
    }),
    // 벤치 의자: 뒷모습 / 옆모습
    //  앉는 높이는 js/view/bench.js SEAT_H (3등신 다리에 맞춰 낮아요)
    chair: propSprite(18, 20, (r) => {
      r('#2f5fb0', 0, 0, 18, 9); r('#5689da', 1, 0, 16, 2); r('#23468a', 0, 7, 18, 2);
      r('#1f2536', 0, 9, 18, 3); r('#9aa3b5', 1, 12, 2, 8); r('#9aa3b5', 15, 12, 2, 8);
    }),
    chairSide: propSprite(18, 20, (r) => {
      r('#2f5fb0', 0, 0, 3, 10); r('#5689da', 0, 0, 1, 10);
      r('#23468a', 0, 9, 17, 3); r('#9aa3b5', 1, 12, 2, 8); r('#9aa3b5', 14, 12, 2, 8);
    }),
    // 기록석 책상 한 칸 (1m), 위에 모니터
    table: propSprite(32, 38, (r) => {
      r('#20263a', 8, 0, 17, 12); r('#39425c', 9, 1, 15, 2); r('#4c5876', 14, 12, 4, 3);
      r('#e8ecf3', 0, 15, 32, 3); r('#20407f', 0, 18, 32, 20); r('#2c55a3', 0, 18, 32, 3); r('#ffc83d', 0, 31, 32, 2);
    }),
  };
}

// 소품이 서 있는 자리 (m, 우리 팀이 y 9~18 인 좌표. 코트를 뒤집어도 화면에서는 그대로)
function arenaProps() {
  const list = [];
  const side = CAMS[display.cam].side;
  list.push({ art: 'refStand', x: REFEREE.X, y: REFEREE.Y }); // 주심은 그 위에 (js/view/people.js)
  for (const y of side ? [-6, 24] : [-2.9]) list.push({ art: 'camera', x: 12.4, y, flip: y > 9 });
  // 가까운 쪽: 양 팀 벤치와 기록석
  const x = benchSpot().chair; // 앉은 사람은 js/view/bench.js
  for (let k = 0; k < 7; k++) for (const y of [BENCH.FIRST + k * BENCH.GAP, 18 - BENCH.FIRST - k * BENCH.GAP]) list.push({ art: side ? 'chair' : 'chairSide', x, y });
  for (let k = 0; k < 4; k++) list.push({ art: 'table', x: x - 0.2, y: 7.5 + k });
  return list;
}

// ---------- 화면에 그리기 ----------
// 도트 1칸이 화면에서 몇 px 인지: 화면이 넓을수록 크게 (폰 약 1.3px, PC 약 2px)
let ART_PX = 2;
const arenaCanvas = document.createElement('canvas');
let arenaKey = '', arenaBuf = null, boardKey = '', crowdNow = null;

// 경기장 좌표 → 화면 (코트를 뒤집어 봐도 경기장은 그대로라서, 뒤집기를 한 번 더 해서 없애요)
//  중계 시점: 경기장 x 는 카메라 쪽이 0 이에요 (벤치·기록석이 가까운 쪽, 심판대가 먼 쪽). 코트는 x=9 쪽이 카메라에 가까우니 x 를 바꿔서 넣어요
function arenaP(x, y, h) {
  if (CAMS[display.cam].side) x = 9 - x;
  return flipped ? P(9 - x, 18 - y, h) : P(x, y, h);
}

// 바닥 · 광고판 · 관중석. 카메라가 그대로면 지난번에 찍은 그림을 다시 써요
function drawArena(W, H) {
  if (!arenaArt || arenaArt.id !== courtNow().id) buildArena(); // 경기장이 바뀌면 색을 새로
  // 경기하는 팀이 바뀌거나 코트를 뒤집으면 광고판만 새로 만들어요
  const teams = game.teams.our + '|' + game.teams.opp + '|' + flipped;
  if (teams !== boardKey) {
    boardKey = teams;
    arenaArt.rows[0].tex = boardTex(teamBoards());
    arenaKey = '';
  }
  ART_PX = Math.max(1, Math.round((dpr * Math.max(W, 560)) / 660)) / dpr;
  const bw = Math.ceil(W / ART_PX), bh = Math.ceil(H / ART_PX);
  const C = CAMS[display.cam];
  // 관중: 환호하는 동안만 그림이 바뀌어요 (평소에는 지난번 그림을 그대로 써서 가벼워요)
  const pose = crowdPose();
  crowdNow = display.crowd ? { pose, color: crowdTeams() } : null;
  const key = [display.crowd && pose.our + '' + pose.opp, display.cam, bw, bh, dpr, scale, tilt.F, tilt.ox, tilt.oy, C.DIST, C.HEIGHT, C.yaw, C.pan].join();
  if (key !== arenaKey) {
    arenaKey = key;
    if (arenaCanvas.width !== bw || arenaCanvas.height !== bh || !arenaBuf) {
      arenaCanvas.width = bw; arenaCanvas.height = bh;
      const image = new ImageData(bw, bh);
      arenaBuf = { image, px: new Int32Array(image.data.buffer) };
    }
    paintArena(arenaBuf.px, bw, bh, C);
    arenaCanvas.getContext('2d').putImageData(arenaBuf.image, 0, 0);
  }
  if (crowdNow) crowdWarm(crowdNow.color);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(arenaCanvas, 0, 0, bw * ART_PX, bh * ART_PX);
  ctx.imageSmoothingEnabled = true;
}

// 화면 세로줄 하나가 바닥에서 지나가는 길: x = ax + dx·r, y = ay + dy·r (r = 카메라에서 앞으로 간 거리)
//  높이는 화면에서 늘 곧장 위로 그려지니까(camera.js P), 세로줄마다 벽을 만나는 곳을 찾아 그 위로 쌓으면 돼요
function arenaRay(X, C, out) {
  const phi = camPitch(C), c = Math.cos(phi), s = Math.sin(phi);
  const u = (X - tilt.ox) / tilt.F, a = u * c, b = u * C.HEIGHT * s; // 옆으로 간 거리 = a·r + b
  if (C.side) { // 경기장 좌표 (카메라 쪽이 x 0, arenaP 참고)
    const cy = Math.cos(C.yaw || 0), sy = Math.sin(C.yaw || 0), b0 = b + (C.pan || 0);
    out.dx = cy - a * sy; out.ax = -b0 * sy - C.DIST;
    out.dy = -(sy + a * cy); out.ay = 9 - b0 * cy;
  } else {
    out.dx = a; out.ax = 4.5 + b;
    out.dy = -1; out.ay = 18 + C.DIST;
  }
}

// 바닥 한 줄 칠하기: (x, y) m 에서 시작해 한 칸마다 (sx, sy) 씩. wx·wy = 선 굵기의 절반
const LINE_COLOR = packHex('#ffffff');
//  그림 정보(q = 1m 에 몇 칸, tw·th = 크기, data = 색)는 묶음 말고 하나씩 넘겨요. 묶음으로 넘기면 브라우저가 이 함수를 빠르게 바꾸지 못해 몇 배 느려요
function paintFloorRow(px, o, n, x, y, sx, sy, wx, wy, q, tw, th, data) {
  const X0 = FLOOR_BOX.x, Y0 = FLOOR_BOX.y;
  for (const end = o + n; o < end; o++, x += sx, y += sy) {
    const inX = x > -wx && x < 9 + wx, inY = y > -wy && y < 18 + wy;
    let on = false;
    if (inX && inY) {
      on = x < wx || x > 9 - wx || y < wy || y > 18 - wy // 바깥 선
        || (y > 6 - wy && y < 6 + wy) || (y > 12 - wy && y < 12 + wy) // 어택 라인
        || (y > 9 - wy * 0.8 && y < 9 + wy * 0.8); // 가운데 선
    } else if (inY && x > -1.75 && x < 10.75) { // 어택 라인을 코트 밖으로 잇는 점선
      on = ((y > 6 - wy && y < 6 + wy) || (y > 12 - wy && y < 12 + wy)) && ((x + 9) % 0.35) < 0.15;
    }
    if (on) { px[o] = LINE_COLOR; continue; }
    let tx = ((x - X0) * q) | 0, ty = ((y - Y0) * q) | 0;
    if (tx < 0) tx = 0; else if (tx >= tw) tx = tw - 1;
    if (ty < 0) ty = 0; else if (ty >= th) ty = th - 1;
    px[o] = data[ty * tw + tx];
  }
}

// 관중 세로줄 하나: y0(그림 꼭대기) ~ y1(의자 앉는 곳), clip 위쪽만. 빈 칸(0)은 뒤가 보이게 건너뛰어요
function paintCrowdColumn(px, bw, i, y0, y1, clip, tx, tw, th, data) {
  const step = th / (y1 - y0);
  for (let y = Math.max(0, Math.ceil(y0 - 0.5)), e = Math.min(clip, Math.round(y1)); y < e; y++) {
    const ty = ((y + 0.5 - y0) * step) | 0, v = data[(ty < th ? ty : th - 1) * tw + tx];
    if (v !== 0) px[y * bw + i] = v;
  }
}

function paintArena(px, bw, bh, C) {
  const u = ART_PX, VZ = C.VZ;
  const phi = camPitch(C), c = Math.cos(phi), s = Math.sin(phi);
  const ring = ARENA_RING[display.cam], boardShift = 990 + BOARD_SHIFT[display.cam];
  const { rows, floor } = arenaArt;
  // r(앞으로 간 거리) → 화면 높이 Y 와 1m 크기 k (둘 다 도트 칸 단위)
  const yOf = (r) => (tilt.oy - ((r * s - C.HEIGHT * c) / (r * c + C.HEIGHT * s)) * tilt.F) / u;
  const kOf = (r) => tilt.F / (r * c + C.HEIGHT * s) / u;
  // 화면 가로줄 → r
  const rOf = (j) => {
    const Y = (j + 0.5) * u;
    const v = (Y - tilt.oy) / tilt.F, q = s + v * c;
    return q <= 1e-4 ? Infinity : (C.HEIGHT * (c - v * s)) / q;
  };

  // 1) 바닥: 가로줄마다 r 이 같으니, 왼쪽 끝과 오른쪽 끝 사이를 고르게 나눠요
  const L = {}, R = {};
  arenaRay(0.5 * u, C, L); arenaRay((bw - 0.5) * u, C, R);
  for (let j = 0; j < bh; j++) {
    const r = rOf(j);
    if (!(r < 90)) continue;
    const x = L.ax + L.dx * r, y = L.ay + L.dy * r;
    const sx = (R.ax + R.dx * r - x) / Math.max(1, bw - 1), sy = (R.ay + R.dy * r - y) / Math.max(1, bw - 1);
    // 도트 1칸이 바닥에서 몇 m 인지 (가로·세로 방향): 선이 끊기지 않게 적어도 1칸은 칠해요
    const dr = Math.abs(r - rOf(j + 1));
    const wx = Math.max(0.045, 0.62 * Math.max(Math.abs(sx), Math.abs(L.dx + R.dx) / 2 * dr));
    const wy = Math.max(0.045, 0.62 * Math.max(Math.abs(sy), Math.abs(L.dy + R.dy) / 2 * dr));
    const T = texLevel(floor, 1 / Math.max(Math.hypot(sx, sy), dr * 0.6));
    paintFloorRow(px, j * bw, bw, x, y, sx, sy, wx, wy, T.ppm, T.w, T.h, T.data);
  }

  // 2) 광고판과 관중석: 세로줄마다 가까운 벽부터 위로 쌓아요. 이미 칠한 곳보다 위쪽만 칠하니 겹쳐 그리지 않아요
  const GAP = packHex('#27384f'), DARK = packHex('#10162a');
  // 관중은 벽을 다 쌓은 다음, 먼 줄부터 덧그려요. 그래서 줄마다 자리를 적어 둬요: 바닥 높이, 1m 크기(높이 · 가로), 벽을 따라 잰 거리, 앞줄에 가려지는 곳
  const N = rows.length, cBase = new Float64Array(N), cUp = new Float64Array(N), cK = new Float64Array(N), cPos = new Float64Array(N), cClip = new Int32Array(N), cLeft = new Uint8Array(N);
  const half = C.side ? (ring.y1 - ring.y0) / 2 : 0; // 먼 쪽 벽의 가운데
  // 줄마다 [상대 팀 팬, 우리 팀 팬] 그림
  const fans = rows.map((w) => crowdNow && w.tier != null && ['opp', 'our'].map((t) => crowdTex(crowdNow.color[t], w.tier, w.kind, crowdNow.pose[t])));
  const ray = {}, rMin = 0.5 - (C.HEIGHT * s) / c; // 카메라 바로 앞(이보다 뒤는 화면에 안 보여요)
  for (let i = 0; i < bw; i++) {
    arenaRay((i + 0.5) * u, C, ray);
    let topY = bh; // 여기까지(아래에서 위로) 칠했어요
    let last = -1; // 이 세로줄에 보이는 가장 먼 줄
    for (let n = 0; n < rows.length && topY > 0; n++) {
      const w = rows[n];
      // 이 세로줄이 벽 네모를 뚫고 나가는 곳
      let r = Infinity, along = 0;
      const hit = (t, xWall) => { if (t > rMin && t < r) { r = t; along = xWall ? 1 : 0; } };
      if (ray.dx > 1e-6) hit((ring.x1 + w.off - ray.ax) / ray.dx, true);
      else if (ray.dx < -1e-6) hit((ring.x0 - w.off - ray.ax) / ray.dx, true);
      if (ray.dy > 1e-6) hit((ring.y1 + w.off - ray.ay) / ray.dy, false);
      else if (ray.dy < -1e-6) hit((ring.y0 - w.off - ray.ay) / ray.dy, false);
      if (r === Infinity) break;
      const base = yOf(r), k = kOf(r), kv = k * VZ;
      const y1 = Math.round(base), y0 = Math.round(base - w.h * kv);
      const T = w.board ? boardLevel(w.tex, k) : texLevel(w.tex, k);
      // 벽을 따라 잰 거리 → 그림의 가로 칸. 화면 왼쪽 → 오른쪽 방향으로, 경기장 모서리부터 재요
      const wx = ray.ax + ray.dx * r, wy = ray.ay + ray.dy * r;
      const left = ray.dx < 0 || (C.side && ray.dy > 0); // 화면 왼쪽 벽인지
      const pos = C.side ? (along ? ring.y1 - wy : left ? wx - ring.x1 : ring.x1 - wx)
        : along ? (left ? ring.y0 - wy : wy - ring.y0) : wx - ring.x0;
      const shift = w.board ? boardShift : 990;
      const tx = Math.floor((pos + shift) * T.ppm) % T.w;
      last = n;
      if (w.tier != null) {
        const seat = (Math.floor(pos * 2) + 0.5) / 2; // 앉은 자리 가운데 (한 사람이 반으로 나뉘지 않게)
        cBase[n] = base; cUp[n] = kv; cK[n] = k; cPos[n] = pos + shift; cClip[n] = topY;
        cLeft[n] = (C.side ? (along ? seat < half : left) : along ? left : seat < 4.5 - ring.x0) ? 1 : 0;
      }
      const from = Math.min(topY, bh) - 1;
      // 벽 앞 바닥 (광고판 뒤 통로)
      if (n > 0) for (let y = Math.min(from, bh - 1); y >= Math.max(0, y1); y--) px[y * bw + i] = GAP;
      const fx = w.board ? (pos + shift) * T.ppm - 0.5 : 0, xa = Math.floor(fx) % T.w, xb = (xa + 1) % T.w, fxw = ((fx % 1) * 256) | 0;
      for (let y = Math.min(from, y1 - 1), e = Math.max(0, y0); y >= e; y--) {
        const ty = ((y + 0.5 - y0) / kv) * T.ppm;
        if (w.board) { // 글자 획이 빠지지 않게 이웃한 네 칸을 섞어요
          const ya = Math.max(0, Math.min(T.h - 1, Math.floor(ty - 0.5))), yb = Math.min(T.h - 1, ya + 1);
          const yw = Math.max(0, Math.min(256, ((ty - 0.5 - ya) * 256) | 0));
          px[y * bw + i] = mix32(mix32(T.data[ya * T.w + xa], T.data[ya * T.w + xb], fxw), mix32(T.data[yb * T.w + xa], T.data[yb * T.w + xb], fxw), yw);
        } else px[y * bw + i] = T.data[Math.max(0, Math.min(T.h - 1, ty | 0)) * T.w + tx];
      }
      if (w.board) {
        // 반짝이는 바닥에 광고판 색이 짧고 옅게 비쳐요 (글자 없이 색만)
        const len = w.h * kv * 0.4;
        for (let y = Math.max(0, y1); y < Math.min(bh, y1 + len); y++) {
          const f = (y + 0.5 - y1) / len;
          const o = y * bw + i;
          px[o] = f < 0.2 ? mix32(px[o], DARK, 120) : mix32(px[o], T.glow[tx], f < 0.6 ? 44 : 22); // 판 바로 앞은 그늘
        }
      }
      if (y0 < topY) topY = Math.max(0, y0);
    }
    for (let y = topY - 1; y >= 0; y--) px[y * bw + i] = DARK;
    if (crowdNow) for (let n = last; n > 0; n--) {
      const w = rows[n];
      if (w.tier == null) continue;
      const T = texLevel(fans[n][cLeft[n]], cK[n]), y1 = cBase[n] - (w.h - 0.5) * cUp[n]; // 의자 앉는 곳 = 등받이 꼭대기에서 0.5m 아래
      paintCrowdColumn(px, bw, i, y1 - (CROWD.H / WALL_PPM) * cUp[n], y1, cClip[n], Math.floor(cPos[n] * T.ppm) % T.w, T.w, T.h, T.data);
    }
  }
}

// 소품 하나 (발밑 가운데가 (x, y))
function drawProp(o) {
  const im = propSet()[o.art], c = arenaP(o.x, o.y, 0);
  const k = vzAt(c) / WALL_PPM, w = im.width * k, h = im.height * k;
  ctx.fillStyle = 'rgba(8,14,30,0.28)';
  ctx.fillRect(c.X - w * 0.5, c.Y - Math.max(1, h * 0.03), w, Math.max(2, h * 0.06));
  ctx.save();
  ctx.imageSmoothingEnabled = k < 1;
  ctx.translate(c.X, c.Y);
  if (o.flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h, w, h);
  ctx.restore();
}

// ---------- 네트 (도트 선) ----------
// 도트 칸에 맞춘 선. w = 굵기(도트 몇 칸)
function dotLine(a, b, w, color) {
  const u = ART_PX, g = (v) => Math.round(v / u);
  const x0 = g(a.X), y0 = g(a.Y), x1 = g(b.X), y1 = g(b.Y);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), off = Math.floor(w / 2);
  const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
  ctx.fillStyle = color;
  // 같은 줄에 있는 칸은 한 번에 칠해요
  let s = 0;
  const at = (t) => (steep ? Math.round(x0 + ((x1 - x0) * t) / (n || 1)) : Math.round(y0 + ((y1 - y0) * t) / (n || 1)));
  const dir = steep ? Math.sign(y1 - y0) || 1 : Math.sign(x1 - x0) || 1;
  for (let t = 1; t <= n + 1; t++) {
    if (t <= n && at(t) === at(s)) continue;
    const from = (steep ? y0 : x0) + dir * s, to = (steep ? y0 : x0) + dir * (t - 1);
    const lo = Math.min(from, to), len = Math.abs(to - from) + 1;
    if (steep) ctx.fillRect((at(s) - off) * u, lo * u, w * u, len * u);
    else ctx.fillRect(lo * u, (at(s) - off) * u, len * u, w * u);
    s = t;
  }
}
const dotCells = (k, m, min) => Math.max(min, Math.round((k * m) / ART_PX)); // m 미터가 도트 몇 칸인지 (적어도 min 칸)
// 세워진 네트. part = [x0, x1]: 그 구간만 (중계 시점에서 선수와 앞뒤 순서를 맞출 때, draw.js)
function drawArenaNet(part = null) {
  const NY = RULES.NET_Y;
  const [X0, X1] = part || [-0.9, 9.9];
  const L = Math.max(-0.5, X0), R = Math.min(9.5, X1);
  const inPart = (x) => x >= X0 - 1e-6 && x <= X1 + 1e-6;
  const post = (x) => { // 기둥: 파란 보호대, 위쪽은 쇠
    if (!inPart(x)) return;
    const w = dotCells(P(x, NY).k, 0.2, 3), left = Math.floor(w / 2) * ART_PX;
    const hl = (h) => { const q = P(x, NY, h); return { X: q.X - left, Y: q.Y }; };
    dotLine(P(x, NY), P(x, NY, 2.5), w + 2, '#12182a');
    dotLine(P(x, NY, 0.04), P(x, NY, 1.9), w, NET_PAD);
    dotLine(P(x, NY, 1.9), P(x, NY, 2.46), w, '#b9c2d0');
    dotLine(hl(0.04), hl(1.9), 1, '#5b93e6');
  };
  const near = P(-0.9, NY).Y >= P(9.9, NY).Y ? -0.9 : 9.9; // 카메라에 가까운 기둥은 그물보다 앞에
  post(near === 9.9 ? -0.9 : 9.9);
  if (R > L) drawNetMesh(L, R);
  post(near);
}
// 그물 · 위아래 띠 · 안테나 (x 가 L~R 인 구간)
function drawNetMesh(L, R) {
  const NY = RULES.NET_Y, TOP = NET_TOP, BOT = NET_TOP - 1;
  const k = P((L + R) / 2, NY).k;
  const q = [P(L, NY, TOP), P(R, NY, TOP), P(R, NY, BOT), P(L, NY, BOT)];
  ctx.fillStyle = 'rgba(15,18,30,0.28)';
  ctx.beginPath(); q.forEach((c, i) => (i ? ctx.lineTo(c.X, c.Y) : ctx.moveTo(c.X, c.Y))); ctx.closePath(); ctx.fill();
  for (let x = -0.5; x <= 9.5 + 1e-6; x += 0.25) if (x >= L - 1e-6 && x <= R + 1e-6) dotLine(P(x, NY, BOT), P(x, NY, TOP), 1, 'rgba(20,24,38,0.55)');
  for (let h = BOT; h <= TOP + 1e-6; h += 0.2) dotLine(P(L, NY, h), P(R, NY, h), 1, 'rgba(20,24,38,0.55)');
  const band = dotCells(k, 0.08, 2);
  dotLine(q[0], q[1], band, '#ffffff');
  dotLine(q[3], q[2], Math.max(1, band - 1), '#dfe5ee');
  for (const x of [0, 9]) if (x >= L - 1e-6 && x <= R + 1e-6) for (let i = 0; i < 8; i++) { // 안테나
    dotLine(P(x, NY, TOP - 0.2 + i * 0.125), P(x, NY, TOP - 0.1 + i * 0.125), dotCells(k, 0.04, 2), i % 2 ? '#ffffff' : '#e8413c');
  }
}
