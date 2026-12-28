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
let amaYear = null;    // 보고 있는 지난 해 (null = 지금 해)

// ---------- 경기 계산 (V-리그 계산과 따로, 뒤에서 한 경기씩) ----------
//  V-리그가 진행된 만큼(js/core/amaleague.js amaTarget)만 돌려요. 리그 화면을 그릴 때마다 할 일이 있는지 봐요.
let amaWorker = null;
let amaBusy = null; // 계산 중인 경기 { key, home, away, squads }
function amaPump() {
  if (amaBusy || !book || bigError) return;
  const n = amaNext();
  if (!n) return;
  amaBusy = n;
  try {
    if (!amaWorker) {
      amaWorker = new Worker('js/sim-worker.js');
      amaWorker.onmessage = (e) => amaDone(e.data.id, e.data.error ? null : e.data.res);
      amaWorker.onerror = () => { amaWorker = null; if (amaBusy) amaDone(amaBusy.key, null); };
    }
    amaWorker.postMessage({ id: n.key, home: n.home, away: n.away, format: matchFormat, squads: n.squads });
  } catch (e) { amaWorker = null; setTimeout(() => amaDone(n.key, null)); }
}
function amaDone(key, res) {
  const n = amaBusy;
  amaBusy = null;
  if (!book) return;
  // 계산기가 고장 났으면(res 없음) 그 경기만 빠른 계산으로
  if (n && n.key === key && recordAma(key, res || quickMatch(n.home, n.away, n.squads))) {
    saveAma(amaNow());
    const wait = document.getElementById('amaWait');
    if (leagueTab === 'ama' && !amaYear) redrawAmateur();
    else if (wait) { if (amaLeft()) wait.textContent = amaLeft(); else renderLeague(); }
  }
  amaPump();
}
// 보고 있던 자리를 그대로 두고 다시 그리기 (옆으로 민 표도)
function redrawAmateur() {
  const boxes = () => [...document.querySelectorAll('#leagueBody .scroll, #leagueBody .ama-in > div')];
  const at = boxes().map((b) => b.scrollLeft);
  renderLeague();
  boxes().forEach((b, i) => { if (at[i]) b.scrollLeft = at[i]; });
}

