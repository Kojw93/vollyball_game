// =====================================================================
//  계약 · 이적시장 화면 (리그 메뉴의 "계약·이적" 버튼)
//  - 이적시장이 열려 있으면: FA 협상 → 보상 → 외국인·아시아쿼터 → 트레이드 → (신인 드래프트 →) 시즌 시작 순서로 한 단계씩 보여줘요.
//  - 그 밖에는: 팀별 연봉·계약, 트레이드, 이적 소식, 규칙을 골라 봐요.
//  - 계산과 규칙은 js/core/market.js, js/core/foreign.js(외국인), js/core/contracts.js. 여기는 보여주고 버튼만 받아요.
// =====================================================================

const MK_VIEWS = [['pay', '팀별 연봉·계약'], ['trade', '트레이드'], ['swap', '외국인 교체'], ['sign', '선수 등록'], ['news', '이적 소식'], ['rule', '규칙']];
let mkView = 'pay';
let mkTeam = null;                       // 연봉표에서 보고 있는 팀 (null = 우리 팀)
let mkTrade = { other: null, give: [], get: [], msg: '' }; // 트레이드에서 고르는 중인 것
let mkSwap = { k: 'F', out: undefined, msg: '' }; // 외국인 교체: 고른 자리 (out = 내보낼 선수, null = 빈자리)
let mkKind = 'F';                        // 외국인 협상에서 보는 종류 (F 외국인, A 아시아쿼터)
let mkSignMsg = '';                      // 선수 등록이 됐을 때 보여줄 말
let mkMsg = '';                          // 버튼을 눌렀는데 안 됐을 때 보여줄 말
let mkPos = '';                          // FA 목록에서 볼 포지션 ('' = 모두)
let mkPre = false;                       // FA 협상·보상 때 외국인·아시아쿼터 후보 미리 보기를 펼쳤는지
let mkMineView = 'ability';              // 우리 선수단에서 보는 표: 'ability' 능력치 / 'pay' 연봉·계약
let mkMine = false;                      // FA 협상 중 우리 선수단을 펼쳤는지

// 만원 → "4억 2,000만"
function won(v) {
  const n = Math.abs(Math.round(v)), e = Math.floor(n / 10000), m = n % 10000;
  return (v < 0 ? '-' : '') + ([e ? e + '억' : '', m ? m.toLocaleString() + '만' : ''].filter(Boolean).join(' ') || '0');
}
const mkP = (id) => playerOf(id);
const starMark = (id) => { const s = starOf(id); return s ? ` <span class="star-mark" title="${s.name} 선수">${s.icon}</span>` : ''; }; // 스타 ⭐ · 레전드 👑 (js/core/newcomers.js)
const mkName = (id) => `${posTag(mkP(id))} <b>${escapeHtml(mkP(id).name)}</b>${starMark(id)}`;
// 포지션마다 중요한 능력치만 짧게
const mkSkill = (id) => [ageText(id), ...SCOUT_RULES.STAR_STATS[mkP(id).pos].map(([n, val]) => `${n} ${val(mkP(id))}`)].filter(Boolean).join(' · '); // "24세 · 공격 9 · …"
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

