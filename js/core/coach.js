// =====================================================================
//  감독 모드 파일 (서브)
//  - 감독은 선수를 직접 조종하지 않고, 서브 전에 "지시"만 내려요.
//  - 서브 전 선택 순서 (메모 그대로)
//      ① 선수 자율 / 감독 지시
//      ② (감독 지시) 목적타 지시 / 구역 지정
//      ③ 목적타 대상 선수 고르기 / 9구역 중 하나 고르기
//      ④ 세부 지시 (위험을 감수하는 선택, 안 골라도 됨)
//      ⑤ 서브 종류 / 강도
//  - 그다음은 선수가 알아서 서브해요. 타이밍은 선수의 서브 능력(정확도)에 따라 가끔 miss 가 나요.
//    (miss 확률 계산은 rules.js 의 autoTiming)
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
// =====================================================================
//  - 이 파일은 계산만 해요. 선택 버튼과 코트 위 표시는 js/view/panels.js, js/view/draw.js 에 있어요.

const COACH = {
  ANNOUNCE_TIME: 2,      // 선수 자율: 선수가 고른 서브를 글자로 보여주는 시간(초)
  AUTO_BEST_CHANCE: 0.7, // 선수 자율: 가장 강한 서브를 고를 확률 (나머지 30%는 다른 보유 서브 중 랜덤)
  AUTO_STRONG_CHANCE: 0.7, // 선수 자율: 공격(강하게) 70%, 안정(안정적으로) 30%
  TARGET_NEAR: 1.0,      // 목적타: 대상 선수 중심에서 이 거리(m) 안에 서브 원 중심을 랜덤으로
  EDGE_IN: 0.3,          // 사이드라인·뒷라인에 붙일 때 원 중심을 라인 안쪽 몇 m에 둘지 (원 일부가 밖으로 나가서 아웃 위험)
  BODY_DIST: 0.8,        // 선수 몸쪽: 공이 대상 선수가 서 있던 곳에서 이 거리(m) 안에 떨어지면 "몸쪽 서브"
  BODY_PENALTY: 8,       // 몸쪽 서브: 상대 리시브 감소
};

// ④ 세부 지시 (위험을 감수하고 노리는 곳)
//  - 뒷라인과 네트 가까이는 같이 고를 수 없어요.
//  - 선수 몸쪽은 위치가 선수 몸으로 정해져서 다른 세부 지시와 같이 고를 수 없어요.
const DETAILS = [
  { id: 'side', name: '사이드라인에 붙이기', tip: '아웃 위험↑' },
  { id: 'long', name: '뒷라인에 길게', tip: '아웃 위험↑' },
  { id: 'net', name: '네트 가까이', tip: '네트 위험↑' },
  { id: 'body', name: '선수 몸쪽으로', tip: '빗나가면 효과 없음' },
];
const DETAIL_CLASH = { long: ['net', 'body'], net: ['long', 'body'], side: ['body'], body: ['side', 'long', 'net'] };

// ---------- 9구역 ----------
//  상대 코트(9m × 9m)를 3 × 3 으로 나눠요. 화면에서 보이는 그대로 번호를 붙여요.
//    네트 쪽 줄: 1 2 3 / 가운데 줄: 4 5 6 / 뒷라인 쪽 줄: 7 8 9 (왼쪽 → 오른쪽)
function zoneRect(z) {
  const row = Math.floor((z - 1) / 3), col = (z - 1) % 3;
  return { x0: col * 3, x1: col * 3 + 3, y0: RULES.NET_Y - (row + 1) * 3, y1: RULES.NET_Y - row * 3 };
}
function zoneAt(x, y) {
  if (x < 0 || x > RULES.COURT_W || y < 0 || y > RULES.NET_Y) return null;
  const col = Math.min(2, Math.floor(x / 3));
  const row = Math.min(2, Math.floor((RULES.NET_Y - y) / 3));
  return row * 3 + col + 1;
}

const newOrder = () => ({ step: 1, how: null, kind: null, player: null, zone: null, detail: {} });

// ---------- 선수 자율: 서브 고르기 ----------
// 가장 강한 서브 = 보유 서브 중 "강하게" 쳤을 때 속도가 가장 빠른 서브
function strongestServe(p) {
  const own = SERVE_ORDER.filter((id) => p.skills[id]);
  return own.slice().sort((a, b) => serveProfile(p, b, 'strong').speed - serveProfile(p, a, 'strong').speed)[0];
}
function autoPick(p) {
  const best = strongestServe(p);
  const others = SERVE_ORDER.filter((id) => p.skills[id] && id !== best);
  const id = (others.length && Math.random() >= COACH.AUTO_BEST_CHANCE)
    ? others[Math.floor(Math.random() * others.length)] : best;
  const mode = Math.random() < COACH.AUTO_STRONG_CHANCE ? 'strong' : 'stable';
  return { id, mode };
}

