// =====================================================================
//  리그 화면 (순위표 · 일정 · 결과 · 경기별 기록)
//  - 연봉 · 계약 · 이적시장은 js/view/market.js
//  - 선수 랭킹 · 시상식 · 역대 시즌 · 시즌 고르기는 js/view/league-more.js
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
  const d = season.days[n.day];
  Object.assign(leagueRun, { on: true, scope, stop: false, error: '', startDay: n.day, startRound: dayKey(d), startPost: !!d.post });
  leagueRound = null;
  leagueStep();
}
function leagueStep() {
  const n = nextGame();
  const done = !n || leagueRun.stop || isOurGame(n) // 우리 경기 차례면 멈춰요
    || (leagueRun.scope === 'day' && n.day !== leagueRun.startDay)
    || (leagueRun.scope === 'round' && dayKey(season.days[n.day]) !== leagueRun.startRound)
    || (leagueRun.scope === 'season' && !!season.days[n.day].post !== leagueRun.startPost); // 정규리그 → 봄배구로 넘어갈 때 멈춰요
  if (done) { Object.assign(leagueRun, { on: false, cur: null }); renderLeague(); return; }
  leagueRun.cur = n;
  renderLeague();
  try {
    getSimWorker().postMessage({ id: `${n.day}:${n.gi}`, home: n.game.home, away: n.game.away, format: matchFormat, squads: leagueSquads });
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

const tname = (id) => (id ? escapeHtml(teamInfo(id).name) : '?');
const dayKey = (d) => d.post || d.round; // "이번 라운드 끝까지"의 단위 (봄배구는 시리즈)
const setsText = (hist) => hist.map(([h, a]) => `${h}:${a}`).join(', ');
const fmtRate = (v) => (v === Infinity ? 'MAX' : v.toFixed(3));

let awardShown = null; // 이번 시즌 시상식을 이미 보여줬는지 (null = 게임을 막 열었어요)
function renderLeague() {
  const el = document.getElementById('leagueBody');
  if (!el) return;
  if (bigError) { el.innerHTML = `<p class="note bad">⚠ ${bigError}</p>`; return; }
  amaPump(); // 고교·대학·실업 경기도 V-리그가 진행된 만큼 뒤에서 (js/view/draft.js)
  if (awardShown === null) awardShown = !!(season && season.awards);
  if (season && season.awards && !awardShown) { awardShown = true; leaguePast = null; leagueTab = 'award'; rankSel = null; } // 우승 팀이 나오면 시상식으로
  const S = viewSeason();
  const past = S !== season;
  const tabs = season || leagueHistory.length || marketOpen() ? leagueTabs() : '';
  if (leagueTab === 'market') { el.innerHTML = tabs + renderMarket(); return; } // js/view/market.js
  if (leagueTab === 'ama') { el.innerHTML = tabs + renderAmateur(); return; } // js/view/draft.js
  if (leagueTab === 'past') { el.innerHTML = tabs + renderPast(); return; }
  if (!S) {
    el.innerHTML = tabs + (leagueTab === 'table' ? (marketOpen() ? '<div class="lg-our"><b>🔁 이적시장이 열려 있어요</b><br><button class="small go" data-lg-tab="market">이적시장으로 가기</button></div>' : newSeasonForm()) : '<p class="note">새 시즌을 아직 시작하지 않았어요. 위에서 지난 시즌을 고르면 그 시즌을 볼 수 있어요.</p>');
    return;
  }
  const head = leagueHead(S);
  const ctrl = past ? '' : leagueCtrl();
  const body = leagueTab === 'rank' ? renderRanks(S) : leagueTab === 'award' ? renderAwards(S) : leagueTable(S);
  el.innerHTML = tabs + head + ctrl + body;
}
// 맨 위 한 줄: 시즌 이름 · 우리 팀 순위 · 어디까지 했는지
function leagueHead(S) {
  const n = nextGame(S);
  const myRow = S.my && standings(S).find((r) => r.id === S.my);
  const P = S.post;
  const status = P && P.champion ? `🏆 ${tname(P.champion)} 우승!` : n ? '다음: ' + dayName(S, n.day) : '🏁 시즌 끝!';
  return `<p class="lg-head"><b>${escapeHtml(S.name)}</b> · ${myRow ? `우리 팀 <b>${tname(S.my)}</b> (${myRow.rank}위) · ` : 'CPU끼리 · '}정규리그 ${gamesPlayed(S)}/${gamesTotal(S)}경기 · ${status}</p>`;
}
// 진행 버튼 (지금 시즌만)
function leagueCtrl() {
  const played = gamesPlayed(), total = gamesTotal();
  const n = nextGame();
  const where = (d) => dayName(season, d);
  const P = season.post;
  const ours = !leagueRun.on && isOurGame(n);
  let ctrl;
  if (leagueRun.on) {
    const c = leagueRun.cur;
    ctrl = `<div class="lg-ctrl"><span class="lg-run">⏳ 계산 중: ${c ? `${where(c.day)} · ${tname(c.game.home)} vs ${tname(c.game.away)} (${played + 1}/${total})` : ''}</span>
      <button class="small stop" data-lg="stop" ${leagueRun.stop ? 'disabled' : ''}>${leagueRun.stop ? '이 경기 끝나면 멈춰요' : '⏹ 멈추기'}</button></div>`;
  } else if (!n) {
    ctrl = '<div class="lg-ctrl"><button class="small go" data-lg="new">▶ 다음 시즌으로</button><span class="note">이번 시즌은 "역대 시즌"에 남아요</span></div>';
  } else {
    const inPost = !!P;
    const can = n && !ours ? '' : 'disabled';
    ctrl = `<div class="lg-ctrl">
      <button class="small" data-lg="day" ${can}>${inPost ? '다음 경기' : '다음 경기일'}</button>
      <button class="small" data-lg="round" ${can}>${inPost ? '이번 시리즈 끝까지' : '이번 라운드 끝까지'}</button>
      <button class="small" data-lg="season" ${can}>${season.my ? '다음 우리 경기까지' : inPost ? '봄배구 끝까지' : '정규리그 끝까지'}</button>
      <button class="link" data-lg="new">시즌 다시 시작</button></div>`;
    if (season.my) ctrl += '<p class="note">우리 경기 차례가 오면 멈춰요. 같은 날 다른 두 경기는 먼저 계산해요.</p>';
  }
  if (ours) ctrl += ourGameBox(n, where(n.day));
  if (leagueSaveFail) ctrl += '<p class="note bad">⚠ 저장 공간이 모자라서 리그가 저장되지 않고 있어요. 기기의 저장 공간을 비우거나 안 쓰는 세이브 슬롯을 지워 주세요.</p>';
  if (leagueRun.error) ctrl += `<p class="note bad">⚠ ${escapeHtml(leagueRun.error)}</p>`;
  return ctrl;
}
// 순위표 · 대진 · 일정 (S = 보고 있는 시즌)
function leagueTable(S) {
  const n = nextGame(S);
  const where = (d) => dayName(S, d);
  const st = standings(S);
  const P = S.post;
  // 순위표
  const table = `<h3>순위</h3><div class="scroll"><table class="rec-table lg-table">
    <tr><th>순위</th><th>팀</th><th>경기</th><th>승점</th><th>승</th><th>패</th><th>세트 득/실</th><th>세트 득실률</th><th>점수 득/실</th><th>점수 득실률</th></tr>
    ${st.map((r) => `<tr class="${r.id === S.my ? 'mine' : ''}"><td>${r.rank}</td><td class="nm">${escapeHtml(r.name)}</td><td>${r.played}</td><td><b>${r.pts}</b></td><td>${r.w}</td><td>${r.l}</td>
      <td>${r.setW}/${r.setL}</td><td>${fmtRate(r.setRate)}</td><td>${r.ptW}/${r.ptL}</td><td>${fmtRate(r.ptRate)}</td></tr>`).join('')}
  </table></div>`;

  // 고른 경기의 선수별 기록
  let box = '';
  const sg = leagueSel && S.days[leagueSel.day] && S.days[leagueSel.day].games[leagueSel.gi];
  if (sg && sg.res) {
    const r = sg.res;
    const bx = r.box || pastBox(S, leagueSel.day, leagueSel.gi); // 지난 시즌 정규리그 기록표는 그때 불러와요
    box = `<div class="lg-box"><h3>${where(leagueSel.day)} · ${tname(sg.home)} ${r.sets.h} : ${r.sets.a} ${tname(sg.away)}
      <button class="link" data-lg="close">닫기</button></h3>
      ${bx ? recMatch(unpackBox(bx, S === season ? leagueSquads : S.squads || null), `세트 ${setsText(r.hist)}`, { our: '🏠 홈', opp: '✈️ 원정' })
    : `<p class="note">세트 ${setsText(r.hist)}<br>${bx === undefined ? '⏳ 선수별 기록을 불러오는 중…' : '선수별 기록을 찾을 수 없어요.'}</p>`}</div>`;
  }

  // 일정 (라운드 하나씩)
  const curRound = n ? S.days[n.day].round : S.rounds;
  const showR = leagueRound || curRound;
  const rounds = Array.from({ length: S.rounds + (P ? 1 : 0) }, (_, k) => k + 1)
    .map((r) => `<button class="small ${r === showR ? 'on' : ''}" data-lg-round="${r}">${r > S.rounds ? '🌸 봄배구' : r + 'R'}</button>`).join('');
  const days = S.days.map((d, di) => ({ d, di })).filter(({ d }) => d.round === showR).map(({ d, di }) => {
    const games = d.games.map((g, gi) => (g.res
      ? `<button class="lg-game played ${isMine(g, S.my) ? 'mine' : ''} ${leagueSel && leagueSel.day === di && leagueSel.gi === gi ? 'on' : ''}" data-lg-game="${di}:${gi}">${tname(g.home)} <b>${g.res.sets.h}:${g.res.sets.a}</b> ${tname(g.away)}</button>`
      : `<span class="lg-game ${isMine(g, S.my) ? 'mine' : ''}">${tname(g.home)} vs ${tname(g.away)}</span>`)).join('');
    if (d.post) return `<div class="lg-day"><span class="lg-dno wide">${POST_RULES.STAGES[d.post].short} ${d.no}차전</span>${games}</div>`;
    return `<div class="lg-day"><span class="lg-dno">${dayInRound(S, di)}일차</span>${games}${d.bye ? `<span class="lg-bye">휴식: ${tname(d.bye)}</span>` : ''}</div>`;
  }).join('');
  const sched = `<h3>일정 · 결과 <small class="note">(결과를 누르면 그 경기 선수별 기록)</small></h3>
    <div class="rec-pick">${rounds}</div>${days}`;

  return postBracket(S) + table + previewBox(S) + box + sched;
}

// 봄배구 대진 (정규리그가 끝나면 보여요)
function postBracket(S) {
  const P = S.post;
  if (!P) return '';
  const rank = (id) => P.seeds.indexOf(id) + 1;
  const team = (id) => (id ? `${rank(id)}위 <b class="${id === S.my ? 'mine' : ''}">${tname(id)}</b>` : '<span class="note">(기다리는 중)</span>');
  const rows = ['semi', 'po', 'final'].map((stage) => {
    const R = POST_RULES.STAGES[stage];
    const fmt = R.wins === 1 ? '단판' : `${R.wins * 2 - 1}판 ${R.wins}선승`;
    if (stage === 'semi' && !P.semi) {
      return `<li><span class="lg-st">${R.name}</span> <span class="note">안 열려요 (3·4위 승점 차가 ${POST_RULES.SEMI_GAP}점보다 커서 3위가 플레이오프로 바로)</span></li>`;
    }
    const x = postSeries(S, stage);
    const score = x.b && x.played ? ` <b>${x.win[x.a]} : ${x.win[x.b]}</b>` : '';
    const done = x.winner ? ` → <b>${tname(x.winner)}</b> ${stage === 'final' ? '🏆 우승' : '진출'}` : '';
    return `<li><span class="lg-st">${R.name}</span> <small class="note">${fmt}</small> ${team(x.a)} vs ${team(x.b)}${score}${done}</li>`;
  }).join('');
  return `<div class="lg-post"><h3>🌸 봄배구 <small class="note">(정규리그 1위는 챔피언결정전 직행 · 3·4위가 승점 ${POST_RULES.SEMI_GAP}점 차 이내면 준플레이오프)</small></h3><ul>${rows}</ul></div>`;
}

// 새 시즌: 리그 규칙(라운드 수)과 우리 팀 고르기 (없으면 CPU끼리)
let pickMy;            // 고르는 중인 우리 팀 ('' = 없음, undefined = 아직 안 눌렀어요)
let pickRounds = null; // 고르는 중인 라운드 수
let pickMarket = null; // 고르는 중인 이적시장 시작 시즌 (js/view/market.js)
function newSeasonForm() {
  const last = leagueHistory.length ? leagueHistory[leagueHistory.length - 1].my : game.teams.our; // 지난 시즌에 고른 팀
  const my = pickMy === undefined ? last || '' : pickMy;
  const lastRounds = pickRounds || (leagueHistory.length ? leagueHistory[leagueHistory.length - 1].rounds : LEAGUE_RULES.ROUNDS); // 지난 시즌 라운드 수
  const n = TEAM_DATA.length;
  return `<h3>${seasonName(nextSeasonYear())}</h3><p class="note">7개 팀이 라운드마다 서로 한 번씩 붙는 정규리그예요. 정규리그가 끝나면 상위 팀끼리 봄배구(포스트시즌)를 해요.
    우리 팀을 고르면 우리 경기는 경기 메뉴에서 직접 하거나 자동 진행·결과만 보기로 하고, 다른 경기는 CPU가 계산해요.
    경기는 모두 경기 화면과 같은 랠리 시뮬레이션이에요.</p>
    <p><label class="lg-pick">정규리그 <select id="lgRounds">
      ${LEAGUE_RULES.ROUND_CHOICES.map((r) => `<option value="${r}" ${r === lastRounds ? 'selected' : ''}>${r}라운드 · 팀당 ${r * (n - 1)}경기${r === LEAGUE_RULES.ROUNDS ? ' (실제)' : ''}</option>`).join('')}</select></label>
      <span class="note" style="display:inline-block">시즌을 시작하면 그 시즌 동안은 못 바꿔요.</span></p>
    ${marketStartPick()}
    <h3>우리 팀 고르기</h3>
    ${teamPickBox(my)}
    ${previewBox(null)}`;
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
// 우리 경기 열기 (경기 메뉴가 리그 경기 쪽으로 바뀌어요. 하던 연습 경기는 따로 저장돼 있어요)
function startOurGame() {
  if (!canChangeMode()) { alert('지금 경기 메뉴에서 랠리가 진행 중이에요. 끝난 뒤에 다시 눌러 주세요.'); return false; }
  if (leaguePending()) return setGameCtx('league');
  return openLeagueGame();
}

// 버튼
document.getElementById('league').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-lg], [data-lg-round], [data-lg-game], [data-lg-team]');
  if (!b) return;
  if (b.dataset.lgTeam != null) { // 새 시즌: 팀을 누르면 그 팀 분석이 나와요
    pickMy = b.dataset.lgTeam;
    pickRounds = +document.getElementById('lgRounds').value;
    renderLeague();
    return;
  }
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
    if (season.post && season.post.champion) { // 끝난 시즌은 보관하고 다음 시즌으로
      b.disabled = true; // 보관하는 동안 두 번 누르지 않게
      if (!await archiveSeason()) { alert('이번 시즌을 보관하지 못했어요. 시즌은 그대로 있어요. 기기의 저장 공간을 비우고 다시 눌러 주세요.'); renderLeague(); return; }
    } else {
      if (!confirm('시즌을 처음부터 다시 시작할까요? 아직 안 끝난 이번 시즌 결과와 이적은 지워지고, 역대 시즌에도 안 남아요.')) return;
      season = null; saveSeason(); undoBook(); // 이적시장도 열기 전으로
    }
    pickSeason(null); leagueTab = 'table'; awardShown = false; leagueRun.error = '';
    renderLeague();
  } else if (act === 'start') {
    const first = document.getElementById('lgMarket');
    if (beginSeason(b.dataset.my || null, +document.getElementById('lgRounds').value, first ? first.value : undefined)) leagueTab = 'market';
    mkMsg = ''; mkPos = '';
    pickMy = undefined; pickRounds = null; pickMarket = null;
    pickSeason(null); awardShown = false; leagueRun.error = '';
    renderLeague();
  } else if (act === 'play') { if (startOurGame()) showTab('game'); }
  else if (act === 'go') { if (startOurGame()) showTab('game'); }
  else if (act === 'quick') {
    if (!startOurGame()) return;
    startAutoPlay('match', true); // 경기 메뉴의 "이번 경기 · 결과만 보기"와 같아요
    renderLeague();
  } else if (act === 'stop') { leagueRun.stop = true; renderLeague(); }
  else if (act === 'close') { leagueSel = null; renderLeague(); }
  else runLeague(act);
});
