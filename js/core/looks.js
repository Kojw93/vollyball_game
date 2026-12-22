// =====================================================================
//  선수 외형 파일 (계산만, 그림은 js/view/parts.js, 간단한 도트는 sprites.js)
//  - 선수 얼굴·머리 모양을 "부위 번호"로만 정해요. 예) { skin: 1, style: 3, hairColor: 0, face: 2, ... }
//  - 그리는 쪽은 이 번호를 보고 부위를 조합해서 도트 선수를 그려요.
//  - 선수에 look 이 저장돼 있으면 그대로 쓰고, 없으면 이름으로 정해요 (같은 이름이면 늘 같은 얼굴).
//  - 나중에 선수를 새로 만들 때(생성 선수)는 newLook() 으로 뽑아서 선수에 look 으로 저장하면 돼요.
//  - 키는 따로 저장하지 않아요. 선수의 height(cm)를 그대로 써요.
// =====================================================================

const LOOKS = {
  // 각 부위가 몇 번까지 있는지와 뽑힐 비율 (숫자가 클수록 자주 나와요). 비율은 Claude 추측이라 마음대로 바꿔도 돼요
  //  피부: 0 가장 밝음 → 5 가장 어두움
  skin: [30, 36, 20, 8, 4, 2],
  //  머리 모양: 0 높은 포니테일, 1 높은 웨이브 포니테일, 2 낮은 포니테일, 3 한 갈래 땋기, 4 버블 포니테일, 5 높은 똥머리, 6 낮은 똥머리,
  //    7 두 갈래 땋기, 8 양갈래, 9 만두머리, 10 반묶음, 11 콘로우, 12 땋아 올린 머리, 13 곱슬 퍼프,
  //    14 단발+일자 앞머리, 15 옆가르마 단발, 16 층진 숏컷, 17 숏컷, 18 픽시컷, 19 긴 단발+시스루 앞머리, 20 삭발
  style: [22, 6, 16, 5, 2, 10, 8, 2, 1, 1, 1, 1, 1, 1, 3, 6, 3, 4, 3, 2, 1],
  //  앞머리 (묶은 머리에만): 0 올백, 1 일자, 2 시스루, 3 옆으로 넘김, 4 가운데 가르마, 5 얼굴 옆 가닥
  front: [40, 8, 20, 10, 14, 10],
  //  묶은 머리 아래로 내린 머리 (0·4·5·9번 머리에만): 0 없음, 1 어깨까지, 2 길게
  down: [92, 5, 3],
  //  머리 색: 0 검정, 1 진한 갈색, 2 갈색, 3 밝은 갈색, 4 금발, 5 붉은 갈색, 6 탈색(밝은 금발)
  hairColor: [44, 28, 12, 6, 4, 4, 2],
  //  헤어밴드 (올백 묶은 머리에만): 0 없음, 1 흰색, 2 검정, 3 팀 색
  band: [40, 24, 18, 18],
  //  헤어밴드 너비: 0 얇게, 1 넓게
  wide: [60, 40],
  //  얼굴형: 0 둥근, 1 달걀, 2 사각턱, 3 하트, 4 다이아몬드, 5 갸름하고 긴, 6 넓은, 7 볼살
  face: [16, 24, 9, 12, 9, 12, 8, 10],
  //  눈: 0 동그란, 1 처진, 2 고양이, 3 아몬드, 4 차분한, 5 실눈, 6 여우, 7 웃는 눈, 8 졸린 듯한, 9 단추
  eyes: [10, 14, 14, 16, 18, 6, 8, 2, 8, 4],
  //  눈썹: 0 얇은 일자, 1 얇은 곡선, 2 일자, 3 굵은 일자, 4 둥근 아치, 5 각진, 6 올라간, 7 굵은 곡선
  brow: [14, 16, 20, 8, 12, 10, 10, 10],
  //  몸통: 0 마름, 1 평범, 2 글래머러스, 3 통통함
  torso: [28, 46, 14, 12],
  //  팔다리 굵기: 0 가늘게, 1 보통, 2 탄탄하게. 몸통에 어울리는 굵기가 자주 나오게 아래 LIMB_OF 비율로 뽑아요
  limb: [30, 48, 22],
  //  팔꿈치 보호대: 0 없음, 1 있음
  pads: [50, 50],
};
// 몸통마다 팔다리 굵기 비율 [가늘게, 보통, 탄탄하게] (Claude 추측)
const LIMB_OF = [[65, 33, 2], [15, 65, 20], [15, 65, 20], [0, 40, 60]];
const TORSO_GLAMOROUS = 2; // 만들어 낸 성인 선수에게만 저절로 나와요. 실제 선수는 나이를 몰라서 look 으로 직접 정해요
// 앞머리를 따로 못 고르는 머리 (정수리까지 땋았거나, 앞머리가 이미 있는 단발·숏컷)
const STYLE_WHOLE = [7, 11, 12, 14, 15, 16, 17, 18, 19, 20];
const STYLE_DOWN = [0, 4, 5, 9]; // 아래 머리를 내릴 수 있는 머리
// 간단한 도트·3D 시점이 쓰는 머리 번호: 0 높은 포니테일, 1 낮은 포니테일, 2 똥머리, 3 단발, 4 숏컷, 5 땋은 머리
const STYLE_SIMPLE = [0, 0, 1, 5, 0, 2, 2, 5, 1, 2, 0, 5, 5, 2, 3, 3, 4, 4, 4, 3, 4];

