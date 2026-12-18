// =====================================================================
//  시작 파일
//  - 화면 크기를 맞추고, 첫 서브를 준비하고, 매 프레임 "계산 → 그리기"를 반복해요.
//    update() = 계산 (js/core/game.js), draw() = 그리기 (js/view/draw.js)
// =====================================================================

function loop() {
  // 결과만 보기: 한 프레임에 30ms 정도씩 시간을 빨리 넘겨요 (화면이 멈추지 않게)
  if (game.autoPlay && game.autoPlay.fast) autoFastForward(30);
  update();
  draw();
  updateHover(); // 선수 능력 카드 (js/view/hover.js)
  requestAnimationFrame(loop);
}

resize();
refreshProfile();
renderTree();
renderSettings();
renderStats();
nextServe();
renderSquad();
renderTeams();
renderAutoPlay();
renderSpeed();
// 처음 화면: 리그 / 연습 경기 고르기 (js/view/home.js). 슬롯을 골라 다시 불러온 거면 바로 들어가요 (js/view/slots.js)
const enterType = takeEnter();
if (enterType) enterMode(enterType); else showTab('home');
loop();