// 이적시장의 "지금 우리 선수단": 능력치 표(js/view/roster.js)와 연봉·계약 표를 골라 봐요
function mineFold(m) {
  const tabs = [['ability', '📊 능력치'], ['pay', '💰 연봉·계약']].map(([id, n]) => `<button class="small ${id === mkMineView ? 'on' : ''}" data-mk-mine="${id}">${n}</button>`).join('');
  return `<details class="mk-mine" ${mkMine ? 'open' : ''}><summary>👥 지금 우리 선수단 (${squadNow(m.my).length}명)</summary>
    <div class="rec-pick">${tabs}</div>${mkMineView === 'pay' ? payTable(m.my) : signedTables(m.my)}</details>`;
}
// ---------- 큰 틀 ----------
function renderMarket() {
  if (!book) return '<p class="note">새 시즌을 시작하면 팀별 연봉과 계약이 여기에 나와요.</p>';
  const m = book.market;
  if (m) {
    const imp = m.fd ? ['외국인', '아시아'] : m.imp ? ['외국인'] : [], fa = ['FA 협상', '보상'];
    const names = [...(m.faFirst ? [...fa, ...imp] : [...imp, ...fa]), '트레이드', ...(draftThisYear() ? ['드래프트'] : [])];
    const step = names.indexOf(m.step === 'imp' ? (m.fd && !foreignOn(m) ? '아시아' : '외국인') : typeof m.step === 'number' ? 'FA 협상' : m.step === 'comp' ? '보상' : m.step === 'draft' ? '드래프트' : '트레이드');
    const bar = names.map((n, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}">${n}</li>`).join('');
    return `<h3 class="mk-title">🔁 ${seasonName(m.year)} 이적시장 <small class="note">${tname(m.my)} · 연봉 ${won(capOf(m.year).base)} + 옵션 ${won(capOf(m.year).opt)}</small></h3>
      <ol class="mk-steps">${bar}</ol>${mkMsg ? `<p class="note bad">⚠ ${mkMsg}</p>` : ''}${m.step === 'imp' || beforeImports(m) ? starNews(m) : ''}
      ${m.step === 'imp' ? (foreignOn(m) ? foreignView(m) : importView(m)) : m.step === 'comp' ? compView(m) : m.step === 'trade' ? openTradeView(m) : m.step === 'draft' ? draftView(m) : faView(m)}
      <p><button class="link" data-mk="undo">이적시장 처음부터 다시</button></p>`;
  }
  const tabs = MK_VIEWS.map(([id, n]) => `<button class="small ${id === mkView ? 'on' : ''}" data-mk-view="${id}">${n}</button>`).join('');
  const body = mkView === 'trade' ? tradeView() : mkView === 'swap' ? swapView() : mkView === 'sign' ? signView() : mkView === 'news' ? newsView() : mkView === 'rule' ? ruleView() : payView();
  return `<div class="rec-pick wrap">${tabs}</div>${body}`;
}

// ---------- 외국인 · 아시아쿼터 자유계약 ----------
const usd = (v) => `${v}만 달러`;
const natOf = (id) => personOf(id).nat || ''; // 새로 온 선수만 나라가 있어요
const mkWho = (id) => `${mkName(id)} <small>${natOf(id) ? natOf(id) + ' · ' : ''}${mkP(id).height}cm</small>`;
const fromText = (m, x) => (x.from ? `${teamDot(x.from)}${tname(x.from)} · 한국 ${x.yr}년차${x.yr > 1 && m.full ? ' 이상' : ''}` : isNewcomer(x.id) ? '새 선수' : x.yr > 1 ? '한국에서 뛴 적이 있어요' : '한국은 처음이에요');
const lockNote = (l) => l.filter((x) => x.lock).map((x) => ` ${escapeHtml(pname0(x.id))} 선수는 ${tname(x.lock)}이 먼저 협상해요.`).join('');
const leftNote = (m) => { const l = book.log.filter((n) => n.year === m.year && n.type === 'left' && n.from === m.my); return l.length ? `<p class="note">✈️ 우리 팀을 떠나 해외 리그로 간 선수: ${l.map((n) => mkName(n.id)).join(', ')}</p>` : ''; };
// 이번 시장에 나온 스타·레전드 소식
function starNews(m) {
  const l = (m.imp || []).filter((x) => starOf(x.id) && !x.deal && !x.held);
  if (!l.length) return '';
  const free = l.some((x) => !x.fixed), weak = free && !beforeImports(m) && !foreignOn(m) && weakOrder(); // fixed = 드래프트로 뽑는 외국인이라 선수가 팀을 고르지 않아요
  return `<div class="mk-box mk-star">${l.map((x) => `<p>${starOf(x.id).icon} <b>${starOf(x.id).name} 선수</b>가 나왔어요! ${mkWho(x.id)} <small>${KIND_NAME[x.k]} · ${mkSkill(x.id)}</small></p>`).join('')}
    ${free ? `<p class="note">${l.some((x) => x.fixed) ? '아시아쿼터의 ' : ''}스타·레전드 선수는 원하는 연봉만 맞으면 <b>전력이 약한 팀</b>부터 골라요. ${weak ? `지금 좋아하는 순서: ${weak.map((t) => (t === m.my ? `<b>${tname(t)}</b>` : tname(t))).join(' → ')}` : `전력은 계약 직전의 선수단으로 매겨요${m.fd ? ' (드래프트로 뽑은 외국인도 들어가요)' : ''}.`}</p>` : ''}</div>`;
}
// 외국인·아시아쿼터 후보 한 줄 (act = 오른쪽 버튼)
const impRow = (m, x, act = '') => `<li class="${x.from === m.my ? 'mine' : ''}"><div class="who">${mkWho(x.id)}<br><small>${fromText(m, x)}</small><br><small>${mkSkill(x.id)}</small></div>
      <div class="ask"><small>${x.fixed ? '정해진' : '원하는'} 연봉</small> <b>${usd(x.ask)}</b></div><div class="act">${act}</div></li>`;
const kindChips = (m) => ['F', 'A'].map((k) => `<button class="small ${k === mkKind ? 'on' : ''}" data-mk-kind="${k}">${KIND_NAME[k]} <small>${m.imp.filter((x) => x.k === k && !x.deal).length}명</small></button>`).join('');
// FA 협상·보상을 하는 동안: 다음에 데려올 외국인·아시아쿼터 후보를 미리 봐요 (포지션을 맞춰 보라고)
function importPreview(m) {
  if (!beforeImports(m)) return '';
  const list = m.imp.filter((x) => x.k === mkKind), n = importSlots(mkKind);
  const how = mkKind === 'F' && m.fd ? '보상이 끝나면 <b>드래프트</b>로 한 명씩 뽑아요. 노란 줄은 우리 팀이 재계약할 수 있는 선수예요.'
    : `${m.fd ? '외국인 드래프트가' : '보상이'} 끝나면 협상해요. 우리 팀은 ${n}명을 데려올 수 있어요.${lockNote(list)}`;
  return `<details class="mk-pre" ${mkPre ? 'open' : ''}><summary>🔎 외국인·아시아쿼터 후보 미리 보기</summary>${leftNote(m)}
    <div class="rec-pick wrap">${kindChips(m)}</div><p class="note">${how}</p><ul class="mk-list">${list.map((x) => impRow(m, x)).join('')}</ul></details>`;
}
// 2026년 외국인 드래프트: 재계약 → 구슬 추첨 → 순서대로 지명 (js/core/foreign.js)
function foreignBoard(m) {
  const d = m.fd, drawn = d.order.length > 0, ranks = drawn ? d.ranks : finalRanks(), turn = foreignTurn();
  const rows = (drawn ? d.order : [...ranks].reverse()).map((t, i) => {
    const rank = ranks.indexOf(t) + 1, p = d.picks[i], own = drawn ? importsOf(t, 'F')[0] : ownForeign(t);
    const who = p ? (p.id ? `${mkName(p.id)}${p.keep ? ' <small>재계약</small>' : ''}` : '<small>건너뜀</small>')
      : !drawn ? (own ? mkName(own.id) : '-') : own ? `${mkName(own.id)} <small>재계약</small>` : turn === t && i === d.picks.length ? '<b>지금 차례</b>' : '-';
    return `<tr class="${t === m.my ? 'mine' : ''}">${drawn ? `<td>${i + 1}순위</td>` : ''}<td class="nm">${teamDot(t)}${tname(t)}</td><td>${rank}위</td><td>${OFF26.BALLS[rank - 1]}개</td><td class="nm">${who}</td></tr>`;
  }).join('');
  return `<div class="scroll"><table class="rec-table lg-table mk-pay"><tr>${drawn ? '<th>순서</th>' : ''}<th>팀</th><th>지난 시즌</th><th>구슬</th><th>${drawn ? '뽑은 선수' : '지난 시즌 외국인'}</th></tr>${rows}</table></div>`;
}
function foreignView(m) {
  const d = m.fd, ours = foreignTurn() === m.my, own = d.step === 'keep' && ownForeign(m.my), left = foreignLeft();
  const no = d.order.indexOf(m.my) + 1, kept = importsOf(m.my, 'F')[0];
  const act = d.step === 'keep' ? `${own ? `<div class="mk-box"><p>${mkWho(own.id)}<br>지난 시즌 우리 팀에서 뛴 선수예요. 재계약할까요? 연봉은 ${usd(own.ask)}로 정해져 있어요. 재계약하지 않으면 다른 팀이 뽑을 수 있어요.</p>
        <div class="rec-pick wrap"><button class="small ${own.offer ? 'on' : ''}" data-fd-keep="1">재계약하기</button><button class="small ${own.offer ? '' : 'on'}" data-fd-keep="">재계약 안 하기</button></div></div>` : '<p class="note">우리 팀은 재계약할 외국인 선수가 없어요.</p>'}
      <div class="lg-ctrl"><button class="small go" data-mk="next">▶ 재계약 발표하고 구슬 추첨하기</button></div>`
    : d.step === 'order' ? `<div class="lg-ctrl"><button class="small go" data-mk="next">▶ 지명 시작</button><span class="note">우리 차례: ${no}순위${kept ? ' (재계약해서 뽑지 않아요)' : ''}</span></div>`
      : `<div class="mk-box"><p>🎯 <b>우리 차례예요: ${no}순위</b><br>아래 외국인 목록에서 선수를 골라 주세요. 건너뛰면 나중에 "외국인 교체"에서 남은 선수를 데려올 수 있어요.</p><button class="small" data-fd-pick="">이번 차례 건너뛰기</button></div>`;
  // 외국인을 뽑기 전에도 아시아쿼터 후보를 미리 볼 수 있어요 (포지션을 맞춰 보라고)
  const asia = m.imp.filter((x) => x.k === 'A' && !x.deal), list = mkKind === 'F' ? left : asia;
  const rows = list.map((x) => impRow(m, x, ours && x.fixed ? `<button class="small" data-fd-pick="${x.id}">지명하기</button>` : '')).join('');
  return `<h3>외국인 드래프트</h3><p class="note">재계약할 팀을 먼저 정하고, 일곱 팀이 구슬로 순서를 뽑은 다음, <b>그 순서대로 한 팀씩</b> 뽑아요. 지난 시즌 순위가 낮을수록 구슬이 많아요 (모두 140개). 한국 1년차는 ${usd(usdCap('F', 1))}, 2년차부터 ${usd(usdCap('F', 2))}이고 샐러리캡에는 안 들어가요. 아시아쿼터는 그다음에 구해요.</p>
    ${act}${foreignBoard(m)}
    ${mineFold(m)}
    <h3>신청한 선수</h3><div class="rec-pick wrap">${kindChips(m)}</div>
    ${mkKind === 'A' ? `<p class="note">미리 보는 명단이에요. 아시아쿼터 협상은 외국인 드래프트가 끝나면 시작해요. 우리 팀은 ${importSlots('A')}명을 데려올 수 있어요.${lockNote(asia)}</p>` : ''}
    <ul class="mk-list">${rows}</ul>`;
}
function importView(m) {
  if (m.fd) mkKind = 'A'; // 외국인은 드래프트로 이미 뽑았어요
  const chips = (m.fd ? ['A'] : ['F', 'A']).map((k) => `<button class="small ${k === mkKind ? 'on' : ''}" data-mk-kind="${k}">${KIND_NAME[k]} <small>${importsOf(m.my, k).length}/${importSlots(k)}</small></button>`).join('');
  const mine = m.imp.filter((x) => x.deal && x.deal.team === m.my), room = openSlots(m.my, mkKind);
  const left = m.imp.filter((x) => !x.deal && x.k === mkKind), done = m.imp.filter((x) => x.deal);
  const rows = left.map((x) => {
    const ours = x.from === m.my, can = canBid(x, m.my);
    const act = x.offer
      ? `<button class="small" data-mk-imp="${x.id}|-1" aria-label="1만 달러 낮추기">−</button><b class="mk-off">${usd(x.offer)}</b><button class="small" data-mk-imp="${x.id}|1" aria-label="1만 달러 올리기" ${x.offer >= usdCap(x.k, x.yr) ? 'disabled' : ''}>＋</button>
        <button class="link" data-mk-imp="${x.id}|0">취소</button>`
      : can ? `<button class="small" data-mk-imp="${x.id}|ask" ${room > 0 ? '' : 'disabled'}>제안하기</button>` : '<small class="note">원래 팀이 먼저 협상해요</small>';
    return `<li class="${ours ? 'mine' : ''} ${x.offer ? 'offer' : ''}"><div class="who">${mkWho(x.id)}<br><small>${fromText(m, x)}</small><br><small>${mkSkill(x.id)}</small></div>
      <div class="ask"><small>원하는 연봉</small> <b>${usd(x.ask)}</b>${m.impRound > 1 ? `<br><small>지난 협상에서 ${x.held ? '원래 팀 제안을 거절' : x.bids ? `${x.bids}팀이 제안` : '제안 없음'}</small>` : ''}</div>
      <div class="act">${act}</div></li>`;
  }).join('');
  const pct = Math.round(IMPORT_RULES.ACCEPT[m.impRound] * 100), A = importSlots('A');
  return `<p class="note">${m.faFirst ? '' : '국내 선수 FA보다 먼저, '}${m.fd ? '' : '외국인 1명과 '}아시아쿼터 ${A}명을 구해요. 계약이 한 시즌씩이라 <b>우리 선수(노란 줄)도 다시 제안해야 남아요.</b>
      ${IMPORT_RULES.ROUNDS}번의 협상 중 <b>${m.impRound}번째</b>예요. ${m.impRound === 1 ? '원하는 연봉 이상을 부른 팀 중에서 선수가 골라요. 연봉을 가장 크게 보고, 원래 팀을 조금 더 좋아해요. 팀 전력은 안 봐요.' : `이제 원하는 연봉의 ${pct}%부터 받아들여요.`} 샐러리캡에는 안 들어가요.</p>
    ${leftNote(m)}
    ${mine.length ? `<p class="mk-ok">✅ 우리와 계약: ${mine.map((x) => `${mkName(x.id)} (${KIND_NAME[x.k]})`).join(', ')}</p>` : ''}
    ${m.fd ? `<details class="dr-lot" ${m.impRound === 1 ? 'open' : ''}><summary>🎱 외국인 드래프트 결과</summary>${foreignBoard(m)}</details>` : ''}
    ${mineFold(m)}
    <div class="lg-ctrl"><button class="small go" data-mk="next">▶ 협상 ${m.impRound}차 진행</button><span class="note">제안 ${m.imp.filter((x) => x.offer).length}명</span></div>
    <div class="rec-pick wrap">${chips}</div>
    <p class="note">${mkKind === 'F' ? `외국인 연봉 상한은 ${usd(usdCap('F', 1))}예요.` : `아시아쿼터 연봉 상한은 1년차 ${usd(usdCap('A', 1))}, 2년차부터 ${usd(usdCap('A', 2))}예요. 한국에서 1년을 뛴 선수는 원래 팀이 먼저 협상하고, 그 제안을 거절하면 다른 팀에도 못 가요.`} ${room > 0 ? `빈자리가 ${room}개 있어요.` : '자리를 다 채웠어요.'}</p>
    <ul class="mk-list">${rows}</ul>
    ${done.length ? `<h3>계약한 선수</h3><ul class="mk-news">${done.map((x) => `<li class="${x.deal.team === m.my || x.from === m.my ? 'mine' : ''}">${mkName(x.id)} ${x.deal.team === x.from ? `${teamDot(x.from)}${tname(x.from)} 재계약` : `${x.from ? teamDot(x.from) + tname(x.from) : '새 선수'} → ${teamDot(x.deal.team)}<b>${tname(x.deal.team)}</b>`} · ${usd(x.deal.usd)}</li>`).join('')}</ul>` : ''}`;
}
// ---------- 외국인 교체 ----------
function swapView() {
  const why = swapProblem(), my = tradeTeam();
  if (why) return `<p class="note">${why}</p>`;
  const seats = ['F', 'A'].flatMap((k) => [...importsOf(my, k).map((c) => ({ k, out: c.id })), ...Array.from({ length: Math.max(0, openSlots(my, k)) }, () => ({ k, out: null }))]);
  if (!seats.some((s) => s.k === mkSwap.k && s.out === mkSwap.out)) Object.assign(mkSwap, seats[0]);
  const S = mkSwap, left = swapsLeft(my, S.k);
  const seat = seats.map((s) => `<label class="mk-pick ${s.k === S.k && s.out === S.out ? 'on' : ''}"><input type="radio" name="mkSeat" data-mk-seat="${s.k}|${s.out || ''}" ${s.k === S.k && s.out === S.out ? 'checked' : ''}>
      <small>${KIND_NAME[s.k]}</small> ${s.out ? `${mkName(s.out)} <small>${mkSkill(s.out)}</small>` : '<b>빈자리</b>'}</label>`).join('');
  const rows = book.pool.filter((x) => x.k === S.k).sort((a, b) => b.ask - a.ask).map((x) => {
    const no = checkSwap(my, S.k, S.out, x.id);
    return `<li><div class="who">${mkWho(x.id)}<br><small>${mkSkill(x.id)}</small></div><div class="ask"><small>연봉</small> <b>${usd(x.ask)}</b>${no ? `<br><small>${no}</small>` : ''}</div>
      <div class="act"><button class="small" data-mk-swap="${x.id}" ${no ? 'disabled' : ''}>${S.out ? '교체하기' : '데려오기'}</button></div></li>`;
  }).join('');
  return `<h3>외국인 · 아시아쿼터 교체</h3>${S.msg ? `<p class="mk-ok">${S.msg}</p>` : ''}
    <p class="note">${left === Infinity ? '시즌을 시작하기 전에는 몇 번이든 바꿀 수 있어요.' : `이번 시즌에 ${['F', 'A'].map((k) => `${KIND_NAME[k]} ${swapsLeft(my, k)}번`).join(', ')} 더 바꿀 수 있어요 (${lastSwapRound(season.rounds)}라운드까지). 내보낸 선수는 해외로 떠나요.`}</p>
    <h4>누구 자리를 바꿀까요?</h4>${seat}
    <h4>데려올 수 있는 ${KIND_NAME[S.k]}</h4><ul class="mk-list">${rows || '<li class="note">남은 선수가 없어요.</li>'}</ul>`;
}

// ---------- 시즌 중 선수 등록 ----------
function signView() {
  const why = signProblem(), my = tradeTeam();
  if (why) return `<p class="note">${why}</p>`;
  const list = signList();
  const chips = ['', ...TEAM_POS_ORDER].map((p) => `<button class="small ${p === mkPos ? 'on' : ''}" data-mk-pos="${p}">${p || '모두'} ${list.filter((x) => !p || mkP(x.id).pos === p).length}</button>`).join('');
  const rows = list.filter((x) => !mkPos || mkP(x.id).pos === mkPos).map((x) => {
    const no = checkSign(my, x);
    return `<li><div class="who">${mkName(x.id)} <small>${x.corp ? clubInfo(x.from).name : `${teamDot(x.from)}${tname(x.from)}에서 방출`}</small><br><small>${mkSkill(x.id)}</small></div>
      <div class="ask"><small>연봉</small> <b>${won(x.pay)}</b>${no ? `<br><small>${no}</small>` : ''}</div>
      <div class="act"><button class="small" data-mk-sign="${x.id}" ${no ? 'disabled' : ''}>등록하기</button></div></li>`;
  }).join('');
  return `<h3>선수 등록</h3>${mkSignMsg ? `<p class="mk-ok">${mkSignMsg}</p>` : ''}
    <p class="note">시즌 중에 방출된 선수나, 프로에서 뛴 적이 있는 실업팀 선수를 데려올 수 있어요 (${lastTradeRound(season.rounds)}라운드까지). 대학 선수와 프로 경험이 없는 실업 선수는 신인 드래프트로만 올 수 있어요. FA 협상에서 계약을 못 한 선수는 이번 시즌에 못 뛰어서 여기에 없어요.</p>
    ${capBox(my)}${cutBox()}
    <div class="rec-pick wrap">${chips}</div><ul class="mk-list">${rows || '<li class="note">이 포지션에는 데려올 선수가 없어요.</li>'}</ul>`;
}

// ---------- FA 협상 ----------
function faView(m) {
  const plan = ourPlan();
  const left = m.list.filter((x) => !x.deal), done = m.list.filter((x) => x.deal);
  const chips = ['', ...TEAM_POS_ORDER].map((p) => `<button class="small ${p === mkPos ? 'on' : ''}" data-mk-pos="${p}">${p || '모두'} ${left.filter((x) => !p || mkP(x.id).pos === p).length}</button>`).join('');
  const rows = left.filter((x) => !mkPos || mkP(x.id).pos === mkPos).map((x) => {
    const mine = x.from === m.my && !x.free;
    const g = CONTRACT_RULES.GRADES.find((y) => y.id === x.grade);
    const comp = x.free ? '방출된 선수 (보상 없음)' : mine ? '원래 우리 선수 (보상 없음)' : x.grade === 'A' ? `보상 ${won(x.last * g.player)} + 선수 1명, 또는 ${won(x.last * g.cash)}` : `보상 ${won(x.last * g.cash)}`;
    const offer = x.offer
      ? `<button class="small" data-mk-offer="${x.id}:-1000" aria-label="1천만 낮추기">−</button><b class="mk-off">${won(x.offer)}</b><button class="small" data-mk-offer="${x.id}:1000" aria-label="1천만 올리기">＋</button>
        <button class="link" data-mk-offer="${x.id}:0">취소</button>`
      : `<button class="small" data-mk-offer="${x.id}:ask">제안하기</button>`;
    return `<li class="${mine ? 'mine' : ''} ${x.offer ? 'offer' : ''}"><div class="who">${mkName(x.id)} <small>${teamDot(x.from)}${tname(x.from)}${x.free ? '에서 방출' : ` · ${x.grade}등급`}</small><br>
        <small>${mkSkill(x.id)}</small><br><small>${comp}</small></div>
      <div class="ask"><small>원하는 총액</small> <b>${won(x.ask)}</b>${m.step > 1 ? `<br><small>지난 협상에서 ${x.bids ? `${x.bids}팀이 제안` : '제안 없음'}</small>` : ''}</div>
      <div class="act">${offer}</div></li>`;
  }).join('');
  const pct = Math.round(MARKET_RULES.ACCEPT[m.step] * 100);
  return `<p class="note">${MARKET_RULES.ROUNDS}번의 협상 중 <b>${m.step}번째</b>예요. ${m.step === 1 ? '선수들은 원하는 총액(연봉+옵션) 이상을 부른 팀 중에서 골라요.' : `이제 원하는 총액의 ${pct}%부터 받아들여요.`}
      <b>우리 팀 FA 선수(노란 줄)도 제안해야 남아요.</b> 선수들은 금액을 가장 크게 보고, 그다음으로 <b>같은 포지션 경쟁자가 약한 팀</b>, 이미 계약된 상위 ${MARKET_RULES.TOP_N}명이 좋은 팀을 봐요. 원래 팀도 조금 더 좋아해요. 다른 팀도 같이 제안하고, 끝까지 계약을 못 한 선수는 이번 시즌에 못 뛰어요 (두 해 연속이면 프로를 떠나요).</p>
    ${capBox(m.my, plan)}
    ${mineFold(m)}
    <div class="lg-ctrl"><button class="small go" data-mk="next" ${plan.bad ? 'disabled' : ''}>▶ 협상 ${m.step}차 진행</button>
      ${plan.bad ? '<span class="note bad">부른 금액이 샐러리캡이나 정원을 넘어요. 제안을 줄여 주세요.</span>' : `<span class="note">제안 ${left.filter((x) => x.offer).length}명</span>`}</div>
    ${importPreview(m)}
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
  return `${mineFold(m)}${lost}${got}<div class="lg-ctrl"><button class="small go" data-mk="next">▶ 보상 확정</button></div>
    <p class="note">보상금은 아직 구단 돈이 없어서 기록만 해 둬요.</p>${importPreview(m)}`;
}

// ---------- 트레이드 ----------
// 시즌 시작 버튼 (자리가 모자라면 채우는 버튼도)
function startRow(m) {
  const short = teamShort(m.my);
  return `<div class="lg-ctrl"><button class="small go" data-mk="start" ${short ? 'disabled' : ''}>▶ 시즌 시작</button>
      ${short ? `<span class="note bad">${short === 'any' ? `선수가 ${CONTRACT_RULES.MIN_TEAM}명보다 적어요.` : `${POS_LABEL[short]} 자리가 모자라요.`}</span>
      <button class="small" data-mk="fill">급하게 선수 구하기</button>` : '<span class="note">준비가 끝났어요</span>'}</div>`;
}
function openTradeView(m) {
  const go = draftThisYear() && amaLeft() ? `<div class="lg-ctrl"><span class="lg-run">⏳ 고교·대학·실업 경기 마무리 중 (<b id="amaWait">${amaLeft()}</b>경기 남음)</span><button class="link" data-dr="quick">기다리지 않고 빨리 끝내기</button></div>
      <p class="note">끝나면 신인 드래프트로 갈 수 있어요. 그동안 트레이드를 해도 돼요. "빨리 끝내기"는 남은 경기를 랠리 없이 간단히 계산해요.</p>`
    : draftThisYear() ? '<div class="lg-ctrl"><button class="small go" data-mk="next">▶ 신인 드래프트로</button><span class="note">트레이드는 안 해도 돼요. 드래프트로 넘어가면 시즌을 시작할 때까지 트레이드를 못 해요.</span></div>' : startRow(m);
  return `${mineFold(m)}<h3>이번 이적시장 결과</h3>${newsList(m.year)}
    ${capBox(m.my)}${go}
    ${['F', 'A'].some((k) => openSlots(m.my, k) > 0) ? '<p class="note bad">⚠ 외국인·아시아쿼터 자리가 비어 있어요. 아래에서 데려올 수 있어요.</p>' : ''}
    ${cutBox()}
    ${book.pool.length ? swapView() : ''}
    ${tradeView()}`;
}
function tradeView() {
  const why = tradeProblem(), my = tradeTeam();
  if (why) return `<p class="note">${why}</p>`;
  const others = TEAM_IDS.filter((t) => t !== my);
  if (!others.includes(mkTrade.other)) mkTrade = { other: others[0], give: [], get: [], msg: '' };
  const T = mkTrade;
  const has = (team, ids) => ids.filter((id) => (isPick(id) ? pickOwner(id) === team : domestic(team).some((c) => c.id === id)));
  T.give = has(my, T.give); T.get = has(T.other, T.get); // 그사이 떠난 선수는 빼요
  const side = (team, key) => `<section><h4>${teamDot(team)}${tname(team)} <small class="note">${key === 'give' ? '보낼 선수' : '받을 선수'}</small></h4>
    ${domestic(team).sort((a, b) => TEAM_POS_ORDER.indexOf(mkP(a.id).pos) - TEAM_POS_ORDER.indexOf(mkP(b.id).pos) || priceOf(b.id) - priceOf(a.id)).map((c) => {
    const on = T[key].includes(c.id);
    return `<label class="mk-pick ${on ? 'on' : ''}"><input type="checkbox" data-mk-trade="${key}|${c.id}" ${on ? 'checked' : ''}> ${mkName(c.id)} <small>${mkSkill(c.id)} · ${won(c.pay + c.opt)}</small></label>`;
  }).join('')}
    ${picksOf(team).map((id) => `<label class="mk-pick ${T[key].includes(id) ? 'on' : ''}"><input type="checkbox" data-mk-trade="${key}|${id}" ${T[key].includes(id) ? 'checked' : ''}> 🎟 ${assetName(id)}</label>`).join('')}</section>`;
  const r = T.give.length && T.get.length ? checkTrade(my, T.other, T.give, T.get) : null;
  const mood = !r ? '양쪽에서 선수나 지명권을 1~2개씩 골라 주세요.' : r.why ? `<b class="bad">⚠ ${r.why}</b>`
    : r.mood >= 1.3 ? '😄 상대 팀이 아주 좋아해요.' : r.mood >= 1 ? '🙂 상대 팀이 받아들일 거예요.' : r.mood >= 0.85 ? '🤔 조금 모자라대요.' : r.mood >= 0.6 ? '😕 많이 모자라대요.' : '😠 말도 안 된대요.';
  return `<h3>트레이드</h3><p class="note">지명권(🎟)은 ${nextDraftYear()}년 신인 드래프트 것이에요. 순위가 낮은 팀의 1라운드 지명권일수록 비싸요.</p>${T.msg ? `<p class="mk-ok">${T.msg}</p>` : ''}
    <div class="rec-pick wrap">${others.map((t) => `<button class="small ${t === T.other ? 'on' : ''}" data-mk-other="${t}">${teamDot(t)}${tname(t)}</button>`).join('')}</div>
    <div class="mk-deal"><span>${mood}</span><button class="small go" data-mk="trade" ${r && r.ok ? '' : 'disabled'}>트레이드하기</button></div>
    <div class="mk-two">${side(my, 'give')}${side(T.other, 'get')}</div>`;
}

// ---------- 팀별 연봉 · 계약 ----------
function payTable(team) {
  const list = squadNow(team).sort((a, b) => (a.k === 'D') - (b.k === 'D') || (b.pay + b.opt || 0) - (a.pay + a.opt || 0));
  const est = (c) => (c.est ? '<small title="자료가 없어서 능력치로 정한 값">*</small>' : '');
  return `<div class="scroll"><table class="rec-table lg-table mk-pay"><tr><th>선수</th><th>나이</th><th>연봉</th><th>옵션</th><th>FA까지</th></tr>
    ${list.map((c) => `<tr><td class="nm">${posTag(mkP(c.id))} <small class="ro-no">${c.num}</small> ${escapeHtml(mkP(c.id).name)}${c.dy === book.year ? ' <small>신인</small>' : ''}</td><td>${ageOf(c.id)}</td>${c.k === 'D'
    ? `<td>${won(c.pay)}${est(c)}</td><td>${c.opt ? won(c.opt) : '-'}</td>` : `<td colspan="2">${usd(c.usd)}${est(c)}</td>`}<td class="nm">${needText(c)}</td></tr>`).join('')}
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
const plainName = (id) => (isPick(id) ? `${teamInfo(pickInfo(id).team).name} ${pickInfo(id).round}라운드 지명권` : pname0(id)); // 확인 창용
const assetName = (id) => escapeHtml(plainName(id));
function newsLine(n) {
  const t = (id) => `${teamDot(id)}${tname(id)}`;
  const names = (ids) => ids.map((id) => (isPick(id) ? assetName(id) : mkName(id))).join(', ');
  const my = tradeTeam(), mine = my && (n.from === my || n.to === my) ? 'mine' : '';
  const text = n.type === 'stay' ? `${mkName(n.id)} ${t(n.to)} 잔류 · ${won(n.total)}`
    : n.type === 'fa' ? `${mkName(n.id)} ${t(n.from)} → <b>${t(n.to)}</b> · ${won(n.total)}`
      : n.type === 'out' ? `${mkName(n.id)} 계약 못 함 (이번 시즌 못 뜀)`
          : n.type === 'comp' ? `${mkName(n.id)} 보상: ${t(n.from)} → ${t(n.to)} ${n.pick ? `${mkName(n.pick)} + ` : ''}${won(n.cash)}`
          : n.type === 'imp' ? `${n.no ? `외국인 드래프트 ${n.no}순위: ` : ''}${mkName(n.id)} ${n.from ? t(n.from) : natOf(n.id) || '새로 옴'} → <b>${t(n.to)}</b> · ${usd(n.usd)}`
          : n.type === 'impstay' ? `${mkName(n.id)} ${t(n.to)} 재계약 · ${usd(n.usd)}`
          : n.type === 'left' ? `${mkName(n.id)} ${t(n.from)} → 해외 리그`
          : n.type === 'swap' ? `외국인 교체: ${t(n.to)} ${n.out ? mkName(n.out) + ' → ' : ''}${mkName(n.id)}`
          : n.type === 'draft' ? `드래프트 ${roundName(n.round)} ${n.no}순위: ${mkName(n.id)} <small>${clubInfo(n.from).name}</small> → <b>${t(n.to)}</b>`
          : n.type === 'release' ? `${mkName(n.id)} ${t(n.from)}에서 방출`
          : n.type === 'sign' ? `선수 등록: ${mkName(n.id)} <small>${clubInfo(n.from) ? clubInfo(n.from).name : `${tname(n.from)}에서 방출`}</small> → <b>${t(n.to)}</b> · ${won(n.pay)}`
          : n.type === 'leave' ? `${mkName(n.id)} 프로를 떠남 (두 해 연속 계약 못 함)`
          : n.type === 'fill' ? `${mkName(n.id)} → ${t(n.to)} (급하게 채움)`
            : `트레이드: ${t(n.from)} ${names(n.give)} ↔ ${t(n.to)} ${names(n.get)}`;
  return `<li class="${mine}">${text}</li>`;
}
function newsList(year) {
  const L = book.log.filter((n) => n.year === year);
  const order = ['swap', 'trade', 'sign', 'imp', 'fa', 'comp', 'impstay', 'left', 'draft', 'out', 'release', 'leave', 'fill', 'stay'];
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
      ${row('팀 샐러리캡 (연봉)', (c) => won(c.base))}${row('팀 옵션캡', (c) => won(c.opt))}${row('선수 한 명 연봉 상한', (c) => won(c.pBase))}${row('선수 한 명 옵션 상한', (c) => won(c.pOpt))}${row('국내 선수 정원', (c) => c.roster + '명')}${row('외국인', () => '1명')}${row('아시아쿼터', (c) => c.asia + '명')}</table></div>
    <ul class="mk-rules">
      <li><b>이적시장 순서</b>: FA 협상 → 보상 → 외국인 → 아시아쿼터 → 트레이드 → 신인 드래프트예요. 실제 2026년에도 FA(4월), 외국인 드래프트(5월), 신인 드래프트(10월) 순서였어요. 아시아쿼터는 4~5월에 팀마다 따로 계약했어요.</li>
      ${capOf(years[1]).base < first.base ? '<li>다음 시즌에 샐러리캡이 줄어요. 계약이 남은 선수의 연봉도 같은 비율로 줄어요. (비율로 줄이는 건 게임 규칙이에요)</li>' : ''}
      <li><b>FA 자격</b>: 처음은 ${R.FA_FIRST}시즌, FA 계약 뒤에는 ${R.FA_AGAIN}시즌을 채우면 돼요. 팀 전체 세트의 ${R.FA_SETS * 100}% 이상을 뛴 시즌만 세요.</li>
      <li><b>보상</b> (직전 시즌 연봉 기준): A등급(1억 초과)은 연봉의 200%와 보상선수 1명, 또는 300%. 원래 팀이 골라요. B등급(5천만~1억)은 300%, C등급(5천만 미만)은 150%예요.</li>
      <li><b>보호선수</b>: A등급 선수를 데려온 팀은 ${R.PROTECT}명을 묶을 수 있어요.</li>
      <li><b>트레이드</b>: 이적시장 때와, 시즌 중에는 3라운드까지 할 수 있어요. 실제 규정도 4라운드가 시작되면 국내 선수를 못 옮겨요. 짧은 시즌이면 절반까지예요 (4라운드면 2라운드, 2라운드면 1라운드).</li>
      <li><b>외국인·아시아쿼터 계약</b>: 한 시즌씩 계약하고, 시즌 사이에 자유계약으로 팀을 옮겨요. 외국인은 2027-28 시즌부터 자유계약이고, 2026-27 시즌에는 드래프트로 뽑아요. 재계약할 팀을 먼저 정하고, 구슬 140개(7위 35, 6위 30, 5위 25, 4위 20, 3위 15, 2위 10, 1위 5개)로 순서를 뽑아서 한 팀씩 뽑아요. 트레이드는 할 수 없어요. 연봉 상한은 외국인 ${IMPORT_RULES.CAP.F[1]}만 달러, 아시아쿼터 1년차 ${IMPORT_RULES.CAP.A[0]}만, 2년차부터 ${IMPORT_RULES.CAP.A[1]}만 달러예요. 샐러리캡에는 안 들어가요.</li>
      <li><b>외국인 교체</b>: 시즌 중에는 5라운드까지, 외국인과 아시아쿼터를 각각 ${IMPORT_RULES.SWAPS}번 바꿀 수 있어요. 짧은 시즌은 4라운드면 3라운드, 2라운드면 1라운드까지예요. 개막 전에 바꾸는 건 세지 않아요.</li>
      <li>새로 오는 외국인·아시아쿼터 선수는 게임이 지어낸 선수예요. 해마다 낮은 확률로 ⭐ 스타(${Math.round(IMPORT_RULES.STAR.s * 100)}%)나 👑 레전드(${Math.round(IMPORT_RULES.STAR.l * 100)}%) 선수가 나와요 (외국인과 아시아쿼터를 따로 뽑아요). 자유계약에서는 원하는 연봉만 맞으면 전력이 약한 팀부터 골라요. 전력은 협상 차수마다 계약 직전의 선수단으로 매겨요. 2026-27 시즌에는 드래프트로 뽑은 외국인까지 들어가요.</li>
      <li><b>신인 드래프트</b> (시즌 시작 바로 전. "바로 1라운드부터" 시작한 리그는 2027-28 시즌부터): 고3과 전에 안 뽑힌 대학·실업 선수가 신청해요. 지난 시즌 최종 순위의 역순으로 구슬 100개(7위 35, 6위 30, 5위 20, 4위 8, 3위 4, 2위 2, 1위 1개)를 넣고 순서를 뽑아요. 2라운드는 1라운드의 반대 순서이고, 4라운드까지 한 다음 수련선수를 뽑아요. 건너뛸 수도 있어요.</li>
      <li><b>재외동포 선수</b>: 한국계 해외 선수도 드래프트에 신청할 수 있고, 뽑히면 국내 선수로 쳐요. 한 팀이 한 시즌에 1명까지 뽑고, 2명까지 데리고 있을 수 있어요. 게임에서는 해마다 0~2명이 신청해요.</li>
      <li><b>신인 연봉</b>: 1라운드 4,500만~5,500만, 2라운드 3,500만~4,500만, 3라운드 3,500만, 4라운드 3,000만, 수련선수 2,300만원이에요. 게임에서는 수련선수도 바로 경기에 나올 수 있어요.</li>
      <li><b>지명권 트레이드</b>: 다음 드래프트의 1·2라운드 지명권을 트레이드에 넣을 수 있어요.</li>
      <li><b>방출</b>: 이적시장과 시즌 중(3라운드까지)에 국내 선수를 내보낼 수 있어요. 방출된 선수는 다음 이적시장에서 보상 없이 계약해요.</li>
      <li><b>선수 등록</b>: 시즌 중에도 3라운드까지 방출된 선수와, 프로에서 뛴 적이 있는 실업팀 선수를 데려올 수 있어요. 프로에 처음 오는 선수는 드래프트를 거쳐야 해요. 실제 규정도 4라운드가 시작되면 새 선수를 등록할 수 없어요.</li>
      <li>샐러리캡과 상한은 2026-27, 2027-28, 2028-29 시즌이 실제 발표된 규정이에요. 그 뒤는 아직 몰라서 똑같이 둬요.</li>
    </ul>`;
}

// ---------- 새 시즌 화면: 어디서부터 시작할지 (첫 시즌만) ----------
const startPick = () => pickMarket || (book && book.start) || 'second';
function marketStartPick() {
  if (nextSeasonYear() > FIRST_SEASON) return '<p class="note">🔁 시즌을 시작하면 먼저 <b>이적시장</b>이 열려요. FA 협상 → 보상 → 외국인·아시아쿼터 협상 → 트레이드 → 신인 드래프트 순서예요.</p>';
  const card = (id, title, text) => `<label class="mk-pick ${startPick() === id ? 'on' : ''}"><input type="radio" name="lgMarket" value="${id}" ${startPick() === id ? 'checked' : ''}> <b>${title}</b><br><small>${text}</small></label>`;
  return `<h3>어디서부터 시작할까요?</h3>
    ${card('first', '2026-27 오프시즌부터', '신인들이 아직 안 뽑힌 때로 돌아가요. FA 계약, 외국인 드래프트, 아시아쿼터, 트레이드, 신인 드래프트를 직접 하고 시즌을 시작해요.')}
    ${card('second', '바로 1라운드부터', '실제 명단 그대로 시작해요. 시즌 중에 외국인 교체, 3라운드까지 트레이드와 선수 등록을 할 수 있어요.')}`;
}

// ---------- 버튼 ----------
document.getElementById('league').addEventListener('click', (e) => {
  const sum = e.target.closest('.mk-mine > summary');
  if (sum) { mkMine = !sum.parentElement.open; return; }
  const pre = e.target.closest('.mk-pre > summary');
  if (pre) { mkPre = !pre.parentElement.open; return; }
  const b = e.target.closest('[data-mk], [data-mk-view], [data-mk-team], [data-mk-other], [data-mk-offer], [data-mk-pos], [data-mk-imp], [data-mk-kind], [data-mk-mine], [data-mk-swap], [data-mk-sign], [data-fd-keep], [data-fd-pick]');
  if (!b || leagueRun.on) return;
  const d = b.dataset;
  mkMsg = '';
  if (d.mk !== 'trade') mkTrade.msg = '';
  mkSwap.msg = ''; mkSignMsg = '';
  if (d.mkView) mkView = d.mkView;
  else if (d.mkTeam) mkTeam = d.mkTeam;
  else if (d.mkPos != null) mkPos = d.mkPos;
  else if (d.mkKind) mkKind = d.mkKind;
  else if (d.mkMine) mkMineView = d.mkMine;
  else if (d.mkImp) {
    const [id, v] = d.mkImp.split('|'), x = book.market.imp.find((y) => y.id === id);
    mkMsg = setImportOffer(id, v === 'ask' ? x.ask : v === '0' ? 0 : x.offer + Number(v));
  } else if (d.mkSwap) {
    const { k, out } = mkSwap, id = d.mkSwap;
    if (!confirm(`${out ? pname0(out) + ' 선수를 내보내고 ' : ''}${pname0(id)} 선수를 데려올까요?${book.market ? '' : ` 이번 시즌 ${KIND_NAME[k]} 교체 ${IMPORT_RULES.SWAPS}번 중 1번을 써요.`}`)) return;
    if (doSwap(tradeTeam(), k, out, id)) mkSwap = { k, out: id, msg: `✅ ${escapeHtml(pname0(id))} 선수가 왔어요.` };
  }
  else if (d.fdKeep != null) setForeignKeep(!!d.fdKeep);
  else if (d.fdPick != null) {
    if (!confirm(d.fdPick ? `${pname0(d.fdPick)} 선수를 지명할까요?` : '이번 차례를 건너뛸까요?')) return;
    if (ourForeign(d.fdPick || null)) window.scrollTo(0, 0);
  }
  else if (d.mkSign) {
    if (!confirm(`${pname0(d.mkSign)} 선수를 등록할까요?`)) return;
    if (signPlayer(d.mkSign)) mkSignMsg = `✅ ${escapeHtml(pname0(d.mkSign))} 선수가 왔어요.`;
  } else if (d.mkOther) mkTrade = { other: d.mkOther, give: mkTrade.give, get: [], msg: '' };
  else if (d.mkOffer) {
    const [team, num, v] = d.mkOffer.split(':'), id = `${team}:${num}`;
    const x = book.market.list.find((y) => y.id === id);
    setOffer(id, v === 'ask' ? x.ask : v === '0' ? 0 : x.offer + Number(v));
  } else if (d.mk === 'next') { if (foreignOn(book.market || {})) mkKind = 'F'; if (book.market.step === 'trade' && amaLeft()) mkMsg = '고교·대학·실업 경기가 아직 안 끝났어요.'; else if (!marketNext()) mkMsg = '부른 금액이 샐러리캡이나 정원을 넘어요.'; else window.scrollTo(0, 0); }
  else if (d.mk === 'fill') { if (!fillTeam(book.market.my)) mkMsg = roomOf(book.market.my).spots <= 0 ? '국내 선수 정원이 다 찼어요. 먼저 선수를 방출해 주세요.' : '데려올 수 있는 선수가 없어요. 외국인 교체나 트레이드로 채워 주세요.'; saveBook(); }
  else if (d.mk === 'start') { if (closeMarket()) { leagueTab = 'table'; mkTrade = { other: null, give: [], get: [], msg: '' }; awardShown = false; window.scrollTo(0, 0); } }
  else if (d.mk === 'undo') {
    if (!confirm('이번 이적시장을 처음부터 다시 할까요? 지금까지 한 계약과 트레이드가 모두 없어져요.')) return;
    undoBook(); leagueTab = 'table';
  } else if (d.mk === 'trade') {
    const { other, give, get } = mkTrade;
    if (!confirm(`${teamInfo(other).name}와 트레이드할까요?\n보내기: ${give.map(plainName).join(', ')}\n받기: ${get.map(plainName).join(', ')}`)) return;
    if (doTrade(other, give, get)) mkTrade = { other, give: [], get: [], msg: `✅ ${give.map(assetName).join(', ')} ↔ ${get.map(assetName).join(', ')} 트레이드가 끝났어요.` };
  }
  renderLeague();
});
document.getElementById('league').addEventListener('change', (e) => {
  const d = e.target.dataset;
  if (e.target.name === 'lgMarket') { pickMarket = e.target.value; renderLeague(); return; }
  if (d.mkSeat) {
    const [k, out] = d.mkSeat.split('|');
    mkSwap = { k, out: out || null, msg: '' };
  } else if (d.mkComp) {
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
  if (!d.mkTrade && !d.mkSeat) saveBook();
  renderLeague();
});
