// =====================================================================
//  서브 종류 & 스킬 트리 파일
//  - 서브 9종의 특징, 배우는 데 필요한 스킬 포인트, 선행 스킬, 레벨업 조건
//  - 선수 신체(키·윙스팬·점프력) → 타점 계산
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
//
//  스킬 트리 (메모 그대로)
//    언더핸드 → 사이드핸드 → 플로터 → 점프 플로터 ┐
//        │            │    → 탑스핀 → 점프 스파이크 ┴→ 하이브리드
//        ↓            ↓
//     하이볼 서브   바나나 서브
// =====================================================================

// ---------- 레벨업 조건 묶음 ----------
// 각 줄은 "그 레벨이 되려면" 필요한 것. (지금 레벨이 된 뒤부터 센 개수)
//   att = 서브 시도, suc = 서브 성공(라인 안에 들어감, 리시브 결과 상관없음)
//   perf = 퍼펙트 타이밍 서브 성공, ace = 서브 에이스
const LEVELUP = {
  basic:  { 2: { att: 10 }, 3: { att: 10 }, 4: { suc: 10 }, 5: { perf: 10 } }, // 언더핸드
  floater:{ 2: { att: 10 }, 3: { att: 10 }, 4: { suc: 10 }, 5: { ace: 5 } },   // 플로터 (LV2~4는 언더핸드와 같음)
  jump:   { 2: { suc: 10 }, 3: { suc: 10 }, 4: { ace: 10 }, 5: { ace: 20 } }, // 점프 플로터
  hybrid: { 2: { ace: 10 }, 3: { ace: 20 }, 4: { ace: 30 }, 5: { ace: 50 } },
};
const COND_LABEL = { att: '서브 시도', suc: '서브 성공', perf: '퍼펙트 타이밍 성공', ace: '서브 에이스' };

