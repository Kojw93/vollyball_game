// =====================================================================
//  계약 · 이적시장 화면 (리그 메뉴의 "계약·이적" 버튼)
//  - 이적시장이 열려 있으면: FA 협상 → 보상 → 트레이드 → 시즌 시작 순서로 한 단계씩 보여줘요.
//  - 그 밖에는: 팀별 연봉·계약, 트레이드, 이적 소식, 규칙을 골라 봐요.
//  - 계산과 규칙은 js/core/market.js, js/core/contracts.js. 여기는 보여주고 버튼만 받아요.
// =====================================================================

const MK_VIEWS = [['pay', '팀별 연봉·계약'], ['trade', '트레이드'], ['news', '이적 소식'], ['rule', '규칙']];
let mkView = 'pay';
let mkTeam = null;                       // 연봉표에서 보고 있는 팀 (null = 우리 팀)
let mkTrade = { other: null, give: [], get: [], msg: '' }; // 트레이드에서 고르는 중인 것
let mkMsg = '';                          // 버튼을 눌렀는데 안 됐을 때 보여줄 말
let mkPos = '';                          // FA 목록에서 볼 포지션 ('' = 모두)
let mkMine = false;                      // FA 협상 중 우리 선수단을 펼쳤는지

// 만원 → "4억 2,000만"
function won(v) {
  const n = Math.abs(Math.round(v)), e = Math.floor(n / 10000), m = n % 10000;
  return (v < 0 ? '-' : '') + ([e ? e + '억' : '', m ? m.toLocaleString() + '만' : ''].filter(Boolean).join(' ') || '0');
}
const mkP = (id) => playerOf(id);
const mkName = (id) => `${posTag(mkP(id))} <b>${escapeHtml(mkP(id).name)}</b>`;
// 포지션마다 중요한 능력치만 짧게
const mkSkill = (id) => SCOUT_RULES.STAR_STATS[mkP(id).pos].map(([n, val]) => `${n} ${val(mkP(id))}`).join(' · ');
const needText = (c) => (c.k === 'F' ? '외국인' : c.k === 'A' ? '아시아쿼터' : c.need <= 1 ? '<b>이번 시즌</b>' : `${c.need}시즌`);

// 샐러리캡 막대 하나
function capBar(label, used, max) {
  return `<div class="mk-cap ${used > max ? 'over' : ''}"><span>${label}</span><i><u style="width:${Math.min(100, (used / max) * 100)}%"></u></i><b>${won(used)} <small>/ ${won(max)}</small></b></div>`;
}
function capBox(team, plan = null) {
  const cap = capOf(book.year), p = payroll(team);
  const pay = plan ? cap.base - plan.pay : p.pay, opt = plan ? cap.opt - plan.opt : p.opt, n = plan ? cap.roster - plan.spots : p.n;
  return `<div class="mk-caps">${capBar('연봉', pay, cap.base)}${capBar('옵션', opt, cap.opt)}
    <small class="note">국내 선수 ${n}명 / ${cap.roster}명${plan ? ' · 지금 부른 금액이 모두 성사됐을 때예요' : ''}</small></div>`;
}

