// =====================================================================
//  신인 드래프트 화면과 고교 · 대학 · 실업 리그 화면 (리그 메뉴)
//  - 드래프트는 "계약·이적"의 마지막 단계로 나와요 (js/view/market.js renderMarket 이 불러요).
//  - 고교·대학·실업 리그는 숫자만 봐요: 순위표, 선수 랭킹, 팀을 누르면 선수마다 기록.
//  - 계산은 js/core/draft.js, amaleague.js, amateur.js
// =====================================================================

let drPos = '';        // 신청 선수 목록에서 볼 포지션 ('' = 모두)
let drCut = false;     // 방출할 선수 목록을 펼쳤는지
let amaLv = 'H';       // 보고 있는 리그
let amaClub = null;    // 선수 기록을 펼친 팀

// 이 선수가 지금 다니는 곳: "한봄고 3학년"
function schoolText(id) {
  const club = clubOf(id);
  if (isAbroad(id)) return `재외동포 (${natOf(id)})`;
  const x = amaSquad(club).find((y) => y.id === id);
  return `${clubInfo(club).name}${x ? ' ' + gradeText(clubInfo(club).lv, x.grade) : ''}`;
}
// 아마추어 리그에서 낸 기록 한 줄
function amaLine(id) {
  if (isAbroad(id)) return '해외에서 뛰어서 기록이 없어요';
  const club = clubOf(id), L = amaSeason(clubInfo(club).lv).players.find((x) => x.id === id);
  if (!L || !L.sets) return '이번 해 기록 없음';
  const pos = personOf(id).pos;
  const main = pos === 'S' ? `세트 ${(L.set / L.sets).toFixed(1)}/세트당` : pos === 'L' ? `디그 ${(L.dig / L.sets).toFixed(1)}/세트당` : `${L.kill + L.blk + L.ace}점 · 성공률 ${L.atk ? Math.round((L.kill / L.atk) * 100) : 0}%`;
  return `${L.sets}세트 · ${main}`;
}

const prizeTags = (id) => amaPrizes(id).map((x) => ` <small class="prize">🏅${x}</small>`).join('');

