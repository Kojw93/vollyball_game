// =====================================================================
//  리그 화면의 나머지 메뉴: 선수 랭킹 · 시상식 · 역대 시즌
//  - 리그 메뉴 위쪽 버튼(순위·일정 / 선수 랭킹 / 시상식 / 계약·이적 / 고교·대학·실업 / 역대 시즌)과 시즌 고르기도 여기예요.
//  - 지난 시즌을 고르면 네 메뉴와 기록 메뉴의 "시즌"이 모두 그 시즌 것을 보여줘요.
//  - 계산은 js/core/ranking.js, awards.js, history.js
// =====================================================================

const LG_TABS = [['table', '순위·일정'], ['rank', '선수 랭킹'], ['award', '시상식'], ['market', '계약·이적'], ['ama', '고교·대학·실업'], ['past', '역대 시즌']];
let leagueTab = 'table';
let leaguePast = null; // 보고 있는 지난 시즌 (leagueHistory 의 번호, null = 지금 시즌)
let rankSel = null;    // 전체 순위를 보고 있는 항목 (null = 항목마다 5위까지)
let rankMineOnly = false; // 전체 순위에서 우리 팀만 보기
const RANK_TOP = 5;

// 지금 화면에 보여줄 시즌 (지난 시즌을 골랐으면 그 시즌)
const viewSeason = () => (leaguePast != null && leagueHistory[leaguePast]) || season;
function pickSeason(i) { leaguePast = i; leagueSel = null; leagueRound = null; recTeam = null; }
// 시즌 고르기 (지난 시즌이 있을 때만)
function seasonPick() {
  if (!leagueHistory.length) return '';
  const now = season ? `${season.name} (지금)` : marketOpen() ? '이적시장' : '새 시즌 준비 중';
  return `<label class="lg-pick">시즌 <select data-lg-season>
    <option value="" ${leaguePast == null ? 'selected' : ''}>${escapeHtml(now)}</option>
    ${leagueHistory.map((s, i) => `<option value="${i}" ${leaguePast === i ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).reverse().join('')}</select></label>`;
}
function leagueTabs() {
  return `<div class="rec-pick wrap lg-tabs">${LG_TABS.map(([id, n]) =>
    `<button class="small ${id === leagueTab ? 'on' : ''}" data-lg-tab="${id}">${n}</button>`).join('')}${leagueTab === 'ama' ? '' : seasonPick()}</div>`;
}
// 지난 시즌 경기 하나의 선수별 기록표. 아직 안 읽었으면 undefined 를 주고, 읽은 뒤 화면을 다시 그려요. 없으면 null
let pastBoxes = { s: null, data: null }; // 마지막으로 본 시즌 것만 기억해요
function pastBox(s, day, gi) {
  if (pastBoxes.s !== s) {
    pastBoxes = { s, data: undefined };
    loadSeasonBoxes(s).then((data) => { if (pastBoxes.s === s) { pastBoxes.data = data; renderLeague(); } });
  }
  const { data } = pastBoxes;
  return data ? (data[day] && data[day][gi]) || null : data;
}
const teamDot = (id) => `<i class="lg-dot" style="background:${teamInfo(id).color.home}"></i>`;
const whoText = (w) => `<b>${escapeHtml(w.name)}</b> <span class="note">${teamDot(w.team)}${tname(w.team)}${w.pos ? ' · ' + (POS_LABEL[w.pos] || w.pos) : ''}</span>`;

// ---------- 선수 랭킹 ----------
function renderRanks(s) {
  if (!s || !gamesPlayed(s)) return '<p class="note">아직 끝난 경기가 없어요. 경기를 하면 항목별 순위가 나와요.</p>';
  const players = rankPlayers(seasonStats(s), s === season ? leagueSquads : s.squads || null);
  const mine = (id) => (id === s.my ? 'mine' : '');
  if (rankSel) return rankFull(s, players, mine);
  const cards = RANKS.map((R) => {
    const list = rankList(players, R.id).slice(0, RANK_TOP);
    const rows = list.map((p) => `<li class="${mine(p.team)}"><span class="rk">${p.rank}</span><span class="who">${teamDot(p.team)}${escapeHtml(p.L.name)} <small>${tname(p.team)}</small></span><b>${rankText(R.id, p.v)}</b></li>`).join('');
    return `<button class="lg-rank" data-lg-rank="${R.id}"><span class="ttl">${R.name} <small>${R.int ? '' : R.what}</small></span>
      <ol>${rows || '<li class="note">기준을 채운 선수가 없어요</li>'}</ol><span class="more">전체 보기 ›</span></button>`;
  }).join('');
  return `<p class="note">정규리그 기록이에요 (봄배구는 빼요). 항목을 누르면 전체 순위가 나와요.${s.my ? ' 노란 줄은 우리 팀 선수예요.' : ''}</p>
    <div class="lg-ranks">${cards}</div>`;
}
function rankFull(s, players, mine) {
  const R = rankInfo(rankSel);
  const all = rankList(players, R.id);
  const list = rankMineOnly && s.my ? all.filter((p) => p.team === s.my) : all;
  const pick = RANKS.map((x) => `<button class="small ${x.id === R.id ? 'on' : ''}" data-lg-rank="${x.id}">${x.name}</button>`).join('');
  const lim = R.limits.length ? `팀 전체 ${R.id === 'rd' ? '리시브 시도와 디그 시도의 각각' : '시도의'} ${R.limits[0][1]}% 이상을 맡은 선수만 순위에 들어가요 (KOVO와 같은 기준).` : '모든 선수가 순위에 들어가요.';
  return `<div class="rec-pick wrap"><button class="small" data-lg-rank="">‹ 전체 항목</button>${pick}</div>
    <h3 class="rec-team">${R.name} 순위 <small class="note">${R.int ? '' : R.what}</small></h3>
    <p class="note">${lim}${s.my ? ` <label><input type="checkbox" data-lg-mine ${rankMineOnly ? 'checked' : ''}> 우리 팀만 보기</label>` : ''}</p>
    ${list.length ? `<div class="scroll"><table class="rec-table lg-table"><tr><th>순위</th><th>선수</th><th>${R.what}</th><th>팀</th><th>${R.subName}</th><th>포지션</th><th>경기</th><th>세트</th></tr>
      ${list.map((p) => `<tr class="${mine(p.team)}"><td>${p.rank}</td><td class="nm">${p.L.num} ${escapeHtml(p.L.name)}</td><td><b>${rankText(R.id, p.v)}</b></td><td class="nm">${teamDot(p.team)}${tname(p.team)}</td>
        <td>${R.sub(p.L)}</td><td class="nm">${p.L.pos}</td><td>${p.L.g}</td><td>${p.L.sets}</td></tr>`).join('')}</table></div>`
    : '<p class="note">기준을 채운 선수가 없어요.</p>'}`;
}

// ---------- 시즌 전 전력 예측 ----------
//  경기를 시작하기 전에는 펼쳐 두고, 시작하면 접어 둬요 (누르면 열려요). s = 시즌 (새 시즌을 고르는 화면이면 null)
let previewOpen = null; // 사용자가 직접 펼치거나 접었으면 그 상태
function previewBox(s) {
  const list = s ? s.preview : makePreview(TEAM_DATA.map((t) => t.id));
  if (!list) return ''; // 예측이 생기기 전에 시작한 시즌
  const now = s && gamesPlayed(s) ? Object.fromEntries(standings(s).map((r) => [r.id, r.rank])) : null;
  const move = (r) => { const d = r.rank - now[r.id]; return d > 0 ? ` <span class="up">▲${d}</span>` : d < 0 ? ` <span class="down">▼${-d}</span>` : ''; };
  const parts = Object.entries(PREVIEW_RULES.PARTS);
  const best = Object.fromEntries(parts.map(([k]) => [k, Math.max(...list.map((r) => r.parts[k]))])); // 부문 1위는 굵게
  const open = previewOpen == null ? !now : previewOpen;
  return `<details class="lg-preview" ${open ? 'open' : ''}><summary>🔮 시즌 전 전력 예측</summary>
    <div class="scroll"><table class="rec-table lg-table"><tr><th>예상</th><th>팀</th><th>전력</th>${now ? '<th>지금 순위</th>' : ''}${parts.map(([, [n]]) => `<th>${n}</th>`).join('')}</tr>
      ${list.map((r) => `<tr class="${s && r.id === s.my ? 'mine' : ''}"><td>${r.rank}위</td><td class="nm">${teamDot(r.id)}${tname(r.id)}</td><td><b>${r.score.toFixed(1)}</b></td>
        ${now ? `<td>${now[r.id]}위${move(r)}</td>` : ''}${parts.map(([k]) => `<td>${r.parts[k] === best[k] ? `<b>${Math.round(r.parts[k])}</b>` : Math.round(r.parts[k])}</td>`).join('')}</tr>`).join('')}</table></div>
    <p class="note">${!s && marketThisYear(startPick()) ? SIGNED_NOTE + ' ' : ''}선발과 후보 선수의 능력치로 계산했어요 (100점 만점, 굵은 숫자는 부문 1위). 예상보다 순위를 많이 올린 감독이 감독상에 유리해요.</p></details>`;
}
document.getElementById('league').addEventListener('click', (e) => {
  const sum = e.target.closest('.lg-preview > summary');
  if (sum) previewOpen = !sum.parentElement.open; // 다시 그려도 그대로 있게
});

// ---------- 시상식 ----------
function renderAwards(s) {
  if (!s) return '<p class="note">아직 시즌이 없어요.</p>';
  const A = s.awards;
  if (!A) return `<p class="note">시상식은 챔피언결정전까지 모두 끝나면 열려요.</p>
    <p class="note">주는 상: 정규리그 MVP · 챔피언결정전 MVP · 베스트7 · 영플레이어상 · 감독상</p>`;
  const mine = (w) => (w && w.team === s.my ? 'mine' : '');
  // 투표로 정하는 상 (1위와, 표를 받은 다른 후보)
  const card = (icon, name, list, sub = '') => {
    const w = list[0];
    const rest = list.slice(1).map((x) => `${escapeHtml(x.name)} ${x.votes}표`).join(', ');
    return `<div class="lg-award ${mine(w)}"><span class="ttl">${icon} ${name}</span>
      ${w ? `<p class="win">${whoText(w)}</p><p class="note">${A.reporters}표 중 ${w.votes}표${rest ? ` · ${rest}` : ''}${sub ? `<br>${sub}` : ''}</p>` : '<p class="note">후보가 없어요</p>'}</div>`;
  };
  const players = rankPlayers(seasonStats(s), s === season ? leagueSquads : s.squads || null);
  const seasonLine = (w) => {
    const p = w && players.find((x) => x.team === w.team && x.L.num === w.num), L = p && p.L;
    return L ? `${L.g}경기 ${L.kill + L.blk + L.ace}득점 · 블로킹 ${L.blk} · 서브 ${L.ace}${L.pos === 'S' ? ` · 세트 ${L.set}` : ''}${L.pos === 'L' || L.pos === 'OH' ? ` · 디그 ${L.dig}` : ''}` : '';
  };
  const coachLine = (w) => (w && w.pred ? `시즌 전 예상 ${w.pred}위 → 정규리그 ${w.rank}위` : '');
  const best = A.best7.map((w) => `<li class="${mine(w)}"><span class="ps">${POS_LABEL[w.pos]}</span>${teamDot(w.team)}<b>${escapeHtml(w.name)}</b> <small>${tname(w.team)}</small>
    <span class="pt" title="기록 ${w.rec}점 + 투표 ${w.total - w.rec}점">${w.total}점</span></li>`).join('');
  const tops = RANKS.map((R) => {
    const t = rankList(players, R.id).filter((p) => p.rank === 1);
    return t.length ? `<li class="${t.some((p) => p.team === s.my) ? 'mine' : ''}"><span class="ps">${R.name}</span><span class="who">${t.map((p) => `<span>${teamDot(p.team)}<b>${escapeHtml(p.L.name)}</b> <small>${tname(p.team)}</small></span>`).join('')}</span><span class="pt">${rankText(R.id, t[0].v)}</span></li>` : '';
  }).join('');
  return `<div class="lg-champ">🏆 ${escapeHtml(s.name)} 우승 <b>${tname(s.post.champion)}</b> · 정규리그 1위 <b>${tname(s.post.seeds[0])}</b></div>
    <div class="lg-awards">
      ${card('👑', '정규리그 MVP', A.mvp, seasonLine(A.mvp[0]))}
      ${card('🏆', '챔피언결정전 MVP', A.finalMvp)}
      ${card('🌱', '영플레이어상', A.young, seasonLine(A.young[0]))}
      ${card('📋', '감독상', A.coach, coachLine(A.coach[0]))}
    </div>
    <h3>베스트7 <small class="note">(기록 60점 + 기자단 투표 40점)</small></h3><ul class="lg-list">${best}</ul>
    <h3>부문별 1위</h3><ul class="lg-list">${tops}</ul>`;
}

// ---------- 역대 시즌 ----------
function renderPast() {
  const rows = leagueHistory.map((s, i) => ({ s, i }));
  if (season && season.awards) rows.push({ s: season, i: null });
  if (!rows.length) return '<p class="note">아직 끝난 시즌이 없어요. 시즌이 끝나면 우승 팀과 수상자가 한 줄씩 쌓이고, 지난 시즌의 순위·일정·선수 기록도 다시 볼 수 있어요.</p>';
  const w = (list) => (list && list[0] ? `${teamDot(list[0].team)}${escapeHtml(list[0].name)}` : '-');
  const body = rows.reverse().map(({ s, i }) => {
    const f = postSeries(s, 'final');
    const second = f.winner === f.a ? f.b : f.a;
    const my = s.my ? standings(s).find((r) => r.id === s.my) : null;
    return `<tr><td class="nm"><button class="link" data-lg-open="${i == null ? '' : i}">${escapeHtml(s.name)}</button></td>
      <td class="nm">${teamDot(s.post.champion)}<b>${tname(s.post.champion)}</b></td><td class="nm">${tname(second)}</td><td class="nm">${tname(s.post.seeds[0])}</td>
      <td class="nm">${w(s.awards.mvp)}</td><td class="nm">${w(s.awards.finalMvp)}</td><td class="nm">${w(s.awards.young)}</td>
      <td class="nm">${my ? `${tname(s.my)} ${my.rank}위 (${my.w}승 ${my.l}패)` : '-'}</td></tr>`;
  }).join('');
  return `<p class="note">시즌 이름을 누르면 그 시즌의 순위·일정·경기 기록·선수 랭킹·시상식을 볼 수 있어요. 팀별 선수 기록은 기록 메뉴의 "시즌"에 있어요.</p>
    <div class="scroll"><table class="rec-table lg-table lg-past"><tr><th>시즌</th><th>우승</th><th>준우승</th><th>정규 1위</th><th>MVP</th><th>챔프전 MVP</th><th>영플레이어</th><th>우리 팀</th></tr>${body}</table></div>`;
}

// 버튼 (메뉴 · 시즌 고르기 · 항목)
document.getElementById('league').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lg-tab], [data-lg-rank], [data-lg-open]');
  if (!b) return;
  if (b.dataset.lgTab) { leagueTab = b.dataset.lgTab; rankSel = null; }
  else if (b.dataset.lgOpen != null) { pickSeason(b.dataset.lgOpen === '' ? null : +b.dataset.lgOpen); leagueTab = 'table'; }
  else rankSel = b.dataset.lgRank || null;
  renderLeague();
});
// 시즌 고르기는 기록 메뉴에도 있어요
for (const id of ['league', 'records']) {
  document.getElementById(id).addEventListener('change', (e) => {
    if (e.target.matches('[data-lg-season]')) pickSeason(e.target.value === '' ? null : +e.target.value);
    else if (e.target.matches('[data-lg-mine]')) rankMineOnly = e.target.checked;
    else return;
    if (id === 'league') renderLeague(); else renderRecords();
  });
}