// 몸쪽 서브의 대상 선수 번호(index): 목적타면 그 선수, 구역이면 구역 한가운데에 가장 가까운 선수
function bodyTargetIndex() {
  const o = game.order;
  if (o.kind === 'target') return o.player;
  const z = zoneRect(o.zone);
  const c = { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 };
  return game.opp.map((r, i) => ({ i, d: dist(r, c) })).sort((a, b) => a.d - b.d)[0].i;
}

// ---------- 서브 원의 중심 정하기 ----------
function coachTarget() {
  const o = game.order;
  const maxY = RULES.NET_Y - game.profile.minGap; // 이 서브로 떨어뜨릴 수 있는 가장 네트 가까운 곳
  let c;
  if (o.how === 'auto') {
    c = { x: Math.random() * RULES.COURT_W, y: Math.random() * maxY }; // 서브 가능한 곳 어디든 랜덤
  } else if (o.kind === 'target') {
    c = randomInCircle(game.opp[o.player], COACH.TARGET_NEAR, Math.random);
  } else {
    const z = zoneRect(o.zone);
    c = { x: z.x0 + Math.random() * 3, y: z.y0 + Math.random() * 3 };
  }
  const d = o.detail || {};
  if (d.body) {
    const p = game.opp[bodyTargetIndex()];
    c = { x: p.x, y: p.y };
  } else {
    if (d.side) c.x = c.x < RULES.COURT_W / 2 ? COACH.EDGE_IN : RULES.COURT_W - COACH.EDGE_IN;
    if (d.long) c.y = COACH.EDGE_IN;
    if (d.net) c.y = maxY;
  }
  c.x = Math.max(0, Math.min(RULES.COURT_W, c.x));
  c.y = Math.max(0, Math.min(maxY, c.y));
  return c;
}

// 지시 내용을 한 줄로 (결과 화면에 보여줌)
function orderText() {
  const o = game.order;
  if (o.how === 'auto') return '선수 자율';
  const what = o.kind === 'target'
    ? `목적타 → ${game.opp[o.player].num}번 ${game.opp[o.player].name}`
    : `구역 ${o.zone}번`;
  const ds = DETAILS.filter((d) => o.detail[d.id]).map((d) => d.name);
  return `감독 지시: ${what}` + (ds.length ? ` · ${ds.join(', ')}` : '');
}

// ---------- 진행 ----------
function startAutoServe() {
  const p = server();
  const pick = autoPick(p);
  game.serveId = pick.id;
  game.mode = pick.mode;
  refreshProfile();
  game.target = coachTarget();
  const def = SERVES[pick.id];
  game.announce = {
    who: `${p.num}번 ${p.name}`,
    what: def.name + (def.canPower ? ` · ${POWER_MODES[pick.mode].label}` : ''),
  };
  game.phase = 'announce';
  game.phaseStart = now();
  ui.hint(`${game.announce.who} 선수가 고른 서브: ${game.announce.what}`);
  ui.coach();
}

function beginCoachServe() {
  refreshProfile();
  game.target = coachTarget();
  startToss();
}

function coachAction(act, val) {
  const o = game.order;
  if (game.phase !== 'aim') return;
  if (act === 'restart') game.order = newOrder();
  else if (act === 'auto') { o.how = 'auto'; startAutoServe(); return; }
  else if (act === 'coach') { o.how = 'coach'; o.step = 2; }
  else if (act === 'kind') { o.kind = val; o.step = 3; }
  else if (act === 'player') { o.player = +val; o.step = 4; }
  else if (act === 'zone') { o.zone = +val; o.step = 4; }
  else if (act === 'detail') {
    if (o.detail[val]) delete o.detail[val];
    else { o.detail[val] = true; (DETAIL_CLASH[val] || []).forEach((k) => delete o.detail[k]); }
  } else if (act === 'next') o.step = 5;
  else if (act === 'go') { beginCoachServe(); return; }
  ui.coach();
}

// 코트를 눌러서 ③ 고르기 (구역 / 목적타 대상 선수)
function coachTap(x, y) {
  const o = game.order;
  if (game.phase !== 'aim' || o.step !== 3) return;
  if (o.kind === 'zone') {
    const z = zoneAt(x, y);
    if (z) coachAction('zone', z);
  } else if (o.kind === 'target') {
    const near = game.opp.map((r, i) => ({ i, d: dist(r, { x, y }) })).sort((a, b) => a.d - b.d)[0];
    if (near.d < 1.2) coachAction('player', near.i);
  }
}

