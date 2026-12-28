// =====================================================================
//  시나리오 화면 (🎬 시나리오 메뉴: 경기 순서 · 결과 · 실제 방송 결과 · 경기별 기록)
//  - 계산은 js/core/scenario.js
//  - 경기 메뉴에서 지금 할 시나리오 경기가 없으면 코트 대신 안내(leagueGate 자리)를 보여줘요 (js/view/home.js renderGate)
// =====================================================================

let scenarioSel = null; // 기록을 보고 있는 경기 번호

const histText = (hist) => hist.map(([o, p]) => `${o}:${p}`).join(', ');
const startersText = (s) => `세터 ${s.S} · 아웃사이드 ${s.OH.join(', ')} · 아포짓 ${s.OP} · 미들 ${s.MB.join(', ')} · 리베로 ${s.L}`;
const wlText = (h) => { const w = setsWon(h); return `${w.our}:${w.opp} ${w.our > w.opp ? '승' : '패'}`; };
// 실제 방송 결과 칸 (결과를 모르면 real 이 null)
const realText = (real) => (real ? `${wlText(real)}<br><small class="note">${histText(real)}</small>` : '<span class="note">아직 결과를 몰라요</span>');

// 점수판 위 한 줄 (js/view/panels.js leagueLine 대신)
function scenarioLine() {
  if (!scenario) return '<p class="sb-league practice">시나리오를 시작하지 않았어요</p>';
  const sc = scenarioInfo(scenario.id);
  const p = scenarioPending();
  if (p != null) return `<p class="sb-league">🎬 ${escapeHtml(sc.title)} · ${p + 1}번째 경기 / ${sc.stages.length} · ${courtNow().name}</p>`;
  if (match.scenarioDone) return `<p class="sb-league">🎬 ${escapeHtml(sc.title)} · 경기 끝 (결과가 시나리오에 들어갔어요)</p>`;
  return '<p class="sb-league practice">지금 할 시나리오 경기가 없어요 · 시나리오 메뉴에서 다음 경기를 여세요</p>';
}

function renderScenario() {
  const el = document.getElementById('scenarioBody');
  if (!el) return;
  if (!scenario) { el.innerHTML = '<p class="note">시나리오가 없어요. 처음 화면에서 새 게임 → 시나리오를 골라 주세요.</p>'; return; }
  const sc = scenarioInfo(scenario.id);
  const res = scenario.results;
  const done = res.filter(Boolean).map((r) => setsWon(r.hist));
  const win = done.filter((w) => w.our > w.opp).length;
  const aired = sc.stages.filter((st) => st.real);
  const realWin = aired.filter((st) => { const w = setsWon(st.real); return w.our > w.opp; }).length;
  const realText2 = `실제 방송 ${realWin}승 ${aired.length - realWin}패${aired.length < sc.stages.length ? ` (방송된 ${aired.length}경기)` : ''}`;
  const p = scenarioPending();
  const busy = !!game.autoPlay;

  let head = `<p class="lg-head"><b>${escapeHtml(sc.title)}</b> · ${escapeHtml(sc.sub)} · 감독 ${escapeHtml(teamInfo(sc.our).coach || '')}<br>
    <span class="note">${escapeHtml(sc.desc)}</span></p>
    <p class="lg-head">우리 성적 <b>${win}승 ${done.length - win}패</b> (${done.length}/${sc.stages.length}경기) · ${realText2}</p>`;

  // 다음 경기 상자
  let ctrl = '';
  if (p != null) {
    const m = match;
    ctrl = `<div class="lg-our"><b>🏐 ${p + 1}번째 경기 진행 중</b> · vs ${tname(sc.stages[p].opp)}<br>
      <span class="note">경기 메뉴에서 하고 있어요 · ${m.setNo}세트${m.over ? ' 끝' : ''} ${m.score.our}:${m.score.opp} (세트 ${m.sets.our}:${m.sets.opp})${busy ? ' · 자동 진행 중…' : ''}</span><br>
      <button class="small" data-sc="go">경기 메뉴로 가기</button>
      <button class="small" data-sc="quick" ${busy ? 'disabled' : ''}>남은 경기 결과만 보기</button></div>`;
  } else if (!scenarioOver()) {
    const st = sc.stages[scenario.stage];
    ctrl = `<div class="lg-our"><b>🏐 ${scenario.stage + 1}번째 경기</b> · vs ${tname(st.opp)} <small class="note">${escapeHtml(teamInfo(st.opp).full)}</small><br>
      <button class="small go" data-sc="play">경기 하러 가기</button>
      <button class="small" data-sc="quick">결과만 보기</button>
      <p class="note">${st.starters ? `실제 이 경기 선발로 시작해요: ${escapeHtml(startersText(st.starters))}` : '이 경기 실제 선발은 아직 몰라서 팀 기본 선발로 시작해요.'}<br>
      1세트 선발 고르기에서 바꿀 수 있어요. 이기든 지든 끝나면 다음 상대가 열려요.</p></div>`;
  } else {
    ctrl = `<div class="lg-our"><b>🏁 시나리오 끝!</b> ${win}승 ${done.length - win}패 (${realText2})<br>
      <button class="small" data-sc="restart">처음부터 다시</button></div>`;
  }

  // 경기 순서
  const rows = sc.stages.map((st, i) => {
    const r = res[i];
    const state = r ? `<b>${wlText(r.hist)}</b><br><small class="note">${histText(r.hist)}</small>`
      : i === p ? '<span class="lg-run">진행 중</span>'
      : i === scenario.stage ? '<span class="lg-run">다음 경기</span>' : '<span class="note">아직</span>';
    const real = realText(st.real);
    return `<tr class="${i === p || (p == null && i === scenario.stage) ? 'mine' : ''}">
      <td>${i + 1}</td><td class="nm">${tname(st.opp)}<br><small class="note">${escapeHtml(teamInfo(st.opp).full)}</small></td>
      <td>${r ? `<button class="lg-game played ${scenarioSel === i ? 'on' : ''}" data-sc-game="${i}">${state}</button>` : state}</td>
      <td>${real}</td></tr>`;
  }).join('');
  const table = `<h3>경기 순서 <small class="note">(우리 결과를 누르면 그 경기 선수별 기록)</small></h3>
    <div class="scroll"><table class="rec-table lg-table sc-table">
    <tr><th>#</th><th>상대</th><th>우리 결과</th><th>실제 방송</th></tr>${rows}</table></div>`;

  let box = '';
  const sr = scenarioSel != null && res[scenarioSel];
  if (sr) {
    box = `<div class="lg-box"><h3>${scenarioSel + 1}번째 경기 · ${tname(sc.our)} ${wlText(sr.hist)} vs ${tname(sc.stages[scenarioSel].opp)}
      <button class="link" data-sc="close">닫기</button></h3>
      ${recMatch(unpackBox(sr.box), `세트 ${histText(sr.hist)}`)}</div>`;
  }

  const note = `<p class="note">${escapeHtml(sc.source || '')}
    능력치는 아직 포지션별 임시값이라 같은 포지션이면 실력이 똑같아요 (밸런스는 나중에).
    ${p == null ? '<button class="link" data-sc="restart">시나리오 처음부터 다시</button>' : ''}</p>`;
  el.innerHTML = head + ctrl + box + table + note;
}

