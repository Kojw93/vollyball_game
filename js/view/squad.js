// =====================================================================
//  선수단 화면: 세트 전 선발 고르기, 교체 · 리베로 · 체력 · 작전타임
//  - 누르기는 js/view/input.js, 규칙과 명령은 js/core/squad.js · js/core/lineup.js
// =====================================================================

// ---------- 선수단: 세트 전 선발 고르기 ----------
const lineupEl = document.getElementById('lineupPanel');
const posTag = (p) => `<span class="pos pos-${p.pos || 'OH'}" title="${POS_LABEL[p.pos] || ''}">${POS_SHORT[p.pos] || '?'}</span>`;
const pname = (p) => `${p.num}번 ${escapeHtml(p.name)}${p.captain ? ` <small class="cap">${p.captain}</small>` : ''}${p.injured ? ' <small class="inj">부상</small>' : ''}`;
// <option> 안에는 태그를 못 넣어서 글자만
const pnameText = (p) => `${p.num}번 ${escapeHtml(p.name)}${p.captain ? ` (${p.captain})` : ''}${p.injured ? ' (부상)' : ''}`;
// 선수단 화면: 이름을 누르면 그 줄 아래에 모든 능력치가 펼쳐져요 (js/view/ability.js)
let squadWho = null; // 펼친 선수 (명단 선수)
const whoBtn = (team, p, label = pname(p)) => `<button class="sq-who${squadWho === p ? ' on' : ''}" data-who="${team}:${game.roster[team].indexOf(p)}" title="능력치 보기">${label}</button>`;
const whoBox = (team, p) => (squadWho === p ? `<div class="sq-ability ab-body">${abilityHtml(team, p)}</div>` : '');
const whoRow = (team, p, cols) => (squadWho === p ? `<tr class="sq-info"><td colspan="${cols}">${whoBox(team, p)}</td></tr>` : '');
function toggleSquadWho(key) {
  const [team, i] = key.split(':');
  const p = game.roster[team][+i];
  squadWho = squadWho === p ? null : p;
  renderSquad();
}
// 선수단 화면에서 보는 것: 'ability' 능력치 표 (js/view/roster.js) / 'change' 교체 · 체력
let squadView = load('vb_sqview_v1', 'ability') === 'change' ? 'change' : 'ability';
function setSquadView(v) { squadView = v; squadWho = null; save('vb_sqview_v1', v); renderSquad(); }
// 두 팀의 능력치 표 (코트 위 선수 먼저, 그다음 벤치)
function abilityTables() {
  const one = (team) => {
    const r = game.roster[team];
    const on = [4, 3, 2, 5, 6, 1].map((n) => ({ p: r[match.lineup[team][match.rot[team][n - 1]]], mark: n }));
    const off = r.map((p, i) => ({ p, i })).filter(({ p }) => !on.some((x) => x.p === p)), pick = (yes) => off.filter(({ i }) => inEntry(team, i) === yes).map(({ p }) => ({ p }));
    return rosterTable([['코트 위', on], ['벤치', pick(true)], ['이번 경기 엔트리에 없는 선수', pick(false)]], {
      stamina: true,
      name: (p, label) => whoBtn(team, p, label),
      after: (p, cols) => whoRow(team, p, cols),
    });
  };
  return `${ROSTER_NOTE}${one('our')}
    <h4>🔴 ${escapeHtml(TEAM_NAME.opp)} · 교체 ${match.subs.opp.count}/${MATCH_RULES.SUBS_PER_SET} · 작전타임 ${match.timeouts.opp}/${MATCH_RULES.TIMEOUTS_PER_SET}</h4>${one('opp')}`;
}
// 체력 막대 (절반 아래는 노랑, 30% 아래는 빨강)
function staminaBar(p) {
  const f = Math.max(0, p.stamina) / staminaMax(p);
  const cls = f < SQUAD_RULES.CPU_SUB_LOW ? 'low' : f < SQUAD_RULES.LOW ? 'mid' : '';
  const mul = fatigueMul(p);
  return `<span class="stam ${cls}" title="체력 ${Math.floor(p.stamina)}/${staminaMax(p)}"><i style="width:${Math.round(f * 100)}%"></i></span>` +
    `<small class="stam-n">${Math.floor(p.stamina)}${mul < 1 ? ` · 능력 ${Math.round(mul * 100)}%` : ''}</small>`;
}
// 공격 시스템 고르기 (js/core/formation.js)
const sysOptions = (cur) => SYSTEM_IDS.map((id) => `<option value="${id}" ${cur === id ? 'selected' : ''}>${SYSTEMS[id].label}</option>`).join('');
// 선수단 화면의 시스템 줄: 지금 시스템 · 로테이션 · 바꾸기
function systemBox() {
  const cur = match.system.our;
  const open = sysWindowOpen();
  const f = game.form && game.form.our;
  const runner = f && f.runner != null ? game.our[f.runner] : null;
  const bad = systemProblem(cur, game.our, match.rot.our);
  return `<div class="sq-sys">📋 공격 시스템 <select data-sys="1" ${open ? '' : 'disabled'}>${sysOptions(cur)}</select>
    ${f && f.rotNo ? `· 로테이션 ${f.rotNo}` : ''}${runner ? ` · 토스: ${pname(runner)}` : ''}
    <small class="note">${open ? '작전타임·교체를 해서 지금 바꿀 수 있어요' : '작전타임이나 교체를 하면 그 쉬는 시간에 바꿀 수 있어요'}</small>
    ${bad ? `<div class="sq-alert">⚠ ${escapeHtml(bad)} → 지금은 세터 1명 기준(5-1처럼)으로 움직여요</div>` : ''}</div>`;
}
// 경기 전 엔트리 고르기 (js/core/entry.js): 이름을 누르면 넣고 빼기, 오른쪽 버튼으로 리베로 정하기
function entryHtml() {
  const r = game.roster.our, e = game.entryDraft, R = ENTRY_RULES, err = entryProblem('our', e);
  const row = (p, i) => {
    const on = e.list.includes(i), lib = e.lib.includes(i);
    return `<li class="${on ? 'on' : ''}${lib ? ' lib' : ''}"><button class="en-in" data-en="${i}" aria-pressed="${on}"><i>${on ? '✓' : ''}</i>${posTag(p)}
      <span><b>${pname(p)}</b><small>${SCOUT_RULES.STAR_STATS[p.pos].map(([n, val]) => `${n} ${val(p)}`).join(' · ')}</small></span></button>
      <button class="small en-lib${lib ? ' on' : ''}" data-enlib="${i}" aria-pressed="${lib}" ${on ? '' : 'disabled'}>리베로</button></li>`;
  };
  return `<h3>이번 경기 엔트리 <span class="en-n">${e.list.length}/${R.MAX}명 · 리베로 ${e.lib.length}/${R.LIBEROS}명</span></h3>
    <p class="note">이름을 누르면 넣거나 빼요. 엔트리에 없는 선수는 이번 경기에 못 나와요. 리베로는 포지션과 상관없이 정할 수 있고, 리베로로 정한 선수는 이번 경기에 공격·서브·블로킹을 못 해요.</p>
    ${err ? `<p class="lu-err">⚠ ${err}</p>` : ''}
    <ul class="en-list">${TEAM_POS_ORDER.map((pos) => r.map((p, i) => ({ p, i })).filter(({ p }) => p.pos === pos).sort((a, b) => starterScore(b.p) - starterScore(a.p)).map(({ p, i }) => row(p, i)).join('')).join('')}</ul>
    <button class="small" data-endef="1">기본 엔트리로</button>`;
}
function renderLineup() {
  if (game.phase !== 'lineup' || !(game.draft || game.entryDraft)) { lineupEl.hidden = true; return; }
  lineupEl.hidden = false;
  lineupEl.classList.toggle('entry', !!game.entryDraft);
  if (game.entryDraft) { lineupEl.innerHTML = entryHtml(); return; }
  const r = game.roster.our;
  const d = game.draft;
  const field = r.map((p, i) => ({ p, i })).filter(({ p, i }) => inEntry('our', i) && !isLibero(p));
  const cell = (n) => `<label class="lu-cell"><small>${n}번 자리 · ${POS_NAME[n]}${n === 1 ? ' (서버)' : ''}</small>
    <select data-lu="${n}">${field.map(({ p, i }) => `<option value="${i}" ${d.pos[n - 1] === i ? 'selected' : ''}>${pnameText(p)} (${POS_SHORT[p.pos]})</option>`).join('')}</select></label>`;
  const libs = r.map((p, i) => ({ p, i })).filter(({ p, i }) => inEntry('our', i) && isLibero(p));
  const err = lineupProblem();
  lineupEl.innerHTML = `<h3>${match.setNo}세트 선발 고르기</h3>
    <p class="note">네트 ↑ · 앞줄 4·3·2, 뒷줄 5·6·1. 다른 자리에 있는 선수를 고르면 두 선수 자리가 바뀌어요.</p>
    <label class="lu-lib">공격 시스템 <select data-lusys="1">${sysOptions(d.system)}</select></label>
    <p class="note">${SYSTEMS[d.system].desc}. 6-2·4-2는 세터 2명을 서로 맞은편 자리(1↔4, 2↔5, 3↔6)에 넣어 주세요.</p>
    <div class="lu-grid">${[4, 3, 2, 5, 6, 1].map(cell).join('')}</div>
    <label class="lu-lib">리베로 <select data-lulib="1"><option value="">없음</option>
      ${libs.map(({ p, i }) => `<option value="${i}" ${d.libero === i ? 'selected' : ''}>${pnameText(p)}</option>`).join('')}</select></label>
    <button class="small" data-ludef="1">기본 선발로</button>
    ${match.entry && match.setNo === 1 ? '<button class="small" data-enback="1">◀ 엔트리 다시 고르기</button>' : ''}
    ${defRow(true)}${tacticBox()}
    ${err ? `<p class="lu-err">⚠ ${err}</p>` : ''}`;
}

