// =====================================================================
//  부품 조합 선수 (12/23): 몸통 + 다리 + 팔 + 얼굴형 + 눈 + 눈썹 + 머리 + 앞머리 + 헤어밴드를 겹쳐서 선수 그림을 만들어요
//  - 부품 번호는 js/core/looks.js 가 정해요 (선수에 look 이 있으면 그대로, 없으면 이름으로 정해짐)
//  - 그림: img/players/parts/*.png. 머리 쪽 부품은 모두 같은 크기 타일이라 목 자리만 맞추면 어떤 조합이든 맞아요
//      face/eyes/brow/band.png : 한 줄 = 부품 하나, 칸 6개 = [앞, 뒤, 옆(-14도), 옆(0도), 옆(7도), 옆(14도)]
//      hair.png : 한 줄 = 머리 하나, 앞 6칸 = 몸 뒤에 깔리는 머리, 뒤 6칸 = 머리통 위에 덮는 머리
//      torso.png(목·윗옷·바지) / legs.png(다리·신발) / arms.png : 머리 없는 몸. 위에서부터 체형 0번, 1번, 2번...
//        체형 하나는 [테두리·신발·바지 / 살 / 유니폼 / 옷깃] 겹으로 되어 있어요 (팔의 셋째 겹은 팔꿈치 보호대, 옷깃 겹은 몸통에만). SEC = 한 겹 높이
//  - 살·머리카락·유니폼은 흰색~회색으로 그려 두고 게임에서 색을 곱해요. 그래서 색은 마음대로 바꿀 수 있어요
//  - 그림 칸을 읽지 않고 겹쳐 그리기만 해서, 파일로 바로 열어도(file://) 막히지 않아요
// =====================================================================

