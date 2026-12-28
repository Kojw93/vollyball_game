// =====================================================================
//  선수마다 다른 겉모습: 대머리 기본 선수 그림(img/players/avatar) 위에 머리·눈·눈썹을 겹쳐 그려요
//  - 누가 어떤 모습인지: js/view/look-list.js (실제 선수). 거기 없는 이름은 아래 randomLook 이 이름으로 정해요
//  - 머리·눈 그림: img/players/look/<이름>.png 한 장에 모든 동작이 들어 있어요. 칸 자리는 js/view/look-data.js
//  - 겹치는 순서: 몸 → 팀 옷 색 → 쌍꺼풀 → 피부색 → 머리에 가린 몸 지우기 → 눈썹 → 눈 → 머리
//  - 그림 칸을 읽지 않고 겹쳐 그리기만 해요 (파일로 바로 열어도 되게, js/view/art.js ART_TINT 와 같은 이유)
// =====================================================================
const LOOK_DIR = 'img/players/look/';
const lookSheet = (name) => artImage(LOOK_DIR + name + '.png');

// 시트의 칸 목록 풀기: [시트 x, 시트 y, 가로, 세로, 몸 그림에서 x, y] (빈칸은 null)
const lookCells = new Map();
function cellsOf(name) {
  let list = lookCells.get(name);
  if (list) return list;
  const nums = LOOK_DATA.hair[name] || LOOK_DATA[name];
  list = [];
  let x = 0, y = 0, rowH = 0;
  for (let i = 0; i < nums.length;) {
    const w = nums[i];
    if (!w) { list.push(null); i++; continue; }
    const h = nums[i + 1];
    if (x + w > LOOK_DATA.W) { x = 0; y += rowH; rowH = 0; }
    list.push([x, y, w, h, nums[i + 2], nums[i + 3]]);
    x += w; rowH = Math.max(rowH, h); i += 4;
  }
  lookCells.set(name, list);
  return list;
}
const lookKeyNo = Object.fromEntries(LOOK_DATA.KEYS.map((k, i) => [k, i]));

// ---------- 이름 → 겉모습 { hair, color, eye, brow, skin, id } ----------
function readLook(text) {
  const [hair, color, eye, brow, skin] = text.split(' ');
  return { hair, color, eye, brow, skin, id: text };
}
// 목록에 없는 이름: 이름으로 뽑아요. 숫자 = 뽑힐 비율 (임시)
const RANDOM_LOOK = {
  hair: { low_pony: 6, 'low_pony-see': 8, 'low_pony-blunt': 6, 'low_pony-curtain': 6, 'low_pony-sweep': 6, pony_st: 6, 'pony_st-see': 8, 'pony_st-blunt': 6, 'pony_st-curtain': 5,
    'pony_st-sweep': 5, pony_wavy: 4, bun_lo: 6, 'bun_lo-see': 5, 'bun_lo-curtain': 3, 'bun_lo-sweep': 3, bun_hi: 3, 'bun_hi-see': 4, bob_bang: 4, bob_side: 4, lob_see: 3, 'halfup-see': 2, pixie0: 5, pixie: 1 },
  color: { K: 55, D: 32, B: 13 },
  eye: { round: 15, droop: 13, cat: 10, almond: 20, calm: 22, slit: 12, fox: 5, button: 3 },
  brow: { straight_thin: 32, curve_thin: 32, straight: 16, arch: 8, curve: 8, bold: 4 },
};
function randomLook(name) {
  const pick = (part) => {
    const names = Object.keys(RANDOM_LOOK[part]);
    return names[lookPick(Object.values(RANDOM_LOOK[part]), lookHash(part + '/' + name) / 4294967296)];
  };
  return [pick('hair'), pick('color'), pick('eye'), pick('brow')].join(' ');
}
const styleCache = new Map();
function styleOf(p) {
  const b = baseOf(p) || {}, id = b.look || b.name + '#' + (b.face != null ? b.face : b.num); // look = 새로 온 외국인 선수의 모습, face = 등번호를 바꾼 선수의 원래 번호
  let s = styleCache.get(id);
  if (!s) {
    s = readLook(b.look || PLAYER_LOOKS[id] || PLAYER_LOOKS[b.name] || randomLook(b.name || id));
    styleCache.set(id, s);
  }
  return s;
}

