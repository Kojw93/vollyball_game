// =====================================================================
//  플레이 타임 시계와 화면 (시작 화면과 ☰ 메뉴 → ⏱️). 저장과 코드는 js/core/playtime.js
//  - 게임이 화면에 보일 때만 세요. PC는 다른 창을 쓰는 동안에도 멈춰요
//    (폰은 앱이 한 번에 하나만 보여서, 화면에 보이는지만 봐요).
// =====================================================================
const ptPhone = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // 아이패드는 자기를 맥이라고 해요
ptLoad(ptPhone);

let ptFrom = 0; // 세기 시작한 시각 (0 = 멈춤)
function ptTick() {
  const now = Date.now();
  if (ptFrom) ptAdd(ptFrom, now);
  ptFrom = document.visibilityState === 'visible' && (ptPhone || document.hasFocus()) ? now : 0;
}
setInterval(ptTick, 5000);
document.addEventListener('visibilitychange', ptTick);
for (const ev of ['focus', 'blur', 'pageshow']) window.addEventListener(ev, ptTick);
window.addEventListener('pagehide', () => { ptTick(); ptFrom = 0; });
ptTick();

const ptName = (phone) => (phone ? '📱 폰' : '💻 PC');
function renderPlayTime(el, msg = '', bad = false) {
  ptTick();
  const d = ptLoad();
  const row = (name, sub, min, btn = '') => `<li><span>${name}<small>${sub}</small></span><b>${ptText(min)}</b>${btn}</li>`;
  const others = Object.entries(d.others).map(([id, o]) => row(ptName(o.phone), `${fmtSavedAt(o.at)}에 넣은 코드`, o.min,
    `<button class="small" data-pt="del" data-id="${id}" aria-label="이 기기 빼기">✕</button>`)).join('');
  el.innerHTML = `<p class="pt-total">모두 <b>${ptText(ptTotal(d))}</b></p>
    <ul class="pt-list">${row(ptName(d.phone), '지금 이 기기', ptMinutes(d))}${others}</ul>
    <h3>이 기기의 코드</h3>
    <p class="note">다른 기기의 이 화면에 넣으면 이 기기 시간이 거기에 더해져요.</p>
    <div class="pt-row"><b class="pt-code">${ptCode(d)}</b><button class="small" data-pt="copy">📋 복사</button></div>
    <h3>다른 기기의 코드 넣기</h3>
    <form class="pt-row"><input class="pt-in" maxlength="20" placeholder="예: ABCDE-12345" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="다른 기기의 코드">
      <button class="small go">합치기</button></form>
    <p class="note pt-msg ${bad ? 'bad' : ''}" role="status">${msg}</p>
    <ul class="note pt-help"><li>다른 기기에서 더 플레이했으면 새 코드를 넣어 주세요. 여러 번 넣어도 두 번 더해지지 않아요.</li>
      <li>다른 앱을 보거나 화면을 꺼 둔 시간은 빼요. 게임을 켜 놓고 자리를 비운 시간은 들어가요.</li>
      <li>세이브 슬롯을 지워도 남지만, 브라우저의 사이트 데이터를 지우면 없어져요.</li></ul>`;
}
// el 안의 버튼과 코드 칸 (화면마다 한 번만 불러요)
function bindPlayTime(el) {
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pt]');
    if (!b) return;
    if (b.dataset.pt === 'del') {
      if (confirm('이 기기의 시간을 합계에서 뺄까요? 코드를 다시 넣으면 돌아와요.')) { ptRemove(b.dataset.id); renderPlayTime(el); }
      return;
    }
    const say = (t) => { const m = el.querySelector('.pt-msg'); if (m) { m.textContent = t; m.classList.remove('bad'); } };
    const no = () => say('복사가 안 돼요. 코드를 보고 직접 적어 주세요.');
    const code = el.querySelector('.pt-code').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => say('✅ 복사했어요!'), no);
    else no();
  });
  el.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = el.querySelector('.pt-in').value, r = ptEnter(text, Date.now());
    if (r === 'ok') { renderPlayTime(el, '✅ 합쳤어요!'); return; }
    renderPlayTime(el, {
      bad: '코드가 맞지 않아요. 10글자를 다시 확인해 주세요.',
      self: '지금 이 기기의 코드예요. 다른 기기에서 나온 코드를 넣어 주세요.',
      old: '이미 들어 있는 시간이에요. 다른 기기에서 새 코드를 확인해 주세요.',
    }[r], r !== 'old');
    if (r === 'bad') el.querySelector('.pt-in').value = text;
  });
}