// 몸 그림 자리 (칸, 목 자리가 0): t 머리 타일 번호 / top,bot 목에서 머리 끝(든 손)·발끝까지 / ax 발 가운데 / jx,jy 유니폼 가운데
//  arms, torso, hips(바지), legs, over(머리 앞으로 오는 팔) = [그림 x, 그림 y, 너비, 높이, 목에서 x, 목에서 y]
const PARTS_BODY = { SEC: {"arms": 260, "torso": 163, "legs": 161}, man: {
  "front_ready":{"t":0,"top":6,"bot":65,"ax":0.5,"jx":0.1,"jy":17.6,"arms":[402,67,42,46,-21,1],"torso":[234,0,37,40,-18,-6],"hips":[445,117,46,14,-23,29],"legs":[51,125,58,34,-29,32]},
  "front_recv":{"t":0,"top":6,"bot":65,"ax":0.0,"jx":0.7,"jy":19.2,"arms":[323,117,43,37,-21,0],"torso":[78,0,38,41,-18,-6],"hips":[492,117,42,14,-21,28],"legs":[0,125,50,35,-25,31]},
  "front_set":{"t":0,"top":41,"bot":65,"ax":0.5,"jx":0.3,"jy":17.6,"arms":[528,0,70,49,-35,-36],"over":[120,117,70,39,-35,-42],"torso":[0,0,39,42,-19,-6],"hips":[508,149,41,11,-21,30],"legs":[110,125,49,34,-24,32]},
  "front_fists":{"t":0,"top":6,"bot":64,"ax":-0.4,"jx":0.1,"jy":18.5,"arms":[0,232,52,27,-26,-1],"torso":[0,43,37,37,-18,-6],"hips":[476,134,42,13,-21,29],"legs":[270,125,51,32,-25,33]},
  "front_spike":{"t":4,"top":20,"bot":71,"ax":-12.4,"jx":0.0,"jy":19.8,"arms":[191,117,79,39,-39,-21],"torso":[272,0,36,40,-20,-6],"hips":[519,134,34,13,-19,31],"legs":[278,87,43,36,-30,36]},
  "front_block":{"t":0,"top":51,"bot":70,"ax":-1.5,"jx":0.5,"jy":17.7,"arms":[0,0,62,66,-31,-52],"torso":[38,43,39,37,-19,-6],"hips":[394,149,37,12,-17,29],"legs":[322,87,34,36,-16,35]},
  "front_jump":{"t":0,"top":34,"bot":67,"ax":1.5,"jx":0.1,"jy":16.7,"arms":[319,67,82,47,-41,-35],"torso":[40,0,37,42,-18,-6],"hips":[554,134,37,13,-19,28],"legs":[160,125,34,34,-17,34]},
  "front_cheer":{"t":0,"top":21,"bot":69,"ax":-0.2,"jx":0.4,"jy":17.0,"arms":[367,117,80,37,-40,-22],"torso":[78,43,36,37,-17,-6],"hips":[432,149,37,12,-19,29],"legs":[357,87,38,36,-19,34]},
  "side_ready":{"t":3,"top":6,"bot":68,"ax":-6.2,"jx":-6.5,"jy":17.0,"arms":[80,117,39,40,-21,2],"torso":[385,0,38,38,-27,-6],"hips":[535,117,33,14,-28,28],"legs":[273,47,46,38,-30,31]},
  "side_recv":{"t":3,"top":6,"bot":67,"ax":-5.1,"jx":-2.9,"jy":19.2,"arms":[155,232,55,19,-17,-1],"torso":[338,43,40,36,-24,-6],"hips":[470,149,37,12,-24,28],"legs":[320,47,53,38,-33,30]},
  "side_set":{"t":3,"top":44,"bot":69,"ax":0.1,"jx":-0.2,"jy":17.0,"arms":[132,0,51,56,-22,-45],"over":[370,0,26,50,-23,-45],"torso":[379,43,35,36,-20,-6],"hips":[159,117,37,15,-20,27],"legs":[374,47,48,38,-25,32]},
  "side_fists":{"t":3,"top":6,"bot":68,"ax":-2.7,"jx":-1.1,"jy":17.3,"arms":[468,198,52,28,-21,-3],"torso":[115,43,35,37,-22,-6],"hips":[592,134,36,13,-22,28],"legs":[0,47,52,39,-30,30]},
  "side_spike":{"t":5,"top":15,"bot":75,"ax":-15.5,"jx":-0.5,"jy":18.9,"arms":[347,160,78,34,-37,-16],"torso":[349,0,35,39,-20,-6],"hips":[0,149,32,13,-18,31],"legs":[323,0,45,40,-32,36]},
  "side_block":{"t":3,"top":45,"bot":74,"ax":-5.8,"jx":1.8,"jy":17.0,"arms":[184,0,47,55,-18,-43],"over":[599,0,17,49,-18,-46],"torso":[415,43,35,36,-17,-6],"hips":[33,149,33,13,-17,28],"legs":[82,0,36,42,-22,33]},
  "side_jump":{"t":3,"top":33,"bot":73,"ax":-9.5,"jx":2.7,"jy":17.6,"arms":[445,67,72,46,-36,-34],"torso":[151,43,34,37,-16,-6],"hips":[67,149,34,13,-17,29],"legs":[53,47,40,39,-25,35]},
  "side_cheer":{"t":3,"top":26,"bot":72,"ax":4.3,"jx":2.4,"jy":17.4,"arms":[518,67,74,42,-37,-27],"torso":[186,43,34,37,-16,-6],"hips":[102,149,36,13,-17,29],"legs":[423,47,47,38,-21,35]},
  "back_ready":{"t":1,"top":-1,"bot":71,"ax":0.0,"jx":0.2,"jy":16.1,"arms":[521,198,41,28,-20,5],"torso":[117,81,39,32,-19,1],"hips":[197,117,42,15,-21,29],"legs":[0,87,54,37,-27,35]},
  "back_recv":{"t":1,"top":-1,"bot":71,"ax":0.0,"jx":0.1,"jy":16.0,"arms":[113,232,41,21,-21,3],"torso":[157,81,39,31,-20,1],"hips":[569,117,38,14,-19,30],"legs":[55,87,46,37,-23,35]},
  "back_set":{"t":1,"top":33,"bot":71,"ax":-0.5,"jx":-0.1,"jy":16.2,"arms":[87,67,72,48,-36,-34],"torso":[197,81,38,31,-19,1],"hips":[0,134,38,14,-19,30],"legs":[396,87,45,36,-23,36]},
  "back_fists":{"t":1,"top":0,"bot":71,"ax":0.0,"jx":0.1,"jy":16.1,"arms":[53,232,59,26,-29,-1],"torso":[236,81,38,31,-19,1],"hips":[139,149,42,13,-21,30],"legs":[442,87,54,36,-27,36]},
  "back_spike":{"t":1,"top":23,"bot":74,"ax":-1.8,"jx":4.4,"jy":14.3,"arms":[397,0,65,50,-27,-24],"torso":[426,81,36,28,-14,0],"hips":[39,134,32,14,-10,27],"legs":[40,0,41,43,-20,32]},
  "back_block":{"t":1,"top":37,"bot":76,"ax":0.0,"jx":-0.0,"jy":16.8,"arms":[232,0,62,53,-31,-38],"torso":[275,81,38,31,-19,1],"hips":[72,134,37,14,-19,30],"legs":[369,0,34,40,-17,37]},
  "back_jump":{"t":1,"top":32,"bot":76,"ax":-0.2,"jx":-0.1,"jy":16.8,"arms":[160,67,82,48,-41,-33],"torso":[314,81,37,31,-18,1],"hips":[110,134,37,14,-19,30],"legs":[404,0,34,40,-17,37]},
  "back_cheer":{"t":1,"top":34,"bot":76,"ax":0.0,"jx":-0.2,"jy":18.0,"arms":[63,0,68,63,-31,-35],"torso":[40,81,38,34,-19,0],"hips":[182,149,36,13,-18,32],"legs":[471,47,34,38,-17,39]},
  "front_recvPrep":{"t":0,"top":6,"bot":59,"ax":-0.5,"jx":0.6,"jy":15.5,"arms":[91,198,85,32,-42,0],"torso":[530,43,37,35,-18,-6],"hips":[148,134,89,14,-44,26],"legs":[195,125,74,34,-33,26]},
  "front_setOut":{"t":0,"top":36,"bot":69,"ax":0.5,"jx":0.5,"jy":17.3,"arms":[243,67,75,48,-38,-37],"torso":[221,43,39,37,-19,-6],"hips":[238,134,39,14,-19,29],"legs":[497,87,47,36,-23,34]},
  "front_follow":{"t":4,"top":13,"bot":70,"ax":-11.2,"jx":1.1,"jy":18.1,"arms":[448,117,87,37,-41,-14],"torso":[424,0,41,38,-21,-6],"hips":[278,134,37,14,-21,30],"legs":[506,47,48,38,-33,33]},
  "front_hit":{"t":5,"top":26,"bot":75,"ax":-11.9,"jx":0.9,"jy":19.2,"arms":[0,67,86,49,-43,-27],"torso":[309,0,39,40,-21,-6],"hips":[240,117,39,15,-21,31],"legs":[94,47,47,39,-31,37]},
  "front_land":{"t":0,"top":6,"bot":69,"ax":-7.9,"jx":-0.7,"jy":16.0,"arms":[426,160,83,34,-44,0],"torso":[568,43,38,35,-21,-6],"hips":[0,117,88,16,-49,25],"legs":[163,0,65,41,-44,29]},
  "front_approach":{"t":0,"top":21,"bot":70,"ax":3.4,"jx":0.8,"jy":17.0,"arms":[52,160,94,36,-46,-22],"torso":[261,43,37,37,-17,-6],"hips":[280,117,38,15,-18,28],"legs":[142,47,35,39,-17,32]},
  "front_sad":{"t":2,"top":6,"bot":67,"ax":2.4,"jx":3.0,"jy":15.8,"arms":[147,160,54,36,-27,-3],"torso":[0,81,39,35,-18,-6],"hips":[538,81,46,17,-23,25],"legs":[439,0,41,40,-20,28]},
  "side_recvPrep":{"t":3,"top":6,"bot":66,"ax":-6.8,"jx":-5.0,"jy":16.4,"arms":[0,198,90,33,-52,-2],"torso":[451,43,40,36,-26,-6],"hips":[319,117,45,15,-29,27],"legs":[481,0,62,40,-39,27]},
  "side_setOut":{"t":3,"top":35,"bot":78,"ax":-0.9,"jx":-0.0,"jy":21.1,"arms":[463,0,64,50,-30,-35],"torso":[117,0,36,41,-20,-6],"hips":[316,134,37,14,-21,32],"legs":[178,47,46,39,-25,40]},
  "side_follow":{"t":5,"top":11,"bot":79,"ax":-13.5,"jx":1.5,"jy":20.6,"arms":[536,117,81,37,-38,-12],"torso":[154,0,40,41,-20,-6],"hips":[89,117,36,16,-18,32],"legs":[229,0,46,41,-30,39]},
  "side_hit":{"t":5,"top":19,"bot":80,"ax":-13.7,"jx":2.2,"jy":20.3,"arms":[0,117,79,42,-37,-20],"torso":[195,0,38,41,-20,-6],"hips":[585,81,35,17,-17,32],"legs":[276,0,46,41,-30,40]},
  "side_land":{"t":3,"top":6,"bot":73,"ax":-11.1,"jx":-4.6,"jy":17.4,"arms":[202,160,72,36,-47,-1],"torso":[299,43,38,37,-26,-6],"hips":[365,117,37,15,-26,28],"legs":[119,0,43,42,-27,32]},
  "side_blockPrep":{"t":3,"top":17,"bot":73,"ax":-1.4,"jx":-1.1,"jy":17.6,"arms":[510,160,72,34,-36,-18],"torso":[466,0,39,38,-21,-6],"hips":[219,149,35,13,-21,30],"legs":[225,47,47,39,-26,35]},
  "side_approach":{"t":3,"top":6,"bot":73,"ax":8.0,"jx":-4.2,"jy":17.5,"arms":[275,160,71,35,-43,-2],"torso":[506,0,38,38,-26,-6],"hips":[126,117,32,16,-26,28],"legs":[544,0,64,40,-46,34]},
  "side_sad":{"t":2,"top":6,"bot":69,"ax":-4.8,"jx":-4.0,"jy":15.6,"arms":[271,117,51,38,-34,-4],"torso":[492,43,37,36,-24,-6],"hips":[403,117,41,15,-28,25],"legs":[555,47,39,38,-25,32]},
  "back_recvPrep":{"t":1,"top":-1,"bot":63,"ax":1.0,"jx":0.9,"jy":14.7,"arms":[232,198,81,30,-40,1],"torso":[463,81,35,28,-17,1],"hips":[354,134,44,14,-21,28],"legs":[545,87,66,36,-32,28]},
  "back_setOut":{"t":1,"top":38,"bot":75,"ax":1.0,"jx":1.0,"jy":16.0,"arms":[295,0,74,51,-36,-39],"torso":[79,81,37,33,-17,-1],"hips":[255,149,36,13,-17,30],"legs":[595,47,34,38,-16,38]},
  "back_approach":{"t":1,"top":-1,"bot":72,"ax":-1.2,"jx":-0.4,"jy":14.9,"arms":[177,198,54,32,-26,2],"torso":[388,81,37,29,-19,1],"hips":[399,134,38,14,-19,28],"legs":[0,0,39,46,-18,27]},
  "back_land":{"t":1,"top":3,"bot":66,"ax":3.2,"jx":-0.9,"jy":14.5,"arms":[384,198,83,29,-41,-4],"torso":[499,81,38,28,-18,1],"hips":[438,134,37,14,-17,28],"legs":[102,87,40,37,-16,30]},
  "back_blockPrep":{"t":1,"top":13,"bot":71,"ax":-0.5,"jx":-0.4,"jy":15.1,"arms":[314,198,69,30,-35,-14],"torso":[352,81,35,30,-18,0],"hips":[292,149,39,13,-20,29],"legs":[143,87,35,37,-18,35]},
  "side_runA":{"t":3,"top":6,"bot":71,"ax":-11.6,"jx":-1.6,"jy":17.5,"arms":[0,160,51,37,-29,-2],"torso":[545,0,36,38,-23,-6],"hips":[332,149,30,13,-25,29],"legs":[179,87,36,37,-30,35]},
  "side_runB":{"t":3,"top":6,"bot":71,"ax":-0.7,"jx":-7.0,"jy":15.7,"arms":[563,198,44,28,-25,0],"torso":[582,0,35,38,-23,-6],"hips":[363,149,30,13,-22,30],"legs":[216,87,61,37,-40,35]} } };

