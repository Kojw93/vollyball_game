// =====================================================================
//  랠리 파일 (수비 → 토스 → 공격 → 블록 → 수비 ... 공이 죽을 때까지)
//  - 리시브·토스·공격은 이미 있는 시스템을 그대로 써요 (rules.js / tosses.js / attacks.js).
//  - 두 팀이 같은 계산을 쓰도록 "팀 기준 좌표"를 써요.
//      상대 팀: 화면 좌표 그대로 (상대 코트 y 0~9, 공격은 +y 쪽으로)
//      우리 팀: 코트를 180° 돌린 좌표 (x → 9 - x, y → 18 - y)
//    이렇게 하면 우리 팀도 "위쪽 코트에서 아래로 공격하는 팀"처럼 똑같이 계산돼요.
//  - 블록: 기본 3인 블록 (앞줄 3명이 네트 앞). 세터가 토스하면 가운데 선수가
//    토스가 가는 쪽으로 지원을 가요. 반대쪽 선수는 그 자리에 남아요.
//  - 네트 위로 넘어온 공 (12/26): 앞줄 선수가 바로 때리거나(다이렉트 킬 attackOver), 두 팀이 같이 닿으면 다퉈요(경합 joust)
//  - 랠리 전체를 미리 계산해서 "타임라인"(시간별 선수 위치, 공 경로, 글자)으로 만들고,
//    화면(js/view/draw.js)은 그걸 시간에 맞춰 보여주기만 해요.
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
// =====================================================================

const RALLY_RULES = {
  // 수비(디그)할 때 공의 세기 (리시브 판정의 "서브 속도" 자리에 들어가는 값. 서브는 15~80 정도)
  SPIKE_POWER_BASE: 70, SPIKE_POWER_PER: 4, // 스파이크 = 70 + 공격 등급 × 4 (등급 = tierOf, js/core/players.js: V-리그 보통 선수 0, 능력치 1.6 마다 1)
  // 스파이크를 받을 때만 더 어렵게 (팁·연타·원터치·찬스볼은 그대로). 12/27 실제 V-리그 기록에 맞춘 값: 공격 성공 39%, 디그 성공 83%
  //  quick = 토스가 빠른 정도(0~1, 속공 1 · 오픈 0): 빠른 공격일수록 수비가 준비할 시간이 없어요
  SPIKE_DIG: {
    CUT: 0, CUT_QUICK: 0.4,   // 다이빙으로 닿는 거리가 이만큼(m) 줄어요 + 빠른 공격이면 더. 점프해서 한 손으로 받는 것도 못 해요
    HARD: 5, HARD_QUICK: 15,   // 받는 점수에서 빼는 값 + 빠른 공격이면 더
    FAIL: 14,                   // 받는 점수가 이보다 낮으면 공이 튕겨 나가서 못 살려요 (다른 공은 -3)
    OVER: 3,                    // FAIL 보다 이만큼 위까지는 바로 넘어가는 공(/)
  },
  TIP_POWER: 15, ROLL_POWER: 25, // 팁 · 연타
  SAVE_REACH: 1.2,    // 너무 높게 지나간 토스를 동료가 살릴 때 팔이 닿는 거리(m)
  FREE_POWER: 10,     // 찬스볼 (공격 못 하고 넘긴 공, 리시브가 바로 넘어온 공)
  SOFT_POWER: 25,     // 블록에 맞고 느려진 공 (원터치)
  // 원터치된 공이 튀는 모양 (12/29 사용자: 더 멀리 튀거나 더 빨리 떨어지게). 나머지는 1초 동안 떠서 가까이 떨어져요
  SOFT_FAR: { CHANCE: 0.25, SIDE: [1.5, 5], DEEP: [1, 7], DUR: [0.9, 1.2] },  // 가까운 옆줄 쪽으로 멀리: 옆으로·뒤로 가는 거리(m), 나는 시간(초)
  COVER_DUR: [0.7, 1.1], // 블록에 맞고 공격한 팀 쪽으로 튕긴 공이 떠 있는 시간(초)
  SOFT_DROP: { CHANCE: 0.2, DUR: [0.45, 0.7] },                              // 뜨지 못하고 빨리 떨어짐
  // 찬스볼은 실제 배구처럼 높이 떠서 천천히 넘어와요. 정점 높이(m)를 정하면 날아가는 시간은 중력으로 계산 (loftBall)
  FREE_APEX: [4, 6],  // 공격 못 하고 넘긴 공의 정점 높이 범위 (약 1.5~1.9초)
  OVER_APEX: [4, 7],  // 리시브·디그가 바로 넘어가는 공 (빗맞아서 높이 뜸, 약 1.8~2.3초)
  LOFT_NET_CLEAR: 2.6, // 넘어가는 공이 네트 위를 지날 때 최소 높이 (네트 2.24m + 공 크기·여유). 낮으면 더 높이 띄워요
  GRAVITY: 9.8,
  // 바로 넘어가는 공('/' 리시브·디그)이 낮게 날아가서 네트에 걸릴 확률: 기본 + 네트에서 1m 멀어질 때마다 (멀리서 넘기기 어려움)
  NET_PASS_BASE: 0.1, NET_PASS_PER_M: 0.03, NET_PASS_MAX: 0.4,
  NET_PASS_FLIGHT: 0.5,  // 네트까지 날아가는 시간(초)
  NET_DROP: 0.55,        // 네트에 맞고 자기 코트로 떨어지는 시간(초)
  // 블로커 네트 터치 반칙: 블록에 뜬 선수 1명마다 이 확률. 블로킹 등급 1마다 NET_TOUCH_STAT 만큼 줄어요
  NET_TOUCH: 0.003, NET_TOUCH_STAT: 0.0004, NET_TOUCH_MIN: 0.001,

  SETTER_SPOT: { x: 3.1, y: 7.9 },  // 좋은 리시브·디그가 가야 하는 곳 = 세터 토스 자리 (팀 기준 좌표). 실제 배구처럼 네트 앞 2번·3번 자리 사이 (가운데에서 조금 오른쪽)

  // ---------- 블록 ----------
  NET_GAP: 0.5,              // 블로커가 네트에서 떨어져 서는 거리(m)
  BLOCK_X: [1.5, 4.5, 7.5],  // 앞줄 3명이 기본으로 서는 가로 위치 (왼쪽·가운데·오른쪽)
  BLOCK_REACH: 0.9,          // 공격수와 가로로 이 거리(m) 안에 있어야 블록에 참여
  BLOCK_PER: 0.23,           // 블로커 1명마다 블록에 맞을 확률 +23% (12/27 실제 V-리그 기록에 맞춤: 공격 100번에 블록 득점 6, 유효 블록 18)
  BLOCK_STAT: 0.03,          // 블로커 블로킹 등급(평균) 1마다 +3%
  SPIKE_STAT: 0.03,          // 공격수 공격 등급 1마다 -3%
  BLOCK_MAX: 0.75,
  KILL_CHANCE: 0.22,         // 블록에 맞으면 이 확률로 블록 득점, 아니면 원터치(수비 쪽으로 느리게 넘어감)
  FAKE: 0.6, FAKE_PER: 0.06, // 시간차에 가운데 블로커가 속을 확률, 센스 차이 등급 1마다
  HIGH_THIRD: 0.5,           // 높은 공(2단 연결)이면 반대쪽 블로커도 이 확률로 따라와서 3인 블록
  SOFT_LATE: 0.05, // 팁·연타에 속아서 늦게 나오는 시간(초)
  DEF_READ: 0.4, DEF_READ_PER: 0.07, DEF_READ_T: 0.25, // 수비수가 공격 코스를 미리 읽을 확률 (수비 센스 - 공격 센스 등급마다), 읽으면 이만큼(초) 먼저 움직여요
  BLOCK_DELAY: 0.5,          // 블록 뛴 선수가 내려와서 수비하러 움직이기까지 추가로 걸리는 시간(초)

  AIM_FOLLOW: 0.6,           // 랠리 전에 먼저 노리기로 한 공격을 할 수 있을 때 정말 할 확률 (나머지는 평소처럼 골라요)

  // ---------- 상대 공격 예측 (감독 지시, js/core/lineup.js setGuess) ----------
  //  공격 유형까지 맞으면 상대 세터가 토스하기 전부터 움직이고, 틀리면 토스를 보고도 늦게 움직여요 (블로커와 뒤 수비 자리 모두)
  GUESS: {
    LEAD: 0.3, LATE: 0.3,    // 맞으면 이만큼(초) 먼저, 틀리면 이만큼 늦게 출발
    HIT: 0.3, MISS: 0.15,    // 블록에 맞을 확률: 맞으면 +30%, 틀리면 -15%
    //  위 숫자는 가장 빠른 공격(속공)일 때예요. 높고 느린 공은 보고 따라갈 시간이 있어서 차이가 작아요 (12/27 사용자 결정)
    FAST: 0.45, SLOW: 1.3,   // 토스가 나는 시간(초): 속공 0.45 → 효과 전부, 오픈 1.3 이상 → SLOW_HIT(맞음) · SLOW_MISS(틀림) 배만, 그 사이는 고르게
    SLOW_HIT: 0.5, SLOW_MISS: 0.35,
    weight(flight, slow) { return Math.max(slow, Math.min(1, 1 - (1 - slow) * (flight - this.FAST) / (this.SLOW - this.FAST))); },
    //  방향은 같은데 타이밍이 다를 때 (12/27 사용자 결정: 같은 방향이어도 블록을 잘못 뛰면 공격을 내줘요)
    //   예측보다 빠른 공이 오면: 자리는 맞으니 틀렸을 때의 SAME_SIDE 배만 늦어요
    //   예측보다 느린 공이 오면: 블로커가 먼저 떠 버릴 수 있어요. 한 명마다 확률 EARLY, 시간 차이가 EARLY_NEAR(초)보다 크면 줄어서
    //   EARLY_FAR(초)부터는 내려왔다가 다시 뜰 수 있어서 0
    SAME_SIDE: 0.5,
    EARLY: 0.75, EARLY_NEAR: 0.2, EARLY_FAR: 0.9,
    //  코스까지 예측했을 때 (코칭 만점, js/core/manager.js): 블로커가 그 코스 앞에 손을 놓고, 뒷수비도 그쪽을 믿고 움직여요
    COURSE_READ: 0.3, COURSE_LATE: 0.1, // 코스가 맞으면 뒷수비가 모두 이만큼(초) 먼저, 다른 코스면 늦게
    COURSE_MISS: 1.3,        // 공격 유형부터 틀리면 늦게 출발하는 시간이 이 배
    // called = 예측한 유형, id = 실제 유형, zone = 공이 온 쪽, flight = 실제 토스 시간
    //  돌려주는 값: k 양수 맞음 / 음수 늦음 (크기 0~1), early 블로커가 먼저 뜰 확률, jump 먼저 뜬다면 토스 뒤 몇 초에 뜨는지
    read(called, id, zone, flight) {
      if (!called) return { k: 0, early: 0 };
      if (playLike(called) === playLike(id)) return { k: this.weight(flight, this.SLOW_HIT), early: 0 };
      const w = this.weight(flight, this.SLOW_MISS), c = PLAYS[called];
      if (attackZone(c.spot.x) !== zone) return { k: -w, early: 0 };
      const gap = flight - c.flight;
      if (gap <= 0) return { k: -w * this.SAME_SIDE, early: 0 };
      return { k: 0, early: this.EARLY * Math.max(0, Math.min(1, (this.EARLY_FAR - gap) / (this.EARLY_FAR - this.EARLY_NEAR))), jump: c.flight };
    },
  },

  // ---------- 다이렉트 킬: 네트를 넘어온 공을 앞줄 선수가 바로 때리기 ----------
  DIRECT_H: 3.0,             // 넘어온 공이 이 높이(m)까지 내려왔을 때 때려요
  DIRECT_DEPTH: 3.0,         // 네트에서 이 거리(m)보다 멀리 떨어지는 공은 안 때리고 받아요
  DIRECT_REACT: 0.35,        // 공이 넘어오는 걸 알아채기까지(초)
  DIRECT_EASY: 1.0,          // 네트에서 이 거리(m)까지는 편하게 때릴 수 있는 공
  DIRECT_PER_M: 0.3,         // 그보다 1m 멀 때마다 때릴 마음 -30%
  DIRECT_RUSH: 0.25,         // 이 시간(초)보다 빠듯하게 닿으면 "무리한 공"
  DIRECT_RUSH_PEN: 0.35,     //   무리한 공이면 때릴 마음 -35%
  DIRECT_WILL: 0.95,         // 편한 공을 때릴 확률 (기본)
  DIRECT_STAT: 0.03,         // 공격 등급 1마다 때릴 마음 +3%
  DIRECT_ERR_PER_M: 0.8,     // 네트에서 1m 멀어질 때마다 토스가 0.8m 빗나간 것만큼 때리기 어려움
  SURPRISE: 0.35,            // 다이렉트 킬·경합 공을 받는 팀은 갑자기 당해서 이만큼(초) 늦게 움직여요

  // ---------- 경합: 네트 위에 뜬 공을 두 팀 앞줄 선수가 동시에 다투기 ----------
  JOUST_NEAR: 0.15, JOUST_OVER: 0.5, // 공이 네트에서 자기 쪽 0.15m ~ 상대 쪽 0.5m 안이면 두 팀이 다 닿아요
  JOUST_HEIGHT: 0.04, JOUST_JUMP: 0.04, JOUST_BLOCK: 0.25, // 키 1cm · 점프 1 · 블로킹 등급 1마다 유리한 정도
  JOUST_MIN: 0.2,            // 아무리 약해도 이길 확률은 이만큼은 돼요 (운)
  JOUST_KILL: 0.35,          // 이기면 이 확률로 진 선수 앞에 바로 꽂혀서 못 주워요 → 득점
  JOUST_DROP: [0.4, 0.7],    // 경합에서 밀린 공이 바닥까지 떨어지는 시간(초)
  JOUST_POWER: 45,           // 경합에서 밀려 떨어지는 공의 세기 (받을 때 원터치 공보다 어려워요)

  BACK_DELAY: 0.3,           // 공을 넘긴 팀이 수비 자리로 돌아가기 시작하기까지(초)
  MAX_ATTACKS: 40,           // 안전장치: 공격이 이만큼 오가면 랠리를 멈춤
  END_SHOW: 1.0,             // 공이 죽은 뒤 결과 화면까지 보여주는 시간(초)
};

const TEAM_ICON = { our: '🔵', opp: '🔴' };
const TEAM_NAME = { our: '우리 팀', opp: '상대 팀' };
const otherTeam = (t) => (t === 'our' ? 'opp' : 'our');

// 화면 좌표 ↔ 팀 기준 좌표 (180° 돌리기라서 두 방향이 같은 식)
function flip(team, p) {
  if (team !== 'our') return { ...p };
  return { ...p, x: RULES.COURT_W - p.x, y: RULES.COURT_L - p.y };
}
const flipDir = (team, v) => (team === 'our' ? { x: -v.x, y: -v.y } : { x: v.x, y: v.y });

// 리시브·디그 등급 → 공이 가는 곳 (팀 기준 좌표) 과 높이
function passDest(grade, rand = Math.random) {
  const S = RALLY_RULES.SETTER_SPOT;
  const jitter = (s) => ({ x: (rand() - 0.5) * s, y: (rand() - 0.5) * s });
  if (grade === '#') return { d: { x: S.x, y: S.y }, arc: 3.2 };
  if (grade === '+') { const j = jitter(2.2); return { d: { x: S.x + j.x, y: S.y - 0.8 + j.y * 0.5 }, arc: 3 }; }
  if (grade === '!') { const j = jitter(3); return { d: { x: 4.5 + j.x, y: 5.3 + j.y }, arc: 3.4 }; }
  if (grade === '-') { const j = jitter(5); return { d: { x: 4.5 + j.x, y: 2.8 + j.y * 0.6 }, arc: 2.6 }; }
  return { d: { x: 2 + rand() * 5, y: 10.5 + rand() * 2.5 }, arc: 2.8 }; // '/' 바로 넘어감
}

