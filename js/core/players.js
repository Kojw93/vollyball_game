// =====================================================================
//  선수 명단 파일
//  - 포지션별 임시 능력치로 선수 한 명 만들기 (실제 팀 명단은 js/core/teams.js)
//  - 화면과 상관없는 "데이터"만 있어요.
// =====================================================================

// ---------- 능력치 1~20 (12/28 사용자 결정: 10단계 → 20단계, 세계 기준) ----------
//  공격력으로 보면: 19~20 역대 최고 · 16~18 세계 정상급 · 12~14 V-리그 외국인 에이스 · 9~11 국내 에이스 · 6~8 V-리그 주전
//    · 4~5 V-리그 후보 · 1~3 고교·대학 선수 (유망주 4~6). 리시브·수비·토스가 뛰어난 국내 선수는 그 능력만 12~14 까지
//  경기 계산은 능력치를 바로 쓰지 않고 아래 두 가지로 바꿔서 써요. 그래서 세계적인 선수가 들어와도 V-리그 밸런스는 그대로예요.
const ABILITY = {
  MAX: 20,
  MID: 6.5, STEP: 1.6,        // 등급 0 = 능력치 6.5 (V-리그 보통 선수), 능력치 1.6 마다 등급 1
  SERVE_BASE: 28, SERVE_PER: 4, // 서브 정확도·파워 → 0~100: 28 + 능력치 × 4 (10 → 68, 18 → 100)
};
// 능력치 → 등급 (V-리그 보통 선수 = 0, 위로 +, 아래로 -). 능력치 20 → 약 8.4, 13 → 약 4, 1 → 약 -3.4
const tierOf = (v) => ((v || ABILITY.MID) - ABILITY.MID) / ABILITY.STEP;
// 파워 → 서브 계산에 쓰는 0~100 값 (js/core/serves.js)
const servePct = (v) => ABILITY.SERVE_BASE + v * ABILITY.SERVE_PER;
// 1~20 안의 정수로
const toAbility = (v) => Math.max(1, Math.min(ABILITY.MAX, Math.round(v)));
// 예전 저장(1~10, 서브 0~100)의 값 → 1~20 기준 값 (소수일 수 있어요)
const fromOldScale = (k, v) => (k === 'acc' || k === 'pow' ? (v - ABILITY.SERVE_BASE) / ABILITY.SERVE_PER : ABILITY.MID + (v - 5) * ABILITY.STEP);

// ---------- 기본 선수 데이터 ----------
// pow = 파워 (1~20, 지금은 서브에만 써요), acc = 기록에서 나온 서브 정확도 (1~20, 처음 서브 레벨을 만들 때만 써요. 경기에서는 서브마다 따로인 정확도를 써요)
// height = 키(cm), wingspan = 윙스팬(cm), jump = 점프력(cm) → 타점 계산에 쓰여요
// skills = 배운 서브와 기술·정확도 레벨 (js/core/serves.js), sp = 남은 스킬 포인트, main/sub = 메인·서브 서브 슬롯, stamina = 체력
// 체력 최대치 (임시값). 동작(서브·리시브·토스·공격·디그·블록 점프) 하나에 1씩 줄어요 (js/core/squad.js)
const STAMINA_MAX = 150;
// 능력치 1~20: skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 궤적 예측, teamwork 팀워크(LV1~20),
//   toss 토스, spike 공격, block 블로킹. height 키, wingspan 윙스팬, jump 점프력(cm)
const ABILITY_KEYS = ['skill', 'step', 'reflex', 'agility', 'predict', 'teamwork', 'toss', 'spike', 'block', 'acc', 'pow'];

