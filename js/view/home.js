// =====================================================================
//  처음 화면 (리그 / 연습 경기 고르기)
//  - 페이지를 열면 먼저 이 화면이 나와요. 고른 쪽으로 들어가면 그쪽 메뉴만 보여요.
//    연습 경기: 처음 · 경기 · 선수단 · 팀 · 서브 · 기록 · 능력치 · 도움말
//    리그:     처음 · 리그 · 경기 · 선수단 · 서브 · 기록 · 능력치 · 도움말
//    (메뉴 버튼의 data-modes 로 정해요. 없으면 둘 다에 보여요)
//  - 연습 경기와 리그 경기는 원래처럼 따로 저장돼요 (js/core/storage.js, js/core/game.js setGameCtx).
//  - 리그에서 지금 할 우리 경기가 없으면 경기 메뉴에 코트 대신 안내(leagueGate)를 보여줘요.
// =====================================================================

const MODE_NAME = { practice: '🏐 연습 경기', league: '🗓️ 리그' };
let leagueEndOpen = false; // 방금 끝난 리그 경기 결과를 경기 메뉴에서 보고 있는지 (메뉴를 떠나면 false)

// 메뉴 버튼·제목을 지금 모드에 맞게 (showTab 이 불러요)
function applyMode() {
  document.body.classList.toggle('at-home', currentTab === 'home');
  document.body.dataset.mode = appMode || '';
  document.getElementById('modeTitle').textContent = appMode ? MODE_NAME[appMode] : '🏐 배구 감독';
  document.getElementById('tabs').hidden = currentTab === 'home';
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => {
    const modes = b.dataset.modes ? b.dataset.modes.split(' ') : null;
    b.hidden = appMode ? !!modes && !modes.includes(appMode) : !['home', 'help'].includes(b.dataset.tab);
  });
}

// 리그 / 연습 경기로 들어가기
function enterMode(m) {
  if (m !== gameCtx()) {
    if (!canChangeMode()) {
      alert('경기에서 랠리나 자동 진행이 아직 돌고 있어요. 끝나거나 멈춘 뒤에 바꿀 수 있어요.');
      return;
    }
    setGameCtx(m); // 저장된 그쪽 경기(두 팀·선수단·점수)를 불러와요
  }
  appMode = m;
  showTab(MODE_HOME_TAB[m]);
}

// ---------- 처음 화면 ----------
function leagueSummary() {
  if (!season) return '아직 시즌이 없어요 · 들어가서 우리 팀을 고르고 시작해요';
  const st = standings();
  const row = season.my && st.find((r) => r.id === season.my);
  const n = nextGame();
  const P = season.post;
  const who = season.my ? `우리 팀 <b>${tname(season.my)}</b>${row && row.played ? ` (${row.rank}위)` : ''}` : 'CPU끼리 리그';
  let now;
  if (P && P.champion) now = `🏆 ${tname(P.champion)} 우승`;
  else if (leaguePending()) now = '우리 경기 진행 중';
  else if (n) now = `다음: ${dayName(season, n.day)}${isOurGame(n) ? ' (우리 경기)' : ''}`;
  else now = '시즌 끝';
  return `${who} · 정규리그 ${gamesPlayed()}/${gamesTotal()}경기<br>${now}`;
}
function practiceSummary() {
  // 지금 연습 경기 쪽이면 화면에 있는 경기, 아니면 저장된 연습 경기
  const live = gameCtx() === 'practice';
  const teams = live ? game.teams : { ...DEFAULT_TEAMS, ...slotLoad(activeSlot, 'vb_teams_v1', {}, 'practice') };
  const m = live ? match : slotLoad(activeSlot, 'vb_match_v1', null, 'practice');
  const vs = `${tname(teams.our)} vs ${tname(teams.opp)}`;
  if (!m || !m.score || !m.sets) return `${vs} · 새 경기`;
  const started = (m.setNo || 1) > 1 || m.score.our + m.score.opp > 0;
  if (m.matchOver) return `${vs} · 경기 끝 (세트 ${m.sets.our}:${m.sets.opp})`;
  return started ? `${vs} · ${m.setNo}세트 ${m.score.our}:${m.score.opp} (세트 ${m.sets.our}:${m.sets.opp})` : `${vs} · 새 경기`;
}
function renderHome() {
  const el = document.getElementById('homeBody');
  if (!el) return;
  const card = (mode, title, desc, now) => `<button class="home-card" data-mode="${mode}">
      <span class="hc-title">${title}</span>
      <span class="hc-desc">${desc}</span>
      <span class="hc-now">${now}</span>
      <span class="hc-go">들어가기 ›</span></button>`;
  el.innerHTML = `<p class="home-ask">무엇을 할까요?</p>
    <div class="home-cards">
      ${card('league', '🗓️ 리그', 'V-리그 여자부 7개 팀 정규리그 · 봄배구. 우리 팀 경기는 직접 하고, 다른 경기는 CPU가 계산해요.', leagueSummary())}
      ${card('practice', '🏐 연습 경기', '두 팀을 마음대로 골라 한 경기씩 해요. 리그 기록에는 안 들어가요.', practiceSummary())}
    </div>
    <div class="home-more">
      <button class="small" data-home="save">💾 세이브 슬롯 (지금 슬롯 ${activeSlot})</button>
      <button class="small" data-home="help">❓ 도움말</button>
    </div>
    <p class="note">리그와 연습 경기는 따로 저장돼요. 하던 경기는 그대로 남아 있어서 언제든 위쪽 🏠 처음 메뉴로 돌아와 바꿀 수 있어요.</p>`;
}
document.getElementById('homeBody').addEventListener('click', (e) => {
  const c = e.target.closest('[data-mode]');
  if (c) { enterMode(c.dataset.mode); return; }
  const b = e.target.closest('[data-home]');
  if (b) showTab(b.dataset.home);
});

// ---------- 리그의 경기 메뉴: 지금 할 우리 경기가 없을 때 ----------
function renderGate() {
  const el = document.getElementById('leagueGate');
  if (!el) return;
  if (leaguePending() && currentTab === 'game') leagueEndOpen = true; // 보던 경기가 끝나도 결과는 계속 보여줘요
  const on = appMode === 'league' && !leaguePending() && !(match.leagueDone && leagueEndOpen);
  el.parentElement.classList.toggle('gated', on);
  el.hidden = !on;
  if (!on) return;
  const toLeague = '<button class="small" data-gate="league">🗓️ 리그 메뉴로</button>';
  let body;
  if (!season) {
    body = `<p>리그 시즌이 아직 없어요.</p><p class="note">리그 메뉴에서 우리 팀을 고르고 새 시즌을 시작하세요.</p>${toLeague}`;
  } else {
    const n = nextGame();
    if (isOurGame(n)) {
      const g = n.game;
      body = `<p><b>다음 우리 경기</b> · ${dayName(season, n.day)}<br>${tname(g.home)} (홈) vs ${tname(g.away)} (원정)</p>
        <div class="gate-btns"><button class="small go" data-gate="play">🏐 경기 시작</button>
        <button class="small" data-gate="quick">결과만 보기</button>${toLeague}</div>`;
    } else if (!n) {
      body = `<p>시즌이 끝났어요.</p><p class="note">리그 메뉴에서 순위표와 기록을 보거나 새 시즌을 시작하세요.</p>${toLeague}`;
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
  if (!startOurGame()) return; // js/view/league.js: 다음 우리 경기를 경기 메뉴에 열어요
  if (act === 'quick') startAutoPlay('match', true);
  showTab('game');
});
