// =====================================================================
//  시작 화면 (start.html) — 게임 화면과 따로 된 페이지예요
//  - 첫 화면: 새 게임 / 이어하기
//  - 새 게임: 🗓️ 리그 / 🏐 연습 경기 → 빈 슬롯에서 새로 시작 (빈 슬롯이 없으면 덮어쓸 슬롯 고르기)
//  - 이어하기: 저장 슬롯 고르기 (지우기도 여기서)
//  - 고르면 js/view/slots.js playSlot 이 게임 화면(index.html)으로 보내요
// =====================================================================

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let startView = 'menu'; // 'menu' 첫 화면 / 'new' 새 게임 / 'full' 빈 슬롯 없음(덮어쓰기) / 'load' 이어하기
let newType = null;     // 새 게임에서 고른 종류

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
    </div>`;
  } else if (startView === 'new') {
    const card = (type, title, desc) => `<button class="st-card" data-new="${type}">
      <span class="st-card-title">${title}</span><span class="st-card-desc">${desc}</span></button>`;
    html = `${back}<h2 class="st-ask">어떤 게임을 할까요?</h2>
      <div class="st-cards">
        ${card('league', '🗓️ 리그', 'V-리그 여자부 7개 팀 정규리그 · 봄배구. 우리 팀 경기는 직접 하고, 다른 경기는 CPU가 계산해요.')}
        ${card('practice', '🏐 연습 경기', '두 팀을 마음대로 골라 한 경기씩 해요. 리그 기록에는 안 들어가요.')}
      </div>
      <p class="note st-center">빈 세이브 슬롯에 새로 저장돼요.</p>`;
  } else if (startView === 'full') {
    html = `${back}<h2 class="st-ask">빈 슬롯이 없어요</h2>
      <p class="note st-center">새 ${TYPE_NAME[newType]}를 저장할 슬롯을 골라요. 고른 슬롯에 있던 게임은 지워져요.</p>
      ${slots.map((s) => slotCard(s, `<button class="small danger" data-over="${s.n}">이 슬롯에 덮어쓰기</button>`)).join('')}`;
  } else {
    html = `${back}<h2 class="st-ask">이어하기</h2>
      <p class="note st-center">슬롯 하나에는 리그 또는 연습 경기 중 하나만 저장돼요.</p>
      ${slots.map((s) => slotCard(s, s.type
        ? `<button class="small go" data-go="${s.n}">이어하기</button><button class="small danger" data-del="${s.n}">지우기</button>` : '')).join('')}`;
  }
  el.innerHTML = html;
}
function show(view) { startView = view; renderStart(); window.scrollTo(0, 0); }

document.getElementById('startBody').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.st) { show(b.dataset.st); return; }
  if (b.dataset.new) {
    newType = b.dataset.new;
    const empty = allSlots().find((s) => !s.type);
    if (empty) playSlot(empty.n, newType); else show('full');
    return;
  }
  if (b.dataset.over) {
    const n = +b.dataset.over;
    if (!confirm(`${n}번 슬롯에 있던 ${TYPE_NAME[slotType(n)] || ''} 게임을 지우고 새 ${TYPE_NAME[newType]}를 시작할까요? 되돌릴 수 없어요.`)) return;
    clearSlot(n);
    playSlot(n, newType);
    return;
  }
  if (b.dataset.go) { playSlot(+b.dataset.go); return; }
  if (b.dataset.del) {
    const n = +b.dataset.del;
    if (!confirm(`${n}번 슬롯의 ${TYPE_NAME[slotType(n)] || ''} 게임을 지울까요? 되돌릴 수 없어요.`)) return;
    clearSlot(n);
    if (!allSlots().some((s) => s.type)) show('menu'); else renderStart();
  }
});

clearPlayFlag(); // 시작 화면에 오면 게임 화면에서 나온 거예요
renderStart();
