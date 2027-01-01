// =====================================================================
//  능력치 표와 팀 분석 카드 (화면)
//  - 능력치 표: 한 줄에 선수 한 명, 이름 다음에 능력치가 칸마다 나와요. 선수단 화면(js/view/squad.js)과 리그 팀 고르기가 같이 써요.
//  - 팀 분석 카드: 리그 새 시즌에서 팀을 고르면 전력 · 장점 · 단점 · 키플레이어 (계산은 js/core/preview.js, js/core/scout.js)
// =====================================================================

// 표의 칸: [머리글(두 줄이면 | 로 나눔), 설명, 값, 색을 넣을지]
const ROSTER_COLS = [
  ['공격|센스', '공격 센스', (p) => p.atkSense, true],
  ['공격|기술', '공격 기술 (코스 5개와 종류 5개의 평균, 자주 쓰는 것을 크게)', (p) => Math.round(ATK_SKILL.level(p)), true],
  ['블록|센스', '블록 센스', (p) => p.blkSense, true],
  ['블록|기술', '블록 기술', (p) => p.block, true],
  ['리시|브', '리시브 기술', (p) => p.skill, true],
  ['스텝', '스텝', (p) => p.step, true],
  ['반사|신경', '반사신경', (p) => p.reflex, true],
  ['민첩|성', '민첩성', (p) => p.agility, true],
  ['수비|센스', '수비 센스', (p) => p.predict, true],
  ['팀|워크', '팀워크', (p) => p.teamwork, true],
  ['토스|센스', '토스 센스', (p) => p.tossSense, true],
  ['토스', '토스 평균 레벨 (자주 쓰는 토스일수록 크게). 세터가 아닌 선수는 언더핸드 토스', (p) => Math.round(TOSS_RULES.avgLevel(p)), true],
  ['메인|서브', '메인 서브 레벨 (기술 + 정확도, 20점 만점. 언더는 10점 만점)', (p) => serveLv(p.skills[p.main], p.main), false],
  ['파워', '파워 (근력 · 폭발력 · 스윙 기술 · 유연성)', (p) => Math.round(powerOf(p)), true],
  ['키', '키 (cm)', (p) => p.height, false],
  ['나이', '나이 (시즌 개막일의 만 나이)', (p) => ageOf(p.id) ?? '-', false],
];
const ROSTER_NOTE = '<p class="note">능력치는 1~20이고, 20은 세계 역대 최고예요. V-리그 주전은 6~8, 국내 에이스는 9~11쯤이에요. 초록색이 진할수록 V-리그에서 좋은 능력치예요. 이름을 누르면 더 자세히 나와요.</p>';
// 능력치에 맞는 칸 색. V-리그 선수끼리 잘 구별되게 정했어요 (진한 초록 → 연한 초록 → 없음 → 흐린 글자)
const heat = (v) => (v >= 12 ? 'h4' : v >= 11 ? 'h3' : v >= 9 ? 'h2' : v >= 8 ? 'h1' : v <= 4 ? 'lo' : '');

// groups = [[묶음 이름, [{ p, mark: 이름 앞에 적을 자리 번호 }]]]
//  opt.stamina = 체력 칸도 넣기, opt.name(p, 이름 글자) = 이름 칸 내용, opt.after(p, 칸 수) = 그 줄 아래에 더 넣을 줄
function rosterTable(groups, opt = {}) {
  const cols = ROSTER_COLS.length + 1 + (opt.stamina ? 1 : 0);
  const head = `<tr><th class="nm">선수</th>${opt.stamina ? '<th title="지금 체력">체력</th>' : ''}${ROSTER_COLS.map(([h, full]) => `<th title="${full}">${h.replace('|', '<br>')}</th>`).join('')}</tr>`;
  const row = ({ p, mark }) => {
    const f = Math.max(0, p.stamina) / staminaMax(p);
    const st = f < SQUAD_RULES.CPU_SUB_LOW ? 'low' : f < SQUAD_RULES.LOW ? 'mid' : '';
    const label = `<small class="ro-no">${p.num}</small> ${escapeHtml(p.name)}${p.captain ? `<small class="cap">${p.captain}</small>` : ''}`; // 폰 세로에서도 다 들어가게 짧게
    return `<tr><td class="nm">${mark ? `<small class="ro-at" title="${mark}번 자리">${mark}</small>` : ''}${posTag(p)} ${opt.name ? opt.name(p, label) : label}</td>
      ${opt.stamina ? `<td class="ro-st ${st}">${Math.floor(p.stamina)}</td>` : ''}${ROSTER_COLS.map(([, , val, color]) => {
    const v = val(p);
    return `<td class="${color ? heat(v) : ''}">${v}</td>`;
  }).join('')}</tr>${opt.after ? opt.after(p, cols) : ''}`;
  };
  return `<div class="scroll"><table class="ro-table">${head}${groups.filter(([, list]) => list.length).map(([name, list]) =>
    `<tr class="ro-sec"><td colspan="${cols}"><span>${name}</span></td></tr>${list.map(row).join('')}`).join('')}</table></div>`;
}

