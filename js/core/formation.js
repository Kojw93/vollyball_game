// =====================================================================
//  대형 파일 (계산만, 화면은 몰라요)
//  - 감독이 고르는 공격 시스템: 5-1 · 6-2 · 4-2
//      5-1 = 세터 1명 + 공격수 5명. 세터가 6개 로테이션 모두 토스해요 (프로 팀 대부분).
//      6-2 = 세터 2명이 서로 맞은편 자리. 뒷줄에 있는 세터가 토스하고, 앞줄 세터는 공격수가 돼요.
//      4-2 = 세터 2명이 서로 맞은편 자리. 앞줄에 있는 세터가 토스해요.
//  - 서브 리시브 대형: 리베로 + 아웃사이드 2명이 받는 3인 리시브 (로테이션마다 자리 표).
//    상대 서버가 서브 동작을 시작하면 토스할 세터가 토스 자리(SETTER_SPOT)로 뛰어가요 (페네트레이션).
//    앞줄 미들과 아포짓도 그때 자기 공격 자리로 뛰어요 (attacks.js earlyRuns). 리시버 3명은 자리를 지켜요.
//  - 서브 때 자리 규칙 (12/24 사용자 요청으로 찾아봄):
//      받는 팀 = 로테이션 순서(앞뒤·좌우)로 서 있다가, 서버가 서브 동작(스텝·팔·다리)을 시작하면 움직여도 돼요.
//        2026-27 V리그부터 (그 전에는 토스하는 순간). 국제배구연맹도 2026년 대회에서 같은 기준.
//      서브 팀 = 앞줄이 뒷줄보다 네트에 가깝기만 하면 좌우 순서는 자유 (2025-26 V리그부터). 국제 규칙(2025~2028)은 아예 자유.
//        그래서 서브 넣기 전부터 전문 자리(DEF_BASE)에 서요. 두 규칙에 다 맞아요 (검사: tools/check-formation.js)
//  - 자리 표 출처: 사용자가 올려준 volleyballxl.com 치트시트
//    (5-1 / 6-2 / 4-2 SERVE RECEIVE, 3 PASSERS). 그림에서 눈으로 읽은 값이라 오차가 조금 있어요.
//    세 시스템 모두 같은 자리 그림을 쓰고, "누가 토스하러 뛰느냐"만 달라요.
//  - 바꾸는 때: 세트 시작 전 선발 화면, 또는 작전타임·교체를 한 그 쉬는 시간 (사용자 결정 12/18).
// =====================================================================

const SYSTEMS = {
  '5-1': { label: '5-1', setters: 1, desc: '세터 1명이 모든 로테이션에서 토스' },
  '6-2': { label: '6-2', setters: 2, desc: '세터 2명 (서로 맞은편), 뒷줄 세터가 토스' },
  '4-2': { label: '4-2', setters: 2, desc: '세터 2명 (서로 맞은편), 앞줄 세터가 토스' },
};
const SYSTEM_IDS = Object.keys(SYSTEMS);

const FORMATION_RULES = {
  // 세터가 토스 자리로 뛰어가는 빠르기(m/초). 리시브할 때 옆걸음(RULES.moveSpeed, 약 1.8m/초)보다 훨씬 빨리 달려요.
  //  임시값: 스텝이 보통이면 4m/초 (1번 로테이션처럼 7m 를 뛰면 약 1.8초)
  runSpeed: (r) => 4 + tierOf(r.step) * 0.2,
};

// 역할: 기준 세터에서 로테이션 순서로 몇 칸 뒤인지 (0 세터, 1 아웃사이드1, 2 미들1, 3 아포짓(또는 세터2), 4 아웃사이드2, 5 미들2)
//  뒷줄 미들 자리는 보통 리베로가 대신 서요. 그 자리에 누가 있든 그 칸의 자리로 가요.
const ROLE_NAMES = ['S', 'OH1', 'MB1', 'OPP', 'OH2', 'MB2'];

