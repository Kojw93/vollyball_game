// =====================================================================
//  대형 파일 (계산만, 화면은 몰라요)
//  - 감독이 고르는 공격 시스템: 5-1 · 6-2 · 4-2
//      5-1 = 세터 1명 + 공격수 5명. 세터가 6개 로테이션 모두 토스해요 (프로 팀 대부분).
//      6-2 = 세터 2명이 서로 맞은편 자리. 뒷줄에 있는 세터가 토스하고, 앞줄 세터는 공격수가 돼요.
//      4-2 = 세터 2명이 서로 맞은편 자리. 앞줄에 있는 세터가 토스해요.
//  - 서브 리시브 대형: 리베로 + 아웃사이드 2명이 받는 3인 리시브 (로테이션마다 자리 표).
//    서브가 맞는 순간 토스할 세터가 토스 자리(SETTER_SPOT)로 뛰어가요 (페네트레이션).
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
  //  임시값: 스텝 능력 5 → 4m/초 (1번 로테이션처럼 7m 를 뛰면 약 1.8초)
  runSpeed: (r) => 3 + (r.step || 5) * 0.2,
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

const isSetterP = (p) => !!(p && (p.setter || p.pos === 'S'));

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

// 서브가 맞는 순간부터 dur 초 동안 start → to 로 뛰는 길 (dt 간격 점들, 도착하면 멈춤)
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

if (typeof module !== 'undefined') module.exports = { SYSTEMS, FORMATION_RULES, RECEIVE_TABLE, receiveFormation, systemProblem, overlapProblem };
