// =====================================================================
//  선수 외형 파일 (계산만, 그림은 js/view/sprites.js)
//  - 선수 얼굴·머리 모양을 "부위 번호"로만 정해요. 예) { skin: 1, hair: 3, hairColor: 0, band: 2 }
//  - 그리는 쪽은 이 번호를 보고 부위를 조합해서 도트 선수를 그려요.
//  - 선수에 look 이 저장돼 있으면 그대로 쓰고, 없으면 이름으로 정해요 (같은 이름이면 늘 같은 얼굴).
//  - 나중에 선수를 새로 만들 때(생성 선수)는 newLook() 으로 뽑아서 선수에 look 으로 저장하면 돼요.
//  - 키는 따로 저장하지 않아요. 선수의 height(cm)를 그대로 써요.
// =====================================================================

const LOOKS = {
  // 각 부위가 몇 번까지 있는지와 뽑힐 비율 (숫자가 클수록 자주 나와요)
  //  피부: 0 가장 밝음 → 5 가장 어두움
  skin: [30, 36, 20, 8, 4, 2],
  //  머리 모양 (여자부 배구 선수에게 많은 모양): 0 높은 포니테일, 1 낮은 포니테일, 2 똥머리, 3 단발, 4 숏컷, 5 땋은 머리
  hair: [30, 24, 16, 14, 10, 6],
  //  머리 색: 0 검정, 1 진한 갈색, 2 갈색, 3 밝은 갈색, 4 금발, 5 붉은 갈색, 6 탈색(밝은 금발)
  hairColor: [44, 28, 12, 6, 4, 4, 2],
  //  헤어밴드: 0 없음, 1 흰색, 2 검정, 3 팀 색
  band: [62, 14, 12, 12],
};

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

// 새 외형 뽑기 (생성 선수용). rand = 0~1 난수 함수
function newLook(rand = Math.random) {
  const out = {};
  for (const part of Object.keys(LOOKS)) out[part] = lookPick(LOOKS[part], rand());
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
    lk = newLook(rand);
    lookCache.set(id, lk);
  }
  return lk;
}

if (typeof module !== 'undefined') module.exports = { LOOKS, newLook, lookOf };