const PART_TILE = { W: 88, H: 86, X: 44, Y: 66 }; // 머리 타일 크기와 그 안의 목 자리 (칸)
const PARTS_H = 110; // 선수 키에 맞출 칸 수
const PART_SKIN = ['#ffceb4', '#ffbc9a', '#f5aa84', '#d89670', '#aa6e50', '#764c3a'];
const PART_HAIR = ['#3c3c56', '#5c423a', '#865c40', '#b07e50', '#ecc478', '#a04a38', '#f0e2be'];
const PART_BAND = [null, '#ffffff', '#34343e', 'kit'];
const PART_BUZZ = 20, PART_BUZZ_ROW = 27; // 삭발: 머리 모양 번호와 hair.png 줄. 두피가 비쳐 보이게 머리색에 살색을 섞어요
const PART_LAYERS = { torso: 4, legs: 3, arms: 3 }; // 체형 하나에 들어 있는 겹 수
const PART_FRONT0 = 22; // hair.png 에서 앞머리가 시작하는 줄 (앞의 0~21 줄 = 묶은 머리·단발·내린 머리)
const PART_SAD_BROW = 8;
const PART_SHADE = 'rgba(170,62,50,0.34)'; // 머리카락 아래 이마, 턱 아래 목에 지는 그늘