// 다음 시나리오 경기를 경기 메뉴에 열기
function startScenarioGame() {
  if (!canChangeMode()) { alert('지금 경기 메뉴에서 랠리가 진행 중이에요. 끝난 뒤에 다시 눌러 주세요.'); return false; }
  return openScenarioGame();
}

// 경기 메뉴: 지금 할 시나리오 경기가 없을 때 (js/view/home.js renderGate 가 불러요)
function scenarioGateBody() {
  const toMenu = '<button class="small" data-gate="scenario">🎬 시나리오 메뉴로</button>';
  if (!scenario) return `<p>시나리오가 없어요.</p>${toMenu}`;
  const sc = scenarioInfo(scenario.id);
  if (scenarioOver()) return `<p>🏁 시나리오의 경기를 모두 끝냈어요.</p><p class="note">시나리오 메뉴에서 결과를 보거나 처음부터 다시 할 수 있어요.</p>${toMenu}`;
  const st = sc.stages[scenario.stage];
  return `<p><b>${scenario.stage + 1}번째 경기</b> · ${tname(sc.our)} vs ${tname(st.opp)}<br><small class="note">${escapeHtml(teamInfo(st.opp).full)}</small></p>
    <div class="gate-btns"><button class="small go" data-gate="play">🏐 경기 시작</button>
    <button class="small" data-gate="quick">결과만 보기</button>${toMenu}</div>`;
}

document.getElementById('scenario').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sc], [data-sc-game]');
  if (!b || b.disabled) return;
  if (b.dataset.scGame != null) {
    const i = +b.dataset.scGame;
    scenarioSel = scenarioSel === i ? null : i;
    renderScenario();
    return;
  }
  const act = b.dataset.sc;
  if (act === 'play' || act === 'go') { if (startScenarioGame()) showTab('game'); }
  else if (act === 'quick') {
    if (!startScenarioGame()) return;
    startAutoPlay('match', true); // 경기 메뉴의 "이번 경기 · 결과만 보기"와 같아요
    renderScenario();
  } else if (act === 'close') { scenarioSel = null; renderScenario(); }
  else if (act === 'restart') {
    if (!confirm('시나리오를 처음부터 다시 할까요? 지금까지 결과와 우리 팀 선수단(능력치 고친 것)은 지워져요.')) return;
    if (!restartScenario()) { alert('지금 경기 메뉴에서 랠리가 진행 중이에요. 끝난 뒤에 다시 눌러 주세요.'); return; }
    scenarioSel = null;
    renderScenario();
  }
});

applyStageLineup(); // 페이지를 다시 열었을 때도 진행 중인 경기의 실제 선발을 기본 선발로
