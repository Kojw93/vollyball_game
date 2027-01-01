// =====================================================================
//  시작 화면 (start.html) — 게임 화면과 따로 된 페이지예요
//  - 첫 화면: 새 게임 / 이어하기
//  - 새 게임: 🏐 연습 경기 / 🗓️ 리그 / 🎬 시나리오 → 옵션 화면 (점수 방식, js/core/formats.js) → 빈 슬롯에서 새로 시작 (빈 슬롯이 없으면 덮어쓸 슬롯 고르기)
//    연습 경기는 그다음 우리 팀 / 상대 팀 / 경기할 코트 고르기 화면이 나와요
//    시나리오는 그다음 시나리오 고르기 화면 (지금은 "신인감독 김연경" 하나, js/core/scenario.js)
//  - start.html#teams: 게임 화면의 "팀 · 코트 다시 고르기"로 오면 지금 연습 경기 슬롯의 팀 고르기 화면
//  - 이어하기: 저장 슬롯 고르기 (지우기도 여기서)
//  - 고르면 js/view/slots.js playSlot 이 게임 화면(index.html)으로 보내요
// =====================================================================

let startView = 'menu'; // 'menu' 첫 화면 / 'new' 새 게임 / 'options' 경기 옵션 / 'full' 빈 슬롯 없음(덮어쓰기) / 'load' 이어하기 / 'teams' 팀 고르기 / 'scenarios' 시나리오 고르기 / 'time' 플레이 타임
let newType = null;     // 새 게임에서 고른 종류
let newScenarioId = null; // 새 게임 → 시나리오에서 고른 시나리오
let newFormat = 'real'; // 옵션 화면에서 고른 점수 방식 (js/core/formats.js)
let teamSlot = null;    // 팀 고르기: 저장할 슬롯 { n, fresh(새 게임인지) }
let teamPick = { ...DEFAULT_TEAMS }; // 팀 고르기에서 고른 두 팀

let courtPick = null; // 팀 고르기에서 고른 경기장 (안 고르면 우리 팀 홈)