// 높이 뜨는 공 (찬스볼·바로 넘어가는 공): 정점 높이 → 공 모양(arc)·날아가는 시간(dur)·떨어지는 기울기(descent)
//  - 공 높이 식(segAt): h = 시작 높이 × (1 - q) + arc × 4q(1 - q). 정점이 apex 가 되는 arc 를 구해요.
//  - 빨리 넘어오는 공은 낮게 날아야 해서 네트에 걸려요. 그래서 네트 위를 LOFT_NET_CLEAR 보다 낮게 지나면
//    그 높이를 넘도록 더 높이 띄우고, 날아가는 시간은 실제 중력(올라갔다 떨어지는 시간)으로 정해요.
//  from, land = 화면 좌표 (from.h = 공을 맞힌 높이), apexRange = [최소, 최대] 정점 높이(m)
function loftBall(from, land, apexRange, rand = Math.random) {
  const R = RALLY_RULES;
  const h0 = Math.max(0, from.h || 0);
  const arcFor = (H) => { const k = 2 * H - h0; return (k + Math.sqrt(Math.max(0, k * k - h0 * h0))) / 4; };
  let apex = Math.max(h0 + 0.5, apexRange[0] + rand() * (apexRange[1] - apexRange[0]));
  let arc = arcFor(apex);
  const dy = from.y - land.y;
  const q = dy ? (from.y - RULES.NET_Y) / dy : -1; // 네트를 지나는 진행도
  if (q > 0 && q < 1) {
    const hNet = h0 * (1 - q) + arc * 4 * q * (1 - q);
    if (hNet < R.LOFT_NET_CLEAR) {
      arc = (R.LOFT_NET_CLEAR - h0 * (1 - q)) / (4 * q * (1 - q));
      apex = h0 + (4 * arc - h0) ** 2 / (16 * arc);
    }
  }
  const G = R.GRAVITY;
  const dur = Math.sqrt((2 * Math.max(0, apex - h0)) / G) + Math.sqrt((2 * apex) / G);
  const L = Math.max(0.5, dist(from, land));
  return { dur, arc, apex, descent: (h0 + 4 * arc) / L };
}

// ---------- 타임라인 ----------
//  tracks[키] = [{t, x, y}...] 선수 위치 (키 = 'our:3' 처럼 팀:번호)
//  balls = [{t0, dur, qEnd, from:{x,y,h}, to:{x,y,h}, arc}] 공이 날아가는 구간. via = 블록에 맞은 공이면 그 블로커 'opp:2' (화면용)
//  marks = [{type, t0, t1, ...}] 화면에 잠깐 보이는 글자·원·선
//  calls = 중계 멘트 (js/core/cast.js, 시간 순서)
//  log = 결과 화면에 나오는 랠리 기록, win = { team, reason } 득점한 팀
function makeTimeline() {
  return { tracks: {}, balls: [], marks: [], log: [], calls: [], end: 0, win: null, attacks: 0, lastBall: null };
}

function tlPos(tl, key, t) {
  const w = tl.tracks[key];
  if (!w || !w.length) return null;
  if (t <= w[0].t) return { x: w[0].x, y: w[0].y };
  for (let k = 1; k < w.length; k++) {
    if (t <= w[k].t) {
      const a = w[k - 1], b = w[k];
      const q = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
      return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q };
    }
  }
  const l = w[w.length - 1];
  return { x: l.x, y: l.y };
}
// t 이후 계획을 지우고 t 의 위치에서 멈춤
function tlCut(tl, key, t) {
  const p = tlPos(tl, key, t);
  const w = tl.tracks[key];
  while (w.length && w[w.length - 1].t >= t) w.pop();
  w.push({ t, x: p.x, y: p.y });
  return p;
}
// t 부터 speed(m/초)로 to 까지 걸어감. 도착 시각을 돌려줌
function tlMove(tl, key, t, to, speed) {
  const p = tlCut(tl, key, t);
  const d = dist(p, to);
  if (d < 1e-3) return t;
  const t1 = t + d / speed;
  tl.tracks[key].push({ t: t1, x: to.x, y: to.y });
  return t1;
}
// t0 ~ t1 동안 to 까지 일정하게 움직임
function tlLerp(tl, key, t0, t1, to) {
  tlCut(tl, key, t0);
  tl.tracks[key].push({ t: Math.max(t1, t0 + 1e-3), x: to.x, y: to.y });
}
// 미리 계산된 움직임(dt 간격 점들)을 t0 부터 붙임
function tlPath(tl, key, t0, pts, dt) {
  tlCut(tl, key, t0);
  pts.forEach((p, k) => { if (k) tl.tracks[key].push({ t: t0 + k * dt, x: p.x, y: p.y }); });
}
// 공 구간의 q(0~1) 위치 (path 가 있으면 그 모양대로: 상대 서브처럼 휘거나 흔들리는 공)
function segAt(s, q) {
  if (s.path) return s.path(q);
  return {
    x: s.from.x + (s.to.x - s.from.x) * q,
    y: s.from.y + (s.to.y - s.from.y) * q,
    h: s.from.h * (1 - q) + s.to.h * q + s.arc * 4 * q * (1 - q),
  };
}
const segEnd = (s) => s.t0 + s.dur * s.qEnd;
// 아무도 안 건드린 공: 공 구간 s 를 같은 포물선 그대로 바닥(높이 0)까지 늘려요 (중간에 꺾이거나 뚝 떨어지지 않게)
function flyOn(s) {
  const a = s.arc, k = s.to.h - s.from.h + 4 * a;
  const q = (k + Math.sqrt(k * k + 16 * a * s.from.h)) / (8 * a); // 높이 식(segAt)이 0 이 되는 진행도 (1보다 커요)
  return { ...s, dur: s.dur * q, qEnd: 1, arc: a * q * q,
    to: { x: s.from.x + (s.to.x - s.from.x) * q, y: s.from.y + (s.to.y - s.from.y) * q, h: 0 } };
}

// 리시브 기술이 가장 중요한 공: 서브, 쉽게 넘어온 공(찬스볼), 바로 넘어온 리시브·토스. 나머지(스파이크·팁·블록 맞고 온 공·네트에 걸린 공)는 반사신경·민첩성도 크게 봐요 (rules.js TOUCH)
const PASS_KINDS = ['serve', 'free', 'over'];

// 리시브·디그 방법(js/core/rules.js ZONE) → 화면 동작 이름
//  몸쪽·리시브 범위 = 언더핸드 리시브, 다이빙 범위 = 몸 던지기, 머리 위 = 오버핸드, 머리 위 높이 = 점프 오버핸드
//  dig = 서브가 아닌 공(스파이크 등)을 받을 때는 더 낮은 디그 자세
//  d = 선수와 공 사이 거리(m). 다이빙 범위라도 LUNGE.MAX 안이면 눕지 않고 한 발 내디디며 팔을 뻗어요 (12/24 사용자: 가까운 공은 서서 살려야 자연스러움)
const LUNGE = {
  MAX: 1.5,    // 이 거리까지는 몸을 던지지 않고 발을 내디뎌 받아요 (m)
  SLOW: 2.0,   // 느린 공(팁·원터치·찬스볼 등)은 여유가 있어서 이 거리까지 (m)
  ARM: 0.8,    // 제자리에서 팔이 닿는 거리 (m)
  STEP: 1.2,   // 내딛는 거리는 많아야 이만큼 (m)
  TIME: 0.3,   // 내딛는 데 걸리는 시간 (초)
};
// 몸을 던질 때 공 쪽으로 날아가는 거리: 팔이 닿을 만큼(ARM)만 남기고, 많아야 FLY 만큼 (m, 임시)
//  NET = 네트에서 이만큼은 떨어져서 멈춰요 (팔이 네트 밑으로 넘어가지 않게)
//  FLY_HIT = 공에 닿은 다이빙·팬케이크는 손이 공까지 가야 해서 더 멀리 날아가요
const DIVE = { ARM: 0.95, FLY: 1.0, FLY_HIT: 1.5, NET: 1.2 };
function diveStep(from, to, fly = DIVE.FLY) {
  const d = dist(from, to), step = Math.min(fly, Math.max(0, d - DIVE.ARM));
  const gap = Math.abs(from.y - RULES.NET_Y), closing = (gap - Math.abs(to.y - RULES.NET_Y)) / (d || 1); // 1m 갈 때마다 네트에 가까워지는 거리
  return closing > 0 ? Math.min(step, Math.max(0, gap - DIVE.NET) / closing) : step;
}
function recvPoseOf(zone, dig = false, d = Infinity, slow = false) {
  if (zone === 'dive' && d <= (slow ? LUNGE.SLOW : LUNGE.MAX)) return dig ? 'dig' : 'receive';
  return { dive: 'dive', pancake: 'pancake', over: 'over', overJump: 'overJump' }[zone] || (dig ? 'dig' : 'receive');
}
// 리시브 계산 결과(rules.js planReceive) → 화면 동작 이름. 못 받았어도 몸은 던져 봐요
const planPose = (plan, dig, d, slow) => recvPoseOf(plan.touched ? plan.zone : plan.pancake ? 'pancake' : 'dive', dig, d, slow);
const fliesIn = (kind) => kind === 'dive' || kind === 'pancake'; // 바닥에 몸을 던지는 동작
// 우리 서브를 받아 낸 선수가 공 쪽으로 몸을 뻗는 거리(m)
const reachStep = (plan, from, to) => (plan.zone === 'pancake' ? diveStep(from, to, DIVE.FLY_HIT) : Math.max(0, dist(from, to) - plan.ranges.body * 0.6));

// 넘어지거나 몸을 던진 선수가 다시 일어나 움직이기까지 (동작 기준 순간부터, 초). 민첩성이 보통인 선수 기준이고, 민첩성이 높을수록 빨라요 (12/26 사용자 결정)
//  일어나기 전에는 토스하러 가거나 공격하러 뛰거나 수비할 수 없어요. 그림 길이(js/view/sprites.js ANIM)는 일어나는 시간에 맞춰 늘고 줄어요
const DOWN = { dive: 0.75, pancake: 1.1, fall: 1.4 };
const DOWN_AGILITY = 0.07; // 민첩성 등급 1마다 7% 빨리 일어남
const downTime = (kind, p) => DOWN[kind] * (1 - tierOf(p.agility) * DOWN_AGILITY);
// 선수 동작 하나 (tl.poses 에 넣는 값). 바닥에 눕는 동작이면 down = 일어나기까지 걸리는 시간
const poseOf = (key, kind, t, p, extra) => ({ key, kind, t, ...(DOWN[kind] ? { down: downTime(kind, p) } : {}), ...extra });
// 동작의 그림 시계: 기준 순간에서 지난 시간(초). 누웠다 일어나는 동작은 그 선수가 일어나는 빠르기에 맞춰요
const poseClock = (e, t) => (t > e.t && e.down ? ((t - e.t) * DOWN[e.kind]) / e.down : t - e.t);
const CATCH_UP = 5.5; // 일어난 뒤 원래 가던 길을 따라잡는 빠르기 (m/초)
// 다 계산한 랠리의 선수 발걸음을 동작에 맞춰 다듬어요. 결과(점수·등급)는 이미 정해져 있어서 안 바뀌고, 보이는 자리만 바뀌어요
//  - 누워 있는 동안은 그 자리에 있다가, 일어난 다음 원래 가던 길을 따라잡아요
//  - 발을 내디뎌 받는 선수(pose.lunge = 공 자리)는 공 쪽으로 한 발 나가고, 몸을 던지는 선수(pose.to = 공 자리)는 공 쪽으로 날아가요
function settleMoves(tl) {
  const poses = (tl.poses || []).slice().sort((a, b) => a.t - b.t);
  poses.forEach((p, n) => {
    if (!DOWN[p.kind] && !p.lunge) return;
    const w = tl.tracks[p.key], was = { tracks: { [p.key]: w.slice() } }, at = (t) => tlPos(was, p.key, t);
    const before = poses.slice(0, n).filter((o) => o.key === p.key).pop(), next = poses.slice(n + 1).find((o) => o.key === p.key);
    let from = p.t, hold = at(p.t), up = p.t + (p.down || 0.2);
    const goal = p.lunge || (fliesIn(p.kind) && p.to);
    if (goal) {
      const d = dist(hold, goal), step = p.lunge ? Math.min(LUNGE.STEP, Math.max(0, d - LUNGE.ARM)) : diveStep(hold, goal, p.miss ? DIVE.FLY : DIVE.FLY_HIT);
      if (p.lunge && step < 0.05) return;
      from = Math.max(0, p.t - LUNGE.TIME, before ? Math.min(before.t + 0.15, p.t - 0.1) : 0);
      if (step) hold = { x: hold.x + ((goal.x - hold.x) / d) * step, y: hold.y + ((goal.y - hold.y) / d) * step };
    }
    // 랠리가 시작되는 순간(0초)에 몸을 던지면 미리 날아올 시간이 없어서, 닿은 다음에 마저 미끄러져요
    const hit = goal && p.t <= 0 ? LUNGE.TIME : Math.max(p.t, from + 1e-3);
    const last = next ? Math.max(up + 0.1, next.t - 0.3) : Infinity;
    let back = up + 0.05;
    while (back < last && dist(hold, at(back)) > CATCH_UP * (back - up)) back += 0.05;
    back = Math.min(back, last);
    tl.tracks[p.key] = [...w.filter((k) => k.t < from), { t: from, ...at(from) }, { t: hit, ...hold }, { t: up, ...hold },
      { t: back, ...at(back) }, ...w.filter((k) => k.t > back)];
  });
}

// ---------- 랠리 계산 ----------
//  teams = { our: { players, front: [앞줄 번호 3개], def: [수비 자리(화면 좌표)] }, opp: {...} }
//    guess = 이 팀이 예측한 상대 공격 유형 (js/core/attacks.js PLAYS 의 id, 없으면 예측 안 함)
//  tl 에는 시작 위치(tracks)가 이미 들어 있어야 해요.
// 원터치된 공이 떨어질 곳과 나는 시간. x = 공격한 자리 (공격한 팀이 보는 좌표)
//  k = 'far' 뒤로 멀리 · 'up' 위로 (js/core/blocking.js), 없으면 확률로
function softTouch(x, rand, k) {
  const F = RALLY_RULES.SOFT_FAR, Q = RALLY_RULES.SOFT_DROP;
  const pick = ([lo, hi]) => lo + rand() * (hi - lo);
  const kind = k === 'far' ? 0 : k === 'up' ? F.CHANCE + rand() * (1 - F.CHANCE) : rand();
  if (kind < F.CHANCE) {
    const side = x < RULES.COURT_W / 2 ? -1 : 1;
    return { land: { x: x + side * pick(F.SIDE), y: RULES.NET_Y + pick(F.DEEP) }, dur: pick(F.DUR), note: '블록에 맞고 공이 멀리 튀었어요' };
  }
  const land = { x: x + (rand() - 0.5) * 3, y: RULES.NET_Y + 0.8 + rand() * 3.5 };
  if (kind < F.CHANCE + Q.CHANCE) return { land, dur: pick(Q.DUR), note: '블록에 맞고 공이 빨리 떨어져요' };
  return { land, dur: 1.0, note: '블록에 맞고 공이 느려졌어요' };
}