// 리시브 자리 표: [왼쪽 사이드라인(4번 자리 쪽)에서 거리 m, 네트에서 거리 m], 역할 순서는 ROLE_NAMES
//  키 = 기준 세터가 서 있는 자리 번호 (1·6·5 = 뒷줄 → 로테이션 1·2·3, 4·3·2 = 앞줄 → 로테이션 4·5·6)
const RECEIVE_TABLE = {
  1: [[8.35, 7.2], [6.66, 5.4], [3.76, 1.93], [0.89, 1.04], [1.6, 5.5], [4.1, 5.8]],
  6: [[5.77, 2.64], [7.19, 5.64], [7.93, 0.86], [4.97, 0.86], [1.78, 4.93], [4.03, 5.64]],
  5: [[1.15, 2.2], [4.68, 5.9], [7.19, 5.7], [8.08, 2.3], [2.43, 5.1], [0.71, 0.65]],
  4: [[1.04, 0.65], [1.78, 5.55], [4.47, 5.82], [8.26, 7.18], [7.19, 5.2], [4.03, 1.84]],
  3: [[4.94, 0.65], [1.6, 4.9], [3.76, 5.64], [5.6, 7.6], [7.19, 5.55], [7.93, 0.86]],
  2: [[8.11, 0.83], [2.16, 5.1], [0.71, 0.65], [0.86, 2.55], [4.68, 5.9], [7.19, 5.64]],
};
const ROTATION_NO = { 1: 1, 6: 2, 5: 3, 4: 4, 3: 5, 2: 6 }; // 기준 세터 자리 → 로테이션 번호

// 표 좌표 → 팀 기준 좌표 (팀 기준: x 가 작은 쪽이 그 팀의 오른쪽, y 9 = 네트)
const tableToTeam = ([fromLeft, fromNet]) => ({ x: 9 - fromLeft, y: 9 - fromNet });

//  세터를 이번 경기 리베로로 정했으면(js/core/entry.js) 세터로 안 쳐요
const isSetterP = (p) => !!(p && (p.setter || p.pos === 'S') && !(typeof isLibero === 'function' && isLibero(p)));

// 경기장의 세터들. rot = [1번 자리 slot, ...6번], players = slot 순서의 선수
//  돌려주는 값: [{ slot, zone }] (zone = 자리 번호 1~6)
function settersOnCourt(players, rot) {
  return rot.map((slot, k) => ({ slot, zone: k + 1 })).filter((s) => isSetterP(players[s.slot]));
}
const backZone = (z) => z === 1 || z === 5 || z === 6;
const oppositeZones = (a, b) => Math.abs(a - b) === 3;

// 이 선발·로테이션으로 이 시스템을 쓸 수 있는지. 안 되면 이유(글자)
//  pos = [1번 자리 선수, ...6번] 의 포지션 표시용이 아니라, 세터 위치만 봐요
function systemProblem(sys, players, rot) {
  const sts = settersOnCourt(players, rot);
  if (!SYSTEMS[sys]) return '없는 시스템이에요';
  if (SYSTEMS[sys].setters === 1) return sts.length ? '' : '경기장에 세터가 없어요';
  if (sts.length < 2) return `${sys}는 세터 2명이 경기장에 있어야 해요`;
  if (!sts.some((a) => sts.some((b) => oppositeZones(a.zone, b.zone)))) return `${sys}는 세터 2명이 서로 맞은편 자리(1↔4, 2↔5, 3↔6)에 있어야 해요`;
  return '';
}

// 이번 서브 리시브의 대형 계산
//  돌려주는 값: { recv: [slot 순서 팀 기준 좌표] 또는 null(세터가 없어서 표를 못 씀), runner: 토스하러 뛰는 slot, rotNo, roles: [slot 순서 역할] }
function receiveFormation(sys, players, rot) {
  const sts = settersOnCourt(players, rot);
  if (!sts.length) return { recv: null, runner: null, rotNo: null, roles: null };
  // 서로 맞은편인 세터 2명이 있으면 (6-2, 4-2, 또는 5-1 팀이 더블 스위치로 세터를 하나 더 넣었을 때)
  const pair = sts.length >= 2 && sts.find((a) => backZone(a.zone) && sts.some((b) => oppositeZones(a.zone, b.zone)));
  let anchor, runner;
  if (pair) {
    const front = sts.find((b) => oppositeZones(pair.zone, b.zone));
    anchor = pair;
    runner = sys === '4-2' ? front.slot : pair.slot; // 4-2 만 앞줄 세터가 토스, 나머지는 뒷줄 세터
  } else {
    // 세터가 1명이거나 2명이 맞은편이 아니면 5-1 처럼: 뒷줄 세터가 있으면 그 선수가 기준
    anchor = sts.find((s) => backZone(s.zone)) || sts[0];
    runner = anchor.slot;
  }
  const a = anchor.zone - 1; // rot 배열에서 기준 세터의 칸
  const table = RECEIVE_TABLE[anchor.zone];
  const recv = [], roles = [];
  for (let off = 0; off < 6; off++) {
    const slot = rot[(a + off) % 6];
    recv[slot] = tableToTeam(table[off]);
    roles[slot] = ROLE_NAMES[off];
  }
  return { recv, runner, rotNo: ROTATION_NO[anchor.zone], roles };
}

