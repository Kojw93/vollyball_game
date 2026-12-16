// =====================================================================
//  선수 명단 파일
//  - 두 팀의 기본 선수 데이터 (능력치, 키, 서브·토스 스킬)
//  - 예전에 저장된 선수 데이터에 새 항목이 없으면 채워 넣기
//  - 화면과 상관없는 "데이터"만 있어요.
// =====================================================================

// ---------- 기본 선수 데이터 (능력치는 0~100) ----------
// acc = 서브 정확도, pow = 서브 파워
// height = 키(cm), wingspan = 윙스팬(cm), jump = 점프력(cm) → 타점 계산에 쓰여요
// skills = 배운 서브와 레벨, sp = 남은 스킬 포인트, main/sub = 메인·서브 서브 슬롯, stamina = 체력
const L = (lv) => ({ lv, att: 0, suc: 0, perf: 0, ace: 0 });
const DEFAULT_OUR = [
  { num: 7,  name: '강서브', acc: 55, pow: 88, height: 195, wingspan: 200, jump: 65,
    skills: { under: L(5), side: L(5), float: L(3), topspin: L(5), jumpSpike: L(3) }, sp: 1, main: 'jumpSpike', sub: 'topspin' },
  { num: 3,  name: '정확해', acc: 88, pow: 55, height: 188, wingspan: 192, jump: 60,
    skills: { under: L(5), side: L(4), float: L(5), jumpFloat: L(3) }, sp: 2, main: 'jumpFloat', sub: 'float' },
  { num: 10, name: '박균형', acc: 72, pow: 72, height: 191, wingspan: 196, jump: 62,
    skills: { under: L(5), side: L(5), float: L(4), topspin: L(4), jumpFloat: L(2), jumpSpike: L(2), hybrid: L(1) }, sp: 0, main: 'hybrid', sub: 'topspin' },
  { num: 1,  name: '최세터', acc: 70, pow: 50, height: 185, wingspan: 188, jump: 58,
    skills: { under: L(3), side: L(3), float: L(2), banana: L(2) }, sp: 1, main: 'float', sub: 'banana' },
  { num: 12, name: '이미들', acc: 50, pow: 65, height: 200, wingspan: 205, jump: 55,
    skills: { under: L(4), side: L(2), float: L(1), highBall: L(3) }, sp: 0, main: 'float', sub: 'highBall' },
  { num: 15, name: '한신인', acc: 40, pow: 40, height: 178, wingspan: 180, jump: 50,
    skills: { under: L(1) }, sp: 1, main: 'under', sub: null },
];
DEFAULT_OUR.forEach((p) => { p.stamina = 100; });
// 상대(CPU 리시버) 능력치는 1~10: skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 궤적 예측,
//   comm 커뮤니케이션
// height 키, wingspan 윙스팬, jump 점프력(cm), x/y = 서 있는 위치(m) → 자동 위치 잡기로 정해져요
// 순서: 0·1·2 = 뒷줄 왼쪽·가운데·오른쪽, 3·4·5 = 앞줄 왼쪽·가운데·오른쪽
const R = (skill, step, reflex, agility, predict, comm, height, wingspan, jump) => ({ skill, step, reflex, agility, predict, comm, height, wingspan, jump });
// 우리 팀 수비·토스·공격·블록 능력치 (1~10, 상대 팀과 같은 뜻). 키·윙스팬·점프력은 위에 있는 값을 그대로 써요
// block = 블로킹 (블록에 맞을 확률), setter = 세터 (js/core/rally.js)
const OUR_EXTRA = [
  { skill: 6, step: 6, reflex: 6, agility: 6, predict: 6, comm: 5, toss: 4, spike: 8, block: 6 },
  { skill: 7, step: 7, reflex: 7, agility: 7, predict: 7, comm: 7, toss: 4, spike: 6, block: 5 },
  { skill: 6, step: 6, reflex: 6, agility: 6, predict: 6, comm: 6, toss: 4, spike: 7, block: 6 },
  { skill: 5, step: 6, reflex: 6, agility: 6, predict: 6, comm: 8, toss: 8, spike: 4, block: 4, setter: true,
    tosses: { under: 3, front: 4, jumpFront: 2, back: 3, jumpBack: 1, side: 2 } },
  { skill: 3, step: 4, reflex: 5, agility: 4, predict: 4, comm: 5, toss: 4, spike: 7, block: 8 },
  { skill: 4, step: 4, reflex: 4, agility: 4, predict: 4, comm: 4, toss: 4, spike: 4, block: 3 },
];
DEFAULT_OUR.forEach((p, i) => Object.assign(p, OUR_EXTRA[i]));
const TEN_KEYS = ['skill', 'step', 'reflex', 'agility', 'predict', 'comm', 'toss', 'spike', 'block'];
const DEFAULT_OPP = [
  { num: 4,  name: '레프트1', ...R(7, 7, 6, 6, 6, 6, 192, 196, 60), x: 1.6, y: 3.2, spike: 7, block: 5 },
  { num: 9,  name: '리베로',  ...R(9, 9, 8, 9, 9, 8, 178, 182, 50), x: 4.5, y: 3.6, spike: 2, block: 1 },
  { num: 11, name: '레프트2', ...R(6, 6, 6, 7, 5, 6, 194, 198, 62), x: 7.4, y: 3.2, spike: 6, block: 5 },
  { num: 8,  name: '미들1',   ...R(3, 4, 5, 4, 3, 4, 203, 208, 55), x: 1.8, y: 7.0, spike: 6, block: 8 },
  { num: 2,  name: '세터',    ...R(4, 5, 6, 6, 5, 7, 186, 190, 55), x: 4.5, y: 7.6, setter: true, toss: 8, spike: 4, block: 4,
    tosses: { under: 3, front: 4, jumpFront: 3, back: 3, jumpBack: 2, side: 2, oneHand: 1 } },
  { num: 17, name: '아포짓',  ...R(4, 5, 5, 5, 4, 5, 198, 202, 60), x: 7.2, y: 7.0, spike: 8, block: 6 },
];
// 상대 팀 서브 능력 (우리 팀과 같은 뜻: acc 정확도, pow 파워 0~100, skills 가진 서브와 레벨)
//  상대 서브는 감독 모드의 "선수 자율"과 같은 규칙으로 골라요 (js/core/match.js)
const OPP_SERVE = [
  { acc: 65, pow: 75, skills: { under: L(5), float: L(4), topspin: L(3), jumpSpike: L(3) }, main: 'jumpSpike', sub: 'float' },
  { acc: 75, pow: 40, skills: { under: L(5), float: L(4) }, main: 'float', sub: 'under' },
  { acc: 70, pow: 65, skills: { under: L(5), float: L(4), jumpFloat: L(3) }, main: 'jumpFloat', sub: 'float' },
  { acc: 55, pow: 60, skills: { under: L(5), float: L(3), jumpFloat: L(2) }, main: 'jumpFloat', sub: 'float' },
  { acc: 72, pow: 50, skills: { under: L(5), float: L(4), jumpFloat: L(3) }, main: 'jumpFloat', sub: 'float' },
  { acc: 50, pow: 90, skills: { under: L(5), float: L(2), topspin: L(4), jumpSpike: L(4) }, main: 'jumpSpike', sub: 'topspin' },
];
DEFAULT_OPP.forEach((p, i) => Object.assign(p, JSON.parse(JSON.stringify(OPP_SERVE[i])), { stamina: 100 }));
const OPP_STATS = [
  ['skill', '리시브 기술'], ['step', '스텝'], ['reflex', '반사신경'], ['agility', '민첩성'], ['predict', '궤적 예측'],
  ['comm', '커뮤니케이션'], ['toss', '토스'], ['spike', '공격'], ['block', '블로킹'],
];
// 토스 능력 기본값 (세터 말고는 언더핸드 토스만 가지고 있어요). 토스 스킬은 js/core/tosses.js
const DEFAULT_TOSS = 4;