// ---------- 드래프트 ----------
function draftView(m) {
  const d = m.draft, turn = draftTurn(), ours = turn && d.on && turn.team === m.my;
  const why = ours ? pickProblem(turn) : '';
  const lot = d.order.map((t, i) => {
    const rank = d.ranks.indexOf(t) + 1, owner = d.seq.find((s) => s.r === 1 && s.from === t).team;
    return `<tr class="${owner === m.my ? 'mine' : ''}"><td>${i + 1}순위</td><td class="nm">${teamDot(t)}${tname(t)}${owner !== t ? ` → <b>${tname(owner)}</b>` : ''}</td><td>${rank}위</td><td>${DRAFT_RULES.BALLS[rank - 1]}개</td></tr>`;
  }).join('');
  const past = d.seq.slice(0, d.at), picked = past.filter((s) => s.id);
  const board = [1, 2, 3, 4, 5].filter((r) => past.some((s) => s.r === r)).map((r) => {
    const list = past.filter((s) => s.r === r), pass = list.filter((s) => !s.id);
    return `<h4>${roundName(r)}</h4><ul class="mk-news">${list.filter((s) => s.id).map((s) => `<li class="${s.team === m.my ? 'mine' : ''}">${s.no}순위 ${teamDot(s.team)}${tname(s.team)} · ${mkName(s.id)} <small>${schoolText(s.id)}</small></li>`).join('')}
      ${pass.length ? `<li class="note">건너뜀: ${pass.map((s) => tname(s.team)).join(', ')}</li>` : ''}</ul>`;
  }).reverse().join('');
  const left = draftLeft(), order = new Map(d.list.map((id, i) => [id, i + 1]));
  const chips = ['', ...TEAM_POS_ORDER].map((p) => `<button class="small ${p === drPos ? 'on' : ''}" data-dr-pos="${p}">${p || '모두'} ${left.filter((id) => !p || personOf(id).pos === p).length}</button>`).join('');
  const rows = left.filter((id) => !drPos || personOf(id).pos === drPos).map((id) => `<li><div class="who">${mkName(id)} <small>${schoolText(id)} · ${mkP(id).height}cm</small>${prizeTags(id)}<br><small>${mkSkill(id)}</small></div>
      <div class="ask"><small>스카우트 평가</small> <b>${order.get(id)}위</b><br><small>${amaLine(id)}</small></div>
      <div class="act">${ours ? `<button class="small" data-dr-pick="${id}" ${why || abroadProblem(m.my, id) ? 'disabled' : ''}>지명하기</button>${why ? '' : `<small>${abroadProblem(m.my, id)}</small>`}` : ''}</div></li>`).join('');
  const next = d.seq.slice(d.at).filter((s) => s.team === m.my).map((s) => `${roundName(s.r)} ${s.no}순위`);
  const act = d.done ? `<p class="mk-ok">✅ 드래프트가 끝났어요. ${picked.length}명이 뽑혔어요.</p>${startRow(m)}`
    : !d.on ? `<div class="lg-ctrl"><button class="small go" data-mk="next">▶ 지명 시작</button><span class="note">우리 차례: ${next.join(', ')}</span></div>`
      : `<div class="mk-box"><p>🎯 <b>우리 차례예요: ${roundName(turn.r)} ${turn.no}순위</b> · 연봉 ${won(rookiePay(turn))}</p>
        ${why ? `<p class="bad">⚠ ${why} 아래에서 선수를 방출하거나 건너뛰어 주세요.</p>` : '<p class="note">아래 목록에서 선수를 골라 주세요.</p>'}
        <button class="small" data-dr="pass">이번 차례 건너뛰기</button> <button class="link" data-dr="passall">남은 차례 모두 건너뛰기</button></div>`;
  return `${act}${capBox(m.my)}${cutBox(m)}
    ${board ? `<h3>지명 결과</h3>${board}` : ''}
    <details class="dr-lot" ${d.on ? '' : 'open'}><summary>🎱 순서 추첨 결과</summary>
      <p class="note">지난 시즌 순위가 낮을수록 구슬이 많아요 (모두 100개). 2라운드는 1라운드의 반대 순서로 뽑고, 4라운드까지 한 다음 수련선수를 뽑아요.</p>
      <div class="scroll"><table class="rec-table lg-table"><tr><th>1라운드</th><th>팀</th><th>지난 시즌</th><th>구슬</th></tr>${lot}</table></div></details>
    ${d.done ? '' : `<h3>신청한 선수 ${left.length}명</h3><p class="note">고3과, 전에 안 뽑혔던 대학·실업 선수예요. 재외동포(한국계 해외 선수)가 신청하는 해도 있어요. 스카우트 평가는 실제 능력치와 조금 다를 수 있어요.</p>
    <div class="rec-pick wrap">${chips}</div><ul class="mk-list">${rows}</ul>`}`;
}
// 방출할 선수 고르기 (트레이드·드래프트 단계)
function cutBox(m) {
  const list = domestic(m.my).filter((c) => !releaseProblem(m.my, c.id)).sort((a, b) => skillZ(a.id) - skillZ(b.id));
  return `<details class="dr-cut" ${drCut ? 'open' : ''}><summary>👋 선수 방출하기</summary><p class="note">정원이나 샐러리캡이 모자랄 때 써요. 방출한 선수는 이번 시즌을 쉬고, 다음 이적시장에서 보상 없이 아무 팀과 계약할 수 있어요.</p>
    <ul class="mk-list">${list.map((c) => `<li><div class="who">${mkName(c.id)} <small>${mkSkill(c.id)}</small></div><div class="ask"><small>${won(c.pay + c.opt)} · FA까지 ${needText(c)}</small></div>
      <div class="act"><button class="small" data-dr-cut="${c.id}">방출</button></div></li>`).join('')}</ul></details>`;
}