// dur 초 동안 start → to 로 뛰는 길 (dt 간격 점들, 도착하면 멈춤)
function runTrack(start, to, speed, dur, dt) {
  const d = Math.sqrt((to.x - start.x) ** 2 + (to.y - start.y) ** 2);
  const pts = [];
  for (let t = 0; t <= dur + 1e-9; t += dt) {
    const k = d < 1e-6 ? 1 : Math.min(1, (t * speed) / d);
    pts.push({ x: start.x + (to.x - start.x) * k, y: start.y + (to.y - start.y) * k });
  }
  if (pts.length < 2) pts.push({ ...to });
  return pts;
}

// 서브 리시브 자리 표가 오버랩 규칙을 지키는지 (검사용: node tools/check-formation.js)
//  pts = [1번 자리 좌표, ...6번] (팀 기준 좌표). 지키면 '', 아니면 이유
function overlapProblem(pts) {
  const z = (n) => pts[n - 1];
  const errs = [];
  // 앞뒤: 4↔5, 3↔6, 2↔1 에서 앞줄이 네트(y 큰 쪽)에 더 가까워야
  for (const [f, b] of [[4, 5], [3, 6], [2, 1]]) if (!(z(f).y > z(b).y)) errs.push(`${f}번이 ${b}번보다 네트에 가깝지 않음`);
  // 좌우: 팀 기준 x 가 작은 쪽이 오른쪽 → 4번(왼쪽) x > 3번 x > 2번 x, 5번 x > 6번 x > 1번 x
  if (!(z(4).x > z(3).x && z(3).x > z(2).x)) errs.push('앞줄 좌우 순서');
  if (!(z(5).x > z(6).x && z(6).x > z(1).x)) errs.push('뒷줄 좌우 순서');
  return errs.join(', ');
}

// =====================================================================
//  서브 팀 자리와 수비 대형 (12/18 추가, 숫자는 Claude 임시값)
//  - 우리 팀이 서브를 넣을 때는 처음부터 전문 자리(베이스)에 서요.
//      앞줄: 세터·아포짓 = 오른쪽(R), 미들 = 가운데(M), 아웃사이드 = 왼쪽(L)
//      뒷줄: 세터·아포짓 = 1번(B1), 아웃사이드 = 6번(B6), 미들 자리(보통 리베로) = 5번(B5)
//    공격이 끝나고 수비로 돌아갈 때도 이 자리로 가요.
//  - 상대 세터가 토스하면, 공격이 오는 쪽(우리 오른쪽 R / 가운데 M / 왼쪽 L)을 보고
//    블록에 안 뜨는 선수들이 감독이 고른 수비 대형의 자리로 가요.
//      퍼리미터 = 블록 뒤를 비우고 코트 가장자리 / 로테이션 = 블록 쪽으로 한 칸씩 돌아 팁을 막음 /
//      맨업 = 6번 선수가 블록 바로 뒤(3m 근처)로 올라와 팁을 막음
//  - 좌표는 팀 기준 (y 9 = 네트, y 0 = 엔드라인, x 가 작은 쪽 = 그 팀의 오른쪽)
//  - 역할을 모를 때(경기장에 세터가 없음)는 예전처럼 로테이션 자리 그대로 써요.
// =====================================================================
const DEF_SYSTEMS = {
  perimeter: { label: '퍼리미터', desc: '블록 뒤를 비우고 코트 가장자리를 지켜요 (가장 흔함)' },
  rotation:  { label: '로테이션', desc: '블록 쪽으로 한 칸씩 돌아서 팁·연타를 막아요' },
  manup:     { label: '맨업',     desc: '6번 선수가 블록 바로 뒤로 올라와 팁을 막아요' },
};
const DEF_SYSTEM_IDS = Object.keys(DEF_SYSTEMS);

