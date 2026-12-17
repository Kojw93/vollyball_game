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
  const done = !n || leagueRun.stop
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
    el.innerHTML = `<p class="note">7개 팀이 6라운드 동안 서로 붙는 정규리그예요 (한 팀 36경기, 전체 126경기). 지금은 모든 팀을 CPU가 맡아요.
      경기는 경기 화면과 같은 랠리 시뮬레이션으로 계산해요.</p>
      <button class="small" data-lg="new">새 시즌 시작</button>`;
    return;
  }
  const played = gamesPlayed(), total = gamesTotal();
  const n = nextGame();
  const where = (d) => `${season.days[d].round}라운드 ${dayInRound(season, d)}번째 경기일`;
  let head = `<p class="lg-head"><b>${escapeHtml(season.name)}</b> · ${played}/${total}경기 · ${n ? '다음: ' + where(n.day) : '🏁 정규리그 끝!'}</p>`;
  let ctrl;
  if (leagueRun.on) {
    const c = leagueRun.cur;
    ctrl = `<div class="lg-ctrl"><span class="lg-run">⏳ 계산 중: ${c ? `${where(c.day)} · ${tname(c.game.home)} vs ${tname(c.game.away)} (${played + 1}/${total})` : ''}</span>
      <button class="small stop" data-lg="stop" ${leagueRun.stop ? 'disabled' : ''}>${leagueRun.stop ? '이 경기 끝나면 멈춰요' : '⏹ 멈추기'}</button></div>`;
  } else {
    ctrl = `<div class="lg-ctrl">
      <button class="small" data-lg="day" ${n ? '' : 'disabled'}>다음 경기일</button>
      <button class="small" data-lg="round" ${n ? '' : 'disabled'}>이번 라운드 끝까지</button>
      <button class="small" data-lg="season" ${n ? '' : 'disabled'}>시즌 끝까지</button>
      <button class="link" data-lg="new">새 시즌</button></div>`;
  }
  if (leagueRun.error) ctrl += `<p class="note bad">⚠ ${escapeHtml(leagueRun.error)}</p>`;

  // 순위표
  const st = standings();
  const table = `<h3>순위</h3><div class="scroll"><table class="rec-table lg-table">
    <tr><th>순위</th><th>팀</th><th>경기</th><th>승점</th><th>승</th><th>패</th><th>세트 득/실</th><th>세트 득실률</th><th>점수 득/실</th><th>점수 득실률</th></tr>
    ${st.map((r) => `<tr><td>${r.rank}</td><td class="nm">${escapeHtml(r.name)}</td><td>${r.played}</td><td><b>${r.pts}</b></td><td>${r.w}</td><td>${r.l}</td>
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
      ? `<button class="lg-game played ${leagueSel && leagueSel.day === di && leagueSel.gi === gi ? 'on' : ''}" data-lg-game="${di}:${gi}">${tname(g.home)} <b>${g.res.sets.h}:${g.res.sets.a}</b> ${tname(g.away)}</button>`
      : `<span class="lg-game">${tname(g.home)} vs ${tname(g.away)}</span>`)).join('');
    return `<div class="lg-day"><span class="lg-dno">${dayInRound(season, di)}일차</span>${games}<span class="lg-bye">휴식: ${tname(d.bye)}</span></div>`;
  }).join('');
  const sched = `<h3>일정 · 결과 <small class="note">(결과를 누르면 그 경기 선수별 기록)</small></h3>
    <div class="rec-pick">${rounds}</div>${days}`;

  el.innerHTML = head + ctrl + table + box + sched;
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
    if (season && !confirm('새 시즌을 시작할까요? 지금 시즌 결과는 지워져요.')) return;
    startSeason();
    leagueSel = null; leagueRound = null; leagueRun.error = '';
    renderLeague();
  } else if (act === 'stop') { leagueRun.stop = true; renderLeague(); }
  else if (act === 'close') { leagueSel = null; renderLeague(); }
  else runLeague(act);
});
