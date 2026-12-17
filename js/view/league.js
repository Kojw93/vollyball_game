// =====================================================================
//  리그 화면 (정규리그 메뉴: 순위표 · 일정 · 결과 · 경기별 기록)
//  - 계산은 js/core/league.js, 경기 하나 계산은 따로 도는 계산기(js/sim-worker.js)가 해요.
//    그래서 경기를 계산하는 동안에도 화면은 멈추지 않아요.
// =====================================================================

let simWorker = null;
// 지금 진행 중인 리그 계산. scope: 'day' 다음 경기일 / 'round' 이번 라운드 끝까지 / 'season' 시즌 끝까지
const leagueRun = { on: false, scope: null, stop: false, cur: null, startDay: 0, startRound: 0, error: '' };
let leagueSel = null;   // 기록을 보고 있는 경기 { day, gi }
let leagueRound = null; // 일정에서 보고 있는 라운드 (null = 지금 라운드)

function getSimWorker() {
  if (!simWorker) {
    simWorker = new Worker('js/sim-worker.js');
    simWorker.onmessage = onSimDone;
    simWorker.onerror = (e) => { leagueFail(e.message || '계산기를 열 수 없어요'); };
  }
  return simWorker;
}
function leagueFail(msg) {
  Object.assign(leagueRun, { on: false, cur: null, error: msg });
  renderLeague();
}
function runLeague(scope) {
  if (leagueRun.on || !season) return;
  const n = nextGame();
  if (!n) return;
  Object.assign(leagueRun, { on: true, scope, stop: false, error: '', startDay: n.day, startRound: season.days[n.day].round });
  leagueRound = null;
  leagueStep();
}
function leagueStep() {
  const n = nextGame();
  const done = !n || leagueRun.stop || isOurGame(n) // 우리 경기 차례면 멈춰요
    || (leagueRun.scope === 'day' && n.day !== leagueRun.startDay)
    || (leagueRun.scope === 'round' && season.days[n.day].round !== leagueRun.startRound);
  if (done) { Object.assign(leagueRun, { on: false, cur: null }); renderLeague(); return; }
  leagueRun.cur = n;
  renderLeague();
  try {
    getSimWorker().postMessage({ id: `${n.day}:${n.gi}`, home: n.game.home, away: n.game.away });
  } catch (e) { leagueFail(String(e.message || e)); }
}
function onSimDone(e) {
  const { id, res, error } = e.data;
  if (error) { leagueFail(error); return; }
  const [d, gi] = id.split(':').map(Number);
  if (!season || !season.days[d] || season.days[d].games[gi].res) { leagueStep(); return; } // 그사이 새 시즌을 만들었으면 버려요
  recordGame(season, d, gi, res);
  leagueStep();
}

const tname = (id) => escapeHtml(teamInfo(id).name);
const setsText = (hist) => hist.map(([h, a]) => `${h}:${a}`).join(', ');
const fmtRate = (v) => (v === Infinity ? 'MAX' : v.toFixed(3));

