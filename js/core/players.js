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
// str 근력, burst 폭발력, swing 스윙 기술, flex 유연성 (1~20) → 합쳐서 파워 (powerOf, 지금은 서브에만 써요). 근력은 토스 거리에도 써요
// acc·pow·toss = 실제 기록에서 나온 서브 정확도, 파워, 토스 점수 (1~20). 처음 서브·토스 레벨과 네 능력치를 만들 때만 쓰고, 경기 계산에는 안 써요
// tossLv = 토스마다 레벨 1~20 (js/core/tosses.js)
// height = 키(cm), wingspan = 윙스팬(cm), jump = 점프력(cm) → 타점 계산에 쓰여요
// skills = 배운 서브와 기술·정확도 레벨 (js/core/serves.js), sp = 남은 스킬 포인트, main/sub = 메인·서브 서브 슬롯, stamina = 체력
// 체력 최대치 (임시값). 동작(서브·리시브·토스·공격·디그·블록 점프) 하나에 1씩 줄어요 (js/core/squad.js)
const STAMINA_MAX = 150;
// 능력치 1~20: skill 리시브 기술, step 스텝, reflex 반사신경, agility 민첩성, predict 수비 센스, teamwork 팀워크(LV1~20),
//   spike 기록에서 나온 공격 점수(처음 공격 기술을 만들 때만 써요, js/core/attackskills.js), block 블록 기술, atkSense·blkSense·tossSense 공격·블록·토스 센스. height 키, wingspan 윙스팬, jump 점프력(cm)
const ABILITY_KEYS = ['skill', 'step', 'reflex', 'agility', 'predict', 'teamwork', 'toss', 'spike', 'block', 'atkSense', 'blkSense', 'tossSense', 'acc', 'pow', 'str', 'burst', 'swing', 'flex'];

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
//  그림과 서브 자리(아래 serveSpotOf)에 써요
//  출처: 나무위키 "왼손잡이/인물"의 배구 여자부 명단 중 게임에 있는 선수 (2026-12-24에 확인). 명단에 없는 왼손잡이가 더 있을 수 있어요
const LEFT_HANDED = ['나현수', '문정원', '신은지', '이나연', '황연주'];
const HAND_LABEL = { R: '오른손', L: '왼손' };
const handOf = (p) => (p && (p.hand || (LEFT_HANDED.includes(p.name) ? 'L' : 'R'))) || 'R'; // 예전 저장에는 hand 가 없어요
// ---------- 서브 자리 (12/31 사용자 결정) ----------
//  선수마다 엔드라인 뒤 자기 자리 하나에서 서브해요. 서브 종류와는 상관없고, 자리에 따른 차이는 공의 길과 각도에서만 나와요.
//  오른손은 오른쪽과 일부 가운데, 왼손은 대부분 오른쪽과 가운데, 일부 왼쪽. 비율은 임시
//  실제 자료가 없어서 이름으로 정한 임시값이에요. 같은 선수는 늘 같아요. p.serveSpot('R' | 'C' | 'L') 이 있으면 그 값
const SERVE_SPOTS = { R: { label: '오른쪽', x: 7.3 }, C: { label: '가운데', x: 4.5 }, L: { label: '왼쪽', x: 1.7 } }; // x = 네트를 보고 왼쪽 사이드라인에서 잰 거리(m)
const SERVE_SPOT_SHARE = { R: [0.75, 0.25], L: [0.45, 0.3] }; // 쓰는 손마다 [오른쪽, 가운데] 비율, 나머지는 왼쪽
const spotRoll = new Map();
function serveSpotOf(p) {
  if (SERVE_SPOTS[p.serveSpot]) return p.serveSpot;
  const k = p.pos + p.name;
  if (!spotRoll.has(k)) spotRoll.set(k, textRandom('serveSpot' + k)());
  const [right, mid] = SERVE_SPOT_SHARE[handOf(p)], v = spotRoll.get(k);
  return v < right ? 'R' : v < right + mid ? 'C' : 'L';
}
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
    ...(pos === 'S' ? { setter: true } : {}),
    ...(pos === 'L' ? { libero: true } : {}),
    ...extra,
  };
  fillPower([p]);
  fillTosses([p]);
  fillAttack([p]);
  return p.skills ? p : Object.assign(p, startServes(p));
}
// ---------- 파워 (12/30 사용자 결정) ----------
//  진짜 능력치는 근력·폭발력·유연성·스윙 기술이고, 파워는 넷을 합쳐 보여주고 계산에 쓰는 값이에요. 숫자 = 파워에서 차지하는 몫 (임시, 모두 더하면 1)
//  순발력 = 근력 + 폭발력
const POWER_PARTS = [['str', '근력', 0.3], ['burst', '폭발력', 0.3], ['swing', '스윙 기술', 0.25], ['flex', '유연성', 0.15]];
const POWER_KEYS = POWER_PARTS.map(([k]) => k);
const powerOf = (p) => POWER_PARTS.reduce((s, [k, , w]) => s + p[k] * w, 0);
// 처음 네 능력치 (임시): 실제 기록에는 이런 숫자가 없어서, 기록에서 나온 파워(recordPower)와 합이 같아지게 나눠요.
//  포지션마다 조금씩 다르게(POWER_TILT) + 선수마다 다르게. 같은 선수는 늘 같은 값이 나와요
const POWER_TILT = {
  S:  { str: -0.5, burst: 0, swing: -0.5, flex: 1 },
  OH: { str: -0.5, burst: 0.5, swing: 0.5, flex: 0 },
  OP: { str: 1, burst: 0, swing: 0.5, flex: -1 },
  MB: { str: 0.5, burst: 0.5, swing: -1.5, flex: 0 },
  L:  { str: -1, burst: 1, swing: -1.5, flex: 1.5 },
};
const LIBERO_POWER = 4; // 리베로는 서브를 안 넣어서 기록의 파워가 너무 낮게 나와요. 그만큼 더해 줘요
// 기록에서 나온 파워: 공격수는 서브 에이스(pow)와 공격 기록(spike)을 반씩 (12/30 사용자 결정: 파워는 스파이크에도 영향을 주는 값). 세터·리베로는 공격 기록이 거의 없어서 서브만
const recordPower = (p) => (p.pos === 'S' ? p.pow : p.pos === 'L' ? p.pow + LIBERO_POWER : (p.pow + p.spike) / 2);
function startPower(p) {
  const rand = textRandom('power' + p.name), want = Math.max(1, Math.min(ABILITY.MAX, recordPower(p)));
  const d = Object.fromEntries(POWER_KEYS.map((k) => [k, POWER_TILT[p.pos][k] + (rand() + rand() - 1) * 3]));
  const mid = powerOf(d), out = Object.fromEntries(POWER_KEYS.map((k) => [k, toAbility(want + d[k] - mid)]));
  // 반올림 때문에 어긋난 만큼 하나씩 맞춰요
  for (let n = 0; n < 12; n++) {
    const gap = want - powerOf(out), step = Math.sign(gap);
    const k = POWER_PARTS.filter(([q, , w]) => Math.abs(gap - step * w) < Math.abs(gap) - 1e-9 && toAbility(out[q] + step) !== out[q])
      .sort((x, y) => Math.abs(gap - step * x[2]) - Math.abs(gap - step * y[2]))[0];
    if (!k) break;
    out[k[0]] += step;
  }
  return out;
}
// 네 능력치가 생기기 전의 저장
function fillPower(list) { for (const p of list) if (p.str == null) Object.assign(p, startPower(p)); }

