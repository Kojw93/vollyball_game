// =====================================================================
//  선수 명단 파일
//  - 포지션별 임시 능력치로 선수 한 명 만들기 (실제 팀 명단은 js/core/teams.js)
//  - 화면과 상관없는 "데이터"만 있어요.
// =====================================================================

// ---------- 기본 선수 데이터 (능력치는 0~100) ----------
// acc = 서브 정확도, pow = 서브 파워
// height = 키(cm), wingspan = 윙스팬(cm), jump = 점프력(cm) → 타점 계산에 쓰여요
// skills = 배운 서브와 레벨, sp = 남은 스킬 포인트, main/sub = 메인·서브 서브 슬롯, stamina = 체력
const L = (lv) => ({ lv, att: 0, suc: 0, perf: 0, ace: 0 });
// 체력 최대치 (임시값). 동작(서브·리시브·토스·공격·디그·블록 점프) 하나에 1씩 줄어요 (js/core/squad.js)
const STAMINA_MAX = 150;
// 능력치 1~10: skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 궤적 예측, teamwork 팀워크(LV1~10),
//   toss 토스, spike 공격, block 블로킹. height 키, wingspan 윙스팬, jump 점프력(cm)
const TEN_KEYS = ['skill', 'step', 'reflex', 'agility', 'predict', 'teamwork', 'toss', 'spike', 'block'];

// ---------- 포지션별 임시 능력치 ----------
//  리그 7개 팀 선수는 이 값 위에 실제 기록으로 정한 능력치(js/core/ratings.js)를 덮어써요.
//  시나리오 팀 선수와, 팀워크·점프력은 아직 이 기본값을 써요.
const POS_LABEL = { S: '세터', OH: '아웃사이드 히터', OP: '아포짓', MB: '미들 블로커', L: '리베로' };
const POS_SHORT = { S: 'S', OH: 'OH', OP: 'OP', MB: 'MB', L: 'L' };
const POS_BASE = {
  //     서브 정확도·파워, 키·윙스팬·점프력,  리시브 능력 6개(기술·스텝·반사·민첩·예측·팀워크), 토스·공격·블로킹
  S:  { acc: 62, pow: 50, height: 178, wingspan: 182, jump: 52, r: [4, 5, 5, 5, 5, 7], toss: 7, spike: 3, block: 3 },
  OH: { acc: 62, pow: 62, height: 183, wingspan: 188, jump: 56, r: [6, 6, 5, 6, 6, 5], toss: 4, spike: 6, block: 4 },
  OP: { acc: 55, pow: 70, height: 186, wingspan: 191, jump: 58, r: [4, 4, 5, 4, 4, 5], toss: 4, spike: 7, block: 5 },
  MB: { acc: 50, pow: 60, height: 188, wingspan: 194, jump: 55, r: [3, 4, 5, 4, 3, 4], toss: 3, spike: 6, block: 7 },
  L:  { acc: 40, pow: 30, height: 168, wingspan: 172, jump: 45, r: [8, 8, 7, 8, 8, 7], toss: 5, spike: 1, block: 1 },
};
// 실제 키(cm)로 키·윙스팬 정하기. 윙스팬은 실제 값을 몰라서 키 + 포지션별 임시 차이 (임시)
const bodyOf = (pos, height) => ({ height, wingspan: height + (POS_BASE[pos].wingspan - POS_BASE[pos].height) });
// 왼손으로 때리는 선수 (나머지는 오른손). 선수마다 hand: 'L' | 'R' 로 저장하고, 설정의 능력치 표에서 바꿀 수 있어요
//  지금은 그림에만 쓰고 경기 계산에는 안 써요
//  출처: 나무위키 "왼손잡이/인물"의 배구 여자부 명단 중 게임에 있는 선수 (2026-12-24에 확인). 명단에 없는 왼손잡이가 더 있을 수 있어요
const LEFT_HANDED = ['나현수', '문정원', '신은지', '이나연', '황연주'];
const HAND_LABEL = { R: '오른손', L: '왼손' };
const handOf = (p) => (p && (p.hand || (LEFT_HANDED.includes(p.name) ? 'L' : 'R'))) || 'R'; // 예전 저장에는 hand 가 없어요
// d = 능력치를 기본값보다 얼마나 올리거나 내릴지 (1~10 능력치 기준, 서브 능력은 그 5배)
function benchPlayer(num, name, pos, d = 0, extra = {}) {
  const b = POS_BASE[pos];
  const t = (v) => Math.max(1, Math.min(10, v + d));
  const [skill, step, reflex, agility, predict, teamwork] = b.r.map(t);
  const serve = pos === 'S' || pos === 'L'
    ? { skills: { under: L(4), float: L(3) }, main: 'float', sub: 'under' }
    : { skills: { under: L(5), float: L(3), jumpFloat: L(2) }, main: 'jumpFloat', sub: 'float' };
  return {
    num, name, pos, hand: handOf({ name }),
    acc: Math.max(0, Math.min(100, b.acc + d * 5)), pow: Math.max(0, Math.min(100, b.pow + d * 5)),
    height: b.height, wingspan: b.wingspan, jump: b.jump,
    skill, step, reflex, agility, predict, teamwork, toss: t(b.toss), spike: t(b.spike), block: t(b.block),
    ...serve, sp: 0, stamina: STAMINA_MAX,
    ...(pos === 'S' ? { setter: true, tosses: { under: 3, front: 3, back: 2, side: 1, jumpFront: 1, jumpBack: 1, oneHand: 1 } } : { tosses: { under: 1 } }),
    ...(pos === 'L' ? { libero: true } : {}),
    ...extra,
  };
}
// 기본 선발 (경기장 6자리에 들어가는 명단 순서 번호)과 리베로
//  팀을 불러올 때 정해져요 (js/core/teams.js loadRoster)
const DEFAULT_LINEUP = { our: [0, 1, 2, 3, 4, 5], opp: [0, 1, 2, 3, 4, 5] };
const DEFAULT_LIBERO = { our: null, opp: null };
const OPP_STATS = [
  ['skill', '리시브 기술'], ['step', '스텝'], ['reflex', '반사신경'], ['agility', '민첩성'], ['predict', '궤적 예측'],
  ['teamwork', '팀워크'], ['toss', '토스'], ['spike', '공격'], ['block', '블로킹'],
];
