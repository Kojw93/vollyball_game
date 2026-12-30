// =====================================================================
//  서브 종류 & 스킬 트리 파일 (12/30 사용자 설계로 다시 만듦)
//  - 서브 8종의 특징, 배우는 데 필요한 스킬 포인트, 선행 스킬, 레벨업 조건
//  - 서브마다 기술(최대 10)과 정확도(최대 10)가 따로 있고, 화면에는 둘을 더해 20점 만점으로 보여줘요. 언더 서브는 기술 없이 정확도만 10점 만점
//      정확도 = 노린 곳에 꽂는 능력 (원 크기)
//      기술   = 회전량, 무회전 변화, 임팩트(파워가 서브 세기로 바뀌는 정도), 서브 토스 일관성(miss 확률)
//      파워   = 선수의 힘 (근력·폭발력·스윙 기술·유연성, js/core/players.js powerOf). 서브 종류마다 세기로 바뀌는 비율이 달라요
//  - 선수 신체(키·윙스팬·점프력) → 타점 계산
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
//
//  스킬 트리
//    언더핸드 ┬→ 플로터 → 점프 플로터 ┐
//             ├→ 탑스핀 → 점프 스파이크 ┴→ 하이브리드
//             ├→ 바나나
//             └→ 하이볼
// =====================================================================

// ---------- 레벨업 조건 ----------
// 각 칸은 [이 레벨까지, 레벨 하나를 올리는 데 필요한 것]. 칸 하나를 다 올리면(레벨 3·5·7·10) 스킬 포인트 1을 얻어요
//   att = 서브 시도, suc = 서브 성공(라인 안에 들어감, 리시브 결과 상관없음)
//   perf = 퍼펙트 타이밍 서브 성공, ace = 서브 에이스
// 기술 (언더 서브는 이 표를 정확도에 써요)
const LEVELUP = {
  basic:   [[3, { att: 5 }], [5, { att: 5 }], [7, { suc: 5 }], [10, { perf: 3 }]],
  floater: [[3, { att: 5 }], [5, { att: 5 }], [7, { suc: 5 }], [10, { ace: 2 }]],
  jump:    [[3, { suc: 5 }], [5, { suc: 5 }], [7, { ace: 5 }], [10, { ace: 7 }]],
  hybrid:  [[3, { ace: 5 }], [5, { ace: 10 }], [7, { ace: 15 }], [10, { ace: 17 }]],
  acc:     [[3, { suc: 10 }], [5, { suc: 20 }], [7, { suc: 40 }], [10, { suc: 40 }]], // 정확도 (모든 서브 같음, 임시)
};
const COND_LABEL = { att: '서브 시도', suc: '서브 성공', perf: '퍼펙트 타이밍 성공', ace: '서브 에이스' };

