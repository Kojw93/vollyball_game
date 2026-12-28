// =====================================================================
//  게임 화면의 모드 (리그 / 연습 경기)
//  - 게임 화면(index.html) 쪽이에요. 시작 화면은 따로 된 페이지(start.html, js/view/start.js)예요.
//  - 시작 화면에서 고른 쪽(리그 / 연습 경기)의 메뉴만 보여요.
//    연습 경기: 처음 · 경기 · 선수단 · 서브 · 기록 · 능력치 · 도움말 (팀은 시작 화면의 팀 고르기 화면에서)
//    리그:     처음 · 리그 · 경기 · 선수단 · 서브 · 기록 · 능력치 · 도움말
//    시나리오: 처음 · 시나리오 · 경기 · 선수단 · 서브 · 기록 · 능력치 · 도움말
//    (메뉴 버튼의 data-modes 로 정해요. 없으면 둘 다에 보여요)
//  - 리그에서 지금 할 우리 경기가 없으면 경기 메뉴에 코트 대신 안내(leagueGate)를 보여줘요.
// =====================================================================

const MODE_NAME = { practice: '🏐 연습 경기', league: '🗓️ 리그', scenario: '🎬 시나리오' };
let leagueEndOpen = false; // 방금 끝난 리그 경기 결과를 경기 메뉴에서 보고 있는지 (메뉴를 떠나면 false)

// 메뉴 버튼·제목을 지금 모드에 맞게
function applyMode() {
  document.body.dataset.mode = appMode;
  document.getElementById('modeTitle').textContent = `${MODE_NAME[appMode]} · 슬롯 ${activeSlot}`;
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => {
    const modes = b.dataset.modes ? b.dataset.modes.split(' ') : null;
    b.hidden = !!modes && !modes.includes(appMode);
  });
}

// 게임 화면을 열 때 (js/main.js): 시작 화면에서 고른 슬롯 종류로 들어가요
//  시작 화면을 거치지 않았거나 슬롯이 비어 있으면 시작 화면으로 보내요
function startGamePage() {
  const t = slotType(activeSlot);
  if (!t || !playFlag()) { goStartPage(); return; }
  if (playFlag() !== t) setPlayFlag(t);
  appMode = t;
  applyMode();
  showTab(MODE_HOME_TAB[t]);
  tabBack = []; // 처음 들어온 메뉴에서 뒤로 = 시작 화면
}

// ← 뒤로: 바로 전에 보던 메뉴로. 더 돌아갈 메뉴가 없으면 시작 화면으로
function goBack() {
  while (tabBack.length) {
    const prev = tabBack.pop();
    if (prev !== currentTab && tabAllowed(prev)) { showTab(prev, true); return; }
  }
  goStartPage();
}
document.getElementById('backBtn').addEventListener('click', (e) => { e.currentTarget.blur(); goBack(); });

// ---------- 리그의 경기 메뉴: 지금 할 우리 경기가 없을 때 ----------
function renderGate() {
  const el = document.getElementById('leagueGate');
  if (!el) return;
  if ((leaguePending() || scenarioPending() != null) && currentTab === 'game') leagueEndOpen = true; // 보던 경기가 끝나도 결과는 계속 보여줘요
  const on = appMode === 'scenario' ? scenarioPending() == null && !(match.scenarioDone && leagueEndOpen)
    : appMode === 'league' && !leaguePending() && !(match.leagueDone && leagueEndOpen);
  el.parentElement.classList.toggle('gated', on);
  el.hidden = !on;
  if (!on) return;
  const toLeague = '<button class="small" data-gate="league">🗓️ 리그 메뉴로</button>';
  let body;
  if (appMode === 'scenario') {
    body = scenarioGateBody(); // js/view/scenario.js
  } else if (!season) {
    body = book && book.market && book.market.my ? `<p>지금은 이적시장 중이에요.</p><p class="note">이적시장을 마치고 시즌을 시작하면 경기를 할 수 있어요.</p>${toLeague}`
      : `<p>리그 시즌이 아직 없어요.</p><p class="note">리그 메뉴에서 우리 팀을 고르고 새 시즌을 시작하세요.</p>${toLeague}`;
  } else {
    const n = nextGame();
    if (isOurGame(n)) {
      const g = n.game;
      body = `<p><b>다음 우리 경기</b> · ${dayName(season, n.day)}<br>${tname(g.home)} (홈) vs ${tname(g.away)} (원정)</p>
        <div class="gate-btns"><button class="small go" data-gate="play">🏐 경기 시작</button>
        <button class="small" data-gate="quick">결과만 보기</button>${toLeague}</div>`;
    } else if (!n) {
      body = `<p>시즌이 끝났어요.</p><p class="note">리그 메뉴에서 시상식과 선수 랭킹을 보거나 다음 시즌을 시작하세요.</p>${toLeague}`;
    } else if (!season.my) {
      body = `<p>CPU끼리 리그라서 우리가 직접 할 경기가 없어요.</p><p class="note">리그 메뉴에서 경기를 진행하세요.</p>${toLeague}`;
    } else {
      body = `<p>지금은 다른 팀 경기 차례예요 (${dayName(season, n.day)}).</p>
        <p class="note">리그 메뉴에서 "다음 우리 경기까지"를 누르면 다른 경기를 계산하고 우리 경기 차례에 멈춰요.</p>${toLeague}`;
    }
  }
  el.innerHTML = body;
}
document.getElementById('leagueGate').addEventListener('click', (e) => {
  const b = e.target.closest('[data-gate]');
  if (!b) return;
  const act = b.dataset.gate;
  if (act === 'league') { showTab('league'); return; }
  if (act === 'scenario') { showTab('scenario'); return; }
  if (!(appMode === 'scenario' ? startScenarioGame() : startOurGame())) return; // 다음 우리 경기를 경기 메뉴에 열어요 (js/view/scenario.js, js/view/league.js)
  if (act === 'quick') startAutoPlay('match', true);
  showTab('game');
});

