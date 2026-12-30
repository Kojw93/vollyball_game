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
  if (pressStart(ev, p)) return; // 선수를 누르면 능력치 창 (js/view/hover.js)
  tapCourt(p.x, p.y);
});

btn.addEventListener('click', onAction);
// 일시정지 · 느리게 · 빠르게 (코트 오른쪽 위 버튼, 키보드 P [ ])
document.getElementById('speedBox').addEventListener('click', (ev) => {
  const c = ev.target.closest('[data-cam]');
  if (c) { nextCam(); renderCam(); c.blur(); return; }
  const b = ev.target.closest('[data-speed]');
  if (!b) return;
  if (b.dataset.speed === 'pause') togglePause();
  else stepSpeed(b.dataset.speed === 'fast' ? 1 : -1);
  b.blur();
});
document.addEventListener('keydown', (ev) => {
  if (currentTab !== 'game' || ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
  if (ev.code === 'KeyP') togglePause();
  else if (ev.code === 'BracketLeft') stepSpeed(-1);
  else if (ev.code === 'BracketRight') stepSpeed(1);
  else if (ev.code === 'KeyV') { nextCam(); renderCam(); }
});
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
  if (el) coachAction(el.dataset.act);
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
  if (lb) { learnServe(lb.dataset.learn, treePlayer()); return; }
  const sb = ev.target.closest('[data-slot]');
  if (sb) { setServeSlot(sb.dataset.slot, treeSel, treePlayer()); return; }
  if (ev.target.id === 'spPlus') addSkillPoint(treePlayer());
});
// 능력치 창(경기 · 선수단)의 "서브"를 누르면 그 선수의 서브 스킬 트리로
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tree]');
  if (!b) return;
  const [team, i, id] = b.dataset.tree.split(':');
  openServeTree(team, game.roster[team][+i], id);
});
document.getElementById('staminaReset').addEventListener('click', restoreStamina);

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
// 코트 체인지: 중계 시점과 다른 시점을 따로 켜고 꺼요
for (const [id, k, store] of [['tvFlip', 'tvFlip', 'vb_tvflip_v1'], ['flipCourt', 'flip', 'vb_flip_v1']]) {
  const el = document.getElementById(id);
  el.checked = display[k];
  el.addEventListener('change', () => { display[k] = el.checked; save(store, display[k]); swapViewChanged(); renderCoach(); el.blur(); });
}
// 하나씩 켜고 끄는 것들: [체크박스 id, display 이름]
for (const [id, key] of [['tvZoom', 'tvZoom'], ['arenaOn', 'arena'], ['crowdOn', 'crowd'], ['paintOn', 'paint'], ['adsOn', 'ads'], ['benchOn', 'bench'], ['lightOn', 'light'],
  ['blurOn', 'blur'], ['bloomOn', 'bloom'], ['slowmoOn', 'slowmo'], ['streakOn', 'streak']]) {
  const el = document.getElementById(id);
  el.checked = display[key];
  el.addEventListener('change', () => { display[key] = el.checked; save(`vb_${key.toLowerCase()}_v1`, display[key]); if (key === 'arena') resize(); el.blur(); });
}
const realBodyEl = document.getElementById('realBodyOn'); // 시험: 실제 신체 비율 선수 (js/view/art.js)
realBodyEl.checked = realBody;
realBodyEl.addEventListener('change', () => { setRealBody(realBodyEl.checked); realBodyEl.blur(); });
const showRecvEl = document.getElementById('showRecv');
showRecvEl.checked = display.showRecv;
showRecvEl.addEventListener('change', () => {
  display.showRecv = showRecvEl.checked;
  save('vb_showrecv_v1', display.showRecv);
});

// ---------- 연습 경기: 팀 다시 고르기 (시작 화면의 팀 고르기 화면으로, js/view/start.js) ----------
document.getElementById('pickTeams').addEventListener('click', () => goStartPage('teams'));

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
  const en = ev.target.closest('[data-en]'), enl = ev.target.closest('[data-enlib]');
  if (en) toggleEntry(+en.dataset.en);
  else if (enl) toggleEntryLibero(+enl.dataset.enlib);
  else if (ev.target.closest('[data-endef]')) entryDefault();
  else if (ev.target.closest('[data-enback]')) reopenEntry();
  else if (ev.target.closest('[data-ludef]')) draftDefault();
  const de = ev.target.closest('[data-def]');
  if (de) setDefSys(de.dataset.def);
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
  if (b.dataset.who) toggleSquadWho(b.dataset.who);
  else if (b.dataset.sqview) setSquadView(b.dataset.sqview);
  else if (b.dataset.def) setDefSys(b.dataset.def);
  else if (b.dataset.libin != null) doLiberoIn(+b.dataset.libin);
  else if (b.dataset.libout) doLiberoOut();
  else if (b.dataset.libsw) doLiberoSwitch(+b.dataset.libsw);
  else if (b.dataset.to) doTimeout();
});
// 경기 화면의 리베로 알림 ("리베로 빼기" 버튼)
document.getElementById('squadAlert').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-libout]')) doLiberoOut();
});

// 시점 버튼 글자 (지금 시점)
function renderCam() {
  const el = document.getElementById('camLabel');
  if (el) el.textContent = ' ' + CAMS[display.cam].label;
}
renderCam();