// ---------- 서브 8종 ----------
//  speed = 공 속도의 기본값, powUse = 파워가 공 속도로 바뀌는 비율 (기술이 좋을수록 더 많이 바뀜, IMPACT)
//  acc = 정확도 레벨 1일 때 정확도, accPerLv = 정확도 레벨이 1 오를 때마다
//  move = 볼 변화(무회전 흔들림), spin = 회전, movePerLv·spinPerLv = 기술 레벨이 1 오를 때마다
//  noTech = 기술 레벨이 없는 서브 (언더)
//  canPower = 강하게/안정적으로 고를 수 있는지
//  reach = 어떤 타점을 쓰는지 ('standing' 스탠딩, 'standJump' 제자리 점프, 'running' 러닝 점프). lv = 기술 레벨
//  minGap = 네트 앞 이만큼(m) 안에 떨어질 공은 네트에 걸려요 (타점이 높으면 줄어요)
const SERVES = {
  under: {
    name: '언더핸드', short: '언더', cost: 0, prereq: [], levelUp: 'basic', noTech: true,
    canPower: false,
    speed: 12, powUse: 0.05, acc: 45, accPerLv: 3.6, minGap: 2.5,
    desc: '모든 선수가 처음부터 가진 기본 서브. 느리지만 네트에 잘 안 걸려요. 기술 없이 정확도만 올라요.',
  },
  float: {
    name: '플로터', short: '플로터', cost: 2, prereq: ['under'], levelUp: 'floater',
    canPower: true, reach: () => 'standing',
    speed: 25, powUse: 0.45, acc: 46, accPerLv: 4.2, move: 35, movePerLv: 4.4, minGap: 2.0,
    desc: '흔들리는 공(볼 변화)으로 상대가 떨어질 곳을 잘못 보게 해요. 스탠딩 타점이 중요해요.',
  },
  topspin: {
    name: '탑스핀', short: '탑스핀', cost: 2, prereq: ['under'], levelUp: 'floater',
    canPower: true, reach: () => 'standing',
    speed: 23, powUse: 0.65, acc: 43, accPerLv: 4.2, spin: 40, spinPerLv: 3.6, minGap: 2.8,
    desc: '강한 회전으로 빠르게 떨어지는 서브. 파워를 많이 써요. 스탠딩 타점이 중요해요.',
  },
  jumpFloat: {
    name: '점프 플로터', short: '점프플로터', cost: 3, prereq: ['float'], levelUp: 'jump',
    canPower: true, reach: () => 'standJump',
    speed: 31, powUse: 0.5, acc: 46, accPerLv: 4.2, move: 36, movePerLv: 4.4, minGap: 2.0,
    desc: '플로터와 같은 특징에 더 빨라요. 제자리 점프 타점이 중요해요.',
  },
  jumpSpike: {
    name: '점프 스파이크', short: '스파이크', cost: 3, prereq: ['topspin'], levelUp: 'jump',
    canPower: true, reach: (lv) => (lv >= 8 ? 'running' : 'standJump'),
    speed: 26, powUse: 0.75, acc: 40, accPerLv: 4.2, spin: 55, spinPerLv: 3.6, minGap: 3.0,
    desc: '파워를 가장 많이 쓰는 빠르고 회전이 강한 서브. 기술 7까지는 제자리 점프, 8부터는 러닝 점프 타점을 써요.',
  },
  hybrid: {
    name: '하이브리드', short: '하이브리드', cost: 5, prereq: ['jumpFloat', 'jumpSpike'], levelUp: 'hybrid',
    canPower: true, reach: () => 'running',
    speed: 32, powUse: 0.6, acc: 43, accPerLv: 4.2, move: 50, movePerLv: 3.6, minGap: 2.5,
    recvPenalty: 6,        // 기본적으로 상대 리시브 확률 ↓
    comboPenalty: 8,       // 탑스핀 바로 다음(또는 반대 순서)에 쓰면 ↓
    comboAcePenalty: 16,   // 탑스핀으로 에이스 낸 바로 다음이면 ↓↓
    desc: '점프 플로터보다 빠르고 공이 흔들려요. 탑스핀 서브와 섞어 쓰면 더 무서워요.',
  },
  highBall: {
    name: '하이볼', short: '하이볼', cost: 1, prereq: ['under'], levelUp: 'basic',
    canPower: false,
    speed: 7, powUse: 0.05, acc: 15, accPerLv: 3.6, minGap: 1.5,
    extraFlight: 1.4,      // 높이 띄워서 오래 날아감
    surprise: true,
    lostChance: 0.12,      // 적은 확률로 공을 놓침 → 리시브 매우 감소
    lostPenalty: 25,
    desc: '아주 높이 띄우는 서브. 정확도는 매우 낮지만 가끔 리시버가 공을 놓쳐요.',
  },
  banana: {
    name: '바나나', short: '바나나', cost: 1, prereq: ['under'], levelUp: 'basic',
    canPower: false,
    speed: 24, powUse: 0.3, acc: 35, accPerLv: 3.6, spin: 40, spinPerLv: 3.6, minGap: 2.5,
    surprise: true,
    desc: '옆으로 휘어 들어가는 서브. 갑자기 쓰면 상대가 당황해요.',
  },
  side: { name: '사이드핸드', short: '사이드', gone: true }, // 12/30 스킬 트리에서 뺐어요. 예전 랠리를 다시 볼 때 이름만 써요
};
// ---------- 공이 날아가는 모양 (화면에 그리는 궤적) ----------
//  style: plain(보통 포물선), float(무회전으로 흔들림), topspin(높이 올라갔다 뚝 떨어짐),
//         banana(옆으로 휘어 들어감), lob(아주 높이 떴다가 떨어짐)
//  contact = 공을 치는 높이(m). null 이면 선수 타점을 씀
//  arc = 포물선이 얼마나 높이 뜨는지(m). 강하게 치면 낮게, 안정적으로 치면 높게
const FLIGHT = {
  under:     { style: 'plain',   contact: 1.0,  arc: { none: 2.6 } },
  side:      { style: 'plain',   contact: 1.5,  arc: { none: 1.9 } },
  float:     { style: 'float',   contact: null, arc: { strong: 0.5, stable: 1.4 } },
  jumpFloat: { style: 'float',   contact: null, arc: { strong: 0.4, stable: 1.1 } },
  hybrid:    { style: 'float',   contact: null, arc: { strong: 0.5, stable: 1.1 } },
  topspin:   { style: 'topspin', contact: null, arc: { strong: 1.5, stable: 2.1 } },
  jumpSpike: { style: 'topspin', contact: null, arc: { strong: 1.1, stable: 1.7 } },
  highBall:  { style: 'lob',     contact: 1.0,  arc: { none: 9.0 } },
  banana:    { style: 'banana',  contact: 1.5,  arc: { none: 1.8 } },
};