// 토스 능력·토스 스킬·세터 표시가 없으면 채우기 (세터가 없으면 이름이 '세터'인 선수, 그것도 없으면 5번째 선수)
function fixTossers(list) {
  list.forEach((r, i) => {
    const d = DEFAULT_OPP[i] || {};
    if (r.toss == null) r.toss = d.toss || DEFAULT_TOSS;
    if (r.spike == null) r.spike = d.spike || 5; // 공격 능력 (js/core/attacks.js)
    if (r.block == null) r.block = d.block || 5; // 블로킹 (js/core/rally.js)
    if (!r.tosses) r.tosses = d.tosses ? clone(d.tosses) : { under: 1 };
    // 서브 능력 (예전에 저장된 상대 데이터에는 없어요)
    const ds = OPP_SERVE[i] || OPP_SERVE[0];
    if (r.acc == null) r.acc = ds.acc;
    if (r.pow == null) r.pow = ds.pow;
    if (!r.skills || !r.skills.under) { r.skills = clone(ds.skills); r.main = ds.main; r.sub = ds.sub; }
    if (r.stamina == null) r.stamina = 100;
  });
  if (!list.some((r) => r.setter)) {
    const si = list.findIndex((r) => r.name === '세터');
    list[si >= 0 ? si : Math.min(4, list.length - 1)].setter = true;
  }
}

// 예전에 저장된 선수 데이터에 새 항목(키, 스킬 등)이 없으면 채워 넣기
function fixPlayers(list) {
  return list.map((p, i) => {
    const d = DEFAULT_OUR[i] || DEFAULT_OUR[DEFAULT_OUR.length - 1];
    const out = { ...p };
    for (const k of ['height', 'wingspan', 'jump', 'sp', 'stamina', ...TEN_KEYS]) if (out[k] == null) out[k] = d[k];
    if (!out.tosses) out.tosses = d.tosses && d.setter ? clone(d.tosses) : { under: 1 };
    if (!out.skills || !out.skills.under) out.skills = { under: L(1), ...(out.skills || {}) };
    if (!out.skills[out.main]) out.main = 'under';
    if (out.sub && !out.skills[out.sub]) out.sub = null;
    return out;
  }).map((p, i, list) => {
    // 세터 표시가 없으면 기본값에서 세터였던 자리 (없으면 4번째 선수)
    if (i === 0 && !list.some((q) => q.setter)) list[Math.min(3, list.length - 1)].setter = true;
    return p;
  });
}
