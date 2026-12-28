// =====================================================================
//  능력치 표와 팀 분석 카드 (화면)
//  - 능력치 표: 한 줄에 선수 한 명, 이름 다음에 능력치가 칸마다 나와요. 선수단 화면(js/view/squad.js)과 리그 팀 고르기가 같이 써요.
//  - 팀 분석 카드: 리그 새 시즌에서 팀을 고르면 전력 · 장점 · 단점 · 키플레이어 (계산은 js/core/preview.js, js/core/scout.js)
// =====================================================================

// 표의 칸: [머리글(두 줄이면 | 로 나눔), 설명, 값, 색을 넣을지]
const ROSTER_COLS = [
  ['공격', '공격', (p) => p.spike, true],
  ['블로|킹', '블로킹', (p) => p.block, true],
  ['리시|브', '리시브 기술', (p) => p.skill, true],
  ['스텝', '스텝', (p) => p.step, true],
  ['반사|신경', '반사신경', (p) => p.reflex, true],
  ['민첩|성', '민첩성', (p) => p.agility, true],
  ['궤적|예측', '궤적 예측', (p) => p.predict, true],
  ['팀|워크', '팀워크', (p) => p.teamwork, true],
  ['토스', '토스', (p) => p.toss, true],
  ['서브|정확', '서브 정확도', (p) => p.acc, true],
  ['서브|파워', '서브 파워', (p) => p.pow, true],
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
  const first = [...b.lineup, b.libero].map((i) => b.roster[i]);
  const order = (l) => TEAM_POS_ORDER.flatMap((pos) => l.filter((p) => p.pos === pos)).map((p) => ({ p }));
  return `<div class="tp-card" style="--team:${t.color.home}">
    <div class="tp-head"><b>${escapeHtml(t.full)}</b><span>감독 ${escapeHtml(t.coach)}</span>
      <span class="tp-pow">전력 <b>${me.score.toFixed(1)}</b> · 예상 <b>${me.rank}위</b></span></div>
    <div class="tp-grid">
      <section><h4>📊 전력</h4>${parts}</section>
      <section><h4>👍 장점</h4><ul class="good">${items(s.good)}</ul><h4>👎 단점</h4><ul class="bad">${items(s.bad)}</ul></section>
      <section><h4>⭐ 키플레이어</h4><ul class="stars">${stars}</ul></section>
    </div>
    ${start}
  </div>
    <details class="tp-roster" ${rosterOpen ? 'open' : ''}><summary>📋 선수 능력치 표 (${b.roster.length}명)</summary>
      ${ROSTER_NOTE.replace(' 이름을 누르면 더 자세히 나와요.', '')}${rosterTable([['기본 선발', order(first)], ['후보', order(b.roster.filter((p) => !first.includes(p)))]])}</details>`;
}
document.getElementById('league').addEventListener('click', (e) => {
  const sum = e.target.closest('.tp-roster > summary');
  if (sum) rosterOpen = !sum.parentElement.open; // 다른 팀을 눌러도 펼친 그대로 있게
});