// ---------- 서브 9종 ----------
//  speed = 공 속도, acc = 기본 정확도, move = 볼 변화(무회전 흔들림), spin = 회전
//  ...PerLv = 레벨이 1 오를 때마다 더해지는 양
//  canPower = 강하게/안정적으로 고를 수 있는지
//  usesPlayer = 선수 능력치(정확도·파워)와 신체(타점)가 영향을 주는지
//  reach = 어떤 타점을 쓰는지 ('standing' 스탠딩, 'standJump' 제자리 점프, 'running' 러닝 점프)
//  net = 기본 네트 걸릴 확률, minGap = 네트에서 최소 몇 m 떨어져야 떨어뜨릴 수 있는지
const SERVES = {
  under: {
    name: '언더핸드', short: '언더', cost: 0, prereq: [], levelUp: 'basic',
    canPower: false, usesPlayer: false,
    speed: 15, acc: 45, accPerLv: 8,
    net: 0.01, minGap: 2.5,
    desc: '모든 선수가 처음부터 가진 기본 서브. 느리고 부정확하지만 네트에 잘 안 걸려요.',
  },
  side: {
    name: '사이드핸드', short: '사이드', cost: 1, prereq: ['under'], levelUp: 'basic',
    canPower: false, usesPlayer: false,
    speed: 28, acc: 40, accPerLv: 8,
    net: 0.02, minGap: 3.0,
    desc: '언더핸드보다 빠르지만 여전히 느리고 부정확해요.',
  },
  float: {
    name: '플로터', short: '플로터', cost: 2, prereq: ['side'], levelUp: 'floater',
    canPower: true, usesPlayer: true, reach: () => 'standing',
    speed: 45, acc: 55, accPerLv: 6, move: 35, movePerLv: 10,
    net: 0.04, minGap: 2.0,
    desc: '흔들리는 공(볼 변화)으로 상대 리시브를 흔들어요. 스탠딩 타점이 중요해요.',
  },
  topspin: {
    name: '탑스핀', short: '탑스핀', cost: 2, prereq: ['side'], levelUp: 'floater',
    canPower: true, usesPlayer: true, reach: () => 'standing',
    speed: 55, speedPerLv: 5, acc: 50, accPerLv: 6, spin: 40, spinPerLv: 8,
    net: 0.05, minGap: 2.8,
    desc: '강한 회전으로 빠르게 떨어지는 서브. 스탠딩 타점이 중요해요.',
  },
  jumpFloat: {
    name: '점프 플로터', short: '점프플로터', cost: 3, prereq: ['float'], levelUp: 'jump',
    canPower: true, usesPlayer: true, reach: () => 'standJump',
    speed: 58, acc: 55, accPerLv: 6, move: 40, movePerLv: 10,
    net: 0.04, minGap: 2.0,
    desc: '플로터와 같은 특징에 더 빨라요. 제자리 점프 타점이 중요해요.',
  },
  jumpSpike: {
    name: '점프 스파이크', short: '스파이크', cost: 3, prereq: ['topspin'], levelUp: 'jump',
    canPower: true, usesPlayer: true, reach: (lv) => (lv >= 4 ? 'running' : 'standJump'),
    speed: 72, speedPerLv: 5, acc: 45, accPerLv: 6, spin: 55, spinPerLv: 8,
    net: 0.06, minGap: 3.0,
    desc: '탑스핀보다 빠르고 회전이 강해요. LV1~3은 제자리 점프, LV4~5는 러닝 점프 타점을 써요.',
  },
  hybrid: {
    name: '하이브리드', short: '하이브리드', cost: 5, prereq: ['jumpFloat', 'jumpSpike'], levelUp: 'hybrid',
    canPower: true, usesPlayer: true, reach: () => 'running',
    speed: 68, speedPerLv: 4, acc: 50, accPerLv: 6, move: 50, movePerLv: 8,
    net: 0.05, minGap: 2.5,
    recvPenalty: 6,        // 기본적으로 상대 리시브 확률 ↓
    comboPenalty: 8,       // 탑스핀 바로 다음(또는 반대 순서)에 쓰면 ↓
    comboAcePenalty: 16,   // 탑스핀으로 에이스 낸 바로 다음이면 ↓↓
    desc: '점프 플로터보다 빠르고 공이 흔들려요. 탑스핀 서브와 섞어 쓰면 더 무서워요.',
  },
  highBall: {
    name: '하이볼', short: '하이볼', cost: 1, prereq: ['under'], levelUp: 'basic',
    canPower: false, usesPlayer: false,
    speed: 10, acc: 15, accPerLv: 6,
    net: 0.01, minGap: 1.5,
    extraFlight: 1.4,      // 높이 띄워서 오래 날아감
    surprise: true,
    lostChance: 0.12,      // 적은 확률로 공을 놓침 → 리시브 매우 감소
    lostPenalty: 25,
    desc: '아주 높이 띄우는 서브. 정확도는 매우 낮지만 가끔 리시버가 공을 놓쳐요.',
  },
  banana: {
    name: '바나나', short: '바나나', cost: 1, prereq: ['side'], levelUp: 'basic',
    canPower: false, usesPlayer: false,
    speed: 35, speedPerLv: 4, acc: 35, accPerLv: 8, spin: 40, spinPerLv: 8,
    net: 0.03, minGap: 2.5,
    surprise: true,
    desc: '옆으로 휘어 들어가는 서브. 갑자기 쓰면 상대가 당황해요.',
  },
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

const SERVE_ORDER = ['under', 'side', 'float', 'topspin', 'jumpFloat', 'jumpSpike', 'hybrid', 'highBall', 'banana'];

// ---------- 강하게 / 안정적으로 ----------
//  강하게: 속도↑, 정확도↓(원 커짐), 링 줄어드는 속도↑, 회전↑, 체력 소모 많음, 네트 걸릴 확률↑
//  안정적으로: 속도↓, 정확도↑(원 작아짐), 회전↓, 체력 소모 적음, 네트 걸릴 확률↓, 네트 가까이 떨어뜨리기 쉬움
//  (볼 변화는 강약과 상관없이 같음)
const POWER_MODES = {
  strong: { label: '강하게', speed: 12, acc: -15, spin: 15, ringTime: 0.75, netMul: 1.6, gap: 1.0, stamina: 6 },
  stable: { label: '안정적으로', speed: -10, acc: 12, spin: -10, ringTime: 1.0, netMul: 0.6, gap: -0.5, stamina: 2 },
  none:   { label: '', speed: 0, acc: 0, spin: 0, ringTime: 1.0, netMul: 1.0, gap: 0, stamina: 3 },
};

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
const NET_HEIGHT = 243; // 남자 네트 높이(cm)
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
// 선수의 skills: { 서브id: { lv, att, suc, perf, ace } }  (att 등은 지금 레벨이 된 뒤부터 센 개수)
function newSkill() { return { lv: 1, att: 0, suc: 0, perf: 0, ace: 0 }; }

function canLearn(p, id) {
  const s = SERVES[id];
  if (p.skills[id]) return { ok: false, why: '이미 배움' };
  const missing = s.prereq.filter((q) => !p.skills[q]);
  if (missing.length) return { ok: false, why: '먼저 ' + missing.map((q) => SERVES[q].name).join(', ') + ' 필요' };
  if ((p.sp || 0) < s.cost) return { ok: false, why: `스킬 포인트 ${s.cost} 필요` };
  return { ok: true };
}

function learn(p, id) {
  if (!canLearn(p, id).ok) return false;
  p.sp -= SERVES[id].cost;
  p.skills[id] = newSkill();
  return true;
}

// 다음 레벨 조건: { need: {att: 10}, have: {att: 3} } 또는 null(최대 레벨)
function nextLevelInfo(skill, id) {
  if (skill.lv >= 5) return null;
  const need = LEVELUP[SERVES[id].levelUp][skill.lv + 1];
  return { need, have: Object.fromEntries(Object.keys(need).map((k) => [k, skill[k]])) };
}

function levelText(skill, id) {
  const info = nextLevelInfo(skill, id);
  if (!info) return '최대 레벨';
  return Object.keys(info.need).map((k) => `${COND_LABEL[k]} ${Math.min(info.have[k], info.need[k])}/${info.need[k]}`).join(', ');
}

// 서브 한 번 끝난 뒤 기록하고 레벨업 확인. 레벨업하면 새 레벨을 돌려줌
//  result: { inCourt, perfect, ace }
function recordServe(p, id, result) {
  const sk = p.skills[id];
  if (!sk) return null;
  sk.att += 1;
  if (result.inCourt) sk.suc += 1;
  if (result.inCourt && result.perfect) sk.perf += 1;
  if (result.ace) sk.ace += 1;
  const info = nextLevelInfo(sk, id);
  if (!info) return null;
  const done = Object.keys(info.need).every((k) => sk[k] >= info.need[k]);
  if (!done) return null;
  sk.lv += 1;
  sk.att = 0; sk.suc = 0; sk.perf = 0; sk.ace = 0;
  p.sp = (p.sp || 0) + 1; // 스킬 레벨이 오를 때 스킬 포인트 1 획득
  return sk.lv;
}

const stars = (lv) => '★'.repeat(lv) + '☆'.repeat(5 - lv);

// ---------- 이번 서브의 최종 능력 계산 ----------
//  서브 스킬 + 선수 기본 능력치 + 신체 조건 → 총 파워
//  결과: { id, lv, mode, speed, acc, move, spin, netChance, minGap, ringTime, reachType, reach }
function serveProfile(p, id, modeKey) {
  const s = SERVES[id];
  const lv = p.skills[id] ? p.skills[id].lv : 1;
  const mode = POWER_MODES[s.canPower ? modeKey : 'none'];
  const up = lv - 1;

  let speed = s.speed + (s.speedPerLv || 0) * up;
  let acc = s.acc + (s.accPerLv || 0) * up;
  const move = (s.move || 0) + (s.movePerLv || 0) * up;
  let spin = (s.spin || 0) + (s.spinPerLv || 0) * up;

  // 선수 능력치가 영향을 주는 서브만 반영 (언더·사이드는 영향 없음)
  if (s.usesPlayer) {
    acc = (acc + p.acc) / 2;
    speed = (speed + p.pow) / 2;
  }

  speed += mode.speed;
  acc += mode.acc;
  if (spin > 0) spin += mode.spin;

  // 타점이 네트보다 얼마나 높은지 → 네트 걸릴 확률, 네트 앞에 떨어뜨릴 수 있는 거리
  let net = s.net;
  let minGap = s.minGap + mode.gap;
  let reachType = null, reach = null;
  if (s.usesPlayer && s.reach) {
    reachType = s.reach(lv);
    reach = reachOf(p)[reachType];
    const clear = (reach - NET_HEIGHT) / 100; // m
    net += Math.max(0, Math.min(0.08, (0.8 - clear) * 0.1));
    minGap -= Math.max(0, Math.min(1, clear)) * 1.0;
  }
  net *= mode.netMul;
  minGap = Math.max(1.0, minGap);

  const clamp = (v) => Math.max(0, Math.min(100, v));
  return {
    id, lv, mode: s.canPower ? modeKey : 'none',
    speed: clamp(speed), acc: clamp(acc), move: clamp(move), spin: clamp(spin),
    netChance: net, minGap, ringTime: mode.ringTime, stamina: mode.stamina,
    reachType, reach,
  };
}

if (typeof module !== 'undefined') {
  module.exports = { FLIGHT, DESCENT, descentOf, SPECIAL, SERVES, SERVE_ORDER, POWER_MODES, LEVELUP, reachOf, canLearn, learn, recordServe, nextLevelInfo, levelText, serveProfile, newSkill, stars };
}
