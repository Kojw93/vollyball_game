// =====================================================================
//  부품 조합 선수 (12/23): 몸 + 얼굴형 + 눈 + 눈썹 + 머리 + 앞머리 + 헤어밴드를 겹쳐서 선수 그림을 만들어요
//  - 부품 번호는 js/core/looks.js 가 정해요 (선수에 look 이 있으면 그대로, 없으면 이름으로 정해짐)
//  - 그림: img/players/parts/*.png. 머리 쪽 부품은 모두 같은 크기 타일이라 목 자리만 맞추면 어떤 조합이든 맞아요
//      face/eyes/brow/band.png : 한 줄 = 부품 하나, 칸 6개 = [앞, 뒤, 옆(-14도), 옆(0도), 옆(7도), 옆(14도)]
//      hair.png : 한 줄 = 머리 하나, 앞 6칸 = 몸 뒤에 깔리는 머리, 뒤 6칸 = 머리통 위에 덮는 머리
//      body.png : 머리 없는 몸. 위에서부터 [신발·바지·테두리 / 살 / 유니폼] 세 겹 (SEC = 한 겹 높이)
//  - 살·머리카락·유니폼은 흰색~회색으로 그려 두고 게임에서 색을 곱해요. 그래서 색은 마음대로 바꿀 수 있어요
//  - 그림 칸을 읽지 않고 겹쳐 그리기만 해서, 파일로 바로 열어도(file://) 막히지 않아요
// =====================================================================

