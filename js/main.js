// =====================================================================
//  시작 파일
//  - 화면 크기를 맞추고, 첫 서브를 준비하고, 매 프레임 "계산 → 그리기"를 반복해요.
//    update() = 계산 (js/core/game.js), draw() = 그리기 (js/view/draw.js)
// =====================================================================

function loop() {
  // 결과만 보기: 한 프레임에 30ms 정도씩 시간을 빨리 넘겨요 (화면이 멈추지 않게)
  if (game.autoPlay && game.autoPlay.fast) holdUi(() => autoFastForward(30));
  update();
  draw();
  updateHover(); // 마우스를 올린 선수의 작은 카드 (js/view/hover.js)
  updateCard(); // 누른 선수의 능력치 창 (js/view/ability.js)
  updateReplay(); // 랠리 다시 보기 막대 (js/view/replay.js)
  requestAnimationFrame(loop);
}

resize();
refreshProfile();
renderTree();
renderSettings();
renderStats();
nextServe();
renderSquad();
renderAutoPlay();
renderSpeed();
// 시작 화면(start.html)에서 고른 종류로 들어가요 (js/view/home.js). 고른 게 없으면 시작 화면으로
//  리그 시즌은 큰 저장소에서 불러오느라 잠깐(보통 0.1초 안) 기다려요 (js/core/history.js)
loadLeague().finally(() => {
  startGamePage();
  loop();
});
