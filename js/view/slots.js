// =====================================================================
//  세이브 슬롯 화면 (위쪽 💾 버튼)
//  - 슬롯 3개의 요약을 보여주고, 바꾸기·지우기를 해요.
//  - 슬롯을 바꾸거나 지금 슬롯을 지우면 페이지를 다시 불러와서 그 슬롯으로 시작해요.
//  - 계산은 js/core/slots.js, 저장은 js/core/storage.js
// =====================================================================

function fmtSavedAt(t) {
  if (!t) return '';
  const d = new Date(t), p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function slotCard(s) {
  const lines = [];
  if (!s.used) lines.push('<span class="note">빈 슬롯 (처음 상태로 시작해요)</span>');
  else {
    if (s.season) {
      const se = s.season;
      const who = se.my ? `우리 팀 <b>${escapeHtml(se.my)}</b>${se.rank ? ` (${se.rank}위)` : ''}` : 'CPU끼리 리그';
      lines.push(`🗓️ ${escapeHtml(se.name)} · ${who} · 정규리그 ${se.played}/${se.total}경기${se.champion ? ` · 🏆 ${escapeHtml(se.champion)} 우승` : se.post ? ' · 🌸 봄배구 중' : ''}${se.pending ? ' · 우리 경기 진행 중' : ''}`);
    } else lines.push('🗓️ 리그 시즌 없음');
    if (s.teams) {
      const m = s.match;
      const score = m && m.started ? ` · ${m.over ? '경기 끝' : `${m.setNo}세트 ${m.score.our}:${m.score.opp}`} (세트 ${m.sets.our}:${m.sets.opp})` : '';
      lines.push(`🏐 연습 경기: ${escapeHtml(s.teams.our)} vs ${escapeHtml(s.teams.opp)}${score}`);
    }
    if (s.savedAt) lines.push(`<span class="note">마지막 저장 ${fmtSavedAt(s.savedAt)}</span>`);
  }
  const btns = s.active
    ? `<button class="small danger" data-slot-del="${s.n}" ${s.used ? '' : 'disabled'}>지우고 처음부터</button>`
    : `<button class="small" data-slot-go="${s.n}">${s.used ? '이 슬롯 불러오기' : '이 슬롯에서 새로 시작'}</button>
       <button class="small danger" data-slot-del="${s.n}" ${s.used ? '' : 'disabled'}>지우기</button>`;
  return `<div class="slot-card ${s.active ? 'on' : ''}">
    <h3>슬롯 ${s.n}${s.active ? ' <span class="slot-now">지금 쓰는 중</span>' : ''}</h3>
    ${lines.map((l) => `<div>${l}</div>`).join('')}
    <div class="slot-btns">${btns}</div></div>`;
}
function renderSlots() {
  const btn = document.getElementById('slotBtn');
  if (btn) btn.textContent = `💾 슬롯 ${activeSlot}`;
  const el = document.getElementById('slotBody');
  if (!el) return;
  el.innerHTML = `<p class="note">팀·선수단·경기 점수·리그 시즌·기록·감독 설정은 슬롯마다 따로 저장돼요.
    화면 설정(보고 있던 메뉴, 코트에 보일 것 등)은 모든 슬롯이 같이 써요. 저장은 이 브라우저에 자동으로 돼요.</p>
    ${allSlots().map(slotCard).join('')}`;
}
// 다른 슬롯으로 가거나 지금 슬롯을 지운 뒤: 더 저장하지 않고 페이지를 다시 불러와요
function reloadIntoSlot(n) {
  if (game.autoPlay) stopAutoPlay();
  leagueRun.stop = true;
  stopSaving();
  setActiveSlot(n);
  location.reload();
}
document.getElementById('slotBtn').addEventListener('click', () => showTab('save'));
document.getElementById('slots').addEventListener('click', (e) => {
  const go = e.target.closest('[data-slot-go]');
  const del = e.target.closest('[data-slot-del]');
  if (go) {
    const n = +go.dataset.slotGo;
    const busy = leagueRun.on || game.autoPlay || !canChangeMode();
    if (!confirm(`${n}번 슬롯으로 바꿀까요? 지금 쓰던 ${activeSlot}번 슬롯은 그대로 저장돼 있어요.`
      + (busy ? '\n(지금 진행 중인 랠리·자동 진행·리그 계산은 멈춰요. 마지막으로 끝난 점수까지 저장돼 있어요.)' : ''))) return;
    reloadIntoSlot(n);
  } else if (del) {
    const n = +del.dataset.slotDel;
    if (!confirm(`${n}번 슬롯을 지울까요? 팀·선수단·경기·리그 시즌·기록이 모두 사라지고 되돌릴 수 없어요.`)) return;
    if (n === activeSlot) { stopSaving(); clearSlot(n); reloadIntoSlot(n); }
    else { clearSlot(n); renderSlots(); }
  }
});
renderSlots();