const back = '<button class="st-back" data-st="menu">← 뒤로</button>';
function slotCard(s, btns) {
  const head = s.type ? TYPE_NAME[s.type] : '빈 슬롯';
  const lines = s.type ? slotLines(s) : ['<span class="note">아무것도 저장되지 않았어요</span>'];
  return `<div class="slot-card ${s.type ? '' : 'off'}">
    <h3>슬롯 ${s.n} · ${head}</h3>
    ${lines.map((l) => `<div>${l}</div>`).join('')}
    ${btns ? `<div class="slot-btns">${btns}</div>` : ''}</div>`;
}
function renderStart() {
  const el = document.getElementById('startBody');
  const slots = allSlots();
  const used = slots.filter((s) => s.type);
  let html;
  if (startView === 'menu') {
    html = `<div class="st-menu">
      <button class="st-big" data-st="new">새 게임</button>
      <button class="st-big" data-st="load" ${used.length ? '' : 'disabled'}>이어하기${used.length ? '' : '<small>저장된 게임이 없어요</small>'}</button>
      <button class="st-time" data-st="time">⏱️ 플레이 타임 <b>${ptText(ptTotal(ptLoad()))}</b></button>
    </div>`;
  } else if (startView === 'time') {
    html = `${back}<h2 class="st-ask">⏱️ 플레이 타임</h2><div id="timeBody"></div>`;
  } else if (startView === 'new') {
    const card = (type, title, desc) => `<button class="st-card" data-new="${type}">
      <span class="st-card-title">${title}</span><span class="st-card-desc">${desc}</span></button>`;
    html = `${back}<h2 class="st-ask">어떤 게임을 할까요?</h2>
      <div class="st-cards">
        ${card('practice', '🏐 연습 경기', '두 팀을 마음대로 골라 한 경기씩 해요. 리그 기록에는 안 들어가요.')}
        ${card('league', '🗓️ 리그', 'V-리그 여자부 7개 팀 정규리그 · 봄배구. 우리 팀 경기는 직접 하고, 다른 경기는 CPU가 계산해요.')}
        <button class="st-card" data-st="scenarios"><span class="st-card-title">🎬 시나리오</span>
          <span class="st-card-desc">이야기 속 팀을 맡아 정해진 상대들과 순서대로 경기해요.</span></button>
      </div>
      <p class="note st-center">빈 세이브 슬롯에 새로 저장돼요.</p>`;
  } else if (startView === 'options') {
    html = `<button class="st-back" data-st="${newType === 'scenario' ? 'scenarios' : 'new'}">← 뒤로</button>
      <h2 class="st-ask">${TYPE_NAME[newType]} · 옵션</h2>
      <h3 class="st-side">점수 방식</h3>
      <div class="st-cards">${Object.entries(MATCH_FORMATS).map(([id, f]) => `<button class="st-card ${newFormat === id ? 'on' : ''}" data-format="${id}" aria-pressed="${newFormat === id}">
        <span class="st-card-title">${f.icon} ${f.name}</span><span class="st-card-desc">${f.desc}</span></button>`).join('')}</div>
      <button class="st-big st-go" data-st-options="1">${newType === 'practice' ? '다음: 팀과 코트 고르기' : '게임 시작'}</button>
      <p class="note st-center">점수 방식은 이 게임의 모든 경기에 적용되고, 시작한 뒤에는 바꿀 수 없어요.</p>`;
  } else if (startView === 'full') {
    html = `${back}<h2 class="st-ask">빈 슬롯이 없어요</h2>
      <p class="note st-center">새 ${TYPE_NAME[newType]}를 저장할 슬롯을 골라요. 고른 슬롯에 있던 게임은 지워져요.</p>
      ${slots.map((s) => slotCard(s, `<button class="small danger" data-over="${s.n}">이 슬롯에 덮어쓰기</button>`)).join('')}`;
  } else if (startView === 'scenarios') {
    html = `<button class="st-back" data-st="new">← 뒤로</button><h2 class="st-ask">🎬 시나리오</h2>
      <div class="st-cards">${SCENARIOS.map((sc) => {
        const t = teamInfo(sc.our);
        return `<button class="st-card st-scenario" data-scn="${sc.id}" style="--team:${t.color.home}">
          <span class="st-card-title">${escapeHtml(sc.title)}</span>
          <span class="st-scn-sub">${escapeHtml(sc.sub)} · 감독 ${escapeHtml(t.coach || '')} · ${sc.stages.length}경기</span>
          <span class="st-card-desc">${escapeHtml(sc.desc)}</span>
          <span class="st-scn-opps">${sc.stages.map((st, i) => `${i + 1}. ${escapeHtml(teamInfo(st.opp).name)}`).join(' → ')}</span></button>`;
      }).join('')}</div>
      <p class="note st-center">빈 세이브 슬롯에 새로 저장돼요.</p>`;
  } else if (startView === 'teams') {
    const same = teamPick.our === teamPick.opp;
    const grid = (side) => `<div class="st-teams">${practiceTeams().map((t) => `<button class="st-team ${teamPick[side] === t.id ? 'on' : ''}" data-tside="${side}" data-tid="${t.id}">
      <b><i class="team-dot" style="background:${t.color.home}"></i> ${escapeHtml(t.pickName || t.name)}</b><small>${escapeHtml(t.full)}</small></button>`).join('')}</div>`;
    const info = (side) => { const t = teamInfo(teamPick[side]); return `${escapeHtml(t.full)}${t.coach ? ` · 감독 ${escapeHtml(t.coach)}` : ''}`; };
    const at = courtPick || baseTeam(teamPick.our);
    const courts = `<div class="st-courts">${HOME_COURTS.map((c) => `<button class="st-court ${at === c.id ? 'on' : ''}" data-court="${c.id}" aria-pressed="${at === c.id}">
      <img src="img/arenas/${c.id}-small.webp" alt="" width="320" height="181"><b>${escapeHtml(c.name)}</b><small>${escapeHtml(teamInfo(c.id).name)} 홈</small></button>`).join('')}</div>`;
    html = `<button class="st-back" data-st="${teamSlot && !teamSlot.fresh ? 'game' : 'options'}">← 뒤로</button>
      <h2 class="st-ask">🏐 연습 경기 · 팀과 코트 고르기</h2>
      <h3 class="st-side">🔵 우리 팀 <small>${info('our')}</small></h3>${grid('our')}
      <h3 class="st-side">🔴 상대 팀 <small>${info('opp')}</small></h3>${grid('opp')}
      <h3 class="st-side">🏟️ 경기할 코트 <small>안 고르면 우리 팀 홈 경기장에서 해요.</small></h3>${courts}
      ${same ? '<p class="note bad st-center">우리 팀과 상대 팀은 다른 팀으로 골라 주세요.</p>' : ''}
      <button class="st-big st-go" data-st-play="1" ${same ? 'disabled' : ''}>경기 시작</button>
      <p class="note st-center">V-리그 여자부 2026-27 실제 선수 명단이에요. 원더독스는 방송 시즌 1 · 시즌 2 명단이에요. 능력치는 실제 기록으로 정했어요 (팀워크·점프력·체력은 임시값).${teamSlot && !teamSlot.fresh ? ' 팀을 바꾸면 지금 하던 경기는 1세트 0:0부터 새로 시작해요.' : ''}</p>`;
  } else {
    html = `${back}<h2 class="st-ask">이어하기</h2>
      <p class="note st-center">슬롯 하나에는 연습 경기 · 리그 · 시나리오 중 하나만 저장돼요.</p>
      ${slots.map((s) => slotCard(s, s.type
        ? `<button class="small go" data-go="${s.n}">이어하기</button><button class="small danger" data-del="${s.n}">지우기</button>` : '')).join('')}`;
  }
  el.innerHTML = html;
  if (startView === 'time') {
    const box = document.getElementById('timeBody');
    bindPlayTime(box);
    renderPlayTime(box);
  }
}
function show(view) { startView = view; renderStart(); window.scrollTo(0, 0); }