function renderLeague() {
  const el = document.getElementById('leagueBody');
  if (!el) return;
  if (!season) {
    el.innerHTML = newSeasonForm();
    return;
  }
  const played = gamesPlayed(), total = gamesTotal();
  const n = nextGame();
  const where = (d) => `${season.days[d].round}라운드 ${dayInRound(season, d)}번째 경기일`;
  const st = standings();
  const myRow = season.my && st.find((r) => r.id === season.my);
  let head = `<p class="lg-head"><b>${escapeHtml(season.name)}</b> · ${myRow ? `우리 팀 <b>${tname(season.my)}</b> (${myRow.rank}위) · ` : 'CPU끼리 · '}${played}/${total}경기 · ${n ? '다음: ' + where(n.day) : '🏁 정규리그 끝!'}</p>`;
  const ours = !leagueRun.on && isOurGame(n);
  let ctrl;
  if (leagueRun.on) {
    const c = leagueRun.cur;
    ctrl = `<div class="lg-ctrl"><span class="lg-run">⏳ 계산 중: ${c ? `${where(c.day)} · ${tname(c.game.home)} vs ${tname(c.game.away)} (${played + 1}/${total})` : ''}</span>
      <button class="small stop" data-lg="stop" ${leagueRun.stop ? 'disabled' : ''}>${leagueRun.stop ? '이 경기 끝나면 멈춰요' : '⏹ 멈추기'}</button></div>`;
  } else {
    ctrl = `<div class="lg-ctrl">
      <button class="small" data-lg="day" ${n && !ours ? '' : 'disabled'}>다음 경기일</button>
      <button class="small" data-lg="round" ${n && !ours ? '' : 'disabled'}>이번 라운드 끝까지</button>
      <button class="small" data-lg="season" ${n && !ours ? '' : 'disabled'}>${season.my ? '다음 우리 경기까지' : '시즌 끝까지'}</button>
      <button class="link" data-lg="new">새 시즌</button></div>`;
    if (season.my) ctrl += '<p class="note">우리 경기 차례가 오면 멈춰요. 같은 날 다른 두 경기는 먼저 계산해요.</p>';
  }
  if (ours) ctrl += ourGameBox(n, where(n.day));
  if (leagueRun.error) ctrl += `<p class="note bad">⚠ ${escapeHtml(leagueRun.error)}</p>`;

  // 순위표
  const table = `<h3>순위</h3><div class="scroll"><table class="rec-table lg-table">
    <tr><th>순위</th><th>팀</th><th>경기</th><th>승점</th><th>승</th><th>패</th><th>세트 득/실</th><th>세트 득실률</th><th>점수 득/실</th><th>점수 득실률</th></tr>
    ${st.map((r) => `<tr class="${r.id === season.my ? 'mine' : ''}"><td>${r.rank}</td><td class="nm">${escapeHtml(r.name)}</td><td>${r.played}</td><td><b>${r.pts}</b></td><td>${r.w}</td><td>${r.l}</td>
      <td>${r.setW}/${r.setL}</td><td>${fmtRate(r.setRate)}</td><td>${r.ptW}/${r.ptL}</td><td>${fmtRate(r.ptRate)}</td></tr>`).join('')}
  </table></div>`;

  // 고른 경기의 선수별 기록
  let box = '';
  const sg = leagueSel && season.days[leagueSel.day] && season.days[leagueSel.day].games[leagueSel.gi];
  if (sg && sg.res) {
    const r = sg.res;
    box = `<div class="lg-box"><h3>${where(leagueSel.day)} · ${tname(sg.home)} ${r.sets.h} : ${r.sets.a} ${tname(sg.away)}
      <button class="link" data-lg="close">닫기</button></h3>
      ${recMatch(unpackBox(r.box), `세트 ${setsText(r.hist)}`, { our: '🏠 홈', opp: '✈️ 원정' })}</div>`;
  }

  // 일정 (라운드 하나씩)
  const curRound = n ? season.days[n.day].round : season.rounds;
  const showR = leagueRound || curRound;
  const rounds = Array.from({ length: season.rounds }, (_, k) => k + 1)
    .map((r) => `<button class="small ${r === showR ? 'on' : ''}" data-lg-round="${r}">${r}R</button>`).join('');
  const days = season.days.map((d, di) => ({ d, di })).filter(({ d }) => d.round === showR).map(({ d, di }) => {
    const games = d.games.map((g, gi) => (g.res
      ? `<button class="lg-game played ${isMine(g, season.my) ? 'mine' : ''} ${leagueSel && leagueSel.day === di && leagueSel.gi === gi ? 'on' : ''}" data-lg-game="${di}:${gi}">${tname(g.home)} <b>${g.res.sets.h}:${g.res.sets.a}</b> ${tname(g.away)}</button>`
      : `<span class="lg-game ${isMine(g, season.my) ? 'mine' : ''}">${tname(g.home)} vs ${tname(g.away)}</span>`)).join('');
    return `<div class="lg-day"><span class="lg-dno">${dayInRound(season, di)}일차</span>${games}<span class="lg-bye">휴식: ${tname(d.bye)}</span></div>`;
  }).join('');
  const sched = `<h3>일정 · 결과 <small class="note">(결과를 누르면 그 경기 선수별 기록)</small></h3>
    <div class="rec-pick">${rounds}</div>${days}`;

  el.innerHTML = head + ctrl + table + box + sched;
}