// 공이 낙하 지점으로 떨어지는 기울기 (남은 거리 1m당 높이 m). 리시버가 머리 위에서 오버핸드로 받을 수 있는지 계산에 써요
//  강하게 치면 더 낮고 빠르게 들어와서 기울기 × 0.8
const DESCENT = { plain: 0.6, float: 0.5, topspin: 0.75, banana: 0.6, lob: 2.5 };
const descentOf = (id, mode) => DESCENT[FLIGHT[id].style] * (mode === 'strong' ? 0.8 : 1);

const SERVE_ORDER = ['under', 'float', 'topspin', 'jumpFloat', 'jumpSpike', 'hybrid', 'highBall', 'banana'];

// ---------- 강하게 / 안정적으로 ----------
//  강하게: 속도↑, 정확도↓(원 커짐), 링 줄어드는 속도↑, 회전↑, 네트 앞에 못 떨어뜨리는 곳이 넓어짐
//  안정적으로: 속도↓, 정확도↑(원 작아짐), 회전↓, 네트 가까이 떨어뜨리기 쉬움
//  (볼 변화는 강약과 상관없이 같음)
const POWER_MODES = {
  strong: { label: '강하게', speed: 12, acc: -15, spin: 15, ringTime: 0.75, gap: 1.0 },
  stable: { label: '안정적으로', speed: -10, acc: 12, spin: -10, ringTime: 1.0, gap: -0.5 },
  none:   { label: '', speed: 0, acc: 0, spin: 0, ringTime: 1.0, gap: 0 },
};
// 임팩트: 기술 레벨 5.5면 1배. 레벨 1마다 파워가 세기로 더 많이 바뀌어요
const IMPACT = { BASE: 0.755, PER_LV: 0.0445 };
const FIXED_TECH = 5.5; // 언더 서브의 기술 (고정)

// ---------- 특수 효과 (하이볼·바나나 '당황', 하이브리드 콤보) ----------
const SPECIAL = {
  SURPRISE_AFTER: 10,     // 다른 서브를 이만큼 쓴 뒤 갑자기 쓰면 '갑작스러운 서브'
  SURPRISE_PENALTY: 10,   // 갑작스러운 서브: 상대 리시브 감소
  NO_HOLDER_PENALTY: 6,   // 상대 팀에 이 서브를 하는 선수가 없으면 모든 리시버 감소
  PANIC_PENALTY: 10,      // '당황' 상태 리시버가 다음 서브를 받을 때 감소
  PANIC_REPEAT_PENALTY: 22, // '당황' 상태인데 같은 서브가 또 오면 매우 감소
};

// ---------- 신체 → 타점 (단위 cm) ----------
//  스탠딩 리치 ≈ 키×1.32 + (윙스팬−키)/2
//  제자리 점프 타점 = 스탠딩 리치 + 점프력
//  러닝 점프 타점 = 스탠딩 리치 + 점프력 + 15 (도움닫기로 10~20cm 더 높음)
const RUN_BONUS = 15;
const NET_HEIGHT = 224; // 여자부 네트 높이(cm)
const REACH_LABEL = { standing: '스탠딩', standJump: '제자리 점프', running: '러닝 점프' };