// ---------- 포지션별 임시 능력치 ----------
//  리그 7개 팀 선수는 이 값 위에 실제 기록으로 정한 능력치(js/core/ratings.js)를 덮어써요.
//  시나리오 팀 선수의 능력치는 js/core/scenario-ratings.js. 팀워크·점프력은 아직 이 기본값을 써요 (선수에게는 반올림해서 넣어요).
//  소수인 이유: 리그에서 자주 뛰는 선수들의 평균이라서요 (tools/make-ratings.js 가 이 평균에 맞춰요)
const POS_LABEL = { S: '세터', OH: '아웃사이드 히터', OP: '아포짓', MB: '미들 블로커', L: '리베로' };
const POS_SHORT = { S: 'S', OH: 'OH', OP: 'OP', MB: 'MB', L: 'L' };
const POS_BASE = {
  //     서브 정확도·파워, 키·윙스팬·점프력,  리시브 능력 6개(기술·스텝·반사·민첩·예측·팀워크), 토스·공격·블로킹
  S:  { acc: 8.5, pow: 5.5, height: 178, wingspan: 182, jump: 52, r: [4.9, 6.5, 6.5, 6.5, 6.5, 9.7], toss: 9.7, spike: 3.3, block: 3.3 },
  OH: { acc: 8.5, pow: 8.5, height: 183, wingspan: 188, jump: 56, r: [8.1, 8.1, 6.5, 8.1, 8.1, 6.5], toss: 4.9, spike: 8.1, block: 4.9 },
  OP: { acc: 6.75, pow: 10.5, height: 186, wingspan: 191, jump: 58, r: [4.9, 4.9, 6.5, 4.9, 4.9, 6.5], toss: 4.9, spike: 9.7, block: 6.5 },
  MB: { acc: 5.5, pow: 8, height: 188, wingspan: 194, jump: 55, r: [3.3, 4.9, 6.5, 4.9, 3.3, 4.9], toss: 3.3, spike: 8.1, block: 9.7 },
  L:  { acc: 3, pow: 1, height: 168, wingspan: 172, jump: 45, r: [11.3, 11.3, 9.7, 11.3, 11.3, 9.7], toss: 6.5, spike: 1, block: 1 },
};
// 실제 키(cm)로 키·윙스팬 정하기. 윙스팬은 실제 값을 몰라서 키 + 포지션별 임시 차이 (임시)
const bodyOf = (pos, height) => ({ height, wingspan: height + (POS_BASE[pos].wingspan - POS_BASE[pos].height) });
// 왼손으로 때리는 선수 (나머지는 오른손). 선수마다 hand: 'L' | 'R' 로 저장하고, 설정의 능력치 표에서 바꿀 수 있어요
//  지금은 그림에만 쓰고 경기 계산에는 안 써요
//  출처: 나무위키 "왼손잡이/인물"의 배구 여자부 명단 중 게임에 있는 선수 (2026-12-24에 확인). 명단에 없는 왼손잡이가 더 있을 수 있어요
const LEFT_HANDED = ['나현수', '문정원', '신은지', '이나연', '황연주'];
const HAND_LABEL = { R: '오른손', L: '왼손' };
const handOf = (p) => (p && (p.hand || (LEFT_HANDED.includes(p.name) ? 'L' : 'R'))) || 'R'; // 예전 저장에는 hand 가 없어요
// d = 능력치를 기본값보다 얼마나 올리거나 내릴지
function benchPlayer(num, name, pos, d = 0, extra = {}) {
  const b = POS_BASE[pos];
  const t = (v) => toAbility(v + d);
  const [skill, step, reflex, agility, predict, teamwork] = b.r.map(t);
  const p = {
    num, name, pos, hand: handOf({ name }),
    acc: t(b.acc), pow: t(b.pow),
    height: b.height, wingspan: b.wingspan, jump: b.jump,
    skill, step, reflex, agility, predict, teamwork, toss: t(b.toss), spike: t(b.spike), block: t(b.block),
    sp: 0, stamina: STAMINA_MAX, scale: ABILITY.MAX, // scale = 몇 점 만점으로 적은 능력치인지 (없으면 예전 저장)
    ...(pos === 'S' ? { setter: true, tosses: { under: 3, front: 3, back: 2, side: 1, jumpFront: 1, jumpBack: 1, oneHand: 1 } } : { tosses: { under: 1 } }),
    ...(pos === 'L' ? { libero: true } : {}),
    ...extra,
  };
  return p.skills ? p : Object.assign(p, startServes(p));
}
// 처음 가진 서브와 레벨 (임시): 실제 기록으로 정한 서브 정확도(acc)와 파워(pow)에서 만들어요. 기록에는 서브 종류별 숫자가 없어서요
//  정확도 = 서브 정확도. 기술 = 같은 포지션 보통 선수보다 에이스가 많을수록 높게 (파워가 센 아포짓이라고 기술까지 좋은 건 아니라서 포지션 평균을 빼요)
//  메인 서브보다 쉬운 서브는 조금 더 높게
const START_TECH = 7.5; // 포지션 평균인 선수의 기술 (1~20)
function startServes(p) {
  const a = toServeLv(p.acc), t = toServeLv(START_TECH + p.pow - POS_BASE[p.pos].pow);
  const lv = (d) => ({ t: clampLv(t + d), a: clampLv(a + d) });
  const under = { t: FIXED_TECH, a: clampLv(a + 1.5) };
  return p.pos === 'S' || p.pos === 'L'
    ? { skills: { under, float: lv(0) }, main: 'float', sub: 'under' }
    : { skills: { under, float: lv(0.4), jumpFloat: lv(0) }, main: 'jumpFloat', sub: 'float' };
}
// 예전 저장(서브마다 레벨 lv 하나)을 기술·정확도로 (12/30). 연습해서 올린 레벨은 둘 다에 더해 주고, 없앤 사이드 서브는 포인트로 돌려줘요
function toServeLevels(list) {
  for (const p of list) {
    if (!p.skills || !Object.values(p.skills).some((sk) => sk.a == null)) continue;
    const old = p.skills, fresh = startServes(p), was = p.pos === 'S' || p.pos === 'L' ? { under: 4, float: 3 } : { under: 5, float: 3, jumpFloat: 2 };
    p.skills = {};
    for (const [id, sk] of Object.entries(old)) {
      if (!SERVES[id] || SERVES[id].gone) { p.sp = (p.sp || 0) + 1; continue; }
      const f = fresh.skills[id], d = (sk.lv || 1) - (was[id] || 1);
      p.skills[id] = f ? { t: clampLv(f.t + d), a: clampLv(f.a + d) } : { t: clampLv(1 + d), a: clampLv(1 + d) };
    }
    p.skills.under ||= fresh.skills.under;
    if (!p.skills[p.main]) p.main = 'under';
    if (!p.skills[p.sub] || p.sub === p.main) p.sub = Object.keys(p.skills).find((id) => id !== p.main) || null;
  }
}
// 기본 선발 (경기장 6자리에 들어가는 명단 순서 번호)과 리베로
//  팀을 불러올 때 정해져요 (js/core/teams.js loadRoster)
const DEFAULT_LINEUP = { our: [0, 1, 2, 3, 4, 5], opp: [0, 1, 2, 3, 4, 5] };
const DEFAULT_LIBERO = { our: null, opp: null };
const OPP_STATS = [
  ['skill', '리시브 기술'], ['step', '스텝'], ['reflex', '반사신경'], ['agility', '민첩성'], ['predict', '궤적 예측'],
  ['teamwork', '팀워크'], ['toss', '토스'], ['spike', '공격'], ['block', '블로킹'],
];
