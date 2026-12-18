// =====================================================================
//  누르기·터치 처리 파일
//  - 버튼, 코트 터치, 키보드, 체크박스를 받아서 계산 코드의 "명령" 함수(js/core/game.js)를 불러요.
//  - 여기서는 게임 규칙을 정하지 않아요. "무엇을 눌렀는지"만 전해요.
// =====================================================================

window.addEventListener('resize', resize);

// ---------- 메뉴(탭) ----------
document.getElementById('tabs').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tab]');
  if (b) { showTab(b.dataset.tab); b.blur(); }
});

// ---------- 코트 터치 / 큰 버튼 / 스페이스바 ----------
canvas.addEventListener('pointerdown', (ev) => {
  const p = toCourt(ev.clientX, ev.clientY);
  tapCourt(p.x, p.y);
});

btn.addEventListener('click', onAction);
document.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space' || ev.code === 'Enter') {
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT' || ev.target === btn) return;
    if (currentTab !== 'game') return; // 다른 메뉴를 보고 있을 때는 스페이스바로 경기가 진행되지 않게
    ev.preventDefault();
    onAction();
  }
});

// ---------- 감독 모드 지시 버튼 ----------
coachPanelEl.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el) coachAction(el.dataset.act, el.dataset.val);
});

// ---------- 서브 종류 / 세기 ----------
servePickEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-serve]');
  if (b) chooseServe(b.dataset.serve);
});
servePickEl.addEventListener('change', (ev) => {
  if (ev.target.id !== 'otherSel' || !ev.target.value) return;
  chooseServe(ev.target.value);
});
powerPickEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-mode]');
  if (b) choosePower(b.dataset.mode);
});

// ---------- 서브 스킬 트리 ----------
document.getElementById('skillTree').addEventListener('click', (ev) => {
  const node = ev.target.closest('[data-node]');
  if (node) { treeSel = node.dataset.node; renderTree(); return; }
  const lb = ev.target.closest('[data-learn]');
  if (lb) { learnServe(lb.dataset.learn); return; }
  const sb = ev.target.closest('[data-slot]');
  if (sb) { setServeSlot(sb.dataset.slot, treeSel); return; }
  if (ev.target.id === 'spPlus') addSkillPoint();
  if (ev.target.id === 'staminaReset') restoreStamina();
});

// ---------- 기록 / 선수 능력치 ----------
document.getElementById('resetStats').addEventListener('click', resetStats);

document.getElementById('settings').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.know) {
    setOppKnows(el.dataset.know, el.checked);
    return;
  }
  if (!el.dataset.t) return;
  const k = el.dataset.k;
  const v = clampStat(k, el.value);
  if (k !== 'name') el.value = v;
  setPlayerStat(el.dataset.t, +el.dataset.i, k, v);
});

document.getElementById('resetPlayers').addEventListener('click', resetPlayers);

// ---------- 리시브 원 보기 켜기/끄기 (화면에만 영향) ----------
// 범위별 체크박스
document.querySelectorAll('#recvLegend input[data-layer]').forEach((el) => {
  el.checked = display.layers[el.dataset.layer];
  el.addEventListener('change', () => {
    display.layers[el.dataset.layer] = el.checked;
    save('vb_layers_v1', display.layers);
    el.blur();
  });
});
const flipEl = document.getElementById('flipCourt');
flipEl.checked = display.flip;
flipEl.addEventListener('change', () => { display.flip = flipEl.checked; save('vb_flip_v1', display.flip); });
const showRecvEl = document.getElementById('showRecv');
showRecvEl.checked = display.showRecv;
showRecvEl.addEventListener('change', () => {
  display.showRecv = showRecvEl.checked;
  save('vb_showrecv_v1', display.showRecv);
});

// ---------- 팀 고르기 ----------
document.getElementById('teamBox').addEventListener('change', (ev) => {
  const el = ev.target;
  if (!el.dataset.team) return;
  const started = match.setNo > 1 || match.score.our + match.score.opp > 0;
  if (started && !confirm('팀을 바꾸면 지금 경기가 사라지고 1세트 0:0부터 새로 시작해요. 바꿀까요?')) { renderTeams(); return; }
  if (teamLocked()) { alert('경기 메뉴가 리그 경기라서 팀은 리그가 정해요. 경기 메뉴에서 연습 경기로 바꾸면 고를 수 있어요.'); renderTeams(); return; }
  if (!chooseTeam(el.dataset.team, el.value)) ui.hint('⚠ 서브·랠리 중에는 팀을 못 바꿔요');
  renderTeams();
  el.blur();
});