// ---------- 리그 새 시즌: 팀 고르기 ----------
let rosterOpen = false; // 팀 고르기에서 능력치 표를 펼쳤는지
const rankText7 = (x, n) => `${n}팀 중 ${x.tie ? '공동 ' : ''}${x.rank}위`;
// 새 시즌을 이적시장부터 시작하면, 팀 정보는 이미 계약된 선수만으로 보여줘요 (js/core/market.js signedSquads)
function withSigned(draw) {
  if (!marketThisYear(startPick())) return draw();
  const old = leagueSquads;
  leagueSquads = signedSquads();
  try { return draw(); } finally { leagueSquads = old; }
}
const SIGNED_NOTE = '이적시장부터 시작해서, <b>계약이 남은 국내 선수만으로</b> 계산했어요. FA 선수, 외국인·아시아쿼터, 신인은 빠져 있어요.';
// 이적시장 전 팀 카드에 더 적는 것: 비어 있는 선발 자리, FA 가 되는 우리 선수
function signedInfo(id, b) {
  const n = {};
  for (const p of startersOf(b)) if (p.empty) n[p.pos] = (n[p.pos] || 0) + 1;
  const holes = TEAM_POS_ORDER.filter((pos) => n[pos]).map((pos) => `${POS_LABEL[pos]} ${n[pos]}명`).join(', '), fa = teamFAs(id);
  return `<p class="note">${SIGNED_NOTE}</p>
    <section><h4>🔎 채워야 할 선발 자리</h4><p>${holes || '없어요'}</p></section>
    <section><h4>✍️ FA가 되는 우리 선수</h4><p>${fa.length ? fa.map((x) => mkName(x)).join(', ') : '없어요'}</p></section>`;
}
// my = 고른 팀 ('' = 없음, CPU끼리)
function teamPickBox(my) {
  const list = makePreview(TEAM_DATA.map((t) => t.id));
  const chips = `<div class="tp-teams">${TEAM_DATA.map((t) => `<button class="${t.id === my ? 'on' : ''}" data-lg-team="${t.id}" aria-pressed="${t.id === my}">
      ${teamDot(t.id)}<b>${escapeHtml(t.name)}</b><small>예상 ${list.find((r) => r.id === t.id).rank}위</small></button>`).join('')}
    <button class="${my ? '' : 'on'}" data-lg-team="" aria-pressed="${!my}"><b>없음</b><small>CPU끼리 리그</small></button></div>`;
  const start = `<button class="small tp-start" data-lg="start" data-my="${my}">${my ? `▶ ${tname(my)} 감독으로 새 시즌 시작` : '▶ CPU끼리 새 시즌 시작'}</button>`;
  return chips + (my ? teamCard(my, list, start) : start);
}
function teamCard(id, list, start) {
  const n = list.length;
  const t = teamInfo(id), me = list.find((r) => r.id === id);
  const s = scoutTeams(list.map((r) => r.id))[id];
  const parts = Object.entries(PREVIEW_RULES.PARTS).map(([k, [name]]) => {
    const v = me.parts[k], rank = 1 + list.filter((r) => r.parts[k] > v).length;
    return `<div class="tp-bar"><span>${name}</span><i><u style="width:${v}%"></u></i><b>${Math.round(v)}</b><small>${rank}위</small></div>`;
  }).join('');
  const items = (l) => l.map((x) => `<li>${x.name} <small>${rankText7(x, n)}</small></li>`).join('');
  const stars = s.stars.map(({ p, ace, why }) => `<li>${posTag(p)} <b>${pname(p)}</b>${ace ? ' <em>주포</em>' : ''}
    <small>${why.map((w) => `${w.name} ${w.v} (${POS_LABEL[p.pos]} ${w.tie ? '공동 ' : ''}${w.rank}위)`).join(' · ')}</small></li>`).join('');
  const b = buildTeam(id);
  const first = [...b.lineup, b.libero].map((i) => b.roster[i]).filter(Boolean), signed = marketThisYear(startPick());
  const order = (l) => TEAM_POS_ORDER.flatMap((pos) => l.filter((p) => p.pos === pos)).map((p) => ({ p }));
  return `<div class="tp-card" style="--team:${t.color.home}">
    <div class="tp-head"><b>${escapeHtml(t.full)}</b><span>감독 ${escapeHtml(t.coach)}</span>
      <span class="tp-pow">전력 <b>${me.score.toFixed(1)}</b> · 예상 <b>${me.rank}위</b></span></div>
    <div class="tp-grid">
      <section><h4>📊 전력</h4>${parts}</section>
      <section><h4>👍 장점</h4><ul class="good">${items(s.good)}</ul><h4>👎 단점</h4><ul class="bad">${items(s.bad)}</ul></section>
      <section><h4>⭐ 키플레이어</h4><ul class="stars">${stars}</ul></section>
    </div>
    ${signed ? signedInfo(id, b) : ''}
    ${start}
  </div>
    <details class="tp-roster" ${rosterOpen ? 'open' : ''}><summary>📋 선수 능력치 표 (${b.roster.length}명)</summary>
      ${ROSTER_NOTE.replace(' 이름을 누르면 더 자세히 나와요.', '')}${rosterTable([['기본 선발', order(first)], ['후보', order(b.roster.filter((p) => !first.includes(p)))]])}</details>`;
}
// ---------- 이적시장 중의 우리 선수 능력치 (선수단 메뉴, 이적시장의 "지금 우리 선수단") ----------
let signedWho = null; // 능력치를 펼친 선수 (고유 이름)
function signedTables(team) {
  const m = book.market, look = { name: (p, label) => `<button class="sq-who${signedWho === p.id ? ' on' : ''}" data-signed-who="${p.id}" title="능력치 보기">${label}</button>`,
    after: (p, cols) => (signedWho === p.id ? `<tr class="sq-info"><td colspan="${cols}"><div class="sq-ability ab-body">${abilityHtml('our', p)}</div></td></tr>` : '') };
  const list = buildTeam(team).roster;
  const groups = (l) => TEAM_POS_ORDER.map((pos) => [POS_LABEL[pos], l.filter((p) => p.pos === pos).sort((a, b) => starterScore(b) - starterScore(a)).map((p) => ({ p }))]);
  // 아직 계약을 안 한 지난 시즌 우리 선수
  const wait = [...(typeof m.step === 'number' ? m.list.filter((x) => !x.free) : []), ...(m.step === 'imp' || beforeImports(m) ? m.imp : [])]
    .filter((x) => x.from === team && !x.deal && !x.held).map((x) => makePlayer({ ...personOf(x.id), num: x.num }));
  return `${ROSTER_NOTE}<h4>계약한 선수 ${list.length}명</h4>${rosterTable(groups(list), look)}
    ${wait.length ? `<h4>아직 계약 안 한 지난 시즌 선수 ${wait.length}명</h4><p class="note">FA·외국인·아시아쿼터 선수예요. 계약해야 다음 시즌에 우리 팀에서 뛰어요.</p>${rosterTable(groups(wait), look)}` : ''}`;
}
function signedTeamView(team) {
  return `<h3>${teamDot(team)}${tname(team)} <small class="note">이적시장 중</small></h3>
    <p class="note">지금까지 우리와 계약한 선수예요. 선발·교체·작전타임은 시즌을 시작하면 여기에서 할 수 있어요.</p>
    <div class="gate-btns"><button class="small go" data-nt="market">🔁 이적시장으로</button></div>
    ${signedTables(team)}`;
}
document.getElementById('league').addEventListener('click', (e) => {
  const sum = e.target.closest('.tp-roster > summary');
  if (sum) rosterOpen = !sum.parentElement.open; // 다른 팀을 눌러도 펼친 그대로 있게
});