// 이름 → 늘 같은 숫자 (간단한 해시)
function lookHash(s) {
  let h = 2166136261;
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 비율 목록에서 하나 고르기 (r = 0~1)
function lookPick(weights, r) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let x = r * sum;
  for (let k = 0; k < weights.length; k++) { x -= weights[k]; if (x < 0) return k; }
  return weights.length - 1;
}

// 새 외형 뽑기 (생성 선수용). rand = 0~1 난수 함수, real = 실제 선수
function newLook(rand = Math.random, real = false) {
  const out = {};
  for (const part of Object.keys(LOOKS)) {
    let w = LOOKS[part];
    if (part === 'torso' && real) w = w.map((x, k) => (k === TORSO_GLAMOROUS ? 0 : x));
    if (part === 'limb') w = LIMB_OF[out.torso];
    out[part] = lookPick(w, rand());
  }
  // 서로 안 어울리는 부위 정리
  if (STYLE_WHOLE.includes(out.style)) out.front = 0;
  if (!STYLE_DOWN.includes(out.style)) out.down = 0;
  if (out.front || out.style >= 14) out.band = 0;
  out.hair = STYLE_SIMPLE[out.style];
  return out;
}

// 이 선수의 외형 번호
const lookCache = new Map();
function lookOf(p) {
  if (!p) return newLook(() => 0);
  if (p.look) return p.look;
  const id = String(p.name || '') + '#' + (p.name ? '' : p.num);
  let lk = lookCache.get(id);
  if (!lk) {
    // 이름으로 만든 난수: 이름이 같으면 어느 팀·시즌에서도 같은 얼굴
    let s = lookHash(id) || 1;
    const rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    lk = newLook(rand, true);
    // 한글 이름 2~3글자(국내 선수)는 아주 어두운 피부와 금발·탈색을 빼요 (Claude 추측 규칙. 실제 모습과 다르면 look 을 직접 정해요)
    if (/^[가-힣]{2,3}$/.test(p.name || '')) { lk.skin %= 3; if (lk.hairColor === 4 || lk.hairColor === 6) lk.hairColor = 1; }
    lookCache.set(id, lk);
  }
  return lk;
}

if (typeof module !== 'undefined') module.exports = { LOOKS, STYLE_SIMPLE, newLook, lookOf };
