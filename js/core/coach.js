// =====================================================================
//  감독 모드 파일 (서브)
//  - 감독은 선수를 직접 조종하지 않고, 서브 전에 "지시"만 내려요.
//  - 서브 전 선택 (12/23 사용자: 목적타·9구역·세부 지시를 없애고 예전처럼 원으로)
//      지정: 상대 코트를 눌러 서브 원의 위치를 정하고, 서브 종류·강도를 고른 뒤 "서브 지시!"
//            원 크기는 선수 모드처럼 이번 서브의 정확도가 정해요 (rules.js circleRadius)
//      자율: 선수가 종류·강도·위치를 알아서 정해요
//  - 타이밍 맞추기는 없어요. 잘 맞았는지(퍼펙트·굿·miss)는 서브 정확도에 따른 확률로 정해요.
//    (확률 계산은 rules.js 의 autoTiming, missChance)
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
// =====================================================================
//  - 이 파일은 계산만 해요. 선택 버튼과 코트 위 표시는 js/view/panels.js, js/view/draw.js 에 있어요.

const COACH = {
  ANNOUNCE_TIME: 2,      // 선수 자율: 선수가 고른 서브를 글자로 보여주는 시간(초)
  AUTO_BEST_CHANCE: 0.7, // 선수 자율: 가장 강한 서브를 고를 확률 (나머지 30%는 다른 보유 서브 중 랜덤)
  AUTO_STRONG_CHANCE: 0.7, // 선수 자율: 공격(강하게) 70%, 안정(안정적으로) 30%
};

// 이번 서브 지시. how = null(아직 안 고름) | 'spot'(지정) | 'auto'(자율). 지정한 위치는 game.target
const newOrder = () => ({ how: null });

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

// 선수 자율: 서브 원의 중심 = 이 서브로 떨어뜨릴 수 있는 곳 어디든 랜덤
function autoTarget() {
  return { x: Math.random() * RULES.COURT_W, y: Math.random() * (RULES.NET_Y - game.profile.minGap) };
}

// 지시 내용을 한 줄로 (결과 화면에 보여줌)
const orderText = () => (game.order.how === 'spot' ? '감독 지정 서브' : '선수 자율');

// ---------- 진행 ----------
function startAutoServe() {
  const p = server();
  const pick = autoPick(p);
  game.serveId = pick.id;
  game.mode = pick.mode;
  refreshProfile();
  game.target = autoTarget();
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

// 지정: 위치를 골랐으면 서브할 수 있어요
const spotReady = () => game.phase === 'aim' && game.order.how === 'spot' && !!game.target;

function coachAction(act) {
  if (game.phase !== 'aim') return;
  if (act === 'auto') { game.order.how = 'auto'; startAutoServe(); return; }
  if (act === 'spot') game.order.how = 'spot';
  else if (act === 'back') { game.order = newOrder(); game.target = null; }
  ui.coach();
}

// 지정: 상대 코트를 눌러 서브 원의 위치 정하기 (다시 누르면 옮겨요). 원의 중심은 코트 안으로
function coachTap(x, y) {
  if (game.phase !== 'aim' || game.order.how !== 'spot' || y >= RULES.NET_Y - 0.3) return;
  const inX = Math.max(0, Math.min(RULES.COURT_W, x));
  game.target = RULES.clampTarget({ x: inX, y: Math.max(0, y) }, game.profile.minGap);
  ui.coach();
}