// ---------- 고교 · 대학 · 실업 리그 ----------
function renderAmateur() {
  if (!book) return '<p class="note">새 시즌을 시작하면 고교·대학·실업 리그 성적이 여기에 나와요.</p>';
  const a = ensureAma(), S = amaSeason(amaLv), my = tradeTeam();
  const chips = Object.entries(AMATEUR.LEVELS).map(([lv, n]) => `<button class="small ${lv === amaLv ? 'on' : ''}" data-ama-lv="${lv}">${n} ${amaClubs(lv).length}팀</button>`).join('');
  const name = (id) => clubInfo(id).name;
  const table = S.table.map((r) => `<tr class="${r.id === amaClub ? 'on' : ''}"><td>${r.rank}</td><td class="nm"><button class="link" data-ama-club="${r.id}">${name(r.id)}</button></td><td>${r.w + r.l}</td><td>${r.w}</td><td>${r.l}</td><td>${r.pts}</td><td>${r.sw}/${r.sl}</td></tr>
    ${r.id === amaClub ? `<tr><td colspan="7" class="ama-in"><div>${clubTable(r.id, S)}</div></td></tr>` : ''}`).join('');
  const most = {}; // 팀마다 한 해 세트 수
  for (const r of S.table) most[r.id] = r.sw + r.sl;
  const ranks = AMA_RANKS.map(([title, val, text, ok]) => {
    const list = S.players.filter((L) => L.sets && (!ok || ok(L, most[L.club]))).sort((x, y) => val(y) - val(x)).slice(0, 5);
    return `<div class="lg-rank"><span class="ttl">${title}</span><ol>${list.map((L, i) => `<li><span class="rk">${i + 1}</span><span class="who">${escapeHtml(pname0(L.id))} <small>${name(L.club)}</small></span><b>${text(val(L))}</b></li>`).join('')}</ol></div>`;
  }).join('');
  const drafted = Object.entries(a.drafted).filter(([id]) => clubInfo(clubOf(id)).lv === amaLv);
  return `<div class="rec-pick wrap">${chips}</div>
    <h3>${a.year}년 ${AMATEUR.LEVELS[amaLv]} 리그 순위</h3><p class="note">팀 이름을 누르면 선수마다 기록이 나와요. 팀은 실제 팀이고, 선수는 게임이 지어낸 선수예요${amaLv === 'C' ? ' (프로를 떠난 선수가 들어오기도 해요)' : ''}.</p>
    <div class="scroll"><table class="rec-table lg-table"><tr><th>순위</th><th>팀</th><th>경기</th><th>승</th><th>패</th><th>승점</th><th>세트 득/실</th></tr>${table}</table></div>
    ${drafted.length ? `<h3>${a.year}년 드래프트에서 뽑힌 선수</h3><ul class="mk-news">${drafted.map(([id, p]) => `<li class="${p.team === my ? 'mine' : ''}">${mkName(id)} <small>${name(clubOf(id))}</small> → ${teamDot(p.team)}${tname(p.team)} <small>${roundName(p.round)} ${p.no}순위</small></li>`).join('')}</ul>` : ''}
    <h3>${a.year}년 ${AMATEUR.LEVELS[amaLv]} 시상식</h3>${amaAwardView(amaLv)}
    <h3>선수 랭킹</h3><div class="lg-ranks">${ranks}</div>
    ${a.champs.length ? `<h3>역대 1위와 MVP</h3><div class="scroll"><table class="rec-table lg-table"><tr><th>해</th><th>고교</th><th>대학</th><th>실업</th></tr>${[...a.champs].reverse().map((c) => `<tr><td>${c.year}</td>${['H', 'U', 'C'].map((lv) => `<td class="nm">${name(c[lv])}<br><small>👑 ${escapeHtml(pname0(c.mvp[lv]))}</small></td>`).join('')}</tr>`).join('')}</table></div>` : ''}`;
}
// 시상식: V-리그 시상식 화면(league-more.js renderAwards)과 같은 모양
function amaAwardView(lv) {
  const A = amaAwards(lv), S = amaSeason(lv), name = (id) => clubInfo(id).name;
  const card = (icon, title, list, win, sub) => {
    const w = list[0], rest = list.slice(1).map((x) => `${x.id ? escapeHtml(pname0(x.id)) : name(x.club)} ${x.votes}표`).join(', ');
    return `<div class="lg-award"><span class="ttl">${icon} ${title}</span>${w ? `<p class="win">${win(w)}</p><p class="note">${AWARD_RULES.REPORTERS}표 중 ${w.votes}표${rest ? ` · ${rest}` : ''}<br>${sub(w)}</p>` : '<p class="note">후보가 없어요</p>'}</div>`;
  };
  const man = (w) => `${mkName(w.id)} <small>${name(w.club)} ${gradeText(lv, S.players.find((L) => L.id === w.id).grade)}</small>`;
  return `<div class="lg-awards">${card('👑', 'MVP', A.mvp, man, (w) => amaLine(w.id))}${card('🌱', '신인상', A.young, man, (w) => amaLine(w.id))}
      ${card('📋', '감독상', A.coach, (w) => `<b>${name(w.club)}</b> 감독`, (w) => `전력 ${w.pred}위 → 리그 ${w.rank}위`)}</div>
    <h4>베스트7 <small class="note">(기록 60점 + 기자단 투표 40점)</small></h4>
    <ul class="lg-list">${A.best7.map((w) => `<li><span class="ps">${POS_LABEL[w.pos]}</span><b>${escapeHtml(pname0(w.id))}</b> <small>${name(w.club)}</small><span class="pt">${w.total}점</span></li>`).join('')}</ul>`;
}
// 한 팀의 선수 기록표
function clubTable(club, S) {
  const { lv } = clubInfo(club), a = ensureAma();
  const list = S.players.filter((L) => L.club === club).sort((x, y) => TEAM_POS_ORDER.indexOf(personOf(x.id).pos) - TEAM_POS_ORDER.indexOf(personOf(y.id).pos) || y.sets - x.sets);
  const pct = (x, y) => (y ? `${Math.round((x / y) * 100)}%` : '-');
  return `<table class="rec-table lg-table"><tr><th>선수</th><th>${lv === 'C' ? '연차' : '학년'}</th><th>키</th><th>세트 수</th><th>득점</th><th>공격</th><th>블로킹</th><th>서브</th><th>리시브</th><th>디그</th><th>토스</th></tr>
    ${list.map((L) => `<tr><td class="nm">${posTag(mkP(L.id))} ${escapeHtml(pname0(L.id))}${a.drafted[L.id] ? ` ${teamDot(a.drafted[L.id].team)}` : ''}${isAmateur(L.id) ? '' : ' <small>프로 출신</small>'}</td><td>${gradeText(lv, L.grade)}</td><td>${mkP(L.id).height || '-'}</td><td>${L.sets}</td>
      <td>${L.kill + L.blk + L.ace}</td><td>${pct(L.kill, L.atk)}</td><td>${L.blk}</td><td>${L.ace}</td><td>${L.rec >= 20 ? pct(L.recOk, L.rec) : '-'}</td><td>${L.dig}</td><td>${L.set}</td></tr>`).join('')}</table>`;
}