document.getElementById('startBody').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.st === 'game') { playSlot(teamSlot.n); return; } // 팀 다시 고르기를 그만두고 경기로
  if (b.dataset.st) { show(b.dataset.st); return; }
  if (b.dataset.new || b.dataset.scn) {
    newType = b.dataset.new || 'scenario';
    newScenarioId = b.dataset.scn || null;
    newFormat = 'real';
    show('options');
    return;
  }
  if (b.dataset.format) { newFormat = b.dataset.format; renderStart(); return; }
  if (b.dataset.stOptions) {
    const empty = allSlots().find((s) => !s.type);
    if (empty) startNew(empty.n); else show('full');
    return;
  }
  if (b.dataset.over) {
    const n = +b.dataset.over;
    if (!confirm(`${n}번 슬롯에 있던 ${TYPE_NAME[slotType(n)] || ''} 게임을 지우고 새 ${TYPE_NAME[newType]}를 시작할까요? 되돌릴 수 없어요.`)) return;
    startNew(n, true);
    return;
  }
  if (b.dataset.tside) { teamPick[b.dataset.tside] = b.dataset.tid; renderStart(); return; }
  if (b.dataset.court) { courtPick = b.dataset.court; renderStart(); return; }
  if (b.dataset.stPlay) { playTeams(); return; }
  if (b.dataset.go) { playSlot(+b.dataset.go); return; }
  if (b.dataset.del) {
    const n = +b.dataset.del;
    if (!confirm(`${n}번 슬롯의 ${TYPE_NAME[slotType(n)] || ''} 게임을 지울까요? 되돌릴 수 없어요.`)) return;
    clearSlot(n);
    if (!allSlots().some((s) => s.type)) show('menu'); else renderStart();
  }
});