// 새 시즌: 우리 팀 고르기 (없으면 CPU끼리)
function newSeasonForm() {
  return `<p class="note">7개 팀이 6라운드 동안 서로 붙는 정규리그예요 (한 팀 36경기, 전체 126경기).
    우리 팀을 고르면 우리 경기는 경기 메뉴에서 직접 하거나 자동 진행·결과만 보기로 하고, 다른 경기는 CPU가 계산해요.
    경기는 모두 경기 화면과 같은 랠리 시뮬레이션이에요.</p>
    <label class="lg-pick">우리 팀 <select id="lgMy">
      ${TEAM_DATA.map((t) => `<option value="${t.id}" ${t.id === game.teams.our ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
      <option value="">없음 (CPU끼리 리그)</option></select></label>
    <button class="small" data-lg="start">새 시즌 시작</button>`;
}
// 우리 경기 차례
function ourGameBox(n, where) {
  const g = n.game;
  const vs = `${tname(g.home)} (홈) vs ${tname(g.away)} (원정)`;
  const p = leaguePending();
  const busy = !!game.autoPlay;
  if (p) {
    const m = match;
    return `<div class="lg-our"><b>🏐 우리 경기 진행 중</b> · ${where} · ${vs}<br>
      <span class="note">경기 메뉴에서 하고 있어요 · ${m.setNo}세트${m.over ? ' 끝' : ''} ${m.score.our}:${m.score.opp} (세트 ${m.sets.our}:${m.sets.opp})${busy ? ' · 자동 진행 중…' : ''}</span><br>
      <button class="small" data-lg="go">경기 메뉴로 가기</button>
      <button class="small" data-lg="quick" ${busy ? 'disabled' : ''}>남은 경기 결과만 보기</button></div>`;
  }
  return `<div class="lg-our"><b>🏐 우리 경기 차례</b> · ${where} · ${vs}<br>
    <button class="small" data-lg="play">경기 하러 가기</button>
    <button class="small" data-lg="quick">결과만 보기</button>
    <p class="note">경기 하러 가면 경기 메뉴에서 직접 하거나 자동 진행 버튼을 쓸 수 있어요.</p></div>`;
}
// 우리 경기 열기 (경기 메뉴에서 하던 연습 경기는 사라져요)
function startOurGame() {
  if (leaguePending()) return true;
  if (!canChangeMode()) { alert('지금 경기 메뉴에서 랠리가 진행 중이에요. 끝난 뒤에 다시 눌러 주세요.'); return false; }
  const m = match;
  const started = m.setNo > 1 || m.score.our + m.score.opp > 0;
  if (started && !m.matchOver && !confirm('경기 메뉴에서 하던 경기가 사라지고 리그 경기를 시작해요. 괜찮을까요?')) return false;
  return openLeagueGame();
}

// 버튼
document.getElementById('league').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lg], [data-lg-round], [data-lg-game]');
  if (!b) return;
  if (b.dataset.lgRound) { leagueRound = +b.dataset.lgRound; renderLeague(); return; }
  if (b.dataset.lgGame) {
    const [day, gi] = b.dataset.lgGame.split(':').map(Number);
    leagueSel = leagueSel && leagueSel.day === day && leagueSel.gi === gi ? null : { day, gi };
    renderLeague();
    return;
  }
  const act = b.dataset.lg;
  if (act === 'new') {
    if (leagueRun.on) return;
    if (!confirm('새 시즌을 만들까요? 지금 시즌 결과는 지워져요.')) return;
    season = null; saveSeason();
    leagueSel = null; leagueRound = null; leagueRun.error = '';
    renderLeague();
  } else if (act === 'start') {
    startSeason(document.getElementById('lgMy').value || null);
    leagueSel = null; leagueRound = null; leagueRun.error = '';
    renderLeague();
  } else if (act === 'play') { if (startOurGame()) showTab('game'); }
  else if (act === 'go') showTab('game');
  else if (act === 'quick') {
    if (!startOurGame()) return;
    startAutoPlay('match', true); // 경기 메뉴의 "이번 경기 · 결과만 보기"와 같아요
    renderLeague();
  } else if (act === 'stop') { leagueRun.stop = true; renderLeague(); }
  else if (act === 'close') { leagueSel = null; renderLeague(); }
  else runLeague(act);
});