// 이 선수가 지금 다니는 곳: "한봄고 3학년"
function schoolText(id) {
  if (isAbroad(id)) return `재외동포 (${natOf(id) || '미국'})`;
  const at = amaPlace(amaNow(), id) || { club: homeClub(id) };
  return `${clubInfo(at.club).name}${at.grade ? ' ' + gradeText(clubInfo(at.club).lv, at.grade) : ''}`;
}
// 그해 아마추어 리그에서 낸 기록 한 줄
function amaLine(S, id) {
  if (isAbroad(id)) return '해외에서 뛰어서 기록이 없어요';
  const at = amaPlace(S, id), L = at && seasonStats(S.lv[clubInfo(at.club).lv])[at.club].p[at.num];
  if (!L || !L.sets) return '기록 없음';
  const main = L.pos === 'S' ? `세트 ${perSet(L.set, L.sets)}개` : L.pos === 'L' ? `디그 ${perSet(L.dig, L.sets)}개` : `득점 ${perSet(L.kill + L.blk + L.ace, L.sets)}점`;
  return `${L.sets}세트 · 세트당 ${main}${L.pos === 'S' || L.pos === 'L' ? '' : ` · 성공률 ${Math.round(pct(L.kill, L.atk))}%`}`;
}
const prizeTags = (id) => amaPrizes(amaNow(), id).map((x) => ` <small class="prize">🏅${x}</small>`).join('');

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
  const lines = new Map(d.done ? [] : left.map((id) => [id, amaLine(amaNow(), id)]));
  const rows = d.done ? '' : left.filter((id) => !drPos || personOf(id).pos === drPos).map((id) => `<li><div class="who">${mkName(id)} <small>${schoolText(id)} · ${mkP(id).height}cm</small>${prizeTags(id)}<br><small>${mkSkill(id)}</small></div>
      <div class="ask"><small>스카우트 평가</small> <b>${order.get(id)}위</b><br><small>${lines.get(id)}</small></div>
      <div class="act">${ours ? `<button class="small" data-dr-pick="${id}" ${why || abroadProblem(m.my, id) ? 'disabled' : ''}>지명하기</button>${why ? '' : `<small>${abroadProblem(m.my, id)}</small>`}` : ''}</div></li>`).join('');
  const next = d.seq.slice(d.at).filter((s) => s.team === m.my).map((s) => `${roundName(s.r)} ${s.no}순위`);
  const act = d.done ? `<p class="mk-ok">✅ 드래프트가 끝났어요. ${picked.length}명이 뽑혔어요.</p>${startRow(m)}`
    : !d.on ? `<div class="lg-ctrl"><button class="small go" data-mk="next">▶ 지명 시작</button><span class="note">우리 차례: ${next.join(', ')}</span></div>`
      : `<div class="mk-box"><p>🎯 <b>우리 차례예요: ${roundName(turn.r)} ${turn.no}순위</b> · 연봉 ${won(rookiePay(turn))}</p>
        ${why ? `<p class="bad">⚠ ${why} 아래에서 선수를 방출하거나 건너뛰어 주세요.</p>` : '<p class="note">아래 목록에서 선수를 골라 주세요.</p>'}
        <button class="small" data-dr="pass">이번 차례 건너뛰기</button> <button class="link" data-dr="passall">남은 차례 모두 건너뛰기</button></div>`;
  return `${act}${capBox(m.my)}${cutBox()}
    ${board ? `<h3>지명 결과</h3>${board}` : ''}
    <details class="dr-lot" ${d.on ? '' : 'open'}><summary>🎱 순서 추첨 결과</summary>
      <p class="note">지난 시즌 순위가 낮을수록 구슬이 많아요 (모두 100개). 2라운드는 1라운드의 반대 순서로 뽑고, 4라운드까지 한 다음 수련선수를 뽑아요.</p>
      <div class="scroll"><table class="rec-table lg-table"><tr><th>1라운드</th><th>팀</th><th>지난 시즌</th><th>구슬</th></tr>${lot}</table></div></details>
    ${d.done ? '' : `<h3>신청한 선수 ${left.length}명</h3><p class="note">${m.full ? '실제 2026년 신인 16명이 모두 있고, 나머지는 게임이 지어낸 고교·대학 선수와 프로 경험이 없는 실업 선수예요.' : '고3과, 전에 안 뽑혔던 대학·실업 선수예요. 재외동포(한국계 해외 선수)가 신청하는 해도 있어요.'} 스카우트 평가는 실제 능력치와 조금 다를 수 있어요.</p>
    <div class="rec-pick wrap">${chips}</div><ul class="mk-list">${rows}</ul>`}`;
}
// 방출할 선수 고르기 (트레이드·드래프트 단계, 시즌 중 선수 등록)
function cutBox() {
  const my = tradeTeam(), list = domestic(my).filter((c) => !releaseProblem(my, c.id)).sort((a, b) => skillZ(a.id) - skillZ(b.id));
  return `<details class="dr-cut" ${drCut ? 'open' : ''}><summary>👋 선수 방출하기</summary><p class="note">정원이나 샐러리캡이 모자랄 때 써요. 방출한 선수는 다음 이적시장에서 보상 없이 아무 팀과 계약할 수 있어요. 그 전에도 시즌 중 "선수 등록"에서 다시 데려올 수 있어요.</p>
    <ul class="mk-list">${list.map((c) => `<li><div class="who">${mkName(c.id)} <small>${mkSkill(c.id)}</small></div><div class="ask"><small>${won(c.pay + c.opt)} · FA까지 ${needText(c)}</small></div>
      <div class="act"><button class="small" data-dr-cut="${c.id}">방출</button></div></li>`).join('')}</ul></details>`;
}