// 새 게임 시작: 리그는 바로 게임 화면으로, 연습 경기는 팀 고르기 화면부터 (over = 덮어쓸 슬롯)
function startNew(n, over = false) {
  if (newType === 'scenario') { playScenario(n, over); return; }
  if (newType !== 'practice') { if (over) clearSlot(n); saveFormat(n); playSlot(n, newType); return; }
  teamSlot = { n, fresh: true, over };
  teamPick = { ...DEFAULT_TEAMS };
  courtPick = null;
  show('teams');
}
// 옵션 화면에서 고른 점수 방식을 그 슬롯에 저장
function saveFormat(n) { rawSet(storeKey('vb_format_v1', n), JSON.stringify(newFormat)); }
// 시나리오 시작: 그 슬롯에 시나리오 진행(0번째 경기부터)과 두 팀을 저장하고 게임 화면으로
function playScenario(n, over) {
  const sc = scenarioInfo(newScenarioId);
  if (!sc) return;
  if (over) clearSlot(n);
  saveFormat(n);
  const key = (k) => storeKey(k, n, 'scenario');
  rawSet(key('vb_scenario_v1'), JSON.stringify({ id: sc.id, stage: 0, results: [], pending: null }));
  rawSet(key('vb_teams_v1'), JSON.stringify({ our: sc.our, opp: sc.stages[0].opp }));
  rawSet(slotTimeKey(n), String(Date.now()));
  playSlot(n, 'scenario');
}
// 팀 고르기 → 경기 시작: 고른 두 팀을 그 슬롯(연습 경기 쪽)에 저장하고 게임 화면으로
function playTeams() {
  const { n, fresh, over } = teamSlot;
  const key = (k) => storeKey(k, n, 'practice');
  const get = (k) => { try { return JSON.parse(rawGet(key(k))); } catch (e) { return null; } };
  const saveCourt = () => rawSet(key('vb_court_v1'), JSON.stringify(courtPick || baseTeam(teamPick.our)));
  if (fresh) {
    if (over) clearSlot(n);
    saveFormat(n);
  } else {
    // 팀이 바뀐 쪽은 선수단을 새로 만들고, 경기는 1세트 0:0부터 (게임 화면의 팀 바꾸기와 같아요)
    const old = { ...DEFAULT_TEAMS, ...(get('vb_teams_v1') || {}) };
    const changed = ['our', 'opp'].filter((side) => old[side] !== teamPick[side]);
    if (!changed.length) { saveCourt(); playSlot(n); return; } // 코트만 바꾸면 하던 경기는 그대로
    for (const side of changed) rawDel(key(side === 'our' ? 'vb_our_v2' : 'vb_opp_v2'));
    rawDel(key('vb_match_v1'));
    rawDel(key('vb_server_v1'));
  }
  rawSet(key('vb_teams_v1'), JSON.stringify(teamPick));
  saveCourt();
  rawSet(slotTimeKey(n), String(Date.now()));
  playSlot(n, 'practice');
}

clearPlayFlag(); // 시작 화면에 오면 게임 화면에서 나온 거예요
// 게임 화면의 "팀 · 코트 다시 고르기"로 왔으면: 지금 연습 경기 슬롯의 팀 고르기 화면
if (location.hash === '#teams' && slotType(activeSlot) === 'practice') {
  history.replaceState(null, '', 'start.html');
  teamSlot = { n: activeSlot, fresh: false };
  teamPick = { ...DEFAULT_TEAMS, ...(slotLoad(activeSlot, 'vb_teams_v1', {}) || {}) };
  courtPick = slotLoad(activeSlot, 'vb_court_v1', null);
  startView = 'teams';
}
renderStart();

// 시험 링크: start.html?body=real 로 열면 실제 신체 비율 선수를 켠 채로 시작해요 (js/view/art.js realBody)
if (/[?&]body=real\b/.test(location.search)) rawSet('vb_realbody_v1', 'true'); // 시작 화면은 save 를 꺼 둬서 바로 저장
