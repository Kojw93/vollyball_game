// =====================================================================
//  시작 파일
//  - 화면 크기를 맞추고, 첫 서브를 준비하고, 매 프레임 "계산 → 그리기"를 반복해요.
//    update() = 계산 (js/core/game.js), draw() = 그리기 (js/view/draw.js)
// =====================================================================

function loop() {
  update();
  draw();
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
showTab(currentTab); // 지난번에 보던 메뉴
loop();
