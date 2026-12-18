// =====================================================================
//  처음 화면 (리그 / 연습 경기 고르기)
//  - 페이지를 열면 먼저 이 화면이 나와요. 고른 쪽으로 들어가면 그쪽 메뉴만 보여요.
//    연습 경기: 처음 · 경기 · 선수단 · 팀 · 서브 · 기록 · 능력치 · 도움말
//    리그:     처음 · 리그 · 경기 · 선수단 · 서브 · 기록 · 능력치 · 도움말
//    (메뉴 버튼의 data-modes 로 정해요. 없으면 둘 다에 보여요)
//  - 리그/연습 경기를 고르면 그 종류의 세이브 슬롯을 골라요. 슬롯 하나에는 하나만 저장돼요 (js/view/slots.js).
//  - 리그에서 지금 할 우리 경기가 없으면 경기 메뉴에 코트 대신 안내(leagueGate)를 보여줘요.
// =====================================================================

const MODE_NAME = { practice: '🏐 연습 경기', league: '🗓️ 리그' };
let leagueEndOpen = false; // 방금 끝난 리그 경기 결과를 경기 메뉴에서 보고 있는지 (메뉴를 떠나면 false)

// 메뉴 버튼·제목을 지금 모드에 맞게 (showTab 이 불러요)
function applyMode() {
  document.body.classList.toggle('at-home', !appMode); // 모드·서버 고르기는 리그·연습 경기에 들어가야 보여요
  document.body.dataset.mode = appMode || '';
  document.getElementById('modeTitle').textContent = appMode ? MODE_NAME[appMode] : '🏐 배구 감독';
  document.getElementById('tabs').hidden = currentTab === 'home';
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => {
    const modes = b.dataset.modes ? b.dataset.modes.split(' ') : null;
    b.hidden = appMode ? !!modes && !modes.includes(appMode) : !['home', 'help'].includes(b.dataset.tab);
  });
}

// 리그 / 연습 경기로 들어가기 (지금 슬롯이 그 종류일 때만. 아니면 슬롯 고르기로)
function enterMode(m) {
  if (slotType(activeSlot) !== m) { pickSlotFor(m); return; } // js/view/slots.js
  appMode = m;
  showTab(MODE_HOME_TAB[m]);
}

// ---------- 처음 화면 ----------
//  리그 / 연습 경기 카드를 누르면 그 종류의 세이브 슬롯을 골라요 (슬롯 하나에는 하나만 저장돼요)
function renderHome() {
  const el = document.getElementById('homeBody');
  if (!el) return;
  const slots = allSlots();
  const empty = slots.filter((x) => !x.type).length;
  const list = (type) => {
    const mine = slots.filter((x) => x.type === type);
    const rows = mine.map((x) => `<span class="hc-slot">슬롯 ${x.n}: ${slotLines(x)[0] || ''}</span>`).join('');
    return (rows || '<span class="hc-slot note">저장된 슬롯 없음</span>') + (empty ? `<span class="hc-slot note">빈 슬롯 ${empty}개 (새로 시작할 수 있어요)</span>` : '');
  };
  const card = (mode, title, desc) => `<button class="home-card" data-mode="${mode}">
      <span class="hc-title">${title}</span>
      <span class="hc-desc">${desc}</span>
      <span class="hc-now">${list(mode)}</span>
      <span class="hc-go">슬롯 고르기 ›</span></button>`;
  const cur = slots[activeSlot - 1];
  const cont = cur && cur.type
    ? `<button class="home-continue" data-continue="${cur.type}">▶ 이어하기 · 슬롯 ${cur.n} ${TYPE_NAME[cur.type]}<small>${slotLines(cur)[0] || ''}</small></button>` : '';
  el.innerHTML = `${cont}<p class="home-ask">무엇을 할까요?</p>
    <div class="home-cards">
      ${card('league', '🗓️ 리그', 'V-리그 여자부 7개 팀 정규리그 · 봄배구. 우리 팀 경기는 직접 하고, 다른 경기는 CPU가 계산해요.')}
      ${card('practice', '🏐 연습 경기', '두 팀을 마음대로 골라 한 경기씩 해요. 리그 기록에는 안 들어가요.')}
    </div>
    <div class="home-more">
      <button class="small" data-home="save">💾 세이브 슬롯 모두 보기</button>
      <button class="small" data-home="help">❓ 도움말</button>
    </div>
    <p class="note">세이브 슬롯 하나에는 리그 또는 연습 경기 중 하나만 저장돼요.</p>`;
}
document.getElementById('homeBody').addEventListener('click', (e) => {
  const k = e.target.closest('[data-continue]');
  if (k) { enterMode(k.dataset.continue); return; }
  const c = e.target.closest('[data-mode]');
  if (c) { pickSlotFor(c.dataset.mode); return; }
  const b = e.target.closest('[data-home]');
  if (b) { if (b.dataset.home === 'save') slotPick = null; showTab(b.dataset.home); }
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