// ---------- 겹쳐 그리기 ----------
const lookScratch = document.createElement('canvas');
// 시트의 한 칸을 그림판 g 에 붙이기. rgb 를 주면 그 색으로: mode 'multiply' = 회색 그림에 색 곱하기, 'source-in' = 칸을 그 색으로 채우기
function putCell(g, sheet, cell, rgb, mode, light = 0) {
  if (!cell) return;
  const [sx, sy, w, h, x, y] = cell;
  if (!rgb) { g.drawImage(sheet, sx, sy, w, h, x, y, w, h); return; }
  lookScratch.width = w; lookScratch.height = h; // 크기를 넣으면 깨끗이 지워져요
  const s = lookScratch.getContext('2d');
  s.drawImage(sheet, sx, sy, w, h, 0, 0, w, h);
  s.globalCompositeOperation = mode;
  s.fillStyle = 'rgb(' + rgb.join() + ')';
  s.fillRect(0, 0, w, h);
  if (mode === 'multiply') { s.globalCompositeOperation = 'destination-in'; s.drawImage(sheet, sx, sy, w, h, 0, 0, w, h); }
  g.drawImage(lookScratch, x, y);
  if (light) { // 밝은 머리: 같은 그림을 한 번 더 더해서 밝게
    g.save();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = light;
    g.drawImage(lookScratch, x, y);
    g.restore();
  }
}
// 만든 그림 기억하기. 오래 안 쓴 것부터 지워요 (한 장 약 32KB)
const LOOK_MAX = 3000;
const lookPics = new Map();
function lookKeep(key, make) {
  let c = lookPics.get(key);
  if (c) lookPics.delete(key); // 다시 넣어서 "방금 쓴 것"으로
  else c = make();
  if (!c) return null;
  lookPics.set(key, c);
  if (lookPics.size > LOOK_MAX) lookPics.delete(lookPics.keys().next().value);
  return c;
}
// 이 모습의 동작 그림 한 장. 그림 파일을 아직 불러오는 중이면 null
function lookArt(style, folder, key, kitColor) {
  return lookKeep(style.id + ' ' + key + ' ' + kitColor, () => {
    const body = artImage('img/players/' + folder + '/' + key + '.png'), kit = kitMask(folder, key);
    const hair = lookSheet(style.hair), face = lookSheet('face'), skin = lookSheet('skin');
    if (!body || !kit || !hair || !face || !skin) return null;
    const c = document.createElement('canvas');
    c.width = body.naturalWidth; c.height = body.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(kitColor ? tintedArt(body, folder, key, kitColor) : body, 0, 0);
    const n = lookKeyNo[key], len = LOOK_DATA.KEYS.length, hairCell = (k) => cellsOf(style.hair)[n * 3 + k];
    const eyeAt = (LOOK_DATA.EYES.indexOf(style.eye) * len + n) * 2;
    const browAt = LOOK_DATA.EYES.length * len * 2 + LOOK_DATA.BROWS.indexOf(style.brow) * len + n;
    const color = HAIR_COLORS[style.color];
    putCell(g, face, cellsOf('face')[eyeAt]); // 쌍꺼풀
    if (style.skin) {
      g.globalCompositeOperation = 'multiply';
      putCell(g, skin, cellsOf('skin')[n], SKIN_COLORS[style.skin], 'source-in');
    }
    g.globalCompositeOperation = 'destination-out';
    putCell(g, hair, hairCell(2));
    g.globalCompositeOperation = 'source-over';
    putCell(g, face, cellsOf('face')[browAt], color.rgb.map((v) => Math.floor(v * 0.55)), 'source-in');
    putCell(g, face, cellsOf('face')[eyeAt + 1]);
    putCell(g, hair, hairCell(1));
    putCell(g, hair, hairCell(0), color.rgb, 'multiply', color.light);
    return c;
  });
}
// 등번호를 찍을 옷 칸 (긴 머리가 옷을 가린 칸은 빼요). 머리가 번호 자리에 안 닿으면 원래 옷 그림을 같이 써요
function lookKit(style, folder, key) {
  const kit = kitMask(folder, key), hair = lookSheet(style.hair);
  if (!kit || !hair) return null;
  const m = ART_SETS[folder].man[key], n = lookKeyNo[key];
  const near = [0, 1].map((k) => cellsOf(style.hair)[n * 3 + k])
    .filter((c) => c && c[5] + c[3] > m.jy - 14 && c[4] + c[2] > m.jx - 20 && c[4] < m.jx + 20);
  if (!near.length) return kit;
  return lookKeep('kit ' + style.hair + ' ' + key, () => {
    const c = document.createElement('canvas');
    c.width = kit.naturalWidth; c.height = kit.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(kit, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    for (const cell of near) putCell(g, hair, cell);
    return c;
  });
}
// 페이지를 열 때 머리 그림을 미리 불러와요
for (const name of [...Object.keys(LOOK_DATA.hair), 'face', 'skin']) lookSheet(name);