// ---------- 버튼 ----------
document.getElementById('league').addEventListener('click', (e) => {
  const sum = e.target.closest('.dr-cut > summary');
  if (sum) { drCut = !sum.parentElement.open; return; }
  const b = e.target.closest('[data-dr], [data-dr-pos], [data-dr-pick], [data-dr-cut], [data-ama-lv], [data-ama-club]');
  if (!b || leagueRun.on) return;
  const d = b.dataset, m = book && book.market;
  if (d.drPos != null) drPos = d.drPos;
  else if (d.amaLv) { amaLv = d.amaLv; amaClub = null; }
  else if (d.amaClub) amaClub = amaClub === d.amaClub ? null : d.amaClub;
  else if (d.drPick) {
    if (!confirm(`${pname0(d.drPick)} 선수를 지명할까요?`)) return;
    if (ourPick(d.drPick)) window.scrollTo(0, 0);
  } else if (d.drCut) {
    if (releaseProblem(m.my, d.drCut) || !confirm(`${pname0(d.drCut)} 선수를 방출할까요? 되돌리려면 이적시장을 처음부터 다시 해야 해요.`)) return;
    release(m.my, d.drCut);
    saveBook();
  } else {
    if (d.dr === 'passall' && !confirm('남은 차례를 모두 건너뛸까요?')) return;
    ourPick(null, d.dr === 'passall');
  }
  renderLeague();
});