// 몸 그림 자리: w,h 크기 / ax 발 가운데 / px,py 목 자리 / t 머리 타일 번호 / jx,jy 유니폼 가운데 / at 그림 위치 / o 머리 앞으로 오는 팔
const PARTS_BODY = { SEC: 482, man: {
  "front_ready":{"w":56,"h":71,"ax":28.5,"px":28,"py":6,"t":0,"jx":28.0,"jy":22.0,"at":[554,330]},
  "front_recv":{"w":48,"h":71,"ax":24.0,"px":24,"py":6,"t":0,"jx":24.5,"jy":17.5,"at":[611,330]},
  "front_set":{"w":68,"h":106,"ax":34.5,"px":34,"py":41,"t":0,"jx":34.3,"jy":58.5,"at":[78,122],"o":[147,122]},
  "front_fists":{"w":50,"h":70,"ax":24.6,"px":25,"py":6,"t":0,"jx":25.2,"jy":25.5,"at":[53,410]},
  "front_spike":{"w":77,"h":91,"ax":25.6,"px":38,"py":20,"t":4,"jx":37.9,"jy":39.9,"at":[73,231]},
  "front_block":{"w":60,"h":121,"ax":28.5,"px":30,"py":51,"t":0,"jx":30.5,"jy":68.7,"at":[0,0]},
  "front_jump":{"w":80,"h":101,"ax":41.5,"px":40,"py":34,"t":0,"jx":40.1,"jy":50.7,"at":[431,122]},
  "front_cheer":{"w":78,"h":90,"ax":38.8,"px":39,"py":21,"t":0,"jx":39.3,"jy":38.2,"at":[244,231]},
  "side_ready":{"w":46,"h":74,"ax":22.8,"px":29,"py":6,"t":3,"jx":27.7,"jy":17.1,"at":[234,330]},
  "side_recv":{"w":69,"h":73,"ax":26.9,"px":32,"py":6,"t":3,"jx":28.5,"jy":26.4,"at":[341,330]},
  "side_set":{"w":52,"h":113,"ax":24.1,"px":24,"py":44,"t":3,"jx":23.6,"jy":61.2,"at":[243,0],"o":[296,0]},
  "side_fists":{"w":59,"h":74,"ax":26.3,"px":29,"py":6,"t":3,"jx":28.8,"jy":27.8,"at":[281,330]},
  "side_spike":{"w":77,"h":90,"ax":20.5,"px":36,"py":15,"t":5,"jx":35.7,"jy":34.3,"at":[323,231]},
  "side_block":{"w":49,"h":119,"ax":15.2,"px":21,"py":45,"t":3,"jx":23.0,"jy":62.2,"at":[61,0],"o":[111,0]},
  "side_jump":{"w":70,"h":106,"ax":25.5,"px":35,"py":33,"t":3,"jx":37.6,"jy":50.7,"at":[216,122]},
  "side_cheer":{"w":72,"h":98,"ax":40.3,"px":36,"py":26,"t":3,"jx":38.1,"jy":43.6,"at":[0,231]},
  "back_ready":{"w":52,"h":70,"ax":26.0,"px":26,"py":-1,"t":1,"jx":26.1,"jy":15.1,"at":[104,410]},
  "back_recv":{"w":44,"h":70,"ax":22.0,"px":22,"py":-1,"t":1,"jx":22.0,"jy":15.1,"at":[157,410]},
  "back_set":{"w":70,"h":104,"ax":34.5,"px":35,"py":33,"t":1,"jx":35.0,"jy":49.2,"at":[360,122]},
  "back_fists":{"w":57,"h":71,"ax":28.0,"px":28,"py":0,"t":1,"jx":28.0,"jy":16.1,"at":[660,330]},
  "back_spike":{"w":63,"h":99,"ax":24.2,"px":26,"py":25,"t":1,"jx":30.4,"jy":39.3,"at":[677,122]},
  "back_block":{"w":60,"h":113,"ax":30.0,"px":30,"py":37,"t":1,"jx":30.0,"jy":53.8,"at":[349,0]},
  "back_jump":{"w":80,"h":108,"ax":39.8,"px":40,"py":32,"t":1,"jx":40.0,"jy":48.8,"at":[613,0]},
  "back_cheer":{"w":66,"h":110,"ax":30.0,"px":30,"py":34,"t":1,"jx":30.0,"jy":52.0,"at":[546,0]},
  "front_recvPrep":{"w":83,"h":65,"ax":40.5,"px":41,"py":6,"t":0,"jx":41.5,"jy":21.6,"at":[284,410]},
  "front_setOut":{"w":72,"h":105,"ax":36.5,"px":36,"py":36,"t":0,"jx":36.4,"jy":53.2,"at":[287,122]},
  "front_follow":{"w":85,"h":83,"ax":28.8,"px":40,"py":13,"t":4,"jx":40.5,"jy":31.5,"at":[540,231]},
  "front_hit":{"w":84,"h":101,"ax":30.1,"px":42,"py":26,"t":5,"jx":42.9,"jy":45.2,"at":[512,122]},
  "front_land":{"w":81,"h":119,"ax":35.1,"px":43,"py":50,"t":0,"jx":41.8,"jy":66.1,"at":[161,0]},
  "front_approach":{"w":92,"h":91,"ax":48.4,"px":45,"py":21,"t":0,"jx":45.6,"jy":38.4,"at":[151,231]},
  "front_sad":{"w":52,"h":73,"ax":28.4,"px":26,"py":6,"t":2,"jx":27.6,"jy":21.6,"at":[411,330]},
  "side_recvPrep":{"w":89,"h":72,"ax":44.2,"px":51,"py":6,"t":3,"jx":45.5,"jy":22.6,"at":[464,330]},
  "side_setOut":{"w":62,"h":113,"ax":28.1,"px":29,"py":35,"t":3,"jx":29.0,"jy":56.1,"at":[410,0]},
  "side_follow":{"w":79,"h":100,"ax":23.5,"px":37,"py":21,"t":5,"jx":38.1,"jy":42.0,"at":[597,122]},
  "side_hit":{"w":77,"h":108,"ax":22.3,"px":36,"py":28,"t":5,"jx":38.0,"jy":48.5,"at":[0,122]},
  "side_land":{"w":70,"h":79,"ax":34.9,"px":46,"py":6,"t":3,"jx":40.6,"jy":23.4,"at":[626,231]},
  "side_blockPrep":{"w":70,"h":90,"ax":33.6,"px":35,"py":17,"t":3,"jx":33.4,"jy":34.8,"at":[401,231]},
  "side_approach":{"w":72,"h":79,"ax":53.0,"px":45,"py":6,"t":3,"jx":39.9,"jy":23.6,"at":[0,330]},
  "side_sad":{"w":49,"h":75,"ax":28.2,"px":33,"py":6,"t":2,"jx":28.1,"jy":21.1,"at":[184,330]},
  "back_recvPrep":{"w":81,"h":62,"ax":41.0,"px":40,"py":-1,"t":1,"jx":40.7,"jy":13.7,"at":[368,410]},
  "back_setOut":{"w":72,"h":113,"ax":36.0,"px":35,"py":38,"t":1,"jx":35.9,"jy":54.0,"at":[473,0]},
  "back_approach":{"w":52,"h":71,"ax":23.8,"px":25,"py":-1,"t":1,"jx":24.5,"jy":13.9,"at":[0,410]},
  "back_land":{"w":81,"h":69,"ax":43.2,"px":40,"py":3,"t":1,"jx":39.5,"jy":17.7,"at":[202,410]},
  "back_blockPrep":{"w":67,"h":84,"ax":33.5,"px":34,"py":13,"t":1,"jx":33.6,"jy":28.1,"at":[472,231]},
  "side_runA":{"w":50,"h":77,"ax":17.4,"px":29,"py":6,"t":3,"jx":26.9,"jy":23.4,"at":[73,330]},
  "side_runB":{"w":59,"h":77,"ax":38.3,"px":39,"py":6,"t":3,"jx":25.3,"jy":25.9,"at":[124,330]} } };