// ---------- 감독 모드 / 선수 모드 바꾸기 ----------
const playSelectEl = document.getElementById('playSelect');
playSelectEl.value = game.play;
playSelectEl.addEventListener('change', () => {
  if (!setPlayMode(playSelectEl.value)) { playSelectEl.value = game.play; return; } // 서브·랠리 중에는 못 바꿈
  playSelectEl.blur();
});

// ---------- 자동 진행 / 세트·경기 처음부터 ----------
// 선수별 기록: 이번 경기 / 지난 경기 / 시즌(팀 고르기), 경기 화면에서 기록 열기
document.getElementById('records').addEventListener('click', (e) => {
  const t = e.target.closest('[data-recteam]');
  if (t) { recTeam = t.dataset.recteam; renderRecords(); return; }
  const b = e.target.closest('[data-recview]');
  if (b) { recView = b.dataset.recview; save('vb_recview_v1', recView); renderRecords(); }
});
document.getElementById('openRecords').addEventListener('click', () => { recView = 'now'; save('vb_recview_v1', recView); showTab('rec'); });

// 자동 진행 (이번 랠리 / 세트 / 경기), 직접 관전 / 결과만 보기, 멈추기
document.getElementById('autoBox').addEventListener('click', (e) => {
  const el = e.target.closest('[data-auto]');
  if (el) { startAutoPlay(el.dataset.auto, autoView.fast); el.blur(); }
});
document.getElementById('autoView').addEventListener('change', (e) => {
  autoView.fast = e.target.value === 'fast';
  save('vb_autoview_v1', e.target.value);
  e.target.blur();
});
document.getElementById('autoStop').addEventListener('click', (e) => { stopAutoPlay(); e.target.blur(); });

const autoNextEl = document.getElementById('autoNext');
autoNextEl.checked = game.autoNext;
autoNextEl.addEventListener('change', () => {
  setAutoNext(autoNextEl.checked);
  autoNextEl.blur();
});
document.getElementById('resetSet').addEventListener('click', () => {
  if (!canChangeMode()) return; // 서브·랠리 중에는 못 바꿈
  if (!confirm('이번 세트를 0:0 부터 다시 시작할까요?')) return;
  resetSet();
});
document.getElementById('resetMatch').addEventListener('click', () => {
  if (!canChangeMode()) return;
  if (!confirm('경기를 1세트 0:0 부터 다시 시작할까요?')) return;
  resetMatch();
});

// ---------- 선수단: 선발 고르기 / 교체 · 리베로 · 작전타임 ----------
document.getElementById('lineupPanel').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.lu) setDraft(+el.dataset.lu, +el.value);
  else if (el.dataset.lulib) setDraftLibero(el.value === '' ? null : +el.value);
  else if (el.dataset.lusys) setDraftSystem(el.value);
});
document.getElementById('lineupPanel').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-ludef]')) draftDefault();
});
document.getElementById('squadBox').addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.sub != null && el.value !== '') doSub(+el.dataset.sub, +el.value);
  else if (el.dataset.opt) setSquadOpt(el.dataset.opt, el.checked);
  else if (el.dataset.sys) changeSystem(el.value);
});
document.getElementById('squadBox').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.dataset.libin != null) doLiberoIn(+b.dataset.libin);
  else if (b.dataset.libout) doLiberoOut();
  else if (b.dataset.to) doTimeout();
});
// 경기 화면의 리베로 알림 ("리베로 빼기" 버튼)
document.getElementById('squadAlert').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-libout]')) doLiberoOut();
});

// 연습 경기 / 리그 경기 (경기 메뉴). 두 경기는 따로 저장돼서 바꿔도 지워지지 않아요
document.getElementById('ctxPick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ctx]');
  if (!b || b.dataset.ctx === gameCtx()) return;
  if (!canChangeMode()) { alert('서브·랠리·자동 진행 중에는 못 바꿔요. 공이 죽은 뒤에 눌러 주세요.'); return; }
  if (b.dataset.ctx === 'practice') { setGameCtx('practice'); return; }
  // 리그 경기: 진행 중이거나 끝난 리그 경기가 있으면 그걸 보여주고, 없으면 다음 우리 경기를 열어요
  if (leaguePending()) { setGameCtx('league'); return; }
  if (isOurGame(nextGame())) {
    if (confirm('다음 우리 리그 경기를 열까요? (하던 연습 경기는 그대로 저장돼 있어요)')) openLeagueGame();
    return;
  }
  if (slotLoad(activeSlot, 'vb_match_v1', null, 'league')) { setGameCtx('league'); return; } // 지난 리그 경기 보기
  alert('지금 할 우리 리그 경기가 없어요. 리그 메뉴에서 시즌을 진행해 주세요.');
  showTab('league');
});
