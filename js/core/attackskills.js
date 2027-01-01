// =====================================================================
//  공격 기술 파일 (1/1 사용자 설계): 코스 5개 + 종류 5개 + 센스
//  - 공격 센스(atkSense), 블록 센스(blkSense), 토스 센스(tossSense), 수비 센스(predict)는 선수마다 숫자 하나씩이에요. 집중력도 여기에 들어가요.
//  - 공격 기술은 묶음 이름이에요. 펼치면 코스 기술(courseLv)과 종류 숙련도(kindLv)가 나오고, 겉에 보이는 숫자는 자주 쓰는 것을 크게 친 평균이에요.
//      코스 = 정확도(목표 원 크기), 종류 = 세기
//  - 실제 기록에는 이렇게 나눈 숫자가 없어서, 기록에서 나온 공격·블로킹·토스 점수를 가운데로 놓고 선수마다 조금씩 다르게 정한 임시값이에요.
//    같은 선수는 늘 같은 값이 나와요.
// =====================================================================
const COURSE_SKILLS = { cross: '크로스', straight: '스트레이트', shortCross: '숏크로스', soft: '연타/팁', tool: '쳐내기' };
const KIND_SKILLS = { open: '오픈', qopen: '퀵오픈', quick: '속공', move: '이동공격', back: '백어택' };

const ATK_SKILL = {
  VARY: 3, SENSE_VARY: 2.5, // 선수마다 다른 정도
  // 평균을 낼 때의 비율 (합 1). 종류는 포지션마다 달라요
  COURSE_USE: { cross: 0.35, straight: 0.3, shortCross: 0.12, soft: 0.16, tool: 0.07 },
  KIND_USE: {
    OH: { open: 0.5, qopen: 0.35, back: 0.15 }, OP: { open: 0.45, qopen: 0.2, back: 0.35 },
    MB: { quick: 0.7, move: 0.2, open: 0.1 }, S: { open: 0.6, quick: 0.4 }, L: { open: 1 },
  },
  // 포지션마다 안 쓰는 종류는 낮게 시작해요
  KIND_TILT: {
    OH: { quick: -4, move: -4 }, OP: { quick: -4, move: -4 }, MB: { qopen: -1, open: -2, back: -4 }, S: { back: -2, move: -2 }, L: {},
  },
  kindOf: (type) => (type === 'time' ? 'qopen' : KIND_SKILLS[type] ? type : 'open'), // 시간차는 숙련도가 없어서 퀵오픈으로 봐요

  // 지금 체력으로 낼 수 있는 값 (지치면 떨어져요)
  now(p, v) {
    const tired = typeof fatigueMul === 'function' && p.stamina != null ? fatigueMul(p) : 1;
    return (v + 1.5) * tired - 1.5;
  },
  course(p, id) { return this.now(p, p.courseLv ? p.courseLv[id] : p.spike); },
  kind(p, type) { return this.now(p, p.kindLv ? p.kindLv[this.kindOf(type)] : p.spike); },
  // 겉에 보이는 "공격 기술" (지치기 전 값)
  level(p) {
    if (!p.courseLv) return p.spike;
    const avg = (lv, use) => Object.entries(use).reduce((s, [k, w]) => s + lv[k] * w, 0);
    return (avg(p.courseLv, this.COURSE_USE) + avg(p.kindLv, this.KIND_USE[p.pos] || this.KIND_USE.OH)) / 2;
  },
  tier(p) { return tierOf(this.now(p, this.level(p))); },

  // ---------- 좋아하는 코스 (1/1 사용자 결정): 스트레이트·크로스·숏크로스에 순서를 매겨요 ----------
  //  거의 늘 제일 잘하는 순서라 기술이 바뀌면 순서도 바뀌어요. 드물게 잘하는 것과 좋아하는 것이 다른 선수도 있어요
  ODD: 0.12,
  prefs(p) {
    const ids = ['cross', 'straight', 'shortCross'].sort((a, b) => (p.courseLv ? p.courseLv[b] - p.courseLv[a] - (b === 'shortCross') + (a === 'shortCross') : 0));
    if (oddOf(p) < this.ODD) ids.unshift(ids.splice(1, 1)[0]);
    return ids;
  },
};
const oddCache = new Map();
function oddOf(p) {
  const k = p.pos + p.name;
  if (!oddCache.has(k)) oddCache.set(k, textRandom('course' + k)());
  return oddCache.get(k);
}

function startAttack(p) {
  const S = ATK_SKILL, rand = textRandom('attack' + p.name), vary = (v) => (rand() + rand() - 1) * v;
  const spread = (ids, use, tilt) => {
    const d = Object.fromEntries(ids.map((id) => [id, (tilt[id] || 0) + vary(S.VARY)]));
    const m = Object.entries(use).reduce((s, [id, w]) => s + d[id] * w, 0); // 평균은 기록에서 나온 공격 점수 그대로
    return Object.fromEntries(ids.map((id) => [id, toAbility(p.spike + d[id] - m)]));
  };
  return {
    courseLv: spread(Object.keys(COURSE_SKILLS), S.COURSE_USE, {}),
    kindLv: spread(Object.keys(KIND_SKILLS), S.KIND_USE[p.pos] || S.KIND_USE.OH, S.KIND_TILT[p.pos] || {}),
    atkSense: toAbility(p.spike + vary(S.SENSE_VARY)), blkSense: toAbility(p.block + vary(S.SENSE_VARY)), tossSense: toAbility(p.toss + vary(S.SENSE_VARY)),
  };
}
// 공격 기술이 생기기 전의 저장
function fillAttack(list) { for (const p of list) if (!p.courseLv) Object.assign(p, startAttack(p)); }

if (typeof module !== 'undefined') module.exports = { COURSE_SKILLS, KIND_SKILLS, ATK_SKILL, startAttack, fillAttack };