const PART_TILE = { W: 88, H: 86, X: 44, Y: 66 }; // 머리 타일 크기와 그 안의 목 자리 (칸)
const PARTS_H = 110; // 선수 키에 맞출 칸 수
const PART_SKIN = ['#ffd0b6', '#fec0a0', '#f6b08c', '#d89670', '#aa6e50', '#764c3a'];
const PART_HAIR = ['#3c3c56', '#5c423a', '#865c40', '#b07e50', '#ecc478', '#a04a38', '#f0e2be'];
const PART_BAND = [null, '#ffffff', '#34343e', 'kit'];
const PART_BODY = [0.93, 1, 1.07, 1.13]; // 체형마다 몸 너비: 슬림, 표준, 근육, 통통
const PART_FRONT0 = 22; // hair.png 에서 앞머리가 시작하는 줄 (앞의 0~21 줄 = 묶은 머리·단발·내린 머리)
const PART_SAD_BROW = 8;

const partsImg = (n) => artImage('img/players/parts/' + n + '.png');
const PARTS_FILES = ['body', 'face', 'eyes', 'brow', 'hair', 'band'];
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

const partsCache = new Map();
// 선수 한 동작 그림. key = 'front_ready' 같은 동작 이름. 아직 그림을 불러오는 중이면 null
function partsFrame(look, kit, key) {
  const m = PARTS_BODY.man[key];
  const ims = {};
  for (const n of PARTS_FILES) if (!(ims[n] = partsImg(n))) return null;
  const num = (k) => look[k] || 0;
  const id = [num('skin'), num('hairColor'), num('band'), num('style'), num('front'), num('down'), num('face'), num('eyes'), num('brow'), num('body'), num('wide'), kit.fill, kit.text, key].join('|');
  let f = partsCache.get(id);
  if (f) return f;
  if (partsCache.size > 3000) partsCache.clear();

  const { W, H, X, Y } = PART_TILE, t = m.t, back = t === 1;
  const bw = PART_BODY[num('body')] || 1;
  const left = Math.ceil(m.px * bw), right = Math.ceil((m.w - m.px) * bw);
  const cx = Math.max(X, left), cy = Math.max(Y, m.py); // 완성 그림 안의 목 자리
  const [c, g] = partCanvas(cx + Math.max(W - X, right), cy + Math.max(H - Y, m.h - m.py));
  const skin = PART_SKIN[num('skin')], hair = PART_HAIR[num('hairColor')];
  const bodyX = cx - Math.round(m.px * bw), bodyW = Math.round(m.w * bw), bodyY = cy - m.py;
  const tile = (n, row, color, col = t) => g.drawImage(partPiece(ims[n], col * W, row * H, W, H, color), cx - X, cy - Y);
  const body = (at, sec, color, to = g) => to.drawImage(partPiece(ims.body, at[0], at[1] + sec * PARTS_BODY.SEC, m.w, m.h, color), bodyX, bodyY, bodyW, m.h);
  const whole = (at) => { body(at, 0); body(at, 1, skin); body(at, 2, kit.fill); };
  const downRow = num('down') ? 19 + num('down') : -1; // 20 어깨까지, 21 길게

  if (!back) {
    if (downRow > 0) tile('hair', downRow, hair);
    tile('hair', num('style'), hair);
  }
  whole(m.at);
  // 등번호를 찍을 유니폼 자리: 유니폼에서 머리가 덮은 곳을 뺀 것
  const [mask, mg] = partCanvas(c.width, c.height);
  body(m.at, 2, null, mg);
  mg.globalCompositeOperation = 'destination-out';
  const cover = (n, row, col = t) => mg.drawImage(ims[n], col * W, row * H, W, H, cx - X, cy - Y, W, H);
  tile('face', num('face'), skin); cover('face', num('face'));
  if (back) {
    if (downRow > 0) { tile('hair', downRow, hair, t + 6); cover('hair', downRow, t + 6); }
    tile('hair', num('style'), hair, t + 6); cover('hair', num('style'), t + 6);
  } else {
    tile('eyes', num('eyes'));
    tile('brow', /_sad$/.test(key) ? PART_SAD_BROW : num('brow'), hair);
    tile('hair', num('front') ? PART_FRONT0 + num('front') - 1 : num('style'), hair, t + 6);
    const bc = PART_BAND[num('band')];
    if (bc) tile('band', num('wide'), bc === 'kit' ? kit.fill : bc);
    if (m.o) whole(m.o);
  }
  f = { im: c, mask, H: PARTS_H, key, h: 120, ay: bodyY + m.h, ax: cx + (m.ax - m.px) * bw, jx: cx + (m.jx - m.px) * bw, jy: bodyY + m.jy };
  partsCache.set(id, f);
  return f;
}