const partsImg = (n) => artImage('img/players/parts/' + n + '.png');
const PARTS_FILES = ['torso', 'legs', 'arms', 'face', 'eyes', 'brow', 'hair', 'band'];
PARTS_FILES.forEach(partsImg); // 페이지를 열 때 미리 불러오기

function partCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}
// 그림 한 조각을 색을 곱해서 잘라 오기 (색이 없으면 그대로)
function partPiece(im, sx, sy, w, h, color) {
  const [c, g] = partCanvas(w, h);
  g.drawImage(im, sx, sy, w, h, 0, 0, w, h);
  if (color) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(im, sx, sy, w, h, 0, 0, w, h);
  }
  return c;
}

// 색 두 개 섞기. t = 두 번째 색의 비율
function mixColor(a, b, t) {
  const v = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return 'rgb(' + [0, 1, 2].map((i) => Math.round(v(a, i) * (1 - t) + v(b, i) * t)).join(',') + ')';
}

// 그늘: src 그림을 아래로 dy 칸 내려 어두운 살색으로 만들고, clip 그림 안쪽만 남겨요 (둘 다 g 를 받아 그리는 함수)
function partShade(w, h, dy, src, clip) {
  const [c, g] = partCanvas(w, h);
  g.translate(0, dy); src(g); g.translate(0, -dy);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = PART_SHADE; g.fillRect(0, 0, w, h);
  const [c2, g2] = partCanvas(w, h);
  clip(g2);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(c2, 0, 0);
  return c;
}