function reachOf(p) {
  const standing = p.height * 1.32 + (p.wingspan - p.height) / 2;
  return {
    standing: Math.round(standing),
    standJump: Math.round(standing + p.jump),
    running: Math.round(standing + p.jump + RUN_BONUS),
  };
}

// ---------- 스킬 데이터 다루기 ----------
// 선수의 skills: { 서브id: { t 기술, a 정확도, y 배운 시즌(리그에서 새로 배웠을 때만) } }
//  t·a 는 1~10 이고 소수예요. 소수 부분 = 다음 레벨까지 얼마나 왔는지 (2.4 = 레벨 2, 다음 레벨까지 40%). 경기 계산에도 소수까지 써요
const SERVE_LV_MAX = 10; // 12/30 사용자 결정: 세계적인 선수까지 생각해서 5 → 10 (둘을 더해 20점 만점)
const lvOf = (x) => Math.min(SERVE_LV_MAX, Math.floor(x + 0.005)); // 0.1 을 열 번 더해도 딱 1이 안 되는 것까지 봐줘요
const clampLv = (x) => Math.max(1, Math.min(SERVE_LV_MAX, Math.round(x * 1000) / 1000));
// 능력치 1~20 ↔ 서브 레벨 1~10
const toServeLv = (v) => 1 + ((v - 1) * (SERVE_LV_MAX - 1)) / 19;
const fromServeLv = (x) => 1 + ((x - 1) * 19) / (SERVE_LV_MAX - 1);

const newSkill = () => ({ t: 1, a: 1 });
const techOf = (sk, id) => (SERVES[id].noTech ? FIXED_TECH : sk.t);
// 화면에 보여줄 레벨: 기술 + 정확도 (20점 만점, 언더는 정확도만 10점 만점)
const serveLv = (sk, id) => lvOf(sk.a) + (SERVES[id].noTech ? 0 : lvOf(sk.t));
const serveLvMax = (id) => (SERVES[id].noTech ? 1 : 2) * SERVE_LV_MAX;
const serveLvText = (sk, id) => (sk ? `${serveLv(sk, id)}/${serveLvMax(id)}` : '');
const serveLvMore = (sk, id) => `정확도 ${lvOf(sk.a)}${SERVES[id].noTech ? '' : ` · 기술 ${lvOf(sk.t)}`}`;
// 메인 서브가 얼마나 좋은지 1~20 (팀 분석·전력 예측·원포인트 서버 고르기). 정확도 절반, 기술과 파워 절반
function serveScore(p) {
  const sk = p.skills && p.skills[p.main];
  if (!sk) return powerOf(p); // 빈자리 선수 (js/core/preview.js)
  return (fromServeLv(sk.a) + (fromServeLv(techOf(sk, p.main)) + powerOf(p)) / 2) / 2;
}

function canLearn(p, id) {
  const s = SERVES[id];
  if (p.skills[id]) return { ok: false, why: '이미 배움' };
  const missing = s.prereq.filter((q) => !p.skills[q]);
  if (missing.length) return { ok: false, why: '먼저 ' + missing.map((q) => SERVES[q].name).join(', ') + ' 필요' };
  if ((p.sp || 0) < s.cost) return { ok: false, why: `스킬 포인트 ${s.cost} 필요` };
  return { ok: true };
}

// year = 리그에서 배웠으면 그 시즌 (상대가 아직 모르는 서브가 돼요, js/core/adapt.js)
function learn(p, id, year) {
  if (!canLearn(p, id).ok) return false;
  p.sp -= SERVES[id].cost;
  p.skills[id] = { ...newSkill(), ...(year ? { y: year } : {}) };
  return true;
}

