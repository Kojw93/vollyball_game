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
const PARTS_BODY = { SEC: {"arms": 296, "torso": 165, "legs": 161}, man: {
  "front_ready":{"t":0,"top":10,"bot":65,"ax":0.5,"jx":-0.2,"jy":16.0,"arms":[216,0,42,57,-21,-10],"torso":[234,0,37,40,-18,-6],"hips":[445,119,46,14,-23,29],"legs":[51,125,58,34,-29,32]},
  "front_recv":{"t":0,"top":10,"bot":65,"ax":0.0,"jx":1.4,"jy":18.1,"arms":[504,85,43,47,-21,-10],"torso":[78,0,38,41,-18,-6],"hips":[492,119,42,14,-21,28],"legs":[0,125,50,35,-25,31]},
  "front_set":{"t":0,"top":41,"bot":65,"ax":0.5,"jx":0.3,"jy":17.0,"arms":[359,0,70,53,-35,-40],"over":[341,184,70,39,-35,-42],"torso":[0,0,39,42,-19,-6],"hips":[508,151,41,11,-21,30],"legs":[110,125,49,34,-24,32]},
  "front_fists":{"t":0,"top":10,"bot":64,"ax":-0.4,"jx":0.1,"jy":18.5,"arms":[81,227,52,36,-26,-10],"torso":[73,43,37,37,-18,-6],"hips":[476,136,42,13,-21,29],"legs":[270,125,51,32,-25,33]},
  "front_spike":{"t":4,"top":20,"bot":71,"ax":-12.4,"jx":0.0,"jy":19.8,"arms":[412,184,79,39,-39,-21],"torso":[272,0,36,40,-20,-6],"hips":[519,136,34,13,-19,31],"legs":[278,87,43,36,-30,36]},
  "front_block":{"t":0,"top":51,"bot":70,"ax":-1.5,"jx":0.5,"jy":17.7,"arms":[84,0,62,66,-31,-52],"torso":[111,43,39,37,-19,-6],"hips":[394,151,37,12,-17,29],"legs":[322,87,34,36,-16,35]},
  "front_jump":{"t":0,"top":34,"bot":67,"ax":1.5,"jx":0.1,"jy":16.4,"arms":[548,85,82,47,-41,-35],"torso":[40,0,37,42,-18,-6],"hips":[554,136,37,13,-19,28],"legs":[160,125,34,34,-17,34]},
  "front_cheer":{"t":0,"top":21,"bot":69,"ax":-0.2,"jx":0.4,"jy":16.7,"arms":[0,227,80,37,-40,-22],"torso":[151,43,36,37,-17,-6],"hips":[432,151,37,12,-19,29],"legs":[357,87,38,36,-19,34]},
  "side_ready":{"t":3,"top":10,"bot":68,"ax":-6.2,"jx":-6.6,"jy":17.2,"arms":[493,0,39,52,-21,-10],"torso":[385,0,38,38,-27,-6],"hips":[535,119,33,14,-28,28],"legs":[273,47,46,38,-30,31]},
  "side_recv":{"t":3,"top":10,"bot":67,"ax":-5.1,"jx":-2.9,"jy":19.2,"arms":[70,265,56,28,-18,-10],"torso":[490,43,40,36,-24,-6],"hips":[470,151,37,12,-24,28],"legs":[320,47,53,38,-33,30]},
  "side_set":{"t":3,"top":44,"bot":69,"ax":0.1,"jx":-0.4,"jy":17.1,"arms":[259,0,51,56,-22,-45],"over":[75,85,26,50,-23,-45],"torso":[531,43,35,36,-20,-6],"hips":[159,119,37,15,-20,27],"legs":[374,47,48,38,-25,32]},
  "side_fists":{"t":3,"top":10,"bot":68,"ax":-2.7,"jx":-1.3,"jy":17.6,"arms":[452,227,52,35,-21,-10],"torso":[188,43,35,37,-22,-6],"hips":[592,136,36,13,-22,28],"legs":[0,47,52,39,-30,30]},
  "side_spike":{"t":5,"top":18,"bot":75,"ax":-15.5,"jx":-0.5,"jy":18.9,"arms":[134,227,78,36,-37,-18],"torso":[349,0,35,39,-20,-6],"hips":[0,151,32,13,-18,31],"legs":[323,0,45,40,-32,36]},
  "side_block":{"t":3,"top":45,"bot":74,"ax":-5.8,"jx":1.8,"jy":17.0,"arms":[311,0,47,55,-18,-43],"over":[167,85,17,49,-18,-46],"torso":[567,43,35,36,-17,-6],"hips":[33,151,33,13,-17,28],"legs":[82,0,36,42,-22,33]},
  "side_jump":{"t":3,"top":33,"bot":73,"ax":-9.5,"jx":2.8,"jy":17.4,"arms":[0,137,72,46,-36,-34],"torso":[224,43,34,37,-16,-6],"hips":[67,151,34,13,-17,29],"legs":[53,47,40,39,-25,35]},
  "side_cheer":{"t":3,"top":26,"bot":72,"ax":4.3,"jx":2.4,"jy":17.5,"arms":[554,137,74,42,-37,-27],"torso":[259,43,34,37,-16,-6],"hips":[102,151,36,13,-17,29],"legs":[423,47,47,38,-21,35]},
  "back_ready":{"t":1,"top":10,"bot":71,"ax":0.0,"jx":0.1,"jy":15.3,"arms":[253,137,41,44,-20,-11],"torso":[424,0,39,38,-19,-5],"hips":[197,119,42,15,-21,29],"legs":[0,87,54,37,-27,35]},
  "back_recv":{"t":1,"top":10,"bot":71,"ax":0.0,"jx":0.1,"jy":15.2,"arms":[505,227,41,35,-21,-11],"torso":[294,43,39,37,-20,-5],"hips":[569,119,38,14,-19,30],"legs":[55,87,46,37,-23,35]},
  "back_set":{"t":1,"top":33,"bot":71,"ax":-0.5,"jx":-0.1,"jy":15.8,"arms":[272,85,72,48,-36,-34],"torso":[270,82,38,34,-19,-2],"hips":[0,136,38,14,-19,30],"legs":[396,87,45,36,-23,36]},
  "back_fists":{"t":1,"top":10,"bot":71,"ax":0.0,"jx":-0.1,"jy":15.2,"arms":[213,227,59,36,-29,-11],"torso":[334,43,38,37,-19,-5],"hips":[139,151,42,13,-21,30],"legs":[442,87,54,36,-27,36]},
  "back_spike":{"t":1,"top":25,"bot":74,"ax":-1.8,"jx":4.7,"jy":13.8,"arms":[533,0,65,52,-27,-26],"torso":[501,82,36,31,-14,-3],"hips":[39,136,32,14,-10,27],"legs":[40,0,41,43,-20,32]},
  "back_block":{"t":1,"top":37,"bot":76,"ax":0.0,"jx":-0.0,"jy":16.6,"arms":[430,0,62,53,-31,-38],"torso":[348,82,38,33,-19,-1],"hips":[72,136,37,14,-19,30],"legs":[369,0,34,40,-17,37]},
  "back_jump":{"t":1,"top":32,"bot":76,"ax":-0.2,"jx":-0.1,"jy":16.7,"arms":[345,85,82,48,-41,-33],"torso":[387,82,37,33,-18,-1],"hips":[110,136,37,14,-19,30],"legs":[404,0,34,40,-17,37]},
  "back_cheer":{"t":1,"top":34,"bot":76,"ax":0.0,"jx":-0.2,"jy":17.9,"arms":[147,0,68,63,-31,-35],"torso":[462,82,38,32,-19,2],"hips":[182,151,36,13,-18,32],"legs":[471,47,34,38,-17,39]},
  "front_recvPrep":{"t":0,"top":10,"bot":59,"ax":-0.5,"jx":0.6,"jy":13.4,"arms":[0,184,85,42,-42,-10],"torso":[79,82,37,35,-18,-6],"hips":[148,136,89,14,-44,26],"legs":[195,125,74,34,-33,26]},
  "front_setOut":{"t":0,"top":36,"bot":69,"ax":0.5,"jx":0.5,"jy":16.1,"arms":[428,85,75,48,-38,-37],"torso":[373,43,39,37,-19,-6],"hips":[238,136,39,14,-19,29],"legs":[497,87,47,36,-23,34]},
  "front_follow":{"t":4,"top":15,"bot":70,"ax":-11.2,"jx":1.0,"jy":18.0,"arms":[492,184,87,39,-41,-16],"torso":[464,0,41,38,-21,-6],"hips":[278,136,37,14,-21,30],"legs":[506,47,48,38,-33,33]},
  "front_hit":{"t":5,"top":26,"bot":75,"ax":-11.9,"jx":0.9,"jy":19.1,"arms":[185,85,86,49,-43,-27],"torso":[309,0,39,40,-21,-6],"hips":[240,119,39,15,-21,31],"legs":[94,47,47,39,-31,37]},
  "front_land":{"t":0,"top":50,"bot":69,"ax":-7.9,"jx":-1.0,"jy":14.5,"arms":[0,0,83,84,-44,-50],"torso":[117,82,38,35,-21,-6],"hips":[0,119,88,16,-49,25],"legs":[163,0,65,41,-44,29]},
  "front_approach":{"t":0,"top":21,"bot":70,"ax":3.4,"jx":0.9,"jy":15.6,"arms":[273,227,94,36,-46,-22],"torso":[413,43,37,37,-17,-6],"hips":[280,119,38,15,-18,28],"legs":[142,47,35,39,-17,32]},
  "front_sad":{"t":2,"top":10,"bot":67,"ax":2.4,"jx":3.3,"jy":15.3,"arms":[347,137,54,43,-27,-10],"torso":[156,82,39,35,-18,-6],"hips":[538,82,46,17,-23,25],"legs":[439,0,41,40,-20,28]},
  "side_recvPrep":{"t":3,"top":10,"bot":66,"ax":-6.8,"jx":-5.1,"jy":16.5,"arms":[168,184,90,41,-52,-10],"torso":[0,82,40,36,-26,-6],"hips":[319,119,45,15,-29,27],"legs":[481,0,62,40,-39,27]},
  "side_setOut":{"t":3,"top":35,"bot":78,"ax":-0.9,"jx":-0.0,"jy":21.1,"arms":[102,85,64,50,-30,-35],"torso":[117,0,36,41,-20,-6],"hips":[316,136,37,14,-21,32],"legs":[178,47,46,39,-25,40]},
  "side_follow":{"t":5,"top":15,"bot":79,"ax":-13.5,"jx":1.4,"jy":20.6,"arms":[259,184,81,40,-38,-15],"torso":[154,0,40,41,-20,-6],"hips":[89,119,36,16,-18,32],"legs":[229,0,46,41,-30,39]},
  "side_hit":{"t":5,"top":21,"bot":80,"ax":-13.7,"jx":2.1,"jy":20.3,"arms":[402,137,79,43,-37,-21],"torso":[195,0,38,41,-20,-6],"hips":[585,82,35,17,-17,32],"legs":[276,0,46,41,-30,40]},
  "side_land":{"t":3,"top":10,"bot":73,"ax":-11.1,"jx":-4.8,"jy":17.3,"arms":[73,137,72,45,-47,-10],"torso":[451,43,38,37,-26,-6],"hips":[365,119,37,15,-26,28],"legs":[119,0,43,42,-27,32]},
  "side_blockPrep":{"t":3,"top":17,"bot":73,"ax":-1.4,"jx":-1.2,"jy":17.5,"arms":[547,227,72,34,-36,-18],"torso":[506,0,39,38,-21,-6],"hips":[219,151,35,13,-21,30],"legs":[225,47,47,39,-26,35]},
  "side_approach":{"t":3,"top":10,"bot":73,"ax":8.0,"jx":-4.4,"jy":17.3,"arms":[482,137,71,43,-43,-10],"torso":[546,0,38,38,-26,-6],"hips":[126,119,32,16,-26,28],"legs":[544,0,64,40,-46,34]},
  "side_sad":{"t":2,"top":10,"bot":69,"ax":-4.8,"jx":-4.0,"jy":15.6,"arms":[295,137,51,44,-34,-10],"torso":[41,82,37,36,-24,-6],"hips":[403,119,41,15,-28,25],"legs":[555,47,39,38,-25,32]},
  "back_recvPrep":{"t":1,"top":10,"bot":63,"ax":1.0,"jx":1.0,"jy":13.5,"arms":[86,184,81,42,-40,-11],"torso":[196,82,35,35,-17,-6],"hips":[354,136,44,14,-21,28],"legs":[545,87,66,36,-32,28]},
  "back_setOut":{"t":1,"top":38,"bot":75,"ax":1.0,"jx":0.8,"jy":14.9,"arms":[0,85,74,51,-36,-39],"torso":[585,0,37,38,-17,-6],"hips":[255,151,36,13,-17,30],"legs":[595,47,34,38,-16,38]},
  "back_approach":{"t":1,"top":10,"bot":72,"ax":-1.2,"jx":-0.6,"jy":13.8,"arms":[146,137,54,45,-26,-11],"torso":[232,82,37,35,-19,-5],"hips":[399,136,38,14,-19,28],"legs":[0,0,39,46,-18,27]},
  "back_land":{"t":1,"top":10,"bot":66,"ax":3.2,"jx":-0.8,"jy":13.6,"arms":[368,227,83,36,-41,-11],"torso":[309,82,38,34,-18,-5],"hips":[438,136,37,14,-17,28],"legs":[102,87,40,37,-16,30]},
  "back_blockPrep":{"t":1,"top":13,"bot":71,"ax":-0.5,"jx":-0.5,"jy":14.5,"arms":[0,265,69,30,-35,-14],"torso":[425,82,36,33,-18,-3],"hips":[292,151,39,13,-20,29],"legs":[143,87,35,37,-18,35]},
  "side_runA":{"t":3,"top":10,"bot":71,"ax":-11.6,"jx":-1.5,"jy":17.8,"arms":[201,137,51,45,-29,-10],"torso":[0,43,36,38,-23,-6],"hips":[332,151,30,13,-25,29],"legs":[179,87,36,37,-30,35]},
  "side_runB":{"t":3,"top":10,"bot":71,"ax":-0.7,"jx":-6.9,"jy":15.7,"arms":[580,184,44,38,-25,-10],"torso":[37,43,35,38,-23,-6],"hips":[363,151,30,13,-22,30],"legs":[216,87,61,37,-40,35]} } };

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
  if (!back) g.drawImage(partShade(c.width, c.height, 5, (q) => raw(q, 'face', num('face')), (q) => body('torso', m.torso, torso, q, 1)), 0, 0);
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