const partsCache = new Map();
// 선수 한 동작 그림. key = 'front_ready' 같은 동작 이름. 아직 그림을 불러오는 중이면 null
function partsFrame(look, kit, key) {
  const m = PARTS_BODY.man[key];
  const ims = {};
  for (const n of PARTS_FILES) if (!(ims[n] = partsImg(n))) return null;
  const num = (k) => look[k] || 0;
  const id = [num('skin'), num('hairColor'), num('band'), num('style'), num('front'), num('down'), num('face'), num('eyes'), num('brow'), num('torso'), num('limb'), num('pads'), num('wide'), kit.fill, kit.text, key].join('|');
  let f = partsCache.get(id);
  if (f) return f;
  if (partsCache.size > 3000) partsCache.clear();

  const { W, H, X, Y } = PART_TILE, t = m.t, back = t === 1;
  const boxes = [m.torso, m.hips, m.legs, m.arms, m.over].filter(Boolean);
  const cx = Math.max(X, ...boxes.map((q) => -q[4])), cy = Math.max(Y, ...boxes.map((q) => -q[5])); // 완성 그림 안의 목 자리
  const [c, g] = partCanvas(cx + Math.max(W - X, ...boxes.map((q) => q[4] + q[2])), cy + Math.max(H - Y, ...boxes.map((q) => q[5] + q[3])));
  const skin = PART_SKIN[num('skin')], buzz = num('style') === PART_BUZZ;
  const hair = PART_HAIR[num('hairColor')], hairTop = buzz ? mixColor(hair, skin, 0.3) : hair;
  const styleRow = buzz ? PART_BUZZ_ROW : num('style');
  const raw = (to, n, row, col = t) => to.drawImage(ims[n], col * W, row * H, W, H, cx - X, cy - Y, W, H);
  const tile = (n, row, color, col = t) => g.drawImage(partPiece(ims[n], col * W, row * H, W, H, color), cx - X, cy - Y);
  // 몸 부위 하나 그리기. q = 그림 자리, v = 체형 번호, only = 그 겹만 (흰색 그대로)
  const body = (n, q, v, to = g, only = -1) => {
    for (let k = 0; k < PART_LAYERS[n]; k++) {
      if (only >= 0 && k !== only) continue;
      if (n === 'arms' && k === 2 && !num('pads')) continue; // 팔꿈치 보호대 없는 선수
      const color = only >= 0 || (n === 'arms' && k === 2) ? null : [null, skin, kit.fill, kit.text][k];
      to.drawImage(partPiece(ims[n], q[0], q[1] + (v * PART_LAYERS[n] + k) * PARTS_BODY.SEC[n], q[2], q[3], color), cx + q[4], cy + q[5]);
    }
  };
  const torso = num('torso'), limb = num('limb');
  const downRow = num('down') ? 19 + num('down') : -1; // 20 어깨까지, 21 길게

  if (!back) {
    if (downRow > 0) tile('hair', downRow, hair);
    tile('hair', styleRow, hairTop);
  }
  body('legs', m.legs, limb);
  body('torso', m.hips, torso); // 바지(골반)는 몸통 체형을 따라가요
  body('torso', m.torso, torso);
  body('arms', m.arms, limb);
  // 등번호를 찍을 유니폼 자리: 윗옷에서 팔과 머리가 덮은 곳을 뺀 것
  const [mask, mg] = partCanvas(c.width, c.height);
  body('torso', m.torso, torso, mg, 2);
  mg.globalCompositeOperation = 'destination-out';
  for (const k of [0, 1]) body('arms', m.arms, limb, mg, k);
  const cover = (n, row, col = t) => raw(mg, n, row, col);
  if (!back) g.drawImage(partShade(c.width, c.height, 4, (q) => raw(q, 'face', num('face')), (q) => body('torso', m.torso, torso, q, 1)), 0, 0);
  tile('face', num('face'), skin); cover('face', num('face'));
  if (back) {
    if (downRow > 0) { tile('hair', downRow, hair, t + 6); cover('hair', downRow, t + 6); }
    tile('hair', styleRow, hairTop, t + 6); cover('hair', styleRow, t + 6);
  } else {
    const topRow = num('front') ? PART_FRONT0 + num('front') - 1 : styleRow;
    if (!buzz) g.drawImage(partShade(c.width, c.height, 2, (q) => raw(q, 'hair', topRow, t + 6), (q) => raw(q, 'face', num('face'))), 0, 0);
    tile('eyes', num('eyes'));
    tile('brow', /_sad$/.test(key) ? PART_SAD_BROW : num('brow'), hair);
    tile('hair', topRow, hairTop, t + 6);
    const bc = PART_BAND[num('band')];
    if (bc) tile('band', num('wide'), bc === 'kit' ? kit.fill : bc);
    if (m.over) body('arms', m.over, limb);
  }
  f = { im: c, mask, H: PARTS_H, key, h: 120, ay: cy + m.bot, ax: cx + m.ax, jx: cx + m.jx, jy: cy + m.jy };
  partsCache.set(id, f);
  return f;
}