// ---------- 선수단: 교체 · 리베로 · 체력 · 작전타임 ----------
const squadEl = document.getElementById('squadBox');
function renderSquad() {
  if (!squadEl) return;
  const r = game.roster.our;
  const sq = match.subs.our;
  const lib = match.libero.our;
  const can = canSquadAct();
  const toErr = timeoutProblem('our');
  // 리베로 알림
  let libBox = '';
  if (lib.idx != null) {
    const L = r[lib.idx];
    if (lib.slot != null && liberoMustLeave('our')) {
      libBox = `<div class="sq-alert must">🟨 리베로 ${pname(L)}가 ${posOf(match.rot.our, lib.slot) === 1 ? '서브할 차례' : '앞줄로 가야'} 해서
        원래 선수 ${pname(r[lib.orig])}와 바꿔야 해요. <button class="small" data-libout="1" ${can ? '' : 'disabled'}>리베로 빼기</button></div>`;
    } else if (lib.slot != null) {
      libBox = `<div class="sq-alert">🟨 리베로 ${pname(L)}가 ${posOf(match.rot.our, lib.slot)}번 자리에서 ${pname(r[lib.orig])} 대신 뛰고 있어요.
        <button class="small" data-libout="1" ${can ? '' : 'disabled'}>리베로 빼기</button></div>`;
    } else {
      const spots = liberoSpots('our');
      libBox = spots.length ? `<div class="sq-alert tip">💡 리베로 ${pname(L)}를 넣을 수 있어요:
        ${spots.map((s) => `<button class="small" data-libin="${s.slot}" ${can ? '' : 'disabled'}>${s.pos}번 자리 ${pname(r[s.ri])}${s.mb ? ' (미들)' : ''} ↔ 리베로</button>`).join(' ')}</div>` : '';
    }
  }
  const libs2 = otherLiberos('our');
  if (libs2.length) libBox += `<p class="note">다른 리베로: ${libs2.map((i) => `<button class="small" data-libsw="${i}" ${can ? '' : 'disabled'}>${pname(r[i])}로 바꾸기</button>`).join(' ')}</p>`;
  // 리베로를 꼭 빼야 할 때는 경기 화면에도 알림 (안 빼면 다음 랠리로 못 가요). 선수단 메뉴에도 빨간 점
  const must = lib.slot != null && liberoMustLeave('our');
  const alertEl = document.getElementById('squadAlert');
  if (alertEl) alertEl.innerHTML = must ? libBox : '';
  const badge = document.querySelector('#tabs [data-tab="squad"] .badge');
  if (badge) badge.hidden = !must;
  const mb = document.querySelector('#menuBtn .badge'); // 메뉴가 닫혀 있어도 알 수 있게 ☰ 버튼에도 빨간 점
  if (mb) mb.hidden = !must;
  if (currentTab !== 'squad') return; // 안 보이는 화면은 만들지 않아요 (선수단 메뉴를 열 때 js/view/panels.js showTab 이 다시 불러요)
  // 경기장 6자리 (앞줄 4·3·2, 뒷줄 5·6·1)
  const bySlotPos = (n) => match.rot.our[n - 1];
  const rows = [4, 3, 2, 5, 6, 1].map((n) => {
    const slot = bySlotPos(n);
    const ri = match.lineup.our[slot];
    const p = r[ri];
    const opts = r.map((q, i) => ({ q, i })).filter(({ i }) => !subProblem('our', slot, i));
    const sel = isLibero(p) ? '<small class="note">리베로</small>'
      : opts.length ? `<select data-sub="${slot}" ${can ? '' : 'disabled'}><option value="">교체 ▾</option>
        ${opts.map(({ q, i }) => `<option value="${i}">${pnameText(q)} (${POS_SHORT[q.pos]}, 체력 ${Math.floor(q.stamina)})</option>`).join('')}</select>`
      : `<small class="note" title="${escapeHtml(subProblem('our', slot, -1) || '')}">교체 불가</small>`;
    return `<tr class="${slot === game.serverIdx && match.serving === 'our' ? 'sv' : ''}"><td>${n}</td><td>${posTag(p)} ${whoBtn('our', p)}</td><td>${staminaBar(p)}</td><td>${sel}</td></tr>${whoRow('our', p, 4)}`;
  }).join('');
  // 벤치
  const on = new Set(match.lineup.our);
  const bench = r.map((p, i) => ({ p, i })).filter(({ i }) => !on.has(i)).sort((a, b) => inEntry('our', b.i) - inEntry('our', a.i)).map(({ p, i }) => {
    const tag = !inEntry('our', i) ? '엔트리에 없음' : i === lib.orig ? '리베로와 교대 중'
      : isLibero(p) ? '리베로'
      : sq.starters.includes(i) ? '선발 (자기 자리로만)'
      : sq.entered.includes(i) ? '이번 세트 교체 사용' : '';
    return `<tr><td>${posTag(p)} ${whoBtn('our', p)}</td><td>${staminaBar(p)}</td><td><small class="note">${tag}</small></td></tr>${whoRow('our', p, 3)}`;
  }).join('');
  // 상대 팀 (간단히)
  const ro = game.roster.opp;
  const oppRows = [4, 3, 2, 5, 6, 1].map((n) => {
    const p = ro[match.lineup.opp[match.rot.opp[n - 1]]];
    return `<span class="sq-opp">${n} ${posTag(p)} ${whoBtn('opp', p)} ${staminaBar(p)}</span>`;
  }).join('');
  const oppWho = ro.includes(squadWho) ? `<b>${pname(squadWho)}</b>${whoBox('opp', squadWho)}` : '';
  const newsLines = (match.news || []).map((n) => `<li class="${n.team}">${n.team === 'both' ? '' : `${n.team === 'our' ? '🔵' : '🔴'} ${escapeHtml(TEAM_NAME[n.team])} `}${escapeHtml(n.text)}</li>`).join('');
  squadEl.innerHTML = `
    <div class="sq-head"><b>🔵 ${escapeHtml(TEAM_NAME.our)}</b> 교체 ${sq.count}/${MATCH_RULES.SUBS_PER_SET} · 작전타임 ${match.timeouts.our}/${MATCH_RULES.TIMEOUTS_PER_SET}
      <button class="small" data-to="1" ${can && !toErr ? '' : 'disabled'} title="${escapeHtml(toErr)}">⏸ 작전타임</button></div>
    ${systemBox()}
    ${defWindowOpen() ? defRow(true) + tacticBox() : `<p class="note">🛡 수비 대형: ${DEF_SYSTEMS[match.defSys.our].label} · 세트 시작 전이나 작전타임(상대·테크니컬 포함)에 바꿀 수 있어요</p>`}
    ${newsLines ? `<ul class="sq-news">${newsLines}</ul>` : ''}
    ${libBox}
    ${!can && !match.over ? '<p class="note">교체·작전타임은 공이 죽어 있을 때(서브 전, 랠리 결과 화면)만 할 수 있어요.</p>' : ''}
    <div class="rec-pick sq-view">${[['ability', '📊 능력치 표'], ['change', '🔁 교체 · 체력']].map(([id, n]) =>
      `<button class="small ${squadView === id ? 'on' : ''}" data-sqview="${id}">${n}</button>`).join('')}</div>
    ${squadView === 'ability' ? abilityTables() : `<p class="note">선수 이름을 누르면 모든 능력치를 볼 수 있어요.</p>
    <table class="sq-table"><tr><th>자리</th><th>경기장</th><th>체력</th><th></th></tr>${rows}</table>
    <h4>벤치</h4>
    <table class="sq-table">${bench}</table>`}
    <div class="sq-opts">
      <label><input type="checkbox" data-opt="autoLibero" ${game.squadOpt.autoLibero ? 'checked' : ''}> 리베로 자동 교대 (뒷줄 미들과)</label>
      <label><input type="checkbox" data-opt="autoAll" ${game.squadOpt.autoAll ? 'checked' : ''}> 우리 팀 교체·작전타임도 자동 (상대 팀과 같은 규칙)</label>
    </div>
    ${squadView === 'ability' ? '' : `<h4>🔴 ${escapeHtml(TEAM_NAME.opp)} · 교체 ${match.subs.opp.count}/${MATCH_RULES.SUBS_PER_SET} · 작전타임 ${match.timeouts.opp}/${MATCH_RULES.TIMEOUTS_PER_SET}</h4>
    <div class="sq-opps">${oppRows}</div>${oppWho}`}`;
}