function rallyBuilder(teams, tl, rand = Math.random) {
  const R = RALLY_RULES;
  const key = (team, i) => `${team}:${i}`;
  const tries = { our: 0, opp: 0 }; // 이번 랠리에서 팀마다 공격한 횟수
  const pos = (team, i, t) => tlPos(tl, key(team, i), t);
  const who = (team, i) => { const p = teams[team].players[i]; return `${p.num}번 ${p.name}`; };
  const log = (team, text) => tl.log.push({ team, text });
  // 중계 멘트 (js/core/cast.js): t 초에 "누가 무엇을 – 어떻게"
  const nm = (team, i) => teams[team].players[i].name;
  const say = (t, team, i, act, word = '', mood = 'ok') => tl.calls.push({ t, team, who: i == null ? '' : nm(team, i), act, word, mood });
  // 선수 동작 기록 (체력·기록용): kind = 'receive' | 'dig' | 'toss' | 'attack' | 'block' | 'decoy', cost = 줄어드는 체력
  const act = (team, i, kind, cost = 1) => (tl.acts ||= []).push({ team, i, kind, cost });
  // 화면용 선수 동작 (js/core/scene.js poseAt → 도트 그림). t = 공에 닿는(뛰는) 순간, side = 공이 몸의 어느 쪽(x)인지
  const pose = (team, i, kind, t, extra) => (tl.poses ||= []).push(poseOf(key(team, i), kind, t, teams[team].players[i], extra));
  // 바닥에 누운 선수: 일어나는 때(초)와, 일어난 다음에 to 로 가기 (서 있는 선수는 t 부터 바로 가요)
  const upAt = (team, i) => (tl.poses || []).reduce((m, q) => (q.down && q.key === key(team, i) ? Math.max(m, q.t + q.down) : m), -Infinity);
  const lateBy = (team, i, t) => Math.max(0, upAt(team, i) - t);
  const run = (team, i, t, to, speed) => tlMove(tl, key(team, i), t + lateBy(team, i, t), to, speed);
  // 선수별 기록용 사건 (js/core/stats.js 가 KOVO식 기록으로 바꿔요). i = 경기장 자리(slot)
  //  srv 서브(res: ace/err/in, 서버는 stats.js 가 채워요) · rec 리시브(g 등급) · dig 디그(ok) · set 토스(ok = 득점으로 이어짐, err = 연결 실패)
  //  atk 공격(back 후위, res: kill/err/blocked/play) · blkA 블록 시도 · blk 블로킹 득점 · blkEff 유효블로킹
  const ev = (e) => { (tl.ev ||= []).push(e); return e; };
  let pendAtk = null; // 결과가 아직 안 정해진 공격
  let pendWin = null; // 경합에서 이긴 블로커 { team, i, atk }: 공이 그대로 떨어지면 블로킹 득점
  let pendEff = null; // 원터치를 한 블로커 (자기 팀이 받아 올리면 유효블로킹)
  const mark = (m) => tl.marks.push(m);
  // 말풍선 (1/1 사용자, 그림은 js/view/marks.js drawBubbles). kind: 'think' 속마음 · 'say' 말 · 'alert' 속았을 때 느낌표. who = 'our:3' 또는 'coach:our'
  //  from = 공이 오는 쪽 선수: 공에 안 가리게 그 반대쪽 옆에 붙여요
  const bubble = (kind, who, t0, t1, text = '!', from) => mark({ type: 'bubble', layer: 'talk', kind, key: who, t0, t1, text, from });
  const ball = (s) => { tl.balls.push(s); tl.lastBall = s; return s; };
  // 방금 날아온 공을 아무도 못 건드림 → 그 공 구간을 빼고, 바닥까지 늘린 구간을 돌려줌
  const missed = () => flyOn(tl.balls.pop());
  // 아슬아슬한 공의 주심 판정을 적어 둬요 (js/core/referee.js). call 이 null 이면 아무것도 안 해요
  const judged = (call, t) => {
    if (!call) return;
    tl.call = call;
    say(t, null, null, '아슬아슬한 공!', `주심 판정: ${CALL_NAME[call.call]}`);
  };

  function end(team, reason, t) {
    if (pendWin) {
      const won = team === pendWin.team;
      pendWin.atk.res = won ? 'blocked' : 'play';
      if (won) ev({ k: 'blk', team, i: pendWin.i });
      pendWin = null;
    }
    // 득점 멘트: 공격으로 딴 점수면 때린 선수 이름으로, 아니면 이유를 그대로
    if (!team) say(t, null, null, reason);
    else if (pendAtk && team === pendAtk.team) say(t, team, pendAtk.i, '공격 득점!', /터치아웃/.test(reason) ? '블록 터치아웃' : '', 'point');
    else say(t, team, null, `${TEAM_NAME[team]} 득점!`, reason.replace(`${TEAM_NAME[otherTeam(team)]} `, ''), 'point');
    if (pendAtk) { // 공격 뒤에 아무도 제대로 못 받고 공이 죽었으면: 공격한 팀 득점 = 성공, 아니면 공격 범실
      pendAtk.res = !team ? 'play' : team === pendAtk.team ? 'kill' : 'err';
      if (pendAtk.res === 'kill' && pendAtk.set) pendAtk.set.ok = true;
      pendAtk = null;
    }
    tl.win = { team, reason };
    tl.end = Math.max(tl.end, t + R.END_SHOW);
  }

  // 스파이크를 받을 때 더 어려워지는 값 (위 SPIKE_DIG)
  function spikeDig(quick = 0) {
    const S = R.SPIKE_DIG;
    return { penalty: S.HARD + S.HARD_QUICK * quick, reachCut: S.CUT + S.CUT_QUICK * quick, failAt: S.FAIL, overAt: S.FAIL + S.OVER };
  }

  // 공을 넘긴 팀: 앞줄은 네트 앞 블록 자리, 뒷줄은 수비 자리로 돌아감
  function backToBase(team, t) {
    teams[team].players.forEach((r, i) => run(team, i, t, teams[team].def[i], RULES.moveSpeed(r)));
  }

  // 공을 받은 팀의 공격수들이 각자 기본 공격 자리의 도움닫기 자리로 감 (js/core/attacks.js PLAY_RULES.homePlays)
  //  앞줄 아웃사이드 → 레프트 오픈, 앞줄 아포짓 → 라이트 오픈, 앞줄 미들 → 속공, 뒷줄 아웃사이드 → 파이프, 뒷줄 아포짓(미들 자리에 들어간 아포짓도) → 백어택
  //  토스하는 선수·공격하는 선수·리베로는 빼요. 역할을 모르면(경기장에 세터가 없음) 아무도 안 움직여요.
  function toApproach(team, t, skip) {
    const { players, roles, front } = teams[team];
    if (!roles) return;
    const homes = PLAY_RULES.homePlays(players, roles, front);
    players.forEach((r, i) => {
      if (skip.includes(i) || isLibero(r)) return;
      const id = homes[i];
      if (id) run(team, i, t, flip(team, PLAYS[id].approach), PLAY_RULES.APPROACH_SPEED);
    });
  }

  // 토스를 안 받는 공격수들이 미끼로 뛰기 (js/core/attacks.js PLAY_RULES.DECOY). 뛴 선수들을 돌려줘요: [{ i, x 뛰는 자리(화면 기준), sense, kind }]
  //  ctx·grade·bySetter·time = 공격 유형을 고를 때와 같은 값 (리시브가 나쁘거나 늦은 선수는 미끼가 안 돼요), ai = 공을 때리는 선수, faker = 꼭 떠야 하는 미들(시간차)
  function decoys(team, t, tSet, flight, ctx, grade, bySetter, time, ai, faker) {
    const { players, roles, front, orders } = teams[team], K = PLAY_RULES.DECOY, out = [], rested = [];
    if (!roles) return out;
    const homes = PLAY_RULES.homePlays(players, roles, front), ok = PLAY_RULES.PASS_OK[grade] || [];
    players.forEach((p, i) => {
      const id = homes[i];
      if (!id || i === ai || i === ctx.tosser || isLibero(p)) return;
      if (!ok.includes(id) || (!bySetter && !PLAY_RULES.OPEN_ONLY.includes(id))) return; // 이 리시브로는 못 하는 공격이라 블로커도 안 봐요
      const pl = PLAYS[id], start = flip(team, pl.approach);
      if (ctx.late(i) + dist(ctx.pos(i), pl.approach) / PLAY_RULES.APPROACH_SPEED > time) return; // 방금 받았거나 멀어서 늦음
      const told = orders && orders.rest && orders.rest[p.num], left = p.stamina == null ? 1 : p.stamina / staminaMax(p);
      if (i !== faker && (told || rand() >= PLAY_RULES.decoyRun(p, left))) {
        rested.push(`${who(team, i)}${told ? '(지시)' : ''}`);
        run(team, i, t, start, K.LAZY);
        return;
      }
      const mid = pl.type === 'quick', d = dist(pl.approach, pl.spot), f = mid ? 0.85 : Math.min(1, K.IN / d);
      const to = flip(team, { x: pl.approach.x + (pl.spot.x - pl.approach.x) * f, y: pl.approach.y + (pl.spot.y - pl.approach.y) * f });
      const from = Math.max(tSet - 0.1, t + time - 0.2);
      tlLerp(tl, key(team, i), from, mid ? tSet + K.JUMP - 0.05 : Math.max(from + 0.25, tSet + Math.min(0.5, flight * 0.7)), to);
      if (mid) pose(team, i, 'spike', tSet + K.JUMP, { decoy: true });
      act(team, i, 'decoy', mid ? K.COST : K.COST_RUN);
      out.push({ i, x: flip(team, pl.spot).x, sense: tierOf(p.atkSense), kind: mid ? 'quick' : pl.row === 'back' ? 'pipe' : 'wing' });
    });
    if (out.length || rested.length) log(team, `미끼로 뜀: ${out.map((o) => who(team, o.i)).join(', ') || '없음'}${rested.length ? ` · 안 뜀: ${rested.join(', ')}` : ''}`);
    return out;
  }

  // 공이 team 코트로 들어옴 → 수비(디그) / 리시브
  //  b = { t0, from:{x,y,h}, land:{x,y}, dur, arc, power, kind('serve'|'spike'|'tip'|'roll'|'free'|'soft'|'over'|'joust'), delays }
  //  서브일 때만: path(공 모양), early(미리 뛰는 선수, attacks.js earlyRuns), pres(서브 전 예측 범위), descent, recv(타이밍·회전·볼 변화 등 리시브 판정 값)
  //  tOver = 넘어온 토스일 때만: 공이 넘어온 게 분명해진 때 (공 구간은 토스한 순간 t0 부터라서 따로 줘요)
  function incoming(D, b) {
    const A = otherTeam(D);
    const tOver = b.tOver ?? b.t0;
    backToBase(A, tOver + R.BACK_DELAY);
    const P = teams[D].players;
    const seg = { t0: b.t0, dur: b.dur, qEnd: 1, from: b.from, to: { x: b.land.x, y: b.land.y, h: 0 }, arc: b.arc, path: b.path, via: b.via };
    const recv = P.map((r, i) => ({ ...r, ...flip(D, pos(D, i, b.t0)), ...(b.reads ? b.reads[i] : {}), // reads = 서브의 변화에 얼마나 속는지 (rules.js serveRead)
      delay: Math.max((b.delays && b.delays[i]) || 0, lateBy(D, i, b.t0 + RULES.REACTION) || -1) })); // 음수 = 공격을 미리 읽어서 먼저 움직여요 // 누워 있으면 일어난 다음에 움직여요
    const descent = b.descent || Math.max(0.15, b.from.h / Math.max(0.5, dist(b.from, b.land)));
    // 서브 리시브: 세터와 앞줄 미들·아포짓은 받지 않고 자기 자리로 뛰어가요 (b.early, 서브 동작이 시작될 때 이미 출발했어요) (js/core/formation.js)
    const early = b.early || [];
    const plan = RULES.planReceive(recv, flip(D, b.land), b.pres || null, {
      flight: b.dur, power: b.power, timing: 'good', move: 0, spin: 0, floaty: false, penalty: 0, ...(b.kind === 'spike' ? spikeDig(b.quick) : {}), ...(b.recv || {}),
      hit: !PASS_KINDS.includes(b.kind), quick: b.quick || 0, ballSpeed: dist(b.from, b.land) / b.dur,
      ballAt: (q) => flip(D, segAt(seg, q)), descent, skip: [...earlySkip(early, teams[D].setter, flip(D, b.land)), ...(b.skip || [])],
      chase: b.kind === 'soft', // 원터치된 공은 나가면 우리 실점이라 끝까지 쫓아가요
    }, rand);
    for (const i of Object.keys(plan.tracks)) {
      tlPath(tl, key(D, +i), b.t0, plan.tracks[i].map((p) => flip(D, p)), plan.dt);
    }
    early.forEach((e, i) => { if (e && !plan.tracks[i]) run(D, i, b.t0, flip(D, e.to), e.speed); });
    if (plan.touched && plan.contact) seg.qEnd = plan.contact.p;
    ball(seg);
    const tC = segEnd(seg);
    const cp = segAt(seg, seg.qEnd);
    // 도트 그림 동작: 역동작에 넘어진 선수, 부딪힌 선수, 받는(받으려고 몸을 던진) 선수
    for (const [i, wf] of Object.entries(plan.wfs || {})) if (wf && wf.fell) pose(D, +i, 'fall', b.t0 + RULES.REACTION);
    if (plan.miscomm && plan.miscomm.type === 'collide') (plan.miscomm.who || plan.involved).forEach((i) => { if (i !== plan.idx) pose(D, i, 'fall', tC); });
    if (plan.idx != null && !(plan.wfs && plan.wfs[plan.idx] && plan.wfs[plan.idx].fell)) {
      const at = pos(D, plan.idx, tC), side = cp.x - at.x;
      const slow = b.kind !== 'serve' && b.kind !== 'spike';
      if (plan.touched || plan.actualIn || b.kind === 'soft') { // 못 받았어도 몸을 던져 봄
        const kind = planPose(plan, b.kind !== 'serve', dist(at, cp), slow);
        pose(D, plan.idx, kind, tC, { side, miss: !plan.touched, to: { x: cp.x, y: cp.y }, ...((plan.zone === 'dive' || !plan.touched) && !fliesIn(kind) ? { lunge: { x: cp.x, y: cp.y } } : {}) });
      }
    }
    mark({ type: 'range', team: D, t0: tOver - 0.8, t1: tC + 0.2, idx: plan.idx });

    const serve = b.kind === 'serve', mc = plan.miscomm ? plan.miscomm.type : undefined;
    const what = { serve: '리시브', spike: '디그', tip: '팁 수비', roll: '연타 수비', soft: '원터치 공 수비', free: '찬스볼 받기', over: '넘어온 공 받기', joust: '경합 공 살리기', cover: '블록 커버', net: '네트에 걸린 공 살리기' }[b.kind] || '수비';
    const notes = plan.notes.filter((n) => !/몸쪽에서 기본/.test(n));
    if (plan.miscomm) {
      const tag = { collide: '💢 충돌', push: '🙅 미룸', barely: '😰 간신히' }[plan.miscomm.type];
      (plan.miscomm.who || plan.involved).forEach((i) => mark({ type: 'tag', key: key(D, i), t0: tC - 0.3, t1: tC + 0.9, text: tag }));
    }

    if (!plan.touched) {
      if (pendAtk && pendAtk.team === A) pendAtk.near = plan.idx; // 플레이 기록용: 못 받은 선수
      mark({ type: 'x', t0: tC, t1: tC + 99, x: b.land.x, y: b.land.y, color: '#ffffff' });
      // 주심 판정: 아슬아슬한 공이면 틀릴 수 있어요 (js/core/referee.js)
      //  블록에 맞은 공은 인이든 아웃이든 공격한 팀 득점이라, 나갔을 때 손에 맞은 걸 봤는지만 판정해요
      const soft = b.kind === 'soft';
      const call = b.kind === 'net' ? null : !soft ? refLineCall(RULES.outBy(flip(D, b.land)), rand) : plan.actualIn ? null : refTouchCall(rand);
      const isIn = call && !soft ? call.call === 'in' : plan.actualIn;
      if (serve) {
        ev({ k: 'srv', team: A, res: isIn ? 'ace' : 'err' });
        if (isIn) ev({ k: 'rec', team: D, i: plan.idx, g: '=', noTouch: true, at: flip(D, cp), mc });
      }
      if (isIn) {
        say(tC, D, plan.idx, plan.pancake ? CAST.PANCAKE : CAST.RECV[b.kind] || '수비', '못 받음', 'bad');
        log(D, `${what} 실패: ${who(D, plan.idx)} 선수가 못 받음${notes.length ? ' (' + notes.join(', ') + ')' : ''}`);
        judged(call, tC);
        end(A, serve ? '서브 에이스' : b.kind === 'net' ? `${TEAM_NAME[D]} 네트에 걸린 공을 못 살림` : `${TEAM_NAME[D]} 코트에 공이 떨어짐`, tC);
      } else if (soft && call.call === 'touch') {
        // 블록(원터치)에 맞고 밖으로 나간 공 = 마지막에 만진 건 블록한 팀이라 공격한 팀 득점 (블록 터치아웃)
        log(D, `${who(D, plan.idx)}: ${notes.join(', ') || '아웃'} → 블록에 맞고 나간 공이라 ${TEAM_NAME[A]} 득점`);
        judged(call, tC);
        end(A, `블록 터치아웃 (${TEAM_NAME[D]} 블록 맞고 아웃)`, tC);
      } else {
        log(D, `${who(D, plan.idx)}: ${notes.join(', ') || '아웃'}`);
        judged(call, tC);
        end(D, serve ? `${TEAM_NAME[A]} 서브 범실 (아웃)` : `${TEAM_NAME[A]} 공이 아웃`, tC);
      }
      return;
    }

    act(D, plan.idx, serve ? 'receive' : 'dig');
    const g = plan.grade, how = { g, z: plan.zone, at: flip(D, cp), mc }; // 플레이 기록용 (js/core/playlog.js)
    if (serve) {
      ev({ k: 'srv', team: A, res: g === '=' ? 'ace' : 'in' });
      ev({ k: 'rec', team: D, i: plan.idx, ...how });
    } else if (b.kind === 'spike' || b.kind === 'tip' || b.kind === 'roll' || b.kind === 'soft' || b.kind === 'joust' || b.kind === 'cover') {
      if (b.kind !== 'cover') ev({ k: 'dig', team: D, i: plan.idx, ok: g !== '=', kd: b.kind, ...how });
      if (g !== '=' && pendWin) { pendWin.atk.res = 'play'; pendWin = null; }
      if (g !== '=' && pendAtk) { pendAtk.res = 'play'; pendAtk = null; } // 받아 올렸으니 공격은 성공도 범실도 아님
      if (b.kind === 'soft' && g !== '=' && pendEff && pendEff.team === D) ev({ k: 'blkEff', team: D, i: pendEff.i });
    }
    if (b.kind === 'soft') pendEff = null;
    const flat = plan.zone === 'pancake';
    tl.calls.push(castRecv(tC, D, nm(D, plan.idx), b.kind, g, flat));
    const gl = RULES.GRADES[g] ? RULES.GRADES[g].label : '';
    mark({ type: 'tag', key: key(D, plan.idx), t0: tC, t1: tC + 0.9, text: `${flat ? '팬케이크' : what} ${g}` });
    log(D, `${who(D, plan.idx)} ${what} ${g} (${gl})${notes.length ? ' · ' + notes.join(', ') : ''}`);
    if (b.kind !== 'free' && b.kind !== 'over' && b.kind !== 'net' && !serve && D === 'our') tl.digs = (tl.digs || 0) + 1;

    if (g === '=') {
      // 맞았지만 튕겨나감
      const side = cp.x < 4.5 ? -1.6 : 10.6;
      const out = { x: side, y: cp.y + (rand() - 0.5) * 3 };
      ball({ t0: tC, dur: 0.6, qEnd: 1, from: cp, to: { ...out, h: 0 }, arc: 1.6 });
      end(A, serve ? '서브 에이스 (리시브 범실)' : `${TEAM_NAME[D]} ${what} 범실`, tC + 0.6);
      return;
    }
    if (b.kind === 'net') {
      // 네트에 걸린 공을 살렸어요 → (임시) 살린 선수가 그대로 상대 코트로 넘겨요 (찬스볼)
      log(D, '네트에 걸린 공을 살려서 상대 코트로 넘겨요');
      const land = flip(D, { x: 1.5 + rand() * 6, y: 11 + rand() * 4 });
      incoming(A, { t0: tC, from: cp, land, ...loftBall(cp, land, R.FREE_APEX, rand), power: R.FREE_POWER, kind: 'free' });
      return;
    }
    if (g === '/') { overPass(D, plan.idx, cp, tC); return; }
    attackPhase(D, plan.idx, cp, tC, g);
  }

  // 리시브·디그가 바로 상대 코트로 넘어가는 공 ('/' 등급). D = 받은 팀, ri = 받은 선수, cp = 받은 곳(화면 좌표), t = 받은 시각
  //  - 낮게 날아가면 네트에 걸려요. 네트에서 멀리서 받은 공일수록 넘기기 어려워서 더 잘 걸려요.
  //  - 네트에 걸린 공은 자기 코트 네트 앞으로 떨어지고, 터치가 남아 있으니 다른 선수가 살릴 수 있어요.
  //    같은 선수가 연속으로 만지면 반칙이라 방금 받은 선수는 빼요.
  //  - 안 걸리면 높이 떠서 상대 코트로 넘어가요 (loftBall)
  function overPass(D, ri, cp, t) {
    const A = otherTeam(D);
    const pd = passDest('/', rand);
    const cpT = flip(D, cp);
    const netC = Math.min(R.NET_PASS_MAX, R.NET_PASS_BASE + Math.max(0, RULES.NET_Y - cpT.y) * R.NET_PASS_PER_M);
    if (rand() < netC) {
      const k = (RULES.NET_Y - cpT.y) / Math.max(0.1, pd.d.y - cpT.y);
      const nxT = Math.max(0.3, Math.min(RULES.COURT_W - 0.3, cpT.x + (pd.d.x - cpT.x) * k));
      const netP = { ...flip(D, { x: nxT, y: RULES.NET_Y }), h: 1.7 + rand() * 0.5 };
      const tN = t + R.NET_PASS_FLIGHT;
      ball({ t0: t, dur: R.NET_PASS_FLIGHT, qEnd: 1, from: cp, to: netP, arc: 0.5 });
      mark({ type: 'text', t0: tN, t1: tN + 1.0, x: netP.x, y: netP.y + (D === 'our' ? 0.8 : -0.8), box: true, text: '네트!', color: '#ffb347' });
      say(tN, D, null, '네트에 걸림!', '', 'bad');
      log(D, `공이 낮게 날아가서 네트에 걸렸어요 (확률 ${Math.round(netC * 100)}%) → 남은 터치로 살려야 해요`);
      const drop = flip(D, { x: nxT + (rand() - 0.5) * 0.8, y: RULES.NET_Y - (0.3 + rand() * 0.8) });
      incoming(D, { t0: tN, from: netP, land: drop, dur: R.NET_DROP, arc: 0.1, power: R.FREE_POWER, kind: 'net', skip: [ri],
        recv: { penalty: RULES.NET_CORD_PENALTY } });
      return;
    }
    log(D, '공이 바로 상대 코트로 넘어갔어요');
    const land = flip(D, pd.d);
    const b = { t0: t, from: cp, land, ...loftBall(cp, land, R.OVER_APEX, rand), power: R.FREE_POWER, kind: 'over' };
    if (!attackOver(A, b, ri)) incoming(A, b);
  }

  // ---------- 네트 위로 넘어온 공 (다이렉트 킬 · 경합) ----------
  // 공 자리 c(화면 좌표, 때 tHit)에 뛰어서 닿을 수 있는 앞줄 선수 중 가장 여유 있는 선수 { i, spare 남는 시간(초), d } 또는 null
  //  t0 = 공이 넘어오기 시작한 때. 뒷줄 선수와 리베로는 네트 앞에서 네트보다 높은 공을 때릴 수 없어서 빼요
  function reachFront(team, c, t0, tHit, skip = []) {
    const to = flip(team, c);
    to.y = Math.min(to.y, RULES.NET_Y - 0.3);
    let best = null;
    for (const i of teams[team].front) {
      const p = teams[team].players[i];
      if (skip.includes(i) || isLibero(p)) continue;
      const d = dist(flip(team, pos(team, i, t0)), to);
      const spare = tHit - t0 - Math.max(R.DIRECT_REACT, lateBy(team, i, t0)) - d / FORMATION_RULES.runSpeed(p);
      if (spare >= 0 && (!best || spare > best.spare)) best = { i, spare, d };
    }
    return best;
  }

  // 리시브·디그가 길어서 T 팀 쪽으로 넘어오는 공 b (incoming 에 줄 값) 를 T 의 앞줄이 바로 때리거나, 네트 위에서 다툼
  //  ri = 공을 넘긴 팀에서 방금 만진 선수 (연속으로 못 만져요). 안 때리면 false (그러면 원래대로 받아요)
  function attackOver(T, b, ri) {
    const seg = { from: b.from, to: { ...b.land, h: 0 }, arc: b.arc };
    let q = 1;
    while (q > 0 && segAt(seg, q).h < R.DIRECT_H) q -= 0.01; // 내려오면서 때릴 높이가 되는 순간
    const c = segAt(seg, q), tHit = b.t0 + b.dur * q;
    const over = RULES.NET_Y - flip(T, c).y; // 네트에서 T 쪽으로 넘어온 거리 (m)
    if (q <= 0 || over < 0 || over > R.DIRECT_DEPTH) return false;
    const mine = reachFront(T, c, b.t0, tHit);
    if (!mine) return false;
    const other = otherTeam(T);
    const rival = over <= R.JOUST_OVER ? reachFront(other, c, b.t0, tHit, [ri]) : null;
    if (!rival && rand() >= directWill(T, mine, over)) {
      log(T, `${who(T, mine.i)}: 바로 때리기에는 무리라서 받기로 함`);
      return false;
    }
    ball({ t0: b.t0, dur: b.dur, qEnd: q, from: b.from, to: seg.to, arc: b.arc });
    if (rival) joust(T, mine.i, other, rival.i, c, b.t0 + R.DIRECT_REACT, tHit);
    else directKill(T, mine.i, c, b.t0 + R.DIRECT_REACT, tHit);
    return true;
  }

  // 선수 판단: 넘어온 공을 받지 않고 바로 때릴 확률 (12/26 사용자 결정). r = reachFront 결과, over = 네트에서 떨어진 거리(m)
  const directWill = (T, r, over) => R.DIRECT_WILL - Math.max(0, over - R.DIRECT_EASY) * R.DIRECT_PER_M
    - (r.spare < R.DIRECT_RUSH ? R.DIRECT_RUSH_PEN : 0) + ATK_SKILL.tier(teams[T].players[r.i]) * R.DIRECT_STAT;

  const surprised = (team, late = R.SURPRISE) => Object.fromEntries(teams[team].players.map((_, k) => [k, late]));

  // 다이렉트 킬: T 팀 i 선수가 넘어온 공(c, 화면 좌표)을 바로 때림. 상대는 블록할 새가 없어요
  function directKill(T, i, c, tRun, tHit) {
    tl.attacks++;
    const cT = flip(T, c);
    const spot = { x: cT.x, y: cT.y };
    const a = ATTACK_RULES.plan(teams[T].players[i], flip(T, pos(T, i, tRun)),
      { land: spot, target: spot, err: (RULES.NET_Y - cT.y) * R.DIRECT_ERR_PER_M, fail: false }, rand, DIRECT_PLAY);
    tlLerp(tl, key(T, i), tRun + lateBy(T, i, tRun), tHit, flip(T, a.hit));
    act(T, i, 'attack');
    pose(T, i, SOFT_ATTACKS.includes(a.id) ? 'tip' : 'spike', tHit);
    strike(T, i, a, { play: DIRECT_PLAY, tHit, c, delays: surprised(otherTeam(T)), set: null, blk: { inBlock: [], support: ' (갑자기 넘어온 공이라 블록을 못 뜸)' } });
  }

  // 경합: A 팀 i(공격하는 쪽)와 D 팀 j(막는 쪽)가 네트 위의 공 c 를 동시에 밀어요
  //  이긴 쪽이 상대 코트로 밀어 떨어뜨려요. 진 쪽이 주워 올리면 새로 3번 만질 수 있고 랠리가 이어져요 (규칙 9.1.2.2).
  //  다툰 선수는 아직 공중에 있어서 바로 못 줍고, 다른 선수가 주워요.
  //  공이 밖으로 나가면 나간 쪽의 반대편 팀 잘못이라, 진 쪽이 점수를 얻어요
  function joust(A, i, D, j, c, tRun, tHit, set = null) {
    tl.attacks++;
    const x = Math.max(0.3, Math.min(RULES.COURT_W - 0.3, c.x));
    const stand = (team) => ({ x, y: RULES.NET_Y + (team === 'our' ? R.NET_GAP : -R.NET_GAP) });
    for (const [team, k, kind] of [[A, i, 'attack'], [D, j, 'block']]) {
      tlLerp(tl, key(team, k), tRun, tHit, stand(team));
      pose(team, k, 'block', tHit);
      act(team, k, kind);
    }
    const force = (p) => p.height * R.JOUST_HEIGHT + p.jump * R.JOUST_JUMP + tierOf(p.block) * R.JOUST_BLOCK;
    const PA = teams[A].players[i], PD = teams[D].players[j];
    const chance = Math.max(R.JOUST_MIN, Math.min(1 - R.JOUST_MIN, 1 / (1 + Math.exp(force(PD) - force(PA)))));
    const aWins = rand() < chance;
    const [W, wi, L, li] = aWins ? [A, i, D, j] : [D, j, A, i];
    const atk = ev({ k: 'atk', team: A, i, back: false, ty: 'open', res: null, set, nm: '경합' });
    ev({ k: 'blkA', team: D, i: j });
    if (aWins) pendAtk = atk;
    else pendWin = { team: D, i: j, atk };
    mark({ type: 'text', t0: tHit - 0.1, t1: tHit + 1.0, x, y: RULES.NET_Y, box: true, text: '네트 위 경합!', color: '#ffd23f' });
    say(tHit, W, wi, '네트 위 경합!', '이김', 'good');
    log(W, `네트 위 경합! ${who(A, i)} 대 ${who(D, j)} (${who(A, i)} 쪽이 이길 확률 ${Math.round(chance * 100)}%) → ${who(W, wi)} 승리`);
    if (rand() < R.JOUST_KILL) {
      const drop = flip(L, { x: Math.max(0.2, Math.min(RULES.COURT_W - 0.2, flip(L, c).x + (rand() - 0.5) * 0.8)), y: RULES.NET_Y - (0.3 + rand() * 0.7) });
      const tD = tHit + 0.4;
      ball({ t0: tHit, dur: 0.4, qEnd: 1, from: { x: c.x, y: c.y, h: c.h }, to: { ...drop, h: 0 }, arc: 0.1, via: key(W, wi) });
      mark({ type: 'x', t0: tD, t1: tD + 99, x: drop.x, y: drop.y, color: '#ffffff' });
      log(L, `${who(L, li)} 앞에 바로 떨어져서 못 주움`);
      end(W, '네트 위 경합에서 이김', tD);
      return;
    }
    const land = flip(L, { x: flip(L, c).x + (rand() - 0.5) * 3, y: RULES.NET_Y - (0.6 + rand() * 2.4) });
    incoming(L, { t0: tHit, from: { x: c.x, y: c.y, h: c.h }, land, dur: R.JOUST_DROP[0] + rand() * (R.JOUST_DROP[1] - R.JOUST_DROP[0]), arc: 0.2, power: R.JOUST_POWER, kind: 'joust',
      skip: [li], delays: surprised(L), via: key(W, wi) });
  }

  // 공을 받은 팀(A): 세터 토스 → 공격 / 상대(D): 블록
  //  ri = 받은 선수, cp = 받은 곳(화면 좌표, 높이 h), t = 받은 시각, grade = 받은 등급
  //  ri = 공을 받은 선수. 몸을 던졌거나 넘어진 선수는 일어난 다음에야 토스·공격하러 가요
  function attackPhase(A, ri, cp, t, grade) {
    const D = otherTeam(A);
    const P = teams[A].players;
    if (++tl.attacks > R.MAX_ATTACKS) { log(A, '랠리가 너무 길어서 여기서 멈춰요'); end(null, '랠리 중단', t); return; }
    const pd = passDest(grade, rand);
    const passT = 0.6 + pd.arc * 0.3;
    const destR = flip(A, pd.d);
    ball({ t0: t, dur: passT, qEnd: 1, from: cp, to: { ...destR, h: TOSS_RULES.CONTACT_H }, arc: pd.arc });

    // 토스할 선수 고르기 (게임 처음 리시브와 같은 규칙)
    // 토스하는 세터: 시스템이 정한 세터 (6-2 는 뒷줄 세터, 4-2 는 앞줄 세터). 없으면 명단의 첫 세터
    const si = teams[A].setter != null ? teams[A].setter : P.findIndex((r) => r.setter);
    const planFor = (i) => {
      const pl = TOSS_RULES.plan(P[i], flip(A, pos(A, i, t)), pd.d, passT, lateBy(A, i, t)); // 닿는지만 (토스 방향은 공격 유형을 정한 뒤)
      pl.index = i;
      return pl;
    };
    let set = null, chase = null, note = null;
    const first = si >= 0 && si !== ri ? planFor(si) : null;
    if (first && first.reached) set = first;
    else {
      const why = si === ri ? '세터가 받아서' : '세터가 공에 못 닿아서';
      const others = P.map((r, i) => ({ i, dd: dist(pos(A, i, t), destR) }))
        .filter((o) => o.i !== ri && o.i !== si).sort((a, b) => (isLibero(P[b.i]) - isLibero(P[a.i])) || a.dd - b.dd); // 리베로 먼저, 그다음 가까운 선수 (12/26 사용자 결정)
      for (const o of others) {
        const pl = planFor(o.i);
        if (pl.reached) { set = pl; break; }
      }
      if (set) { chase = first; note = `${why} ${who(A, set.index)} 선수가 대신 토스`; }
      else { set = first || planFor(others[0].i); note = `${why} 다른 선수가 가 봤지만 아무도 못 닿음`; }
    }
    // 토스하러 움직이는 모습
    for (const pl of [set, chase]) {
      if (!pl) continue;
      const k = key(A, pl.index);
      tlCut(tl, k, t);
      tl.tracks[k].push({ t: t + pl.go, ...flip(A, pl.start) });
      tl.tracks[k].push({ t: t + Math.max(pl.go + 0.01, pl.moveEnd), ...flip(A, pl.end) });
    }
    const tSet = t + passT;
    if (note) log(A, note);
    // 토스를 못 올림: 공이 그 자리에 떨어지고 상대 득점 (text = 머리 위 글자, word = 중계 멘트)
    const tossFail = (text, word) => {
      mark({ type: 'text', t0: tSet - 0.2, t1: tSet + 99, follow: key(A, set.index), dy: -1.35, text, color: '#ff7a7a' });
      say(tSet, A, set.index, '토스', word, 'bad');
      const tD = segEnd(ball(missed()));
      ev({ k: 'set', team: A, i: set.index, err: true });
      end(D, `${TEAM_NAME[A]} 토스 연결 실패`, tD);
    };
    if (!set.reached) {
      pose(A, set.index, 'dive', tSet, { side: destR.x - pos(A, set.index, tSet).x, miss: true, to: { x: destR.x, y: destR.y } });
      tossFail('못 닿음', '못 닿음');
      return;
    }
    // 공격 유형 고르기 (js/core/attacks.js PLAYS)
    //  감독 지시가 있으면 1순위·2순위대로 (PLAY_RULES.byPlan), 없으면 세터가 할 수 있는 것 중에서 고름 (선수 자율)
    const ctx = { players: P, roles: teams[A].roles || null, front: teams[A].front, tosser: set.index, late: (i) => lateBy(A, i, t), pos: (i) => flip(A, pos(A, i, t)) };
    const bySetter = set.index === si;
    const avail = PLAY_RULES.available(ctx, grade, bySetter, passT + 0.2);
    // 감독 지시 1순위·2순위. onFail 이 'free' 면 첫 공격에만 쓰고, 득점 못 해서 랠리가 이어지면 선수 자율
    const orders = teams[A].plan, plan = orders && !(orders.onFail === 'free' && tries[A] > 0) ? orders : null;
    tries[A]++;
    // 2단 연결: 리시브·디그가 나쁘거나 세터가 토스를 못 하면, 높고 느리게 올려요
    let high = grade === '-' || !bySetter;
    if (!plan && bySetter && canDump(A, si, set, grade) && rand() < TOSS_RULES.dumpTry(P[si])) {
      toApproach(A, t, [si]); // 공격수들은 진짜 토스가 오는 줄 알고 뛰어요
      dump(A, si, { ...destR, h: TOSS_RULES.CONTACT_H }, tSet);
      return;
    }
    let choice = null, how = '선수 자율', by = false; // by = 감독 지시대로 한 공격 (상대가 읽어요)
    if (plan) ({ choice, how, by = false } = PLAY_RULES.byPlan(avail, plan, rand));
    else if (teams[A].aim) { // 랠리 전에 먼저 노리기로 한 공격 (js/core/manager.js mgrBrief)
      const want = avail.find((o) => o.id === teams[A].aim);
      if (want && rand() < R.AIM_FOLLOW) { choice = want; how = '먼저 노린 공격'; }
    }
    if (!choice && avail.length) choice = PLAY_RULES.pick(avail, rand);
    if (!choice) { choice = PLAY_RULES.emergency(ctx); if (choice) how = '급하게 높은 공'; }
    const play = choice ? PLAYS[choice.id] : null;
    if (choice) (tl.plays ||= []).push({ team: A, id: choice.id, by }); // 상대가 세는 우리 공격 (js/core/lineup.js atkSeen)
    const wing = play ? null : TOSS_RULES.SPOTS[rand() < 0.5 ? 'left' : 'right']; // 때릴 사람이 없으면 양쪽 중 아무 데나
    const aimed = TOSS_RULES.aim(set, P[set.index], play
      ? { key: choice.id, spot: play.spot, label: play.name, flight: play.flight, pen: play.tossPen }
      : { key: 'wing', spot: wing, label: wing.label, flight: PLAYS.openL.flight }, { high, front: teams[A].front.includes(set.index) }, rand);
    if (!aimed.reached) {
      tossFail('토스 못 함', '못 함');
      return;
    }
    const st = aimed;
    high = st.high; // 언더핸드로 올리면 늘 높은 공
    const tHit = tSet + st.flight;
    // 공격수: 공격 유형이 정한 선수. 공을 받자마자 도움닫기 자리로 가요
    let ai;
    if (choice) {
      ai = choice.i;
      run(A, ai, t, flip(A, play.approach), PLAY_RULES.APPROACH_SPEED);
    } else {
      //  (앞줄에 때릴 사람이 없으면) 토스가 가는 곳에 가장 가까운 선수. 리베로는 공격 못 해요 (js/core/squad.js)
      ai = P.map((r, i) => ({ i, d: dist(flip(A, pos(A, i, tSet)), st.target) }))
        .filter((o) => o.i !== st.index && !isLibero(P[o.i])).sort((a, b) => a.d - b.d)[0].i;
    }
    TOSS_RULES.setHeight(st, P[st.index], P[ai], rand); // 공이 공격수 타점보다 얼마나 높은지
    act(A, st.index, 'toss');
    say(tSet, A, st.index, high ? '2단 연결' : '토스', st.fail ? '빗나감' : st.label, st.fail ? 'bad' : 'ok');
    pose(A, st.index, st.toss === 'under' ? 'receive' : st.jump ? 'setJump' : 'set', tSet);
    const setEv = ev({ k: 'set', team: A, i: st.index, ok: false, how: play ? how : '', er: st.err, hi: high || undefined });
    const sk = key(A, st.index);
    bubble('think', sk, tSet - 0.6, tSet + 0.5, `${play ? play.name : '넘기기'}!`);
    if (by) bubble('say', `coach:${A}`, tSet - 0.9, tSet + 0.5, `${play.name}!`);
    mark({ type: 'face', key: sk, t0: t + st.go, t1: tSet + 0.3, dir: flipDir(A, st.facing) });
    mark({ type: 'text', t0: tSet - 0.25, t1: tSet + st.flight, follow: sk, dy: -1.35, box: true,
      text: `${high ? '2단 연결' : TOSS_QUAD[st.quad].label} · ${TOSSES[st.toss].name}${st.hard ? ' (어려움)' : ''}`, color: st.hard ? '#ff9f5a' : '#ffd23f' });
    {
      const sp = flip(A, st.target);
      mark({ type: 'spot', layer: 'toss', t0: tSet, t1: tSet + st.flight + 0.6, x: sp.x, y: sp.y, label: st.label, on: true });
    }
    // 토스가 네트 위나 상대 코트로 넘어갔는지 (네트에서 상대 쪽으로 몇 m, 음수면 자기 쪽)
    const over = st.land.y - RULES.NET_Y;
    const landR = { ...flip(A, st.land), h: TOSS_RULES.SET_H + Math.max(-0.5, Math.min(0.8, st.dz)) };
    // 빠른 토스는 낮게 (속공 0.45초 → 높이 약 0.9m, 오픈 1.3초 → 2.2m). 2단 연결은 그 시간만큼 떠 있도록 중력으로 (1.9초 → 약 4.4m)
    ball({ t0: tSet, dur: st.flight, qEnd: 1, from: { ...destR, h: TOSS_RULES.CONTACT_H }, to: landR, arc: high ? (R.GRAVITY * st.flight ** 2) / 8 : Math.max(0.6, Math.min(2.2, st.flight * 1.7)) });
    const tg = TOSS_RULES.grade(st.err);
    const tgtR = flip(A, st.target);
    mark({ type: 'line', layer: 'toss', t0: tSet + st.flight, t1: tSet + st.flight + 1.2, x1: tgtR.x, y1: tgtR.y, x2: landR.x, y2: landR.y, color: tg.color });
    mark({ type: 'x', t0: tSet + st.flight, t1: tSet + st.flight + 1.2, x: landR.x, y: landR.y, color: st.fail ? '#ff5d5d' : tg.color, k: 0.2 });
    log(A, `${who(A, st.index)} ${high ? '2단 연결' : '토스'}: ${TOSS_QUAD[st.quad].label}에서 ${TOSSES[st.toss].name}${st.hard ? '(어려운 토스)' : ''} → ${st.label}` +
      (st.liberoBump ? ' (리베로라 3m 라인 앞에서는 언더핸드로)' : '') +
      (play ? ` (${how})` : '') +
      (st.fail ? ' · 토스 실패!' : ` · 정확도 ${Math.round(st.acc)} · 오차 ${st.err.toFixed(1)}m (${tg.label}) · 높이 ${TOSS_RULES.HEIGHT_LABEL[st.tall]}`) +
      (st.far > 0.05 ? ` · 안정적인 거리보다 ${st.far.toFixed(1)}m 멀리` : '') + ['', '', ' · 리듬이 안 맞음'][st.sync]);

    // 나머지 공격수들도 공을 받자마자 자기 공격 자리(도움닫기 자리)로 가요 (12/18 사용자 지적)
    //  예: 리시브 대형에서 왼쪽에 서 있던 아포짓은 오른쪽(라이트 오픈 자리)으로 가요.
    //  토스가 안 와도 공격할 준비를 해야 상대 블로커가 누가 때릴지 몰라요.
    toApproach(A, t, [st.index, set.index, chase && chase.index, ai]);
    const faker = play && play.fake && play.role !== 'MB' ? PLAY_RULES.attacker('time', ctx) : null;
    const lures = decoys(A, t, tSet, st.flight, ctx, high && !['#', '+'].includes(grade) ? '-' : grade, bySetter && !high, passT + 0.2, ai, faker);
    if (play) mark({ type: 'text', t0: tSet - 0.1, t1: tHit, follow: key(A, ai), dy: 1.0, box: true, text: play.name + (st.fail || st.tall === 'ok' ? '' : ` · 공이 ${TOSS_RULES.HEIGHT_LABEL[st.tall]}`), color: '#7fd3ff' });
    // 2단 연결로 올라온 공은 공격수가 토스를 보고 고름: 강하게 / 팁·연타 / 안전하게 넘기기 (js/core/attacks.js highChoice)
    const pick = high && play && !st.fail && st.tall !== 'over' ? ATTACK_RULES.highChoice(P[ai], st.err, rand) : null;
    //  여기서는 어디서 얼마나 높이 만나는지까지만 정하고, 어디로 때릴지는 블로커와 수비수가 움직인 다음에 골라요 (js/core/hitting.js)
    let a = HITTING.contact(P[ai], flip(A, pos(A, ai, tSet)), st, rand, play);
    const safe = pick === 'safe' && !a.none;
    if (safe) a.none = true;
    // 후위 규칙: 뒷줄 선수는 3m 라인 앞(네트 앞)에서 네트보다 높은 공을 공격할 수 없어요 → 넘기기만
    const backFoul = !a.none && !teams[A].front.includes(ai) && a.hit.y > PLAY_RULES.BACK_LINE + 0.5;
    // 리베로 규칙: 리베로가 3m 라인 앞에서 손으로 올린 공은 네트 위에서 공격 못 해요 (보통은 tosses.js 에서 언더핸드로만 올려서 안 생겨요)
    const liberoFoul = !a.none && !backFoul && TOSS_RULES.liberoFront(P[st.index], st.ball) && st.toss !== 'under';
    if (backFoul || liberoFoul) a.none = true;
    const ak = key(A, ai);
    const hitR = flip(A, a.hit);
    if (over > 0 && tossOver(A, D, ai, a, st.index, landR, over, tSet, tHit, setEv)) return;
    if (st.tall === 'over' && !st.fail) { tossTooHigh(A, ai, st.index, tSet, tHit, hitR, setEv); return; }
    tlLerp(tl, ak, Math.min(tSet + lateBy(A, ai, tSet), tHit), tHit, hitR);

    // 블록: 앞줄 3명 중 토스 쪽 선수 + 가운데 선수가 공격수 앞으로 (반대쪽 선수는 그대로)
    //  예측(read): js/core/rally.js GUESS.read. tGo = 수비하는 팀이 움직이기 시작하는 때
    const called = teams[D].guess, read = R.GUESS.read(called, choice && choice.id, attackZone(st.target.x), st.flight);
    const calledAt = teams[D].guessCourse; // 코스까지 예측했으면 그 코스
    const tGo = tSet - read.k * (read.k > 0 ? R.GUESS.LEAD : R.GUESS.LATE * (calledAt ? R.GUESS.COURSE_MISS : 1));
    if (called) log(D, `상대 공격 예측: ${LIKE_NAME[playLike(called)]} → ${read.k > 0 ? '맞음! 먼저 움직임' : `틀림 (${st.label}), ${read.k < 0 ? '늦게 움직임' : '방향은 맞지만 예측보다 느린 공'}`}${read.k && st.flight >= R.GUESS.SLOW ? ' · 높은 공이라 차이는 작음' : ''}`);
    if (called) bubble('say', `coach:${D}`, tSet - 0.9, tSet + 0.3, `${LIKE_NAME[playLike(called)]}${calledAt ? ' ' + (BLOCK_COURSE_NAME[calledAt] || BLOCK_MID_NAME[calledAt]) : ''} 막아!`);
    const blk = moveBlockers(D, A, ai, a, { hitR, tSet, tHit, play, grade, high, read, tGo, lures, tosser: P[st.index], midLate: st.jump && !(read.k > 0) ? TOSS_RULES.JUMP.LATE : 0 });
    blk.called = called;
    // 수비 대형: 블록에 안 뜨는 선수들이 공격이 오는 쪽을 보고 수비 자리로 (js/core/formation.js DEF_TABLE)
    if (blk.useTable) {
      const hx = flip(D, hitR).x;
      teams[D].players.forEach((r, i) => {
        if (blk.moved.includes(i)) return;
        const sp = defSpotFor(teams[D].defSys, teams[D].roles, teams[D].front, i, hx);
        if (sp) run(D, i, tGo, flip(D, sp), DEF_RULES.speed(r));
      });
    }

    // 어디로 때릴지 (센스 대결: 공격 센스 대 그 코스를 막는 블로커의 블록 센스, 그리고 뒷수비의 수비 센스)
    if (!a.none) {
      const list = blk.list, back = P && teams[D].players.map((_, k) => k).filter((k) => !blk.moved.includes(k));
      const avg = (ids, k) => (ids.length ? ids.reduce((v, q) => v + tierOf(teams[D].players[q][k]), 0) / ids.length : 0);
      const defAt = (t) => back.map((k) => ({ ...flip(A, pos(D, k, t)), speed: RULES.moveSpeed(teams[D].players[k]) }));
      const soft = (pick && SOFT_ATTACKS.includes(pick)) || st.tall === 'soft';
      const world = { block: list.map((b) => ({ x: b.x, tip: b.tip })), def: defAt(tHit) };
      const order = (teams[A].orders && teams[A].orders.atk || {})[P[ai].num] || null, senseD = avg(back, 'predict');
      const how = HITTING.choose(P[ai], a.g, a.hit, world, { mode: soft ? 'soft' : pick ? 'hard' : null, order, senseB: avg(list.map((b) => b.i), 'blkSense'), senseD }, rand);
      if (!how) a.none = true;
      else {
        if (!(typeof replay !== 'undefined' && replay.off)) { // 화면용: 칠 수 있는 범위와 득점 가능성 (리그 계산기에서는 안 만들어요)
          const at = (f) => { const t = tSet + (tHit - tSet) * f; return { block: list.map((b) => ({ x: flip(A, pos(D, b.i, t)).x + (b.x - b.at) * f, tip: b.tip })), def: defAt(t) }; };
          mark({ type: 'reach', layer: 'reach', t0: tSet + 0.05, hit: tHit, t1: tHit + 0.9, team: A, cells: HITTING.range(P[ai], a, at) });
        }
        a = HITTING.swing(P[ai], a, how, st, rand, play);
        // 수비 센스가 공격 센스보다 높은 수비수는 코스를 미리 읽고 먼저 움직여요
        const reads = back.filter((k) => rand() < R.DEF_READ + (tierOf(teams[D].players[k].predict) - tierOf(P[ai].atkSense)) * R.DEF_READ_PER);
        // 못 읽은 수비수는 강타를 기다리다가 팁·연타에 늦게 나와요
        blk.reads = Object.fromEntries(back.map((k) => [k, reads.includes(k) ? -R.DEF_READ_T : SOFT_ATTACKS.includes(a.id) ? R.SOFT_LATE : 0]));
        // 코스까지 예측했으면 뒷수비가 모두 그 코스를 믿고 움직여요 (팁·연타는 코스가 아니라서 그대로)
        if (calledAt && read.k > 0 && !SOFT_ATTACKS.includes(a.id)) {
          const real = a.g.wing ? { straight: 'line', cross: 'cross', shortCross: 'short' }[HITTING.courseOf(a.g, a.pick.s.a)] : midSide(a.pick.s.a), hit = real === calledAt;
          back.forEach((k) => { blk.reads[k] = hit ? -R.GUESS.COURSE_READ : R.GUESS.COURSE_LATE; });
          log(D, `공격 코스 예측: ${BLOCK_COURSE_NAME[calledAt] || BLOCK_MID_NAME[calledAt]} → ${hit ? '맞음! 수비가 먼저 움직임' : `틀림 (${BLOCK_COURSE_NAME[real] || BLOCK_MID_NAME[real]}), 수비가 늦음`}`);
        }
        bubble('think', ak, Math.max(tSet + 0.05, tHit - 0.7), tHit + 0.35, `${ATTACKS[a.id].name}!`, sk);
        // 강타인 줄 알고 기다리다 속은 수비수: 공이 떨어질 곳에서 가장 가까운 한 명만
        const fooled = SOFT_ATTACKS.includes(a.id) ? back.slice().sort((p, q) => dist(flip(A, pos(D, p, tHit)), a.land) - dist(flip(A, pos(D, q, tHit)), a.land))[0] : null;
        if (fooled != null && !reads.includes(fooled)) bubble('alert', key(D, fooled), tHit, tHit + 0.9);
      }
    }

    if (a.none) {
      act(A, ai, 'attack');
      ev({ k: 'free', team: A, i: ai, safe });
      pose(A, ai, 'set', tHit);
      mark({ type: 'text', t0: tHit - 0.1, t1: tHit + 1.0, follow: ak, dy: -1.35, text: safe ? '안전하게 넘기기' : '공격 못 함 → 넘기기', color: safe ? '#ffd23f' : '#ff7a7a' });
      say(tHit, A, ai, safe ? '안전하게 넘김' : '공격 못 하고 넘김', '', safe ? 'ok' : 'bad');
      log(A, safe ? `${who(A, ai)}: 2단 연결이 나빠서 무리하지 않고 안전하게 넘김` : backFoul ? `${who(A, ai)}: 뒷줄 선수라 네트 앞에서 공격 못 하고 넘기기만` :
        liberoFoul ? `${who(A, ai)}: 리베로가 3m 라인 앞에서 손으로 올린 공이라 공격 못 하고 넘기기만` : `${who(A, ai)}: 토스가 너무 벗어나서 공격 못 하고 넘기기만`);
      const lf = { x: 1.5 + rand() * 6, y: 11 + rand() * 5 };
      const from = { ...hitR, h: 2.6 }, land = flip(A, lf);
      incoming(D, { t0: tHit, from, land, ...loftBall(from, land, R.FREE_APEX, rand), power: R.FREE_POWER, kind: 'free' });
      return;
    }

    // 네트에 바짝 붙은 토스에 상대 블로커가 떠 있으면 두 선수가 같이 밀어요 (경합)
    if (over > -R.JOUST_NEAR && inAntenna(landR) && teams[A].front.includes(ai) && blk.inBlock.length) {
      joust(A, ai, D, nearestBlocker(D, blk.inBlock, hitR, tHit), landR, tSet, tHit, setEv);
      return;
    }
    // clean = 노린 곳(목표 원 안)으로 정확히 때림, tossErr = 토스 오차(m): 연출용이라 결과에는 영향이 없어요 (js/view/drama.js)
    pose(A, ai, SOFT_ATTACKS.includes(a.id) ? 'tip' : 'spike', tHit, { clean: a.result === 'good', tossErr: st.err });
    act(A, ai, 'attack');
    strike(A, ai, a, { play, tHit, set: setEv, blk, delays: blk.reads });
  }

  // 2단 공격을 노릴 수 있는지: 앞줄 세터가, 좋은 공을, 네트 가까이에서, 여유 있게 잡았을 때
  function canDump(A, si, set, grade) {
    const Q = TOSS_RULES.DUMP;
    return teams[A].front.includes(si) && Q.GRADES.includes(grade) && set.relaxed && set.quad === 'front'
      && RULES.NET_Y - set.ball.y <= Q.NET;
  }
  // 2단 공격: 앞줄 세터 i 가 토스하는 척하면서 공 c(화면 좌표)를 바로 넘김
  //  상대가 속으면 블록이 없고 수비도 늦게 움직여요. 안 속으면 가까운 블로커가 미리 와서 기다려요
  function dump(A, i, c, tSet) {
    const D = otherTeam(A);
    const p = teams[A].players[i];
    const fool = TOSS_RULES.dumpFool(p), fooled = rand() < fool;
    const cT = flip(A, c);
    // 속은 블로커(공에 가장 가까운 앞줄)는 공격수를 따라 떠서 못 받아요
    const b = nearestBlocker(D, teams[D].front, c, tSet), skip = fooled ? [b] : [];
    // 수비가 가장 먼 빈 곳
    const free = teams[D].players.map((_, k) => k).filter((k) => !skip.includes(k)).map((k) => flip(A, pos(D, k, tSet)));
    const gap = ([, x, y]) => Math.min(...free.map((q) => dist(q, { x, y })));
    const [only, x, y] = TOSS_RULES.DUMP.SPOTS.reduce((m, o) => (gap(o) > gap(m) ? o : m));
    const a = ATTACK_RULES.plan(p, flip(A, pos(A, i, tSet)), { land: { x: cT.x, y: cT.y }, target: { x: cT.x, y: cT.y }, err: 0, fail: false }, rand, { ...DUMP_PLAY, only, aim: { x, y } });
    bubble('think', key(A, i), tSet - 0.6, tSet + 0.3, '2단 공격!');
    act(A, i, 'attack');
    pose(A, i, 'setJump', tSet); // 끝까지 토스처럼 보여요
    log(A, `${who(A, i)} 토스하는 척하면서 2단 공격 (상대가 속을 확률 ${Math.round(fool * 100)}%) → ${fooled ? '속음' : '안 속음'}`);
    let inBlock = [];
    if (fooled) skip.forEach((k) => {
      pose(D, k, 'block', tSet + 0.25);
      bubble('alert', key(D, k), tSet, tSet + 0.8);
    });
    else {
      tlMove(tl, key(D, b), tSet - 0.45, { x: c.x, y: RULES.NET_Y + (D === 'our' ? R.NET_GAP : -R.NET_GAP) }, FORMATION_RULES.runSpeed(teams[D].players[b]));
      inBlock = [b].filter((k) => Math.abs(pos(D, k, tSet).x - c.x) <= R.BLOCK_REACH);
    }
    strike(A, i, a, { play: DUMP_PLAY, tHit: tSet, c, set: null, delays: fooled ? surprised(D, TOSS_RULES.DUMP.LATE) : {}, skip, word: fooled ? '상대를 속였어요' : '상대가 읽었어요',
      blockAdd: TOSS_RULES.DUMP.BLOCK_ADD, blk: { inBlock, support: fooled ? ' (토스인 줄 알고 못 뜸)' : ' (미리 읽음)' } });
  }

  // 토스가 공격수 타점보다 너무 높아서 못 때리고 그대로 날아감 (12/30 사용자 결정)
  //  떨어지기 전에 갈 수 있는 동료(토스한 선수 빼고, 가장 여유 있는 선수)가 있으면 세 번째 터치로 넘기고, 없으면 상대 득점
  function tossTooHigh(A, ai, si, tSet, tHit, hitR, setEv) {
    const D = otherTeam(A);
    tlLerp(tl, key(A, ai), Math.min(tSet + lateBy(A, ai, tSet), tHit), tHit, hitR);
    pose(A, ai, 'tip', tHit, { miss: true });
    mark({ type: 'text', t0: tHit - 0.1, t1: tHit + 1.0, follow: key(A, ai), dy: -1.35, text: '공이 너무 높음', color: '#ff7a7a' });
    say(tHit, A, ai, '토스가 너무 높아서', '못 때림', 'bad');
    const f = missed(), tD = f.t0 + f.dur, P = teams[A].players;
    let best = null;
    P.forEach((p, i) => {
      if (i === si || i === ai) return;
      const spare = tD - tHit - lateBy(A, i, tHit) - Math.max(0, dist(pos(A, i, tHit), f.to) - R.SAVE_REACH) / FORMATION_RULES.runSpeed(p);
      if (spare >= 0 && (!best || spare > best.spare)) best = { i, spare };
    });
    log(A, `${who(A, ai)}: 공이 타점보다 너무 높아서 못 때림${best ? ` → ${who(A, best.i)} 선수가 넘김` : ''}`);
    if (!best) {
      ball(f);
      setEv.err = true;
      end(D, `${TEAM_NAME[A]} 토스가 너무 높아서 못 때림`, tD);
      return;
    }
    const q = 1 - 0.12 / f.dur, c = segAt(f, q), tC = f.t0 + f.dur * q;
    ball({ ...f, qEnd: q });
    run(A, best.i, tHit, { x: c.x, y: c.y }, FORMATION_RULES.runSpeed(P[best.i]));
    act(A, best.i, 'dig');
    ev({ k: 'free', team: A, i: best.i });
    pose(A, best.i, 'receive', tC);
    say(tC, A, best.i, '겨우 살려서 넘김');
    const land = flip(A, { x: 1.5 + rand() * 6, y: 11 + rand() * 5 });
    incoming(D, { t0: tC, from: c, land, ...loftBall(c, land, R.FREE_APEX, rand), power: R.FREE_POWER, kind: 'free' });
  }

  // 공이 양쪽 안테나 사이(코트 너비 안)에 있는지
  const inAntenna = (c) => c.x >= 0 && c.x <= RULES.COURT_W;

  // 토스가 네트를 넘어갔을 때 (over = 상대 쪽으로 몇 m, c = 토스가 온 곳, si = 토스한 선수). 처리했으면 true
  //  두 팀 다 닿으면 경합 / 공격수만 닿으면 밀어 넣기 / 상대만 닿으면 상대의 다이렉트 킬 / 아무도 없으면 상대가 받아요
  function tossOver(A, D, ai, a, si, c, over, tSet, tHit, setEv) {
    if (!inAntenna(c)) { // 안테나 밖으로 네트를 넘어간 공은 토스한 팀 잘못
      log(A, '토스가 안테나 밖으로 네트를 넘어감');
      say(tHit - 0.1, A, si, '토스', '안테나 밖', 'bad');
      const tD = segEnd(ball(missed()));
      setEv.err = true;
      end(D, `${TEAM_NAME[A]} 토스가 안테나 밖으로 넘어감`, tD);
      return true;
    }
    const mine = !a.none && over <= R.JOUST_OVER && teams[A].front.includes(ai);
    const rival = reachFront(D, c, tSet, tHit);
    log(A, `토스가 네트를 ${over.toFixed(1)}m 넘어감`);
    if (mine && rival) { joust(A, ai, D, rival.i, c, tSet, tHit, setEv); return true; }
    if (mine) {
      const push = ATTACK_RULES.plan(teams[A].players[ai], a.from, { land: a.hit, target: a.hit, err: over, fail: false }, rand, PUSH_PLAY);
      act(A, ai, 'attack');
      pose(A, ai, 'tip', tHit);
      strike(A, ai, push, { play: PUSH_PLAY, tHit, c, set: setEv, blk: { inBlock: [], support: ' (아무도 못 옴)' } });
      return true;
    }
    say(tHit - 0.1, A, si, '토스', '네트를 넘어감', 'bad');
    if (rival && rand() < directWill(D, rival, over)) { directKill(D, rival.i, c, tSet + R.DIRECT_REACT, tHit); return true; }
    // 아무도 안 건드렸으니 토스가 그리던 포물선 그대로 떨어져요. 받는 팀은 토스한 순간부터 공을 보고 움직여요
    const f = missed();
    incoming(D, { t0: f.t0, from: f.from, land: { x: f.to.x, y: f.to.y }, dur: f.dur, arc: f.arc, descent: (f.from.h + 4 * f.arc) / Math.max(0.5, dist(f.from, f.to)),
      power: R.FREE_POWER, kind: 'over', tOver: tHit });
    return true;
  }

  // 공격 지점 hitR 에 가장 가까운 블로커 (임시: 공에 맞은 블로커로 봐요)
  const nearestBlocker = (D, list, hitR, t) => list.slice().sort((i, j) => Math.abs(pos(D, i, t).x - hitR.x) - Math.abs(pos(D, j, t).x - hitR.x))[0];

  // A 팀 ai 선수가 공을 때린 순간부터: 네트에 걸림 / 블록 / 상대 수비
  //  a = 공격 계획 (js/core/attacks.js plan), o = { play 공격 유형, tHit, set 토스 기록, blk { inBlock, support, guess 예측(양수 맞음, 음수 틀림) },
  //    c 공을 때린 곳 { x, y, h } (없으면 공격수 자리에서 HIT_H 높이), delays 수비가 늦게 움직이는 시간, skip 못 받는 선수들,
  //    word 중계 멘트 뒷말, blockAdd 블록에 맞을 확률에 더하는 값 (블로커가 미리 읽고 기다릴 때) }
  function strike(A, ai, a, { play, tHit, set, blk, c, delays = {}, skip, word, blockAdd = 0 }) {
    const D = otherTeam(A);
    const P = teams[A].players;
    const ak = key(A, ai);
    const hitR = c || { ...flip(A, a.hit), h: ATTACK_RULES.HIT_H };
    const kind = SOFT_ATTACKS.includes(a.id) ? a.id : 'spike';
    // 공격 종류 (KOVO 기록): 공격 유형의 종류, 뒷줄 선수가 때리면 "후위"
    pendAtk = ev({ k: 'atk', team: A, i: ai, back: !teams[A].front.includes(ai), ty: play ? play.type : 'open', res: null, set,
      nm: play ? play.name : '', sh: a.id, from: a.hit, to: a.land, bn: blk.inBlock.length, pr: blk.called || undefined, pk: blk.guess || undefined }); // 둘째 줄은 플레이 기록용 (js/core/playlog.js)
    if (a.g) seenBy(D, P[ai], a);
    const atkName = (play ? play.name + ' · ' : '') + ATTACKS[a.id].name;
    const tgtA = flip(A, a.target);
    if ([DIRECT_PLAY, PUSH_PLAY, DUMP_PLAY].includes(play)) say(tHit, A, ai, `${play.name}!`, word || (play === DIRECT_PLAY ? ATTACKS[a.id].name : ''), 'good');
    else say(tHit, A, ai, `${ATTACKS[a.id].name} 공격!`);
    mark({ type: 'text', t0: tHit - 0.1, t1: tHit + 0.9, follow: ak, dy: -1.35, box: true, text: `${atkName} 공격!`, color: '#ff6b4a' });
    mark({ type: 'circle', layer: 'atk', t0: tHit, t1: tHit + a.flight + 0.5, x: tgtA.x, y: tgtA.y, r: a.radius, color: '#ff6b4a' });
    mark({ type: 'line', layer: 'atk', dash: true, t0: tHit, t1: tHit + a.flight + 0.5, x1: hitR.x, y1: hitR.y, x2: tgtA.x, y2: tgtA.y, color: '#ff6b4a' });
    const resWord = { good: '목표 원 안', wide: '목표 원 밖', out: '아웃 코스', net: `네트에 걸림 (확률 ${(a.netChance * 100).toFixed(1)}%)` }[a.result];
    log(A, `${who(A, ai)}(공격 기술 ${Math.round(ATK_SKILL.level(P[ai]))}) ${atkName} · 정확할 확률 ${Math.round(a.chance * 100)}% → ${resWord}`);
    if (a.g) log(A, hitNote(P[ai], a));
    if (a.net) {
      // 공격이 네트에 걸려서 자기 코트로 떨어짐. 공격은 세 번째 터치라 더 칠 수 없어요 → 공격 범실
      const nT = { x: a.hit.x + (a.target.x - a.hit.x) * 0.1, y: RULES.NET_Y };
      const netP = { ...flip(A, nT), h: 2.1 };
      const drop = flip(A, { x: nT.x + (rand() - 0.5) * 0.6, y: RULES.NET_Y - (0.2 + rand() * 0.6) });
      ball({ t0: tHit, dur: 0.15, qEnd: 1, from: hitR, to: netP, arc: 0 });
      ball({ t0: tHit + 0.15, dur: 0.5, qEnd: 1, from: netP, to: { ...drop, h: 0 }, arc: 0.1 });
      mark({ type: 'text', t0: tHit + 0.15, t1: tHit + 99, x: netP.x, y: netP.y + (A === 'our' ? 0.8 : -0.8), box: true, text: '네트!', color: '#ffb347' });
      mark({ type: 'x', t0: tHit + 0.65, t1: tHit + 99, x: drop.x, y: drop.y, color: '#ffffff' });
      say(tHit + 0.15, A, null, '네트에 걸림!', '', 'bad');
      end(D, `${TEAM_NAME[A]} 공격이 네트에 걸림`, tHit + 0.65);
      return;
    }

    // 블록에 뛴 선수는 수비가 늦어요
    blk.inBlock.forEach((i) => { delays[i] = R.BLOCK_DELAY; act(D, i, 'block'); pose(D, i, 'block', tHit); });
    blk.inBlock.forEach((i) => mark({ type: 'tag', key: key(D, i), t0: tHit - 0.1, t1: tHit + 0.7, text: '🙌 블록' }));
    const n = blk.inBlock.length;
    const DP = teams[D].players;
    let chance = 0;
    if (n && !a.g && (kind === 'spike' || blockAdd) && a.result !== 'out') {
      const avg = blk.inBlock.reduce((s, i) => s + tierOf(DP[i].block), 0) / n;
      chance = blockAdd + n * R.BLOCK_PER + avg * R.BLOCK_STAT - ATK_SKILL.tier(P[ai]) * R.SPIKE_STAT
        + (blk.guess || 0) * (blk.guess > 0 ? R.GUESS.HIT : R.GUESS.MISS);
      chance = Math.max(0, Math.min(R.BLOCK_MAX, chance));
    }
    log(D, a.g ? `블록 ${n}인${blk.support}` : `블록 ${n}인${blk.support} ${n ? (chance ? `· 블록에 맞을 확률 ${Math.round(chance * 100)}%` : kind !== 'spike' ? `· ${ATTACKS[a.id].name}${kind === 'tip' ? '이' : ''}라 블록 위로 넘어감` : '· 아웃 코스라 손을 뺌') : ''}`);
    blk.inBlock.forEach((i) => ev({ k: 'blkA', team: D, i }));
    // 블로커 네트 터치 반칙: 블록하다가 몸이 네트에 닿으면 그 순간 랠리가 끝나고 공격한 팀 득점 (공격 성공으로는 안 쳐요)
    const fouler = blk.inBlock.find((i) => rand() < Math.max(R.NET_TOUCH_MIN, R.NET_TOUCH - tierOf(DP[i].block) * R.NET_TOUCH_STAT));
    if (fouler != null) {
      ball({ t0: tHit, dur: a.flight, qEnd: 0.3, from: hitR, to: { ...flip(A, a.land), h: 0 }, arc: a.arc });
      mark({ type: 'tag', key: key(D, fouler), t0: tHit, t1: tHit + 99, text: '🚫 네트 터치' });
      say(tHit + 0.1, D, fouler, '네트 터치 반칙', '', 'bad');
      log(D, `${who(D, fouler)} 블록하다가 네트에 닿음 → 네트 터치 반칙 (${TEAM_NAME[A]} 득점)`);
      ev({ k: 'foul', team: D, i: fouler });
      if (pendAtk) { pendAtk.res = 'play'; pendAtk = null; }
      end(A, `${TEAM_NAME[D]} 네트 터치 반칙`, tHit + 0.2);
      return;
    }
    // 블록에 맞았는지: 공격 유형이 있는 공격은 위치·높이·힘으로 (js/core/blocking.js touch), 2단 공격 같은 급한 공은 확률로
    let hitB = a.g ? BLOCKING.touch(P[ai], a, blk.list, rand) : chance && rand() < chance ? { k: rand() < R.KILL_CHANCE ? 'stuff' : 'soft', i: nearestBlocker(D, blk.inBlock, hitR, tHit), note: '' } : null;
    if (hitB && hitB.note) log(D, `${who(D, hitB.i)}: ${hitB.note}`);
    if (hitB && hitB.k === 'miss') { // 쳐내려다 손을 못 맞히고 나감
      a.land = { x: a.land.x < RULES.COURT_W / 2 ? -0.8 : RULES.COURT_W + 0.8, y: Math.max(a.land.y, RULES.NET_Y + 3) };
      hitB = null;
    }
    if (hitB && hitB.k !== 'none') {
      const touch = hitB.i;
      if (hitB.k === 'out') { // 손에 맞고 밖으로: 쳐내기나 손 끝
        const out = a.hit.x < RULES.COURT_W / 2 ? -1 : 1, lr = flip(A, { x: (out < 0 ? 0 : RULES.COURT_W) + out * (0.8 + rand() * 2), y: RULES.NET_Y + 0.5 + rand() * 4 });
        ball({ t0: tHit, dur: 0.7, qEnd: 1, from: { ...hitR, h: 3.2 }, to: { ...lr, h: 0 }, arc: 0.5, via: key(D, touch) });
        mark({ type: 'text', t0: tHit, t1: tHit + 99, x: hitR.x, y: hitR.y + (D === 'our' ? 1.0 : -1.0), box: true, text: a.id === 'tool' ? '쳐내기 성공!' : '블록 터치아웃!', color: '#7fd3ff' });
        mark({ type: 'x', t0: tHit + 0.7, t1: tHit + 99, x: lr.x, y: lr.y, color: '#ffffff' });
        end(A, `블록 터치아웃 (${TEAM_NAME[D]} 블록 맞고 아웃)`, tHit + 0.7);
        return;
      }
      if (hitB.k === 'back') { // 공격한 팀 쪽으로 튕긴 공: 공격한 팀이 다시 받을 수 있어요 (못 받으면 블로킹 득점)
        const land = flip(A, { x: Math.max(0.8, Math.min(RULES.COURT_W - 0.8, a.hit.x + (rand() - 0.5) * 3)), y: RULES.NET_Y - (1.2 + rand() * 3) });
        say(tHit + 0.1, D, touch, '블록!', '공이 튕김');
        mark({ type: 'text', t0: tHit, t1: tHit + 0.9, x: hitR.x, y: hitR.y + (D === 'our' ? 1.0 : -1.0), box: true, text: '블록에 튕김!', color: '#7fd3ff' });
        pendWin = { team: D, i: touch, atk: pendAtk };
        pendAtk = null;
        incoming(A, { t0: tHit, from: { ...hitR, h: 3.2 }, land, dur: R.COVER_DUR[0] + rand() * (R.COVER_DUR[1] - R.COVER_DUR[0]), arc: 0.9, power: R.SOFT_POWER, kind: 'cover', delays: { [ai]: 0.4 }, via: key(D, touch) });
        return;
      }
      if (hitB.k === 'stuff') {
        // 블록에 맞고 공격한 팀 쪽으로 바로 떨어지는 공. 사이드라인 밖에 떨어지면 라인 아웃:
        //  마지막에 만진 건 블록한 팀이라 공격한 팀 득점 (블록 터치아웃). 코트 안이면 블록 득점
        const lf = { x: a.hit.x + (rand() - 0.5) * 2, y: RULES.NET_Y - (0.5 + rand() * 1.8) };
        const lr = flip(A, lf);
        const gap = Math.max(-lf.x, lf.x - RULES.COURT_W);
        const call = refLineCall(gap, rand);
        const outLine = call ? call.call === 'out' : gap > 0;
        ball({ t0: tHit, dur: 0.45, qEnd: 1, from: { ...hitR, h: 3.2 }, to: { ...lr, h: 0 }, arc: 0.3, via: key(D, touch) });
        if (outLine) {
          mark({ type: 'text', t0: tHit, t1: tHit + 99, x: hitR.x, y: hitR.y + (D === 'our' ? 1.0 : -1.0), box: true, text: '블록 터치아웃!', color: '#7fd3ff' });
          mark({ type: 'x', t0: tHit + 0.45, t1: tHit + 99, x: lr.x, y: lr.y, color: '#ffffff' });
          log(D, `블록에 맞았지만 공이 사이드라인 밖에 떨어짐 → 라인 아웃 (블록 터치아웃, ${TEAM_NAME[A]} 득점)`);
          judged(call, tHit + 0.45);
          end(A, `블록 터치아웃 (${TEAM_NAME[D]} 블록 맞고 라인 밖)`, tHit + 0.45);
          return;
        }
        ev({ k: 'blk', team: D, i: touch });
        say(tHit + 0.1, D, touch, '블로킹!', '', 'good');
        if (pendAtk) { pendAtk.res = 'blocked'; pendAtk = null; }
        mark({ type: 'text', t0: tHit, t1: tHit + 99, x: hitR.x, y: hitR.y + (D === 'our' ? 1.0 : -1.0), box: true, text: '블록 득점!', color: '#ffd23f' });
        mark({ type: 'x', t0: tHit + 0.45, t1: tHit + 99, x: lr.x, y: lr.y, color: '#ffd23f' });
        log(D, '블록 득점!');
        judged(call, tHit + 0.45);
        end(D, '블록 득점', tHit + 0.45);
        return;
      }
      const st = softTouch(a.hit.x, rand, hitB.k), lf = st.land;
      mark({ type: 'text', t0: tHit, t1: tHit + 0.9, x: hitR.x, y: hitR.y + (D === 'our' ? 1.0 : -1.0), box: true, text: '원터치!', color: '#7fd3ff' });
      log(D, `원터치! ${st.note}`);
      pendEff = { team: D, i: touch };
      say(tHit + 0.1, D, touch, '블록 원터치!');
      incoming(D, { t0: tHit, from: { ...hitR, h: 3.3 }, land: flip(A, lf), dur: st.dur, arc: 1.8 * st.dur * st.dur, power: R.SOFT_POWER, kind: 'soft', delays, via: key(D, touch) });
      return;
    }
    const power = kind === 'tip' ? R.TIP_POWER : kind === 'roll' ? R.ROLL_POWER : a.power ?? R.SPIKE_POWER_BASE + ATK_SKILL.tier(P[ai]) * R.SPIKE_POWER_PER;
    incoming(D, { t0: tHit, from: hitR, land: flip(A, a.land), dur: a.flight, arc: a.arc, power, kind, delays, skip,
      quick: R.GUESS.weight((play && play.flight) || R.GUESS.FAST, 0) }); // 토스 없이 때린 공(다이렉트 킬 등)은 가장 빠른 공격으로 쳐요
  }

  // 공이 from 에서 to 로 곧게 갈 때 네트를 넘는 가로 위치
  const netCross = (from, to) => from.x + (to.x - from.x) * (RULES.NET_Y - from.y) / (to.y - from.y);

  // 이 공격수가 때린 것을 막는 팀이 기억해요 (같은 공격수를 볼수록 타이밍과 코스에 적응). 경기 동안 이어져요
  const midSide = (a) => (a < -HIT_RULES.LINE ? 'left' : a > HIT_RULES.LINE ? 'right' : 'front'); // 정면 공격의 각도 → 막는 쪽 이름
  const seenOf = (D, p) => (teams[D].seen ||= {})[p.num];
  function seenBy(D, p, a) {
    const o = (teams[D].seen ||= {})[p.num] ||= { n: 0 };
    o.n++;
    if (a.g.wing) o[a.id] = (o[a.id] || 0) + 1;
    else if (!SOFT_ATTACKS.includes(a.id)) { // 정면 공격은 어느 쪽으로 때렸는지 (블로커 기준 왼쪽·오른쪽)
      const M = o.mid ||= { n: 0 }, k = midSide(a.pick.s.a);
      M.n++; M[k] = (M[k] || 0) + 1;
    }
  }
  // 공격 기록 한 줄: 무엇을 보고 골랐는지
  function hitNote(p, a) {
    const q = a.pick, v = Math.round(q.s.v * 100), best = Math.round(q.best * 100);
    return `공격 센스 ${Math.round(p.atkSense)} · ${q.force ? '치기 힘든 공을 무리해서 때림' : q.tool ? '길이 막혀서 쳐내기' : q.feint ? '수비를 속이려고 힘을 뺌' : q.seeB > 0.6 ? '블록을 보고 고름' : q.obey ? '감독 지시대로' : '좋아하는 코스로'}`
      + ` · 고른 곳의 득점 가능성 ${v}% (가장 좋은 곳 ${best}%)` + (a.speed ? ` · 공 속도 ${Math.round(a.speed * 3.6)}km/h` : '') + ` · 타점 ${Math.round(a.g.h * 100)}cm`;
  }

  // 블로커 움직이기 (js/core/blocking.js). 돌려주는 값: inBlock = 블록에 뜬 선수 번호들, list = [{ i, p, x 손 가운데(공격 팀 기준), tip 손끝 높이, dt 타이밍 오차 }]
  //  a = 공격수가 공을 만나는 곳 (hitting.js contact), o.read = 상대 공격 예측 결과 (GUESS.read), o.tGo = 예측에 따라 움직이기 시작하는 때,
  //  o.midLate = 점프 토스라 가운데 블로커가 늦게 움직이는 시간(초)
  function moveBlockers(D, A, ai, a, { hitR, tSet, tHit, play, grade, high, read = { k: 0, early: 0 }, tGo = tSet, lures = [], tosser, midLate = 0 }) {
    const B = BLOCK_RULES, DP = teams[D].players, hitter = teams[A].players[ai], guess = read.k, orders = teams[D].orders || {};
    const front = teams[D].front.slice().sort((i, j) => pos(D, i, tSet).x - pos(D, j, tSet).x);
    const netY = D === 'opp' ? RULES.NET_Y - R.NET_GAP : RULES.NET_Y + R.NET_GAP;
    const leftSide = hitR.x < RULES.COURT_W / 2; let out = leftSide ? -1 : 1; // 사이드라인 쪽 (화면 기준)
    let sideI = leftSide ? front[0] : front[2], farI = leftSide ? front[2] : front[0];
    const midI = front[1], wing = HITTING.wing(a.hit.x), central = !wing;
    const tossSense = tierOf(tosser.tossSense), seen = seenOf(D, hitter), quick = play && (play.type === 'quick' || play.type === 'time');
    // 시간차: 가운데 블로커가 속공인 줄 알고 먼저 뜰 확률 = 속이는 미들의 속공 + 때리는 선수의 공격 센스 대 블록 센스. 예측이 맞으면 안 속아요
    let fake = false;
    if (play && play.fake && !(guess > 0)) {
      const faker = teams[A].players.find((p, i) => i !== ai && p.pos === 'MB' && teams[A].front.includes(i)) || hitter;
      const edge = (tierOf(ATK_SKILL.kind(faker, 'quick')) + tierOf(hitter.atkSense)) / 2 - tierOf(DP[midI].blkSense);
      fake = rand() < Math.max(0.1, Math.min(0.95, R.FAKE + edge * R.FAKE_PER));
    }
    // 막을 코스: 먼저 막는 블로커가 손을 놓을 자리, 돕는 블로커는 바로 옆
    //  이번 랠리에 코스까지 예측한 공격이 왔으면 작전타임에 정한 코스보다 먼저예요
    const gc = guess > 0 && teams[D].guessCourse, aimed = gc && (central ? B.MID : B.ANGLE)[gc] != null ? gc : null;
    const main = central ? midI : sideI, hitAt = a.hit, d = Math.max(0.3, RULES.NET_Y - hitAt.y);
    const plan = BLOCKING.angle(DP[main], aimed || (orders[central ? 'mid' : 'course'] || {})[hitter.num], seen, wing, rand);
    const clampX = (x) => Math.max(0.35, Math.min(RULES.COURT_W - 0.35, x));
    const scr = (x) => flip(A, { x, y: RULES.NET_Y }).x; // 공격 팀 기준 x → 화면 x
    const wantX = clampX(scr(hitAt.x + HITTING.dx(wing) * Math.tan((plan.a * Math.PI) / 180) * d));
    if (central && plan.a) { // 정면 공격의 한쪽 크로스를 막으면, 돕는 블로커는 반대쪽(정면 쪽)에 붙어서 가운데를 지켜요
      out = -Math.sign(scr(hitAt.x + Math.sign(plan.a)) - scr(hitAt.x));
      [sideI, farI] = out < 0 ? [front[0], front[2]] : [front[2], front[0]];
    }
    const third = orders.third === 'never' ? false : orders.third === 'always' ? true : high && rand() < R.HIGH_THIRD;
    const wide = !central && plan.a >= B.ANGLE.cross; // 크로스를 막으라고 하면 돕는 블로커는 바깥(직선) 쪽 대신 안쪽으로 안 가고, 두 사람이 같이 안쪽으로 가요
    // 둘이 같은 코스에 붙을지: 붙으면 두 사람이 막을 자리의 양옆에 나눠 서요
    const tight = BLOCKING.tight(DP[main], orders.pair, plan.how, rand), space = tight ? B.TIGHT : B.PAIR;
    const midX = tight || wide ? Math.max(0.35 + space / 2, Math.min(RULES.COURT_W - 0.35 - space / 2, wantX)) : wantX; // 사이드라인 끝에서도 두 사람 간격이 그대로이게
    const want = tight ? { [sideI]: midX + out * B.TIGHT / 2, [midI]: midX - out * B.TIGHT / 2, [farI]: clampX(midX - out * (B.TIGHT / 2 + B.PAIR)) }
      : central ? { [midI]: wantX, [sideI]: clampX(wantX + out * B.PAIR), [farI]: clampX(wantX - out * B.PAIR) }
      : { [sideI]: clampX(midX + (wide ? out * B.PAIR * 0.5 : 0)), [midI]: clampX(midX - out * B.PAIR * (wide ? 0.5 : 1)), [farI]: clampX(midX - out * B.PAIR * (wide ? 1.5 : 2)) };
    const useTable = !!(teams[D].roles && teams[D].defSys);
    const go = [sideI, midI, ...(third ? [farI] : [])], list = [], notes = [];
    const quickOk = '#+'.includes(grade) && teams[A].players.some((p, i) => p.pos === 'MB' && teams[A].front.includes(i));
    // 예측한 타이밍에 먼저 떠 버린 블로커들 (공이 예측보다 늦게 와서 블록에 못 들어가요). 가운데 공격이면 가운데 블로커만
    const early = read.early ? (central ? [midI] : [sideI, midI]).filter((i) => !(fake && i === midI) && rand() < read.early) : [];
    // 앞에서 뛰어드는 미들을 따라 토스 전에 조금 옮겨 서요 (속공은 토스를 보고 가면 늦어서). 다른 데로 오면 그만큼 더 멀어져요
    const run = play && (play.type === 'quick' || play.type === 'time') && hitter.pos === 'MB' ? { x: hitR.x } : lures.find((d) => d.kind === 'quick');
    if (run) for (const i of [midI, sideI]) {
      const q = pos(D, i, tSet - B.FOLLOW_T), m = (run.x - q.x) * (i === midI ? B.FOLLOW : B.FOLLOW_SIDE);
      if (Math.abs(run.x - q.x) < B.FOLLOW_NEAR) tlMove(tl, key(D, i), tSet - B.FOLLOW_T, { x: q.x + m, y: netY }, BLOCKING.speed(DP[i]) * 0.8);
    }
    for (const i of go) {
      const p = DP[i], type = BLOCKING.typeOf(p, (orders.type || {})[p.num], { mid: i === midI, quickOk }, rand);
      const mine = i === midI ? !!quick && !fake : i === sideI && !central; // 커밋: 가운데는 속공, 양쪽은 자기 앞 공격을 맡아요
      // 미끼: 토스를 보고 따라가는(리드) 블로커는 자기 앞에서 뛰는 공격수 때문에 주저하거나, 많이 늦거나, 같이 떠요. 예측이 맞으면 안 속아요
      const lure = type === 'lead' && !(guess > 0) && !(fake && i === midI) ? BLOCKING.pull(p, pos(D, i, tSet).x, lures, tHit - tSet, i === midI, rand) : { wait: 0 };
      const t0 = tGo + BLOCKING.goDelay(p, type, mine, tossSense, rand) + (i === midI && type === 'lead' ? midLate : 0) + lure.wait;
      const to = { x: want[i], y: netY };
      tlMove(tl, key(D, i), Math.max(tSet - 0.45, t0), to, BLOCKING.speed(p));
      if ((fake && i === midI) || early.includes(i)) continue;
      if (lure.big) {
        bubble('alert', key(D, i), tSet + 0.3, tHit + 0.4);
        notes.push(`${who(D, i)} ${who(A, lure.by.i)}의 미끼에 ${lure.jump ? '속아서 같이 뜀' : '묶여서 늦게 출발'}`);
      }
      if (lure.jump) { pose(D, i, 'block', tSet + 0.35); continue; }
      const jumpEarly = type === 'commit' && i === midI && !mine && quickOk && tHit - tSet < 0.9; // 속공에 커밋해서 먼저 떴는데 다른 공격
      if (jumpEarly) { pose(D, i, 'block', tSet + 0.35); mark({ type: 'tag', key: key(D, i), t0: tSet + 0.2, t1: tHit + 0.3, text: '커밋' }); bubble('alert', key(D, i), tSet + 0.35, tHit + 0.3); notes.push(`${who(D, i)} 속공에 커밋해서 못 뜸`); continue; }
      const at = pos(D, i, tHit), gap = Math.abs(at.x - to.x);
      if (gap > B.GAP || Math.abs(at.y - RULES.NET_Y) > 1.2) { notes.push(`${who(D, i)} 늦어서 못 뜸`); continue; }
      const dt = BLOCKING.timing(p, hitter, seen, guess > 0 ? 0.6 : guess < 0 ? 1.4 : 1, tHit - tSet, rand), low = Math.min(B.LOW_MAX, B.TIME_LOW * dt * dt) + gap * B.GAP_LOW;
      const x = flip(A, at).x;
      list.push({ i, p, x, at: x, tip: BLOCKING.tip(p) - low, dt, tight: tight && i !== farI });
      notes.push(`${who(D, i)} ${BLOCK_TYPES[type]}${gap > 0.15 ? ', 조금 늦음' : ''}${Math.abs(dt) > B.BAD_HAND ? ', 타이밍 안 맞음' : ''} 손끝 ${Math.round((BLOCKING.tip(p) - low) * 100)}cm`);
    }
    // 반대쪽 선수: 수비 대형이 있으면 3m 라인 쪽으로 내려오고(attackPhase), 없으면 그 자리 네트 앞
    if (!third && !useTable) tlMove(tl, key(D, farI), tGo, { x: pos(D, farI, tSet).x, y: netY }, BLOCKING.speed(DP[farI]));
    early.forEach((i) => { pose(D, i, 'block', tSet + read.jump); mark({ type: 'tag', key: key(D, i), t0: tSet + read.jump - 0.15, t1: tHit + 0.4, text: '먼저 뜀' }); bubble('alert', key(D, i), tSet + read.jump, tHit + 0.4); });
    if (early.length) log(D, `블로커가 예측한 타이밍에 먼저 뜸: ${early.map((i) => who(D, i)).join(', ')}`);
    if (fake) {
      pose(D, midI, 'block', tSet + 0.3); // 속공인 줄 알고 먼저 뜀
      bubble('alert', key(D, midI), tSet + 0.3, tHit + 0.5);
      notes.push(`${who(D, midI)} 시간차에 속아서 먼저 뜀`);
    }
    if (guess) mark({ type: 'tag', key: key(D, fake ? sideI : midI), t0: tSet - 0.2, t1: tHit - 0.12, text: guess > 0 ? '⚡ 예측 적중' : '💦 예측 빗나감' });
    const course = central ? plan.mid : Object.entries(B.ANGLE).sort((x, y) => Math.abs(x[1] - plan.a) - Math.abs(y[1] - plan.a))[0][0];
    // 블로커끼리 막을 코스를 말해요. 붙어 막으면 먼저 막는 블로커만 말하고, 벌려 막으면 저마다 자기 코스를
    const call = (x, lead) => { // 먼저 막는 블로커(lead)는 정한 코스, 돕는 블로커는 나머지 중 자기 자리에서 가장 가까운 코스
      const deg = (Math.atan2((flip(A, { x, y: RULES.NET_Y }).x - hitAt.x) * HITTING.dx(wing), d) * 180) / Math.PI;
      if (central) return BLOCK_MID_NAME[lead ? course : deg < -15 ? 'left' : deg > 15 ? 'right' : 'front'];
      return BLOCK_COURSE_NAME[lead ? course : Object.keys(B.ANGLE).filter((k) => k !== course).sort((p, q) => Math.abs(B.ANGLE[p] - deg) - Math.abs(B.ANGLE[q] - deg))[0]];
    };
    const both = list.filter((b) => b.tight).length > 1, tSay = Math.max(tSet + 0.05, tHit - 0.8);
    for (const b of list) if (!(both && b.tight && b.i !== main)) bubble('say', key(D, b.i), tSay, tHit, both && b.tight ? `${call(midX, true)} 같이!` : `${call(want[b.i], b.i === main)}!`);
    if (plan.how === '지시') bubble('say', `coach:${D}`, tSay, tHit + 0.5, `${central ? BLOCK_MID_NAME[course] : BLOCK_COURSE_NAME[course]} 막아!`);
    return { inBlock: list.map((b) => b.i), list, support: ` (${central ? BLOCK_MID_NAME[course] : BLOCK_COURSE_NAME[course]} 쪽, ${plan.how}${both ? ', 둘이 붙어서' : ''}${notes.length ? ' · ' + notes.join(' · ') : ''})`, useTable, guess, moved: go };
  }

  return { incoming, attackPhase, overPass };
}

if (typeof module !== 'undefined') module.exports = { RALLY_RULES, recvPoseOf, planPose, settleMoves, rallyBuilder, makeTimeline, tlPos, segAt, segEnd, flip, passDest };
