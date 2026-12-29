// =====================================================================
//  그림 파일을 쓰는 선수: img/players/ 의 동작 그림 고르기, 팀 색 칠하기, 등번호 찍기
//  - 그림마다의 크기·발 위치 숫자는 js/view/art-data.js
//  - 기본 선수 그림은 큰 그림 두 장으로 묶어 둬요 (tools/pack-art.py, 자리는 js/view/art-sheet.js). 동작 그림을 넣거나 고치면 다시 묶기!
//  - 화면에 붙이는 곳은 js/view/sprites.js blitSprite, js/view/hd2d.js
// =====================================================================

// ---------- AI 그림 선수 ----------
//  힉스필드(이미지 AI)로 만든 동작 그림을 코드 도트 대신 붙여요. 누가 어떤 그림을 쓰는지는 ART_PLAYERS.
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
//  avatar = 12/21, 자기 그림이 없는 선수 모두가 쓰는 기본 선수. 파란 옷을 그린 뒤 팀 옷 색으로 바꿔 칠해요(ART_TINT)
//    12/25 머리·눈·눈썹을 뺀 대머리 그림으로 바꾸고, 선수마다 다른 머리·얼굴을 겹쳐요(js/view/look.js). bh = 대머리 키(번호 크기 계산용)
//    12/24 달리기·옆걸음(<방향>_run0…, <방향>_shuffle0…)과 스파이크·팁·서브·디그·다이빙·넘어짐 전용 그림 추가. 다른 선수는 아직 비슷한 동작을 빌려 써요(ART_FALLBACK)
// 선수 이름 → 그림 묶음(폴더). 12/20 7등신도 만들어 비교했는데 사용자가 3등신으로 정했어요
//  12/25 모든 선수가 기본 몸 하나에 머리·눈·눈썹만 다른 그림을 쓰게 돼서(js/view/look.js) 지금은 비어 있어요.
//  예전에 통째로 그린 네 명으로 되돌리려면: { '백채림': 'baek', '인쿠시': 'ink', '츠바키': 'tsu', '황연주': 'hwang' }
const ART_PLAYERS = {};
// 자기 그림이 없는 선수는 기본 선수 그림(대머리)에 선수마다 다른 머리·얼굴을 겹쳐 써요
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
  const mask = kitMask(folder, key);
  if (!mask) return im; // 옷 그림을 아직 불러오는 중이면 원래 색으로
  const ck = folder + key + color;
  let c = tintCache.get(ck);
  if (c) return c;
  const w = im.width, h = im.height;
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
  stand: 'ready', ready0: 'ready', ready1: 'ready', serveHold: 'hold', // 서브 전: 앞으로 뻗은 손 위에 공을 들고 있어요
  shuffle0: 'fists', shuffle1: 'ready', run0: 'fists', run1: 'ready', run2: 'fists', run3: 'ready',
  recvPrep: 'recvPrep', recv: 'recv', recvSide: 'reach', dig: 'dig', leap: 'leap', stretch: 'slide', getUp: 'getUp',
  tumble: 'tumble', sit: 'sit', standUp: 'standUp',
  digIn: 'digIn', reachIn: 'reachIn', recvIn: 'recvIn', recvOut: 'recvOut', setEnd: 'setEnd', blockLoad: 'blockLoad', blockRise: 'blockRise', blockDown: 'blockDown',
  setPrep: 'setPrep', set: 'set', setOut: 'setOut', tossUp: 'tossUp',
  tossCock: 'tossCock', standHit: 'serveHit', standFollow: 'serveEnd', underBack: 'underBack', underHit: 'underHit', underEnd: 'underEnd',
  approach1: 'approach1', approach2: 'approach2', approach: 'crouch', rise: 'rise',
  cock: 'cock', hit: 'hit', tipHit: 'tip', follow: 'follow', land: 'land',
  blockPrep: 'blockPrep', blockUp: 'block', cheer0: 'cheer', cheer1: 'fists', sad: 'sad', watch: 'stand',
};
// 그 방향에 그림이 없을 때 대신 쓸 동작
const ART_FALLBACK = {
  digIn: 'recvIn', reachIn: 'recvIn', recvIn: 'recvPrep', recvOut: 'recv', setEnd: 'blockPrep', blockLoad: 'blockPrep', blockRise: 'blockPrep', blockDown: 'land',
  hold: 'recv', reach: 'recv', dig: 'recv', leap: 'recv', slide: 'recv', getUp: 'land', tumble: 'ready', sit: 'recv', standUp: 'land',
  tossUp: 'set', tossCock: 'spike', serveHit: 'hit', serveEnd: 'follow', underBack: 'ready', underHit: 'recv', underEnd: 'recv',
  approach1: 'approach', approach2: 'approach', crouch: 'approach', cock: 'spike', tip: 'hit',
  setPrep: 'set', rise: 'jump', follow: 'hit', hit: 'spike', approach: 'recvPrep', recvPrep: 'ready', land: 'ready', blockPrep: 'fists', setOut: 'block', sad: 'ready', stand: 'ready', cheer: 'jump' };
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
// 동작 그림 한 장: kind 'body' = 몸, 'kit' = 옷 칸. 불러오는 중이면 null
//  묶은 그림이 있으면 거기서 그 칸만 잘라서(처음 쓸 때 한 번) 쓰고, 없으면 파일을 따로 받아요
const artCuts = new Map();
function artPart(folder, key, kind) {
  const sheet = ART_SHEETS[folder], cell = sheet && sheet[key], kit = kind === 'kit';
  if (!cell) return artImage('img/players/' + folder + (kit ? '/kit/' : '/') + key + '.png');
  const ck = folder + kind + key;
  let c = artCuts.get(ck);
  if (c) return c;
  const im = artImage('img/players/' + folder + (kit ? '/sheet-kit.webp' : '/sheet.webp'));
  if (!im) return null;
  const [x, y, w, h] = cell;
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h);
  artCuts.set(ck, c);
  return c;
}
const artBody = (folder, key) => artPart(folder, key, 'body');
const kitMask = (folder, key) => artPart(folder, key, 'kit');
// 페이지를 열 때 그림을 전부 미리 불러와요 (처음 쓰는 동작에서 코드 도트가 잠깐 튀어나오지 않게)
function loadArtSet(folder) {
  for (const key of Object.keys(ART_SETS[folder].man)) { artBody(folder, key); kitMask(folder, key); } // 옷 칸 그림은 팀 색 칠하기·등번호에 써요
}
for (const folder of new Set([ART_DEFAULT, ...Object.values(ART_PLAYERS)])) loadArtSet(folder);
if (realBody) loadArtSet('real'); // 시험 그림은 켰을 때만
function setRealBody(on) {
  realBody = on;
  save('vb_realbody_v1', on);
  if (on) loadArtSet('real');
}
// 여러 장짜리 달리기(run0, run1 …)·옆걸음(shuffle0 …) 그림: 방향마다 장수가 달라도 돼요. 없는 선수는 0
const cycleLen = (man, name) => { let n = 0; while (man[name + n]) n++; return n; };
const artLies = (p) => !!ART_SETS[artSetOf(p)].man.side_slide; // 다이빙·넘어짐 그림이 있는 선수
const artRuns = (p) => !!ART_SETS[artSetOf(p)].man.front_run0;
const artLast = new WeakMap(); // 선수마다 마지막으로 그린 그림 (새 그림이 아직 안 불러와졌으면 이걸 그대로 써요)
// 때리는 팔: 기본 그림은 모두 오른손으로 쳐요. 옆모습에는 왼손으로 치는 그림(side_<동작>L)도 있어서,
//  왼쪽을 볼 때(뒤집혀서 손이 바뀜)와 왼손잡이일 때 알맞은 쪽을 골라요. 앞·뒷모습은 왼손잡이일 때만 뒤집어요
//  L 그림이 없는 선수(예전 그림)는 그대로 그려요
const HAND_ACTS = /_(cock|hit|follow|tip|tossUp|tossCock|serveHit|serveEnd|underBack|underHit|underEnd)L?$/;
const artHands = (folder) => !!ART_SETS[folder].man.side_hitL;
// 앞·뒷모습 때리는 그림을 뒤집을지: true/false, 손과 상관없는 그림이면 null
const artHandFlip = (p, art) => (artHands(art.folder) && HAND_ACTS.test(art.key) && !art.key.startsWith('side') ? handOf(p) === 'L' : null);
// left = 화면 왼쪽을 보는 옆모습인지 (그릴 때 뒤집어요), back = 그림의 왼쪽으로 움직이는지 (옆걸음 그림을 거꾸로 넘겨요)
function artFrame(p, d, fr, kit, left = false, back = false) {
  const folder = artSetOf(p);
  if (!folder) return null;
  const style = folder === ART_DEFAULT ? styleOf(p) : null; // 머리·얼굴을 겹치는 선수 (js/view/look.js)
  // 동작 그림 한 장 (아직 불러오는 중이면 null)
  const paint = (k) => {
    if (style) return lookArt(style, folder, k, kit && kit.fill);
    const im = artBody(folder, k);
    return im && ART_TINT[folder] && kit ? tintedArt(im, folder, k, kit.fill) : im;
  };
  const lastKey = baseOf(p);
  const { man, H } = ART_SETS[folder];
  const name = fr.w >= 0.5 ? fr.b : fr.a;
  let act = ART_POSE[name] || 'ready';
  let dir = d;
  if (d === 'side') {
    // 옆모습: 달리기는 2장으로 번갈아. 다른 동작은 옆모습 그림이 있으면(비슷한 동작 포함) 쓰고, 없으면 앞모습 그림을 써요
    // 스파이크 도움닫기는 도움닫기 그림(side_approach)이 있으면 그걸로
    if (/^run|^shuffle/.test(name) || (/^approach/.test(name) && !man['side_' + act] && !man.side_approach)) act = /[13]$|approach2/.test(name) ? 'runB' : 'runA';
    else {
      let a = act;
      for (let n = 0; n < 6 && !man['side_' + a]; n++) a = ART_FALLBACK[a] || 'ready';
      if (man['side_' + a]) act = a;
      else {
        // 옆모습 그림이 없으면 비스듬한 앞모습(q_), 그것도 없으면 정면
        a = act;
        for (let n = 0; n < 6 && !man['q_' + a]; n++) a = ART_FALLBACK[a] || 'ready';
        if (man['q_' + a]) { dir = 'q'; act = a; } else dir = 'front';
      }
    }
  }
  let key = dir + '_' + act;
  const len = fr.move ? cycleLen(man, d + '_' + fr.move) : 0;
  if (len) {
    const n = Math.floor((((fr.step % 1) + 1) % 1) * len);
    // 옆걸음 순서: 0 벌리기 → 1 뒤따르는 발 당기기 → 2 모으기 → 3 앞발 내딛기 (그림의 오른쪽으로 갈 때)
    key = d + '_' + fr.move + (back && fr.move === 'shuffle' ? (len - n) % len : n);
  }
  for (let n = 0; n < 6 && !man[key]; n++) { act = ART_FALLBACK[act] || 'ready'; key = dir + '_' + act; }
  if (dir === 'side' && left !== (handOf(p) === 'L') && man[key + 'L']) key += 'L';
  const im = man[key] && paint(key);
  if (im) { const f = { im, H, key, folder, style, ...man[key] }; artLast.set(lastKey, f); return f; }
  // 아직 불러오는 중: 마지막 그림 → 같은 방향 준비 자세 → 그래도 없으면 코드 도트
  const last = artLast.get(lastKey), ready = !last && paint(dir + '_ready');
  return last || (ready ? { im: ready, H, key: dir + '_ready', folder, style, ...man[dir + '_ready'] } : null);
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
// 번호 도장: 번호만 찍힌 작은 그림(테두리 1칸 포함)과, 선수 그림에서 찍을 자리 { im, x, y } (왼쪽 위 칸)
const stamps = new Map();
function numStamp(art, num, color) {
  const dir = art.key.split('_')[0];
  const px = Math.max(1, Math.round(((art.bh || art.h) * (NUM_SIZE[dir] || 0.1)) / 5)); // 숫자 한 칸 = 그림 몇 칸
  const sx = dir === 'side' || dir === 'q' ? Math.max(1, Math.round(px * 0.7)) : px; // 가로 칸 크기
  const str = String(num);
  const tw = str.length * 3 * sx + (str.length - 1) * sx, th = 5 * px;
  const ck = [str, color, px, sx].join();
  let im = stamps.get(ck);
  if (!im) {
    im = document.createElement('canvas'); im.width = tw + 2; im.height = th + 2;
    const g = im.getContext('2d');
    const cells = (fn) => [...str].forEach((d, i) => {
      const bits = NUM_DOTS[d] || '';
      for (let k = 0; k < 15; k++) if (bits[k] === '1') fn(1 + i * 4 * sx + (k % 3) * sx, 1 + Math.floor(k / 3) * px);
    });
    g.fillStyle = 'rgba(20,20,30,0.55)';
    cells((x, y) => g.fillRect(x - 1, y - 1, sx + 2, px + 2));
    g.fillStyle = color;
    cells((x, y) => g.fillRect(x, y, sx, px));
    stamps.set(ck, im);
  }
  return { im, x: Math.round(art.jx - tw / 2) - 1, y: Math.round(art.jy - th / 2) - 1 };
}
const artKit = (art) => (art.style ? lookKit(art.style, art.folder, art.key) : kitMask(art.folder, art.key)); // 번호를 찍을 수 있는 옷 칸
function numberedArt(art, num, color, flipX) {
  const mask = artKit(art);
  if (!mask || art.jx == null) return art.im;
  let byIm = numCache.get(art.im);
  if (!byIm) { byIm = new Map(); numCache.set(art.im, byIm); }
  const ck = num + color + (flipX ? 'm' : '');
  let c = byIm.get(ck);
  if (c) return c;
  const w = art.im.width, h = art.im.height, st = numStamp(art, num, color);
  const mk = (n) => { const k = numScratch[n]; k.width = w; k.height = h; return [k, k.getContext('2d')]; }; // 크기를 넣으면 깨끗이 지워져요
  // 1) 번호 도장. 그림을 좌우로 뒤집어 그릴 때는 글자가 바로 보이게 미리 뒤집어 둬요
  const [L, l] = mk(0);
  if (flipX) { l.translate(2 * st.x + st.im.width, 0); l.scale(-1, 1); }
  l.drawImage(st.im, st.x, st.y);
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

// 미리 만들어 두기 (입체 도트 시점 js/view/hd2d.js): 이 선수가 쓰는 그림 이름들, 그중 하나를 팀 색까지 칠한 그림과 옷 칸 그림
//  번호는 그래픽카드가 그릴 때 찍어요(hd2d.js lit)
//  artReady 는 그림 파일을 아직 불러오는 중이면 null
const LIBERO_SKIPS = /_(cock|hit|follow|tip|toss|serve|under|block|approach|crouch|rise)/; // 리베로는 서브·스파이크·블록을 안 해요
const artKeys = (p) => Object.keys(ART_SETS[artSetOf(p)].man).filter((k) => !(p.pos === 'L' && isLibero(p)) || !LIBERO_SKIPS.test(k));
// 같은 값이면 그림을 같이 써요 (그림 묶음 + 겉모습 + 팀 색)
const artId = (p, kit) => { const f = artSetOf(p); return f + (f === ART_DEFAULT ? styleOf(p).id : '') + (ART_TINT[f] ? kit.fill : ''); };
function artReady(p, kit, key) {
  const folder = artSetOf(p), style = folder === ART_DEFAULT ? styleOf(p) : null;
  const file = artBody(folder, key), mask = artKit({ style, folder, key });
  if (!file || !mask) return null;
  const im = style ? lookArt(style, folder, key, kit.fill) : ART_TINT[folder] ? tintedArt(file, folder, key, kit.fill) : file;
  return im ? [im, mask] : null;
}
