// =====================================================================
//  세이브 슬롯 화면
//  - 슬롯 하나에는 리그 또는 연습 경기 중 하나만 저장돼요 (js/core/storage.js 슬롯 종류).
//  - 처음 화면에서 리그/연습 경기를 고르면 그 종류만 고를 수 있게 보여줘요 (slotPick).
//    위쪽 💾 버튼으로 열면 모든 슬롯을 보여줘요.
//  - 다른 슬롯을 고르면 페이지를 다시 불러와서 그 슬롯으로 바로 들어가요 (ENTER_KEY).
//  - 계산은 js/core/slots.js, 저장은 js/core/storage.js
// =====================================================================

const ENTER_KEY = 'vb_enter_v1'; // 다시 불러온 뒤 바로 들어갈 종류 (한 번 쓰고 지워요)
const TYPE_NAME = { league: '🗓️ 리그', practice: '🏐 연습 경기' };
let slotPick = null; // 처음 화면에서 고른 종류 (null = 모든 슬롯)

function fmtSavedAt(t) {
  if (!t) return '';
  const d = new Date(t), p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
// 슬롯 내용 한두 줄
function slotLines(s) {
  const lines = [];
  if (s.type === 'league') {
    if (s.season) {
      const se = s.season;
      const who = se.my ? `우리 팀 <b>${escapeHtml(se.my)}</b>${se.rank ? ` (${se.rank}위)` : ''}` : 'CPU끼리 리그';
      lines.push(`${escapeHtml(se.name)} · ${who} · 정규리그 ${se.played}/${se.total}경기${se.champion ? ` · 🏆 ${escapeHtml(se.champion)} 우승` : se.post ? ' · 🌸 봄배구 중' : ''}${se.pending ? ' · 우리 경기 진행 중' : ''}`);
    } else lines.push('시즌을 아직 시작하지 않았어요');
  } else if (s.type === 'practice' && s.teams) {
    const m = s.match;
    const score = m && m.started ? ` · ${m.over ? '경기 끝' : `${m.setNo}세트 ${m.score.our}:${m.score.opp}`} (세트 ${m.sets.our}:${m.sets.opp})` : ' · 새 경기';
    lines.push(`${escapeHtml(s.teams.our)} vs ${escapeHtml(s.teams.opp)}${score}`);
  }
  if (s.savedAt) lines.push(`<span class="note">마지막 저장 ${fmtSavedAt(s.savedAt)}</span>`);
  return lines;
}
function slotCard(s) {
  const other = slotPick && s.type && s.type !== slotPick; // 다른 종류 슬롯 (고를 수 없어요)
  const head = s.type ? TYPE_NAME[s.type] : '빈 슬롯';
  const lines = s.type ? slotLines(s) : ['<span class="note">아무것도 저장되지 않았어요</span>'];
  if (other) lines.push(`<span class="note">${TYPE_NAME[s.type]} 슬롯이라 여기서는 못 골라요</span>`);
  let btns = '';
  if (!other) {
    if (s.type) btns += `<button class="small go" data-slot-go="${s.n}" data-type="${s.type}">${s.active && appMode === s.type ? '계속하기' : '이어하기'}</button>`;
    else {
      for (const t of slotPick ? [slotPick] : SLOT_TYPES) {
        btns += `<button class="small go" data-slot-go="${s.n}" data-type="${t}">여기서 새 ${t === 'league' ? '리그' : '연습 경기'} 시작</button>`;
      }
    }
  }
  if (s.type) btns += `<button class="small danger" data-slot-del="${s.n}">지우기</button>`;
  return `<div class="slot-card ${s.active && s.type ? 'on' : ''} ${other ? 'off' : ''}">
    <h3>슬롯 ${s.n} · ${head}${s.active && s.type ? ' <span class="slot-now">지금 슬롯</span>' : ''}</h3>
    ${lines.map((l) => `<div>${l}</div>`).join('')}
    ${btns ? `<div class="slot-btns">${btns}</div>` : ''}</div>`;
}
function renderSlots() {
  const btn = document.getElementById('slotBtn');
  if (btn) btn.textContent = `💾 슬롯 ${activeSlot}`;
  const el = document.getElementById('slotBody');
  if (!el) return;
  document.getElementById('slotTitle').textContent = slotPick ? `${TYPE_NAME[slotPick]} · 슬롯 고르기` : '💾 세이브 슬롯';
  el.innerHTML = `<p class="note">슬롯 하나에는 리그 또는 연습 경기 중 하나만 저장돼요 (팀·선수단·점수·시즌·기록·감독 설정).
    화면 설정(코트에 보일 것 등)은 모든 슬롯이 같이 써요. 저장은 이 브라우저에 자동으로 돼요.</p>
    ${allSlots().map(slotCard).join('')}`;
}
// 처음 화면에서 리그/연습 경기를 고르면: 그 종류 슬롯 고르기
function pickSlotFor(type) {
  slotPick = type;
  showTab('save');
}
// 다른 슬롯으로 가거나 지금 슬롯을 지운 뒤: 더 저장하지 않고 페이지를 다시 불러와요
function reloadIntoSlot(n, enter = null) {
  if (game.autoPlay) stopAutoPlay();
  leagueRun.stop = true;
  stopSaving();
  setActiveSlot(n);
  if (enter) rawSet(ENTER_KEY, enter); else rawDel(ENTER_KEY);
  location.reload();
}
// 슬롯 n 으로 type 하기 (빈 슬롯이면 그 종류가 붙어요)
function goSlot(n, type) {
  if (n === activeSlot && slotType(n) === type) { enterMode(type); return; } // 지금 슬롯이면 다시 부를 필요 없어요
  const busy = leagueRun.on || game.autoPlay || !canChangeMode();
  if (busy && !confirm('지금 진행 중인 랠리·자동 진행·리그 계산은 멈춰요. 마지막으로 끝난 점수까지는 저장돼 있어요. 바꿀까요?')) return;
  if (!slotType(n)) setSlotType(n, type);
  reloadIntoSlot(n, type);
}
// 페이지를 열 때: 슬롯을 골라서 다시 불러온 거면 바로 그 종류로 들어가요 (js/main.js)
function takeEnter() {
  const t = rawGet(ENTER_KEY);
  rawDel(ENTER_KEY);
  return t && t === slotType(activeSlot) ? t : null;
}
document.getElementById('slotBtn').addEventListener('click', () => { slotPick = null; showTab('save'); });
document.getElementById('slots').addEventListener('click', (e) => {
  const go = e.target.closest('[data-slot-go]');
  const del = e.target.closest('[data-slot-del]');
  if (go) goSlot(+go.dataset.slotGo, go.dataset.type);
  else if (del) {
    const n = +del.dataset.slotDel;
    if (!confirm(`${n}번 슬롯을 지울까요? 저장된 ${TYPE_NAME[slotType(n)] || ''} 진행이 모두 사라지고 되돌릴 수 없어요.`)) return;
    if (n === activeSlot) { stopSaving(); clearSlot(n); reloadIntoSlot(n); } // 처음 화면으로
    else { clearSlot(n); renderSlots(); }
  }
});
renderSlots();