// ---------- 리그에 우리 팀 경기가 아직 없을 때의 선수단·서브·능력치 메뉴 ----------
//  이 메뉴들은 경기에 나갈 두 팀(game.roster)을 보여줘요. 시즌을 시작하기 전이나 CPU끼리 리그에서는 고른 팀이 아닌 기본 팀이 들어 있어서,
//  그대로 보여주지 않고 안내를 보여줘요. 이적시장 중의 선수단 메뉴에는 우리가 계약한 선수들이 나와요 (js/view/roster.js)
const NO_TEAM_TABS = ['squad', 'serve', 'stat'];
function renderNoTeam(name) {
  if (!NO_TEAM_TABS.includes(name)) return;
  const page = document.querySelector(`.tab-page[data-page="${name}"]`), on = appMode === 'league' && !(season && season.my);
  let el = page.querySelector('.no-team');
  if (!el) { el = document.createElement('div'); el.className = 'panel no-team'; page.prepend(el); }
  page.classList.toggle('gated', on);
  el.hidden = !on;
  if (!on) return;
  const m = book && book.market, toLeague = '<div class="gate-btns"><button class="small" data-nt="league">🗓️ 리그 메뉴로</button></div>';
  el.innerHTML = m && m.my ? (name === 'squad' ? signedTeamView(m.my)
    : `<p>지금은 이적시장 중이에요.</p><p class="note">시즌을 시작하면 ${tname(m.my)} 선수들이 여기에 나와요.</p><div class="gate-btns"><button class="small go" data-nt="market">🔁 이적시장으로</button></div>`)
    : season ? `<p>CPU끼리 리그라서 우리 팀이 없어요.</p>${toLeague}`
      : `<p>아직 우리 팀이 없어요.</p><p class="note">리그 메뉴에서 우리 팀을 고르고 새 시즌을 시작하세요.</p>${toLeague}`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nt], [data-signed-who]');
  if (!b) return;
  if (b.dataset.signedWho) { signedWho = signedWho === b.dataset.signedWho ? null : b.dataset.signedWho; if (currentTab === 'league') renderLeague(); else renderNoTeam('squad'); return; }
  if (b.dataset.nt === 'market') leagueTab = 'market';
  showTab('league');
});

// 🏠 처음: 시작 화면 페이지로 (저장은 랠리가 끝날 때마다 돼 있어요)
//  view = 'teams' 면 시작 화면에서 바로 연습 경기 팀 고르기 화면을 열어요
function goStartPage(view) {
  const busy = (typeof leagueRun !== 'undefined' && leagueRun.on) || game.autoPlay || !canChangeMode();
  if (busy && currentTab !== 'home' && document.body.dataset.mode
    && !confirm('지금 진행 중인 랠리·자동 진행·리그 계산은 멈춰요. 마지막으로 끝난 점수까지는 저장돼 있어요. 시작 화면으로 갈까요?')) return;
  clearPlayFlag();
  location.href = view ? `start.html#${view}` : 'start.html';
}