// 베이스 자리 (전문 자리)
const BLOCK_SHAPES = { spread: [1.5, 4.5, 7.5], bunch: [2.7, 4.5, 6.3] }; // 블록 진형: 앞줄 3명이 서는 가로 위치(m)
const DEF_BASE = {
  R: { x: 1.5, y: 8.5 }, M: { x: 4.5, y: 8.5 }, L: { x: 7.5, y: 8.5 },
  B1: { x: 1.5, y: 3.5 }, B6: { x: 4.5, y: 2.5 }, B5: { x: 7.5, y: 3.5 },
};
// 수비 자리: 공격이 우리 오른쪽(R)으로 올 때와 가운데(M)로 올 때. 왼쪽(L)은 좌우를 뒤집어서 만들어요.
//  블록에 뜨는 앞줄 선수는 표에 없어요 (블록 계산이 움직여요). 블록에 안 뜨는 앞줄 선수는 3m 라인 근처로 내려와요.
const DEF_TABLE = {
  perimeter: {
    R: { L: { x: 6.8, y: 6.0 }, B1: { x: 0.8, y: 3.0 }, B6: { x: 3.2, y: 1.0 }, B5: { x: 8.0, y: 3.2 } },
    M: { L: { x: 7.5, y: 6.0 }, R: { x: 1.5, y: 6.0 }, B1: { x: 1.0, y: 3.2 }, B6: { x: 4.5, y: 1.0 }, B5: { x: 8.0, y: 3.2 } },
  },
  rotation: {
    R: { L: { x: 7.0, y: 6.0 }, B1: { x: 1.6, y: 6.2 }, B6: { x: 1.0, y: 1.2 }, B5: { x: 7.0, y: 1.0 } },
    M: { L: { x: 7.5, y: 6.0 }, R: { x: 1.5, y: 6.0 }, B1: { x: 1.5, y: 4.0 }, B6: { x: 4.5, y: 1.0 }, B5: { x: 7.5, y: 4.0 } },
  },
  manup: {
    R: { L: { x: 7.0, y: 6.0 }, B1: { x: 0.8, y: 2.8 }, B6: { x: 3.0, y: 6.3 }, B5: { x: 8.0, y: 2.8 } },
    M: { L: { x: 7.5, y: 6.0 }, R: { x: 1.5, y: 6.0 }, B1: { x: 1.0, y: 2.5 }, B6: { x: 4.5, y: 6.0 }, B5: { x: 8.0, y: 2.5 } },
  },
};
const DEF_MIRROR = { R: 'L', L: 'R', M: 'M', B1: 'B5', B5: 'B1', B6: 'B6' };
const DEF_RULES = {
  SIDE_R: 3.3, SIDE_L: 5.7, // 공격 지점 x 가 이보다 작으면 우리 오른쪽, 크면 왼쪽, 사이면 가운데 (팀 기준)
  // 베이스·수비 자리로 뛰는 빠르기: 세터가 토스 자리로 뛰는 것과 같아요
  speed: (r) => FORMATION_RULES.runSpeed(r),
};

// 선수의 전문 자리 이름 (R/M/L/B1/B6/B5). role = ROLE_NAMES 의 하나, front = 앞줄인지
function defSpotName(role, front) {
  if (!role) return null;
  if (role === 'S' || role === 'OPP') return front ? 'R' : 'B1';
  if (role.startsWith('OH')) return front ? 'L' : 'B6';
  return front ? 'M' : 'B5';
}
// 베이스 자리: [slot 순서 팀 기준 좌표] 또는 null (역할을 모를 때)
//  shape = 블록 진형 (BLOCK_SHAPES): 번치면 앞줄 양쪽이 가운데로 모여요
function defBase(roles, front, shape = 'spread') {
  if (!roles) return null;
  const [right, , left] = BLOCK_SHAPES[shape] || BLOCK_SHAPES.spread;
  return roles.map((r, slot) => { const n = defSpotName(r, front.includes(slot)); return { ...DEF_BASE[n], ...(n === 'R' ? { x: right } : n === 'L' ? { x: left } : {}) }; });
}
// 상대 공격 지점(팀 기준 x)을 보고 수비 자리 표 고르기: { 자리 이름: 좌표 }
function defTable(sys, hitX) {
  const t = DEF_TABLE[sys] || DEF_TABLE.perimeter;
  if (hitX < DEF_RULES.SIDE_R) return t.R;
  if (hitX <= DEF_RULES.SIDE_L) return t.M;
  const out = {};
  for (const [k, p] of Object.entries(t.R)) out[DEF_MIRROR[k]] = { x: 9 - p.x, y: p.y };
  return out;
}
// 이 선수(slot)가 갈 수비 자리 (없으면 null)
function defSpotFor(sys, roles, front, slot, hitX) {
  if (!roles) return null;
  const name = defSpotName(roles[slot], front.includes(slot));
  return defTable(sys, hitX)[name] || null;
}

if (typeof module !== 'undefined') module.exports = { SYSTEMS, FORMATION_RULES, RECEIVE_TABLE, receiveFormation, systemProblem, overlapProblem, DEF_SYSTEMS, DEF_BASE, DEF_TABLE, defBase, defTable, defSpotFor };
