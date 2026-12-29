// =====================================================================
//  자동 진행 파일 (계산만): 내가 결정하지 않고 시뮬레이션으로 보기
//  - 매 프레임 js/core/game.js update 가 autoTick 을, "결과만 보기"는 js/main.js 가 autoFastForward 를 불러요.
// =====================================================================

// ---------- 명령: 자동 진행 (내가 결정하지 않고 시뮬레이션으로) ----------
//  scope: 'rally' 이번 랠리 / 'set' 이번 세트 / 'match' 이번 경기
//  fast: false = 직접 관전 (보통 속도로 보여줘요), true = 결과만 보기 (시간을 빨리 넘겨서 끝난 결과만)
//  우리 팀 결정은 이렇게 대신 해요 (임시):
//   엔트리 = 지난 경기 엔트리(없으면 기본 엔트리) · 선발 = 지난 세트 선발(첫 세트는 기본 선발) 그대로 · 우리 서브 = 감독 모드 "선수 자율"
//   교체·리베로·작전타임 = 상대 팀과 같은 CPU 규칙 (js/core/squad.js cpuSquad)
const AUTO_PLAY = {
  WATCH_NEXT: 1.5, // 직접 관전: 결과를 이만큼(초) 보여준 뒤 다음 랠리
  FAST_DT: 0.05,   // 결과만 보기: 한 번에 넘기는 시간(초). tools/simulate.js 와 같아요
};
const AUTO_SCOPE_NAME = { rally: '이번 랠리', set: '이번 세트', match: '이번 경기' };
// 우리 선수 모드에서 직접 타이밍을 맞추는 중에는 시작할 수 없어요
const canStartAuto = () => !game.autoPlay && !(game.phase === 'toss' && !isCoach()) && !(match.matchOver && (match.leagueDone || match.scenarioDone));
function startAutoPlay(scope, fast) {
  if (!AUTO_SCOPE_NAME[scope] || !canStartAuto()) return false;
  // 결과 화면에서 시작하면 방금 끝난 랠리는 빼고 "다음 랠리부터" 세요
  game.autoPlay = { scope, fast: !!fast, shot0: game.phase === 'result' ? game.shot : null, stopping: false };
  if (game.phase === 'aim') nextServe(); // 감독 모드 화면으로 다시 (선수 모드였어도)
  ui.autoPlay();
  return true;
}
// 멈추기: 공이 죽어 있으면 바로, 랠리 중이면 이번 랠리가 끝나면 멈춰요
function stopAutoPlay() {
  const ap = game.autoPlay;
  if (!ap) return;
  if (['aim', 'lineup', 'result'].includes(game.phase)) { endAutoPlay(false); return; }
  ap.scope = 'rally'; ap.shot0 = null; ap.stopping = true;
  ui.autoPlay();
}
// 자동 진행이 다 끝났는지 (결과 화면에서)
function autoDone(ap) {
  if (!game.shot || game.shot === ap.shot0) return false; // 아직 새 랠리를 안 했어요
  if (ap.scope === 'rally') return true;
  if (ap.scope === 'set') return !!match.over;
  return !!match.matchOver;
}
function endAutoPlay(finished) {
  const ap = game.autoPlay;
  game.autoPlay = null;
  game.phaseStart = now(); // "다음 랠리 자동 진행"이 켜져 있어도 결과를 다시 3초 보여줘요
  if (game.phase === 'aim') nextServe(); // 선수 모드였으면 선수 모드 화면으로
  else if (game.phase === 'lineup') startLineup();
  else if (game.phase === 'result') { ui.coach(); ui.servePick(); ui.button(nextLabel(), false); }
  ui.autoPlay();
  const head = finished ? `⏹ 자동 진행 끝 (${AUTO_SCOPE_NAME[ap.scope]})` : '⏹ 자동 진행을 멈췄어요';
  const sets = match.over && match.history && match.history.length
    ? ' · 세트 ' + match.history.map((h) => `${h.our}:${h.opp}`).join(', ') : '';
  if (game.phase === 'result') ui.hint(`${head}${sets}. ` + (match.over ? overHint() : '버튼이나 코트를 누르면 다음 랠리로 가요'));
  else ui.hint(head);
}
// 매 프레임: 우리 차례인 결정을 대신 하고, 다 끝났으면 멈춰요
function autoTick() {
  const ap = game.autoPlay;
  const ph = game.phase;
  if (ph === 'lineup') {
    if (ap.stopping) { endAutoPlay(false); return; }
    if (game.entryDraft) { // 1세트: 엔트리부터
      confirmLineup();
      if (game.entryDraft) { endAutoPlay(false); return; }
    }
    confirmLineup();
    if (game.phase === 'lineup') endAutoPlay(false); // 선발에 문제가 있으면 (안내는 confirmLineup 이 보여줘요)
  } else if (ph === 'aim') {
    if (ap.stopping) { endAutoPlay(false); return; }
    coachAction('auto'); // 감독 모드 "선수 자율"
  } else if (ph === 'result') {
    if (autoDone(ap)) { endAutoPlay(!ap.stopping); return; }
    if (now() - game.phaseStart < (ap.fast ? 0 : AUTO_PLAY.WATCH_NEXT)) return;
    goNext();
    if (game.blocked) { // 리베로가 앞줄·서브 자리로 가야 하면 빼요
      doLiberoOut();
      if (game.blocked) { endAutoPlay(false); return; }
      goNext();
    }
  }
}
// 결과만 보기: 진짜 시간을 기다리지 않고 시계를 넘겨요. ms = 이번에 쓸 시간(밀리초), 화면이 멈추지 않게 조금씩
function autoFastForward(ms) {
  if (clock.paused) return; // 일시정지 중에는 결과만 보기도 멈춰요
  const end = Date.now() + ms;
  while (game.autoPlay && game.autoPlay.fast && Date.now() < end) {
    clock.skip += AUTO_PLAY.FAST_DT;
    update();
  }
}
