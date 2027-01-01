// =====================================================================
//  화면 배치 파일 (☰ 메뉴 · 가로 화면 · 전체 화면)
//  - ☰ 메뉴: 메뉴(탭)는 평소에 숨겨 두고, ☰ 를 누르면 왼쪽에서 열려요 (세로·가로 공통)
//  - 세로 화면: 경기 메뉴에서 코트가 화면 전체를 채우고, 점수판·지시 창·버튼은 코트 위에 떠요
//  - 가로 화면(폰을 눕히거나 PC): 경기 메뉴에서 코트가 화면 전체를 채워요 (TV 중계 화면처럼)
//      점수판은 왼쪽 위, 속도·시점 버튼은 오른쪽 위, 안내 글은 아래 자막, 큰 버튼은 오른쪽 아래
//      자동 진행 · 코트에 보일 것은 ⏯ 버튼을 누르면 떠요. 처음 시점은 중계 (시점은 세로 화면과 따로 기억)
//  - ⛶ 전체 화면: 주소창까지 숨겨요 (안드로이드 크롬 · PC. 아이폰 사파리는 웹 페이지 전체 화면을 막아 둬서 버튼이 안 보여요)
//  - 게임 상태는 건드리지 않아요. 보이는 모양만 바꿔요 (style.css body.full(공통) · body.land(가로) · body.port(세로) · body.menu-open)
// =====================================================================

// ---------- ☰ 메뉴 ----------
const menuShade = document.getElementById('menuShade');
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  menuShade.hidden = !open;
}
document.getElementById('menuBtn').addEventListener('click', (e) => {
  e.currentTarget.blur();
  setMenu(!document.body.classList.contains('menu-open'));
});
menuShade.addEventListener('click', () => setMenu(false));
// 메뉴를 하나 고르면 닫혀요
document.getElementById('tabs').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-tab]')) setMenu(false);
});
document.addEventListener('keydown', (ev) => {
  if (ev.code === 'Escape') { setMenu(false); setMore(false); return; }
  if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
  if (ev.code === 'KeyM') setMenu(!document.body.classList.contains('menu-open'));
});

// ---------- 가로 화면 배치 ----------
//  화면이 가로로 길고(너비 > 높이, 너비 560px 이상) 경기 메뉴를 보고 있을 때만 (리그에서 할 경기가 없는 안내 화면은 빼고)
function wantFull() {
  if (currentTab !== 'game') return false;
  const gate = document.getElementById('leagueGate');
  return !(gate && !gate.hidden);
}
function wantLand() {
  return wantFull() && window.innerWidth > window.innerHeight && window.innerWidth >= 560;
}
// 바뀌었으면 true (camera.js resize 가 맨 처음에 불러요)
function applyLayout() {
  const land = wantLand(), port = wantFull() && !land;
  if (land === landMode && port === portMode) return false;
  const turned = land !== landMode;
  landMode = land; portMode = port;
  document.body.classList.toggle('full', land || port);
  document.body.classList.toggle('port', port);
  document.body.classList.toggle('land', land);
  setMore(false);
  if (land || port) window.scrollTo(0, 0);
  if (!turned) return true;
  // 가로 · 세로 화면은 시점을 따로 기억해요 (가로는 처음에 중계 시점)
  const saved = load(land ? 'vb_cam_land_v1' : 'vb_cam_v1', land ? 'tv' : 'top');
  display.cam = CAMS[saved] ? saved : land ? 'tv' : 'top'; // 없어진 시점(3D)을 기억하고 있으면 처음 시점으로
  loadGl(display.cam);
  if (typeof renderCam === 'function') renderCam();
  swapViewChanged();
  return true;
}
// 경기 메뉴의 리그 안내 화면이 열리고 닫힐 때도 배치를 다시 봐요
const renderGateBase = renderGate;
renderGate = function () {
  renderGateBase();
  if (applyLayout()) resize();
};

// 다른 메뉴로 가면 세로 배치로 돌아와요 (경기 메뉴로 오면 showTab 이 resize 를 불러서 다시 가로로)
const showTabBase = showTab;
showTab = function (name, back) {
  showTabBase(name, back);
  if (applyLayout() && currentTab === 'game') resize();
};

// ---------- ⏯ 자동 진행 · 코트에 보일 것 (코트 위에 떠 있는 창) ----------
function setMore(open) {
  document.body.classList.toggle('more-open', open);
  const b = document.querySelector('#speedBox [data-more]');
  if (b) b.classList.toggle('on', open);
}

// ---------- ⛶ 전체 화면 ----------
const fullBtn = document.querySelector('#speedBox [data-full]');
const canFull = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
fullBtn.hidden = !canFull;
function renderFull() {
  const on = !!document.fullscreenElement;
  fullBtn.classList.toggle('on', on);
  fullBtn.title = on ? '전체 화면 끄기' : '전체 화면';
}
document.addEventListener('fullscreenchange', () => { renderFull(); resize(); });

document.getElementById('speedBox').addEventListener('click', (ev) => {
  const m = ev.target.closest('[data-more]');
  if (m) { setMore(!document.body.classList.contains('more-open')); m.blur(); return; }
  const f = ev.target.closest('[data-full]');
  if (f) {
    f.blur();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
});

resize();