// 다음 레벨 조건 { k: 'ace', need: 10 } (최대 레벨이면 null). what = 't' 기술 | 'a' 정확도
function nextLevelInfo(sk, id, what) {
  const s = SERVES[id], lv = lvOf(sk[what]);
  if (lv >= SERVE_LV_MAX || (what === 't' && s.noTech)) return null;
  const step = LEVELUP[what === 'a' && !s.noTech ? 'acc' : s.levelUp].find(([to]) => lv + 1 <= to), [k, need] = Object.entries(step[1])[0];
  return { k, need, sp: lv + 1 === step[0] ? 1 : 0 }; // sp = 오르면 얻는 스킬 포인트
}
function levelText(sk, id, what) {
  const info = nextLevelInfo(sk, id, what);
  if (!info) return '최대 레벨';
  return `${COND_LABEL[info.k]} ${info.need}번 (지금 ${Math.max(0, Math.floor((sk[what] - lvOf(sk[what])) * 100 + 0.5))}%)`;
}

// 서브 한 번 끝난 뒤 기록하고 레벨업 확인. 레벨이 올랐으면 그 글자를 돌려줘요 ('기술 3 · 정확도 4', 없으면 null)
//  result: { inCourt, perfect, ace }
function recordServe(p, id, result) {
  const sk = p.skills[id];
  if (!sk) return null;
  const did = { att: true, suc: result.inCourt, perf: result.inCourt && result.perfect, ace: result.ace };
  const up = [];
  for (const [what, name] of [['t', '기술'], ['a', '정확도']]) {
    const info = nextLevelInfo(sk, id, what);
    if (!info || !did[info.k]) continue;
    const lv = lvOf(sk[what]);
    sk[what] = Math.min(SERVE_LV_MAX, sk[what] + 1 / info.need);
    if (lvOf(sk[what]) === lv) continue;
    sk[what] = lv + 1;
    p.sp = (p.sp || 0) + info.sp;
    up.push(`${name} ${lv + 1}`);
  }
  return up.length ? up.join(' · ') : null;
}

// ---------- 이번 서브의 최종 능력 계산 ----------
//  세기(speed) = 서브 종류 + 파워 × 종류별 비율 × 임팩트(기술) + 강약
//  정확도(acc → 원 크기) = 서브 종류 + 정확도 레벨 + 강약
//  변화(move·spin) = 서브 종류 + 기술 + 강약(회전만)
//  지치면 파워의 재료(js/core/squad.js FATIGUE_KEYS)와 정확도가 떨어져요
//  결과: { id, tech 기술, mode, speed, acc, move, spin, minGap, ringTime, reachType, reach }
function serveProfile(p, id, modeKey) {
  const s = SERVES[id], sk = p.skills[id] || newSkill();
  const tech = techOf(sk, id);
  const mode = POWER_MODES[s.canPower ? modeKey : 'none'];
  const tired = typeof fatigueMul === 'function' && p.stamina != null ? fatigueMul(p) : 1;

  const speed = s.speed + servePct(powerOf(p)) * s.powUse * (IMPACT.BASE + IMPACT.PER_LV * tech) + mode.speed;
  const acc = (s.acc + s.accPerLv * (sk.a - 1)) * ((1 + tired) / 2) + mode.acc;
  const move = s.move ? s.move + s.movePerLv * (tech - 1) : 0;
  const spin = s.spin ? s.spin + s.spinPerLv * (tech - 1) + mode.spin : 0;

  // 타점이 네트보다 높을수록 네트 가까이 떨어뜨릴 수 있어요
  let minGap = s.minGap + mode.gap;
  let reachType = null, reach = null;
  if (s.reach) {
    reachType = s.reach(lvOf(tech));
    reach = reachOf(p)[reachType];
    minGap -= Math.max(0, Math.min(1, (reach - NET_HEIGHT) / 100));
  }
  minGap = Math.max(1.0, minGap);

  const clamp = (v) => Math.max(0, Math.min(100, v));
  return {
    id, tech, mode: s.canPower ? modeKey : 'none',
    speed: clamp(speed), acc: clamp(acc), move: clamp(move), spin: clamp(spin),
    minGap, ringTime: mode.ringTime,
    reachType, reach,
  };
}

if (typeof module !== 'undefined') {
  module.exports = { FLIGHT, DESCENT, descentOf, SPECIAL, SERVES, SERVE_ORDER, POWER_MODES, LEVELUP, reachOf, canLearn, learn, recordServe, nextLevelInfo, levelText, serveProfile, newSkill };
}