// ---------- 고교 · 대학 · 실업 리그 ----------
const AMA_CARDS = ['point', 'at', 'b', 's', 'set', 'r', 'd']; // 보여줄 선수 랭킹 (js/core/ranking.js RANKS)
function renderAmateur() {
  if (!book) return '<p class="note">새 시즌을 시작하면 고교·대학·실업 리그가 여기에 나와요.</p>';
  const now = amaNow(), S = amaSeasons.find((x) => x.year === amaYear) || now, L = S.lv[amaLv], my = tradeTeam();
  const table = standings(L), stats = seasonStats(L), players = rankPlayers(stats, S.squads);
  const done = L.days.reduce((n, d) => n + d.games.filter((g) => g.res).length, 0), all = L.days.reduce((n, d) => n + d.games.length, 0);
  const chips = Object.entries(AMATEUR.LEVELS).map(([lv, n]) => `<button class="small ${lv === amaLv ? 'on' : ''}" data-ama-lv="${lv}">${n} ${amaClubs(lv).length}팀</button>`).join('');
  const years = amaSeasons.length > 1 ? `<label class="lg-pick">해 <select data-ama-year>${[...amaSeasons].reverse().map((x) => `<option value="${x.year}" ${x === S ? 'selected' : ''}>${x.year}년</option>`).join('')}</select></label>` : '';
  const name = (id) => clubInfo(id).name;
  const rows = table.map((r) => `<tr class="${r.id === amaClub ? 'on' : ''}"><td>${r.rank}</td><td class="nm"><button class="link" data-ama-club="${r.id}">${name(r.id)}</button></td><td>${r.played}</td><td><b>${r.pts}</b></td><td>${r.w}</td><td>${r.l}</td><td>${r.setW}/${r.setL}</td></tr>
    ${r.id === amaClub ? `<tr><td colspan="7" class="ama-in"><div>${clubTable(S, r.id, stats[r.id].p)}</div></td></tr>` : ''}`).join('');
  const ranks = AMA_CARDS.map((id) => {
    const R = rankInfo(id), list = rankList(players, id).slice(0, RANK_TOP);
    return `<div class="lg-rank"><span class="ttl">${R.name} <small>${R.int ? '' : R.what}</small></span><ol>${list.map((p) => `<li><span class="rk">${p.rank}</span><span class="who">${escapeHtml(p.L.name)} <small>${name(p.team)}</small></span><b>${rankText(id, p.v)}</b></li>`).join('') || '<li class="note">아직 없어요</li>'}</ol></div>`;
  }).join('');
  const picked = Object.entries(S === now ? ensureAma().drafted : S.drafted).filter(([id]) => { const at = amaPlace(S, id); return at && clubInfo(at.club).lv === amaLv; });
  const past = amaSeasons.filter((x) => x.awards).reverse();
  return `<div class="rec-pick wrap">${chips}${years}</div>
    <h3>${S.year}년 ${AMATEUR.LEVELS[amaLv]} 리그 순위 <small class="note">${done}/${all}경기</small></h3>
    <p class="note">${done < all ? 'V-리그가 진행되는 만큼 이 리그도 뒤에서 같이 진행돼요. ' : ''}팀 이름을 누르면 선수마다 기록이 나와요. ${amaLv !== 'C' ? `팀은 실제 팀이고, 선수는 게임이 지어낸 선수예요.${S.year === FIRST_SEASON && amaLv === 'H' ? ' 다만 프로에 뽑힌 2026년 신인들은 실제 선수예요.' : ''}` : S === amaSeasons[0] && ensureAma().real ? '2026년 실제 선수들이에요. 능력치는 프로팀과 겨룬 단양 퓨처스 대회 기록으로 정했어요.' : '해마다 새로 들어오는 선수는 게임이 지어낸 선수예요 (프로를 떠난 선수가 들어오기도 해요).'}</p>
    <div class="scroll"><table class="rec-table lg-table"><tr><th>순위</th><th>팀</th><th>경기</th><th>승점</th><th>승</th><th>패</th><th>세트 득/실</th></tr>${rows}</table></div>
    <h3>${S.year}년 ${AMATEUR.LEVELS[amaLv]} 시상식</h3>${S.awards ? amaAwardView(S, amaLv) : '<p class="note">세 리그의 경기가 모두 끝나면 MVP, 신인상, 감독상, 베스트7을 정해요.</p>'}
    ${picked.length ? `<h3>${S.year}년 드래프트에서 뽑힌 선수</h3><ul class="mk-news">${picked.map(([id, p]) => `<li class="${p.team === my ? 'mine' : ''}">${mkName(id)} <small>${name(amaPlace(S, id).club)}</small> → ${teamDot(p.team)}${tname(p.team)} <small>${roundName(p.round)} ${p.no}순위</small></li>`).join('')}</ul>` : ''}
    <h3>선수 랭킹</h3><div class="lg-ranks">${ranks}</div>
    ${past.length ? `<h3>역대 1위와 MVP</h3><div class="scroll"><table class="rec-table lg-table"><tr><th>해</th><th>고교</th><th>대학</th><th>실업</th></tr>${past.map((x) => `<tr><td>${x.year}</td>${['H', 'U', 'C'].map((lv) => `<td class="nm">${name(standings(x.lv[lv])[0].id)}<br><small>👑 ${escapeHtml(pname0(x.awards[lv].mvp[0].id))}</small></td>`).join('')}</tr>`).join('')}</table></div>` : ''}`;
}
// 시상식: V-리그 시상식 화면(league-more.js renderAwards)과 같은 모양
function amaAwardView(S, lv) {
  const A = S.awards[lv], name = (id) => clubInfo(id).name;
  const card = (icon, title, list, win, sub) => {
    const w = list[0], rest = list.slice(1).map((x) => `${x.id ? escapeHtml(pname0(x.id)) : name(x.club)} ${x.votes}표`).join(', ');
    return `<div class="lg-award"><span class="ttl">${icon} ${title}</span>${w ? `<p class="win">${win(w)}</p><p class="note">${AWARD_RULES.REPORTERS}표 중 ${w.votes}표${rest ? ` · ${rest}` : ''}<br>${sub(w)}</p>` : '<p class="note">후보가 없어요</p>'}</div>`;
  };
  const man = (w) => `${mkName(w.id)} <small>${name(w.club)} ${gradeText(lv, amaPlace(S, w.id).grade)}</small>`, line = (w) => amaLine(S, w.id);
  return `<div class="lg-awards">${card('👑', 'MVP', A.mvp, man, line)}${card('🌱', '신인상', A.young, man, line)}
      ${card('📋', '감독상', A.coach, (w) => `<b>${name(w.club)}</b> 감독`, (w) => `전력 ${w.pred}위 → 리그 ${w.rank}위`)}</div>
    <h4>베스트7 <small class="note">(기록 60점 + 기자단 투표 40점)</small></h4>
    <ul class="lg-list">${A.best7.map((w) => `<li><span class="ps">${POS_LABEL[w.pos]}</span><b>${escapeHtml(pname0(w.id))}</b> <small>${name(w.club)}</small><span class="pt">${w.total}점</span></li>`).join('')}</ul>`;
}
// 한 팀의 선수 기록표 (p = 그 팀의 기록 줄 { 등번호: 줄 })
function clubTable(S, club, p) {
  const { lv } = clubInfo(club), drafted = S === amaNow() ? ensureAma().drafted : S.drafted;
  const list = S.squads[club].map((c) => ({ c, m: personOf(c.id), L: p[c.num] || emptyLine({ num: c.num, name: '', pos: '' }) }))
    .sort((x, y) => TEAM_POS_ORDER.indexOf(x.m.pos) - TEAM_POS_ORDER.indexOf(y.m.pos) || (p[y.c.num] ? y.L.sets : 0) - (p[x.c.num] ? x.L.sets : 0));
  const rate = (x, y) => (y ? `${Math.round((x / y) * 100)}%` : '-');
  return `<table class="rec-table lg-table"><tr><th>선수</th><th>${lv === 'C' ? '연차' : '학년'}</th><th>나이</th><th>키</th><th>뛴 세트</th><th>득점</th><th>공격</th><th>블로킹</th><th>서브</th><th>리시브 정확</th><th>디그</th><th>세트</th></tr>
    ${list.map(({ c, m, L }) => `<tr><td class="nm">${posTag(m)} ${escapeHtml(m.name)}${drafted[c.id] ? ` ${teamDot(drafted[c.id].team)}` : ''}${wasPro(c.id) && !drafted[c.id] ? ' <small>프로 출신</small>' : ''}${c.gone ? ' <small>프로로 감</small>' : ''}</td><td>${gradeText(lv, c.grade)}</td><td>${ageText(c.id, Math.min(S.year, ageYear())).replace('세', '')}</td><td>${m.height || '-'}</td><td>${p[c.num] ? L.sets : 0}</td>
      <td>${L.kill + L.blk + L.ace}</td><td>${rate(L.kill, L.atk)}</td><td>${L.blk}</td><td>${L.ace}</td><td>${L.rec >= 20 ? rate(L.recOk, L.rec) : '-'}</td><td>${L.dig}</td><td>${L.set}</td></tr>`).join('')}</table>`;
}
document.getElementById('league').addEventListener('change', (e) => {
  if (e.target.dataset.amaYear == null) return;
  amaYear = Number(e.target.value) === amaNow().year ? null : Number(e.target.value);
  renderLeague();
});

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
    const my = tradeTeam();
    if (releaseProblem(my, d.drCut) || !confirm(`${pname0(d.drCut)} 선수를 방출할까요?${m ? ' 되돌리려면 이적시장을 처음부터 다시 해야 해요.' : ''}`)) return;
    release(my, d.drCut);
    saveBook();
    if (!m) syncOurSquad();
  } else if (d.dr === 'quick') finishAmaQuick();
  else {
    if (d.dr === 'passall' && !confirm('남은 차례를 모두 건너뛸까요?')) return;
    ourPick(null, d.dr === 'passall');
  }
  renderLeague();
});
