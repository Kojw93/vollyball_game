// =====================================================================
//  선수별 기록 화면 (이번 경기 / 지난 경기 / 시즌)
//  - 기록을 세는 곳은 js/core/stats.js. 리그·시나리오의 경기별 기록 표도 여기 recMatch 를 써요.
// =====================================================================

// ---------- 선수별 기록 (js/core/stats.js) ----------
let recView = load('vb_recview_v1', 'now'); // 이번 경기(now) / 지난 경기(last) / 시즌(season)
if (recView === 'career') recView = 'season';
let recTeam = null; // 시즌 기록에서 보고 있는 팀 (null = 우리 팀 또는 1위 팀)
// 기록표 하나 (lines = { 등번호: 기록 줄 }, crown = 트리플크라운 표시할지)
function recTable(lines, crown) {
  const tb = statTable(lines);
  if (!tb.rows.length) return '<p class="note">아직 기록이 없어요.</p>';
  const c = (v, g = '') => `<td class="${g}${v === 0 || v === '0/0' || v === '0%' ? ' zero' : ''}">${v}</td>`;
  const typeCells = (r) => ATK_TYPES.map(([k], j) => c(`${r.t[k].k}/${r.t[k].a}`, j ? '' : 'g')).join('');
  const row = (r, sum) => `<tr class="${sum ? 'sum' : ''}">
    <td class="nm">${r.num}</td><td class="nm">${escapeHtml(r.name)}${crown && !sum && tripleCrown(r) ? ' <span class="crown">👑 트리플크라운</span>' : ''}</td><td class="nm">${r.pos || ''}</td>
    ${c(r.sets)}${c(r.pts, 'g')}
    ${c(r.atk, 'g')}${c(r.kill)}${c(r.atkE)}${c(r.atkB)}${c(r.atkPct + '%')}${c(sum ? '' : r.share + '%')}
    ${typeCells(r)}
    ${c(r.sv, 'g')}${c(r.ace)}${c(r.svE)}${c(r.svPS)}
    ${c(r.blkA, 'g')}${c(r.blk)}${c(r.blkE)}${c(r.blkPS)}
    ${c(r.digA, 'g')}${c(r.dig)}${c(r.digPS)}
    ${c(r.setA, 'g')}${c(r.set)}${c(r.setPS)}
    ${c(r.rec, 'g')}${c(r.recOk)}${c(r.recE)}${c(r.recEff + '%')}
    ${c(r.err, 'g')}</tr>`;
  const grp = (n, span) => `<th class="g" colspan="${span}">${n}</th>`;
  return `<div class="scroll"><table class="rec-table">
    <tr><th colspan="4"></th>${grp('득점', 1)}${grp('공격 종합', 6)}${grp('공격 종류 (성공/시도)', ATK_TYPES.length)}${grp('서브', 4)}${grp('블로킹', 4)}${grp('디그', 3)}${grp('세트', 3)}${grp('리시브', 4)}${grp('범실', 1)}</tr>
    <tr><th>번호</th><th>이름</th><th>포지션</th><th>세트</th><th class="g"></th>
      <th class="g">시도</th><th>성공</th><th>범실</th><th>차단</th><th>성공률</th><th>점유율</th>
      ${ATK_TYPES.map(([, n], j) => `<th class="${j ? '' : 'g'}">${n}</th>`).join('')}
      <th class="g">시도</th><th>에이스</th><th>범실</th><th>세트당</th>
      <th class="g">시도</th><th>득점</th><th>유효</th><th>세트당</th>
      <th class="g">시도</th><th>성공</th><th>세트당</th>
      <th class="g">시도</th><th>성공</th><th>세트당</th>
      <th class="g">시도</th><th>정확</th><th>실패</th><th>효율</th><th class="g"></th></tr>
    ${tb.rows.map((r) => row(r, false)).join('')}${row(tb.total, true)}
  </table></div>`;
}
// 한 경기 기록 (box = { teams, p: { our, opp } })
function recMatch(box, info, tags = { our: '🔵', opp: '🔴' }) {
  if (!box) return '<p class="note">아직 기록이 없어요. 경기를 하면 랠리마다 기록이 쌓여요.</p>';
  const nm = (side) => escapeHtml(teamInfo(box.teams[side]).name);
  return `<p class="note">${info}</p>` + ['our', 'opp'].map((side) =>
    `<h3 class="rec-team">${tags[side]} ${nm(side)}</h3>${recTable(box.p[side], true)}`).join('');
}
function renderRecords() {
  const view = recView === 'season' && appMode !== 'league' ? 'now' : recView; // 시즌 기록은 리그에서만
  document.querySelectorAll('[data-recview]').forEach((b) => {
    b.classList.toggle('on', b.dataset.recview === view);
    b.hidden = !!b.dataset.modes && !b.dataset.modes.split(' ').includes(appMode);
  });
  const el = document.getElementById('recBody');
  const setLine = (h) => (h && h.length ? ' · 세트 ' + h.map((s) => `${s.our}:${s.opp}`).join(', ') : '');
  if (view === 'now') {
    const m = match;
    const state = m.matchOver ? `경기 끝 (${TEAM_NAME[m.matchOver]} 승리)` : `${m.setNo}세트 진행 중 (${m.score.our}:${m.score.opp})`;
    el.innerHTML = recMatch(m.box, `${TEAM_NAME.our} ${m.sets.our} : ${m.sets.opp} ${TEAM_NAME.opp} · ${state}${setLine(m.history)}`);
  } else if (view === 'last') {
    const b = lastBox;
    el.innerHTML = b ? recMatch(b, `${escapeHtml(teamInfo(b.teams.our).name)} ${b.sets.our} : ${b.sets.opp} ${escapeHtml(teamInfo(b.teams.opp).name)}${setLine(b.history)}`)
      : '<p class="note">지난 경기가 없어요. 경기를 끝까지 하고 새 경기를 시작하면 여기로 와요.</p>';
  } else {
    const S = viewSeason(); // 지난 시즌을 골랐으면 그 시즌 (js/view/league-more.js)
    const top = seasonPick();
    if (!S || !gamesPlayed(S)) { el.innerHTML = top + '<p class="note">리그 시즌 경기가 아직 없어요. 리그 메뉴에서 시즌을 진행하면 경기마다 더해져요.</p>'; return; }
    const ss = seasonStats(S);
    const order = standings(S).map((r) => r.id);
    const id = recTeam && ss[recTeam] ? recTeam : (S.my && ss[S.my] ? S.my : order.find((x) => ss[x]));
    const pick = order.map((x) => `<button class="small ${x === id ? 'on' : ''}" data-recteam="${x}" ${ss[x] ? '' : 'disabled'}>${escapeHtml(teamInfo(x).name)}</button>`).join('');
    el.innerHTML = top + `<p class="note">${escapeHtml(S.name)} · 정규리그에서 끝난 경기를 모두 더한 기록이에요 (우리 경기 + CPU 경기). 순위 순서로 팀을 골라요.</p>
      <div class="rec-pick wrap">${pick}</div>
      <h3 class="rec-team">${escapeHtml(teamInfo(id).name)} · ${ss[id].games}경기</h3>${recTable(ss[id].p, false)}`;
  }
}