// ---------- 처음 가진 서브 (임시, 12/30 사용자 결정) ----------
//  외국인(아시아쿼터 포함): 점프 스파이크 / 국내 아웃사이드 히터·아포짓: 파워가 국내 주전 수준(포지션 보통 - 1) 이상이면 점프 스파이크, 아니면 탑스핀(서서 때리는 스파이크 서브)
//  미들 블로커: 점프 플로터 / 세터·리베로: 플로터
//  레벨은 실제 기록으로 정한 서브 정확도(acc)와 파워(pow)에서 만들어요. 기록에는 서브 종류별 숫자가 없어서요
//   정확도 = 서브 정확도. 기술 = 같은 포지션 보통 선수보다 에이스가 많을수록 높게 (파워가 센 아포짓이라고 기술까지 좋은 건 아니라서 포지션 평균을 빼요)
//   메인 서브보다 쉬운 서브는 조금 더 높게
const IMPORT_NAMES = ['킨델란', '자스티스', '타나차', '실바', '마미', '모마', '조던', '메가', '미와', '빅토리아', '종휘', '부키리치', '오드리아나', '이즈쉬에', // js/core/contracts.js 의 외국인·아시아쿼터
  '인쿠시', '타미라']; // 시나리오 팀
const isImport = (p) => IMPORT_NAMES.includes(p.name) || !!(p.id && p.id.startsWith('new:'));
const START_TECH = 7.5; // 포지션 평균인 선수의 기술 (1~20)
function startLevel(p, d = 0) {
  return { t: clampLv(toServeLv(START_TECH + p.pow - POS_BASE[p.pos].pow) + d), a: clampLv(toServeLv(p.acc) + d) };
}
function startServes(p) {
  const under = { t: FIXED_TECH, a: startLevel(p, 3.4).a }, main = startLevel(p), easy = startLevel(p, 0.9);
  if (p.pos === 'S' || p.pos === 'L') return { skills: { under, float: main }, main: 'float', sub: 'under' };
  if (isImport(p) || (p.pos !== 'MB' && recordPower(p) >= recordPower({ ...POS_BASE[p.pos], pos: p.pos }) - 1)) return { skills: { under, topspin: easy, jumpSpike: main }, main: 'jumpSpike', sub: 'topspin' };
  if (p.pos !== 'MB') return { skills: { under, float: easy, topspin: main }, main: 'topspin', sub: 'float' };
  return { skills: { under, float: easy, jumpFloat: main }, main: 'jumpFloat', sub: 'float' };
}
// 예전 저장(서브마다 레벨 lv 하나)을 기술·정확도로 (12/30). 메인·서브 서브는 새로 정한 것으로 바꾸고, 전에 가진 서브도 그대로 남겨요.
//  연습해서 올린 레벨은 둘 다에 더해 주고, 없앤 사이드 서브는 포인트로 돌려줘요
const OLD_LV = 9 / 4; // 예전 레벨(1~5) 하나 = 지금 레벨(1~10) 2.25
function toServeLevels(list) {
  for (const p of list) {
    if (!p.skills || !Object.values(p.skills).some((sk) => sk.a == null)) continue;
    const old = p.skills, was = p.pos === 'S' || p.pos === 'L' ? { under: 4, float: 3 } : { under: 5, float: 3, jumpFloat: 2 };
    Object.assign(p, startServes(p));
    for (const [id, sk] of Object.entries(old)) {
      if (!SERVES[id] || SERVES[id].gone) { p.sp = (p.sp || 0) + 1; continue; }
      const f = p.skills[id] || (was[id] ? startLevel(p) : { t: 1, a: 1 }), d = ((sk.lv || 1) - (was[id] || 1)) * OLD_LV;
      p.skills[id] = { t: SERVES[id].noTech ? FIXED_TECH : clampLv(f.t + d), a: clampLv(f.a + d) };
    }
  }
}
// 기본 선발 (경기장 6자리에 들어가는 명단 순서 번호)과 리베로
//  팀을 불러올 때 정해져요 (js/core/teams.js loadRoster)
const DEFAULT_LINEUP = { our: [0, 1, 2, 3, 4, 5], opp: [0, 1, 2, 3, 4, 5] };
const DEFAULT_LIBERO = { our: null, opp: null };
const OPP_STATS = [
  ['skill', '리시브 기술'], ['step', '스텝'], ['reflex', '반사신경'], ['agility', '민첩성'], ['predict', '수비 센스'],
  ['teamwork', '팀워크'], ['atkSense', '공격 센스'], ['block', '블록 기술'], ['blkSense', '블록 센스'], ['tossSense', '토스 센스'],
];