// ---------- 큰 틀 ----------
function renderMarket() {
  if (!book) return '<p class="note">새 시즌을 시작하면 팀별 연봉과 계약이 여기에 나와요.</p>';
  const m = book.market;
  if (m) {
    const step = typeof m.step === 'number' ? 0 : m.step === 'comp' ? 1 : 2;
    const bar = ['FA 협상', '보상', '트레이드'].map((n, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}">${n}</li>`).join('');
    return `<h3 class="mk-title">🔁 ${seasonName(m.year)} 이적시장 <small class="note">${tname(m.my)} · 연봉 ${won(capOf(m.year).base)} + 옵션 ${won(capOf(m.year).opt)}</small></h3>
      <ol class="mk-steps">${bar}</ol>${mkMsg ? `<p class="note bad">⚠ ${mkMsg}</p>` : ''}
      ${step === 0 ? faView(m) : step === 1 ? compView(m) : openTradeView(m)}
      <p><button class="link" data-mk="undo">이적시장 처음부터 다시</button></p>`;
  }
  const tabs = MK_VIEWS.map(([id, n]) => `<button class="small ${id === mkView ? 'on' : ''}" data-mk-view="${id}">${n}</button>`).join('');
  const body = mkView === 'trade' ? tradeView() : mkView === 'news' ? newsView() : mkView === 'rule' ? ruleView() : payView();
  return `<div class="rec-pick wrap">${tabs}</div>${body}`;
}

// ---------- FA 협상 ----------
function faView(m) {
  const plan = ourPlan();
  const left = m.list.filter((x) => !x.deal), done = m.list.filter((x) => x.deal);
  const chips = ['', ...TEAM_POS_ORDER].map((p) => `<button class="small ${p === mkPos ? 'on' : ''}" data-mk-pos="${p}">${p || '모두'} ${left.filter((x) => !p || mkP(x.id).pos === p).length}</button>`).join('');
  const rows = left.filter((x) => !mkPos || mkP(x.id).pos === mkPos).map((x) => {
    const mine = x.from === m.my;
    const g = CONTRACT_RULES.GRADES.find((y) => y.id === x.grade);
    const comp = mine ? '원래 우리 선수 (보상 없음)' : x.grade === 'A' ? `보상 ${won(x.last * g.player)} + 선수 1명, 또는 ${won(x.last * g.cash)}` : `보상 ${won(x.last * g.cash)}`;
    const offer = x.offer
      ? `<button class="small" data-mk-offer="${x.id}:-1000" aria-label="1천만 낮추기">−</button><b class="mk-off">${won(x.offer)}</b><button class="small" data-mk-offer="${x.id}:1000" aria-label="1천만 올리기">＋</button>
        <button class="link" data-mk-offer="${x.id}:0">취소</button>`
      : `<button class="small" data-mk-offer="${x.id}:ask">제안하기</button>`;
    return `<li class="${mine ? 'mine' : ''} ${x.offer ? 'offer' : ''}"><div class="who">${mkName(x.id)} <small>${teamDot(x.from)}${tname(x.from)} · ${x.grade}등급</small><br>
        <small>${mkSkill(x.id)}</small><br><small>${comp}</small></div>
      <div class="ask"><small>원하는 총액</small> <b>${won(x.ask)}</b>${m.step > 1 ? `<br><small>지난 협상에서 ${x.bids ? `${x.bids}팀이 제안` : '제안 없음'}</small>` : ''}</div>
      <div class="act">${offer}</div></li>`;
  }).join('');
  const pct = Math.round(MARKET_RULES.ACCEPT[m.step] * 100);
  return `<p class="note">${MARKET_RULES.ROUNDS}번의 협상 중 <b>${m.step}번째</b>예요. ${m.step === 1 ? '선수들은 원하는 총액(연봉+옵션) 이상을 부른 팀 중에서 골라요.' : `이제 원하는 총액의 ${pct}%부터 받아들여요.`}
      <b>우리 팀 FA 선수(노란 줄)도 제안해야 남아요.</b> 선수들은 원래 팀과 강한 팀을 조금 더 좋아해요. 다른 팀도 같이 제안하고, 끝까지 계약을 못 한 선수는 이번 시즌에 못 뛰어요.</p>
    ${capBox(m.my, plan)}
    <details class="mk-mine" ${mkMine ? 'open' : ''}><summary>👥 지금 우리 선수단 (${squadNow(m.my).length}명)</summary>${payTable(m.my)}</details>
    <div class="lg-ctrl"><button class="small go" data-mk="next" ${plan.bad ? 'disabled' : ''}>▶ 협상 ${m.step}차 진행</button>
      ${plan.bad ? '<span class="note bad">부른 금액이 샐러리캡이나 정원을 넘어요. 제안을 줄여 주세요.</span>' : `<span class="note">제안 ${left.filter((x) => x.offer).length}명</span>`}</div>
    <h3>FA 선수 ${left.length}명</h3><div class="rec-pick wrap">${chips}</div>
    <ul class="mk-list">${rows || '<li class="note">이 포지션에는 남은 선수가 없어요.</li>'}</ul>
    ${done.length ? `<h3>계약한 선수</h3><ul class="mk-news">${done.map(dealLine).join('')}</ul>` : ''}`;
}
const dealLine = (x) => `<li class="${x.deal.team === tradeTeam() || x.from === tradeTeam() ? 'mine' : ''}">${mkName(x.id)} ${x.deal.team === x.from
  ? `${teamDot(x.from)}${tname(x.from)} 잔류` : `${teamDot(x.from)}${tname(x.from)} → ${teamDot(x.deal.team)}<b>${tname(x.deal.team)}</b>`} · ${won(x.deal.pay + x.deal.opt)}</li>`;

// ---------- 보상 ----------
function compView(m) {
  const mine = m.comps.filter((k) => !k.done && k.from === m.my), ours = m.comps.filter((k) => !k.done && k.to === m.my);
  const g = CONTRACT_RULES.GRADES[0];
  const lost = mine.map((k) => {
    const list = compChoices(k);
    if (k.pick && !list.some((c) => c.id === k.pick)) k.pick = null;
    const opt = (id, label) => `<label class="mk-pick ${k.pick === id ? 'on' : ''}"><input type="radio" name="mkc-${k.id}" data-mk-comp="${k.id}|${id || ''}" ${k.pick === id ? 'checked' : ''}> ${label}</label>`;
    return `<div class="mk-box"><p>${mkName(k.id)} 선수가 ${teamDot(k.to)}<b>${tname(k.to)}</b>로 떠났어요. 보상을 골라 주세요.</p>
      ${opt(null, `보상금만 받기 <b>${won(k.last * g.cash)}</b>`)}
      ${list.map((c) => opt(c.id, `${mkName(c.id)} + ${won(k.last * g.player)} <small>${mkSkill(c.id)} · 보수 ${won(c.pay + c.opt)}</small>`)).join('')}
      ${list.length ? '' : '<p class="note">우리 샐러리캡과 정원에 맞는 보상선수가 없어요.</p>'}</div>`;
  }).join('');
  const prot = m.protect[m.my] || [];
  const got = ours.length ? `<div class="mk-box"><p>A등급 선수를 데려왔어요: ${ours.map((k) => mkName(k.id)).join(', ')}<br>
      <b>보호선수 ${CONTRACT_RULES.PROTECT}명</b>을 골라 주세요 (${prot.length}/${CONTRACT_RULES.PROTECT}). 여기에 없는 선수는 원래 팀이 보상선수로 데려갈 수 있어요. 새로 온 선수도 안 고르면 데려갈 수 있어요.</p>
      <div class="mk-prot">${domestic(m.my).sort((a, b) => priceOf(b.id) - priceOf(a.id)).map((c) => {
    const on = prot.includes(c.id);
    return `<label class="mk-pick ${on ? 'on' : ''}"><input type="checkbox" data-mk-prot="${c.id}" ${on ? 'checked' : ''} ${!on && prot.length >= CONTRACT_RULES.PROTECT ? 'disabled' : ''}> ${mkName(c.id)} <small>${mkSkill(c.id)}</small></label>`;
  }).join('')}</div></div>` : '';
  return `${lost}${got}<div class="lg-ctrl"><button class="small go" data-mk="next">▶ 보상 확정</button></div>
    <p class="note">보상금은 아직 구단 돈이 없어서 기록만 해 둬요.</p>`;
}

// ---------- 트레이드 ----------
function openTradeView(m) {
  const short = teamShort(m.my);
  return `<h3>이번 이적시장 결과</h3>${newsList(m.year)}
    ${capBox(m.my)}
    <div class="lg-ctrl"><button class="small go" data-mk="start" ${short ? 'disabled' : ''}>▶ 시즌 시작</button>
      ${short ? `<span class="note bad">${short === 'any' ? `선수가 ${CONTRACT_RULES.MIN_TEAM}명보다 적어요.` : `${POS_LABEL[short]}가 모자라요.`}</span>
      <button class="small" data-mk="fill">급하게 선수 구하기</button>` : '<span class="note">트레이드는 안 해도 돼요</span>'}</div>
    ${tradeView()}`;
}
function tradeView() {
  const why = tradeProblem(), my = tradeTeam();
  if (why) return `<p class="note">${why}</p>`;
  const others = TEAM_IDS.filter((t) => t !== my);
  if (!others.includes(mkTrade.other)) mkTrade = { other: others[0], give: [], get: [], msg: '' };
  const T = mkTrade;
  const has = (team, ids) => ids.filter((id) => domestic(team).some((c) => c.id === id));
  T.give = has(my, T.give); T.get = has(T.other, T.get); // 그사이 떠난 선수는 빼요
  const side = (team, key) => `<section><h4>${teamDot(team)}${tname(team)} <small class="note">${key === 'give' ? '보낼 선수' : '받을 선수'}</small></h4>
    ${domestic(team).sort((a, b) => TEAM_POS_ORDER.indexOf(mkP(a.id).pos) - TEAM_POS_ORDER.indexOf(mkP(b.id).pos) || priceOf(b.id) - priceOf(a.id)).map((c) => {
    const on = T[key].includes(c.id);
    return `<label class="mk-pick ${on ? 'on' : ''}"><input type="checkbox" data-mk-trade="${key}|${c.id}" ${on ? 'checked' : ''}> ${mkName(c.id)} <small>${mkSkill(c.id)} · ${won(c.pay + c.opt)}</small></label>`;
  }).join('')}</section>`;
  const r = T.give.length && T.get.length ? checkTrade(my, T.other, T.give, T.get) : null;
  const mood = !r ? '양쪽에서 1~2명씩 골라 주세요.' : r.why ? `<b class="bad">⚠ ${r.why}</b>`
    : r.mood >= 1.3 ? '😄 상대 팀이 아주 좋아해요.' : r.mood >= 1 ? '🙂 상대 팀이 받아들일 거예요.' : r.mood >= 0.85 ? '🤔 조금 모자라대요.' : r.mood >= 0.6 ? '😕 많이 모자라대요.' : '😠 말도 안 된대요.';
  return `<h3>트레이드</h3>${T.msg ? `<p class="mk-ok">${T.msg}</p>` : ''}
    <div class="rec-pick wrap">${others.map((t) => `<button class="small ${t === T.other ? 'on' : ''}" data-mk-other="${t}">${teamDot(t)}${tname(t)}</button>`).join('')}</div>
    <div class="mk-deal"><span>${mood}</span><button class="small go" data-mk="trade" ${r && r.ok ? '' : 'disabled'}>트레이드하기</button></div>
    <div class="mk-two">${side(my, 'give')}${side(T.other, 'get')}</div>`;
}

// ---------- 팀별 연봉 · 계약 ----------
function payTable(team) {
  const list = squadNow(team).sort((a, b) => (a.k === 'D') - (b.k === 'D') || (b.pay + b.opt || 0) - (a.pay + a.opt || 0));
  const est = (c) => (c.est ? '<small title="자료가 없어서 능력치로 정한 값">*</small>' : '');
  return `<div class="scroll"><table class="rec-table lg-table"><tr><th>선수</th><th>연봉</th><th>옵션</th><th>FA까지</th></tr>
    ${list.map((c) => `<tr><td class="nm">${posTag(mkP(c.id))} <small class="ro-no">${c.num}</small> ${escapeHtml(mkP(c.id).name)}</td>${c.k === 'D'
    ? `<td>${won(c.pay)}${est(c)}</td><td>${c.opt ? won(c.opt) : '-'}</td>` : `<td colspan="2">${c.usd}만 달러${est(c)}</td>`}<td class="nm">${needText(c)}</td></tr>`).join('')}
  </table></div>`;
}
function payView() {
  const team = mkTeam || (season && season.my) || TEAM_IDS[0];
  const cash = book.cash[team];
  return `<div class="rec-pick wrap">${TEAM_IDS.map((t) => `<button class="small ${t === team ? 'on' : ''}" data-mk-team="${t}">${teamDot(t)}${tname(t)}</button>`).join('')}</div>
    ${capBox(team)}${cash ? `<p class="note">지금까지 FA 보상금: ${cash > 0 ? '받은 돈이' : '준 돈이'} ${won(Math.abs(cash))} 더 많아요 (구단 돈은 아직 없어서 기록만 해요).</p>` : ''}
    ${payTable(team)}
    <p class="note">* 는 실제 자료가 없어서 능력치를 보고 정한 금액이에요. 외국인·아시아쿼터는 샐러리캡에 안 들어가요. "FA까지"는 이번 시즌을 넣어서 센 거예요. 팀 세트의 40% 이상을 뛴 시즌만 세요.</p>`;
}

// ---------- 소식 · 규칙 ----------
function newsLine(n) {
  const t = (id) => `${teamDot(id)}${tname(id)}`;
  const names = (ids) => ids.map(mkName).join(', ');
  const my = tradeTeam(), mine = my && (n.from === my || n.to === my) ? 'mine' : '';
  const text = n.type === 'stay' ? `${mkName(n.id)} ${t(n.to)} 잔류 · ${won(n.total)}`
    : n.type === 'fa' ? `${mkName(n.id)} ${t(n.from)} → <b>${t(n.to)}</b> · ${won(n.total)}`
      : n.type === 'out' ? `${mkName(n.id)} 계약 못 함 (이번 시즌 못 뜀)`
        : n.type === 'comp' ? `${mkName(n.id)} 보상: ${t(n.from)} → ${t(n.to)} ${n.pick ? `${mkName(n.pick)} + ` : ''}${won(n.cash)}`
          : n.type === 'fill' ? `${mkName(n.id)} → ${t(n.to)} (급하게 채움)`
            : `트레이드: ${t(n.from)} ${names(n.give)} ↔ ${t(n.to)} ${names(n.get)}`;
  return `<li class="${mine}">${text}</li>`;
}
function newsList(year) {
  const L = book.log.filter((n) => n.year === year);
  const order = ['fa', 'comp', 'trade', 'out', 'fill', 'stay'];
  L.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return L.length ? `<ul class="mk-news">${L.map(newsLine).join('')}</ul>` : '<p class="note">옮긴 선수가 없어요.</p>';
}
function newsView() {
  const years = [...new Set(book.log.map((n) => n.year))].sort((a, b) => b - a);
  return years.length ? years.map((y) => `<h3>${seasonName(y)}</h3>${newsList(y)}`).join('') : '<p class="note">아직 이적 소식이 없어요.</p>';
}
function ruleView() {
  const R = CONTRACT_RULES, years = [...new Set([book.year, book.year + 1])], first = capOf(years[0]);
  const row = (name, f) => `<tr><td class="nm">${name}</td>${years.map((y) => `<td>${f(capOf(y))}</td>`).join('')}</tr>`;
  return `<div class="scroll"><table class="rec-table lg-table"><tr><th></th>${years.map((y) => `<th>${seasonName(y)}</th>`).join('')}</tr>
      ${row('팀 샐러리캡 (연봉)', (c) => won(c.base))}${row('팀 옵션캡', (c) => won(c.opt))}${row('선수 한 명 연봉 상한', (c) => won(c.pBase))}${row('선수 한 명 옵션 상한', (c) => won(c.pOpt))}${row('국내 선수 정원', (c) => c.roster + '명')}</table></div>
    <ul class="mk-rules">
      ${capOf(years[1]).base < first.base ? '<li>다음 시즌에 샐러리캡이 줄어요. 계약이 남은 선수의 연봉도 같은 비율로 줄어요. (비율로 줄이는 건 게임 규칙이에요)</li>' : ''}
      <li><b>FA 자격</b>: 처음은 ${R.FA_FIRST}시즌, FA 계약 뒤에는 ${R.FA_AGAIN}시즌을 채우면 돼요. 팀 전체 세트의 ${R.FA_SETS * 100}% 이상을 뛴 시즌만 세요.</li>
      <li><b>보상</b> (직전 시즌 연봉 기준): A등급(1억 초과)은 연봉의 200%와 보상선수 1명, 또는 300%. 원래 팀이 골라요. B등급(5천만~1억)은 300%, C등급(5천만 미만)은 150%예요.</li>
      <li><b>보호선수</b>: A등급 선수를 데려온 팀은 ${R.PROTECT}명을 묶을 수 있어요.</li>
      <li><b>트레이드</b>: 이적시장 때와, 시즌 중에는 3라운드까지 할 수 있어요. 실제 규정도 4라운드가 시작되면 국내 선수를 못 옮겨요. 짧은 시즌이면 절반까지예요 (4라운드면 2라운드, 2라운드면 1라운드).</li>
      <li>외국인·아시아쿼터 선수의 이적과 신인 드래프트는 아직 안 만들었어요. 그래서 지금은 외국인 선수가 팀을 안 옮겨요.</li>
      <li>샐러리캡과 상한은 2026-27, 2027-28, 2028-29 시즌이 실제 발표된 규정이에요. 그 뒤는 아직 몰라서 똑같이 둬요.</li>
    </ul>`;
}

// ---------- 새 시즌 화면에서 이적시장을 언제부터 할지 ----------
function marketStartPick() {
  if (nextSeasonYear() > FIRST_SEASON) return '<p class="note">🔁 시즌을 시작하면 먼저 <b>이적시장</b>이 열려요. FA 협상 → 보상 → 트레이드 순서예요.</p>';
  const v = pickMarket || (book && book.start) || 'second';
  return `<p><label class="lg-pick">이적시장 <select id="lgMarket">
      <option value="second" ${v === 'second' ? 'selected' : ''}>두 번째 시즌부터</option>
      <option value="first" ${v === 'first' ? 'selected' : ''}>첫 시즌부터</option></select></label>
      <span class="note" style="display:inline-block">두 번째 시즌부터: 첫 시즌은 실제 명단 그대로 해요. 첫 시즌부터: 실제로 2026년 봄에 FA였던 선수들과 먼저 협상해요.</span></p>`;
}

// ---------- 버튼 ----------
document.getElementById('league').addEventListener('click', (e) => {
  const sum = e.target.closest('.mk-mine > summary');
  if (sum) { mkMine = !sum.parentElement.open; return; }
  const b = e.target.closest('[data-mk], [data-mk-view], [data-mk-team], [data-mk-other], [data-mk-offer], [data-mk-pos]');
  if (!b || leagueRun.on) return;
  const d = b.dataset;
  mkMsg = '';
  if (d.mk !== 'trade') mkTrade.msg = '';
  if (d.mkView) mkView = d.mkView;
  else if (d.mkTeam) mkTeam = d.mkTeam;
  else if (d.mkPos != null) mkPos = d.mkPos;
  else if (d.mkOther) mkTrade = { other: d.mkOther, give: mkTrade.give, get: [], msg: '' };
  else if (d.mkOffer) {
    const [team, num, v] = d.mkOffer.split(':'), id = `${team}:${num}`;
    const x = book.market.list.find((y) => y.id === id);
    setOffer(id, v === 'ask' ? x.ask : v === '0' ? 0 : x.offer + Number(v));
  } else if (d.mk === 'next') { if (!marketNext()) mkMsg = '부른 금액이 샐러리캡이나 정원을 넘어요.'; else window.scrollTo(0, 0); }
  else if (d.mk === 'fill') { if (!fillTeam(book.market.my)) mkMsg = '데려올 수 있는 선수가 없어요. 트레이드로 채워 주세요.'; saveBook(); }
  else if (d.mk === 'start') { if (closeMarket()) { leagueTab = 'table'; mkTrade = { other: null, give: [], get: [], msg: '' }; awardShown = false; window.scrollTo(0, 0); } }
  else if (d.mk === 'undo') {
    if (!confirm('이번 이적시장을 처음부터 다시 할까요? 지금까지 한 계약과 트레이드가 모두 없어져요.')) return;
    undoBook(); leagueTab = 'table';
  } else if (d.mk === 'trade') {
    const { other, give, get } = mkTrade;
    if (!confirm(`${teamInfo(other).name}와 트레이드할까요?\n보내기: ${give.map(pname0).join(', ')}\n받기: ${get.map(pname0).join(', ')}`)) return;
    if (doTrade(other, give, get)) mkTrade = { other, give: [], get: [], msg: `✅ ${give.map((id) => escapeHtml(pname0(id))).join(', ')} ↔ ${get.map((id) => escapeHtml(pname0(id))).join(', ')} 트레이드가 끝났어요.` };
  }
  renderLeague();
});
document.getElementById('league').addEventListener('change', (e) => {
  const d = e.target.dataset;
  if (e.target.id === 'lgMarket') { pickMarket = e.target.value; return; }
  if (d.mkComp) {
    const [id, pick] = d.mkComp.split('|');
    book.market.comps.find((k) => k.id === id).pick = pick || null;
  } else if (d.mkProt) {
    const m = book.market, p = m.protect[m.my];
    m.protect[m.my] = e.target.checked ? [...p, d.mkProt] : p.filter((x) => x !== d.mkProt);
  } else if (d.mkTrade) {
    const [key, id] = d.mkTrade.split('|');
    mkTrade[key] = e.target.checked ? [...mkTrade[key], id] : mkTrade[key].filter((x) => x !== id);
    mkTrade.msg = '';
  } else return;
  if (!d.mkTrade) saveBook();
  renderLeague();
});
