// =====================================================================
//  🧢 감독 메뉴: 감독 능력치와 시험용 레벨 고르기 (계산은 js/core/manager.js)
//  공격 슬롯을 바꾸는 곳은 작전판(js/view/board.js), 행동 수와 힌트는 경기 지시 창(js/view/panels.js)이에요
// =====================================================================
const mgrBody = document.getElementById('mgrBody');
// 능력치마다: 하는 일, 지금 레벨의 효과 (later = 아직 효과가 없고 나중에 이을 것)
const MGR_TEXT = {
  coach: { does: '경기 중에 얼마나 많이, 얼마나 자세히 지시할 수 있는지', now: (lv) => [`공격 슬롯 ${MANAGER.slots(lv)}개`, `랠리마다 행동 ${MANAGER.acts(lv)}번`, `작전타임에 슬롯 ${MANAGER.acts(lv)}개 교체`, ...(lv >= MANAGER.COURSE_LV ? ['상대 공격 예측에 코스까지'] : []), `${teamInfo(game.teams.opp).name} 감독(관찰력 ${foeRead()})이 내 공격 지시를 알아챌 확률 ${Math.round(MANAGER.hint(foeRead()) * 100)}%, 정확성 ${Math.round(foeSure() * 100)}% (같은 공격을 반복하면 최대 ${Math.round(MANAGER.SURE_MAX * 100)}%)`] },
  read: { does: '랠리 전에 상대 감독의 지시를 알아채기. 잘못 알아챌 때도 있어요', now: (lv) => [`알아챌 확률 ${Math.round(MANAGER.hint(lv) * 100)}%`, `정확성 ${Math.round(MANAGER.sure(lv, foeCoach()) * 100)}% (${teamInfo(game.teams.opp).name} 감독 코칭 ${foeCoach()})`] },
  scout: { does: '다른 팀 선수의 능력치 알아내기', later: '스카우트 메뉴를 만들 때' },
  train: { does: '선수의 훈련과 성장 돕기', later: '성장과 훈련을 만들 때' },
  care: { does: '쉬는 시간에 선수의 멘탈 회복시키기', later: '선수 멘탈을 만들 때' },
};
function renderManager() {
  const b = (on, v, text, small) => `<button class="pick${on ? ' on' : ''}" data-mg-free="${v}"><small>${small}</small>${text}</button>`;
  const row = (k) => {
    const T = MGR_TEXT[k], lv = mgr.lv[k];
    return `<li><div class="mg-top"><b>${MANAGER.STATS[k]}</b><button class="small" data-mg="${k}" data-v="-1" ${lv <= 0 ? 'disabled' : ''} aria-label="${MANAGER.STATS[k]} 내리기">−</button>
        <input type="range" min="0" max="${MANAGER.MAX}" value="${lv}" data-mg-lv="${k}" aria-label="${MANAGER.STATS[k]} 레벨"><button class="small" data-mg="${k}" data-v="1" ${lv >= MANAGER.MAX ? 'disabled' : ''} aria-label="${MANAGER.STATS[k]} 올리기">＋</button><em>${lv}</em></div>
      <p>${T.does}</p><p class="${T.later ? 'later' : 'eff'}">${T.later ? `아직 숫자만 있어요. ${T.later} 이어져요` : T.now(lv).join(' · ')}</p></li>`;
  };
  mgrBody.innerHTML = `<div class="pick-row">${b(mgr.free, 1, '제한 없음', '예전처럼 모두 지시')}${b(!mgr.free, 0, '레벨대로', '능력치만큼만 지시')}</div>
    <p class="note">${mgr.free ? '지금은 능력치와 상관없이 모든 지시를 할 수 있고, 상대 감독의 지시는 안 보여요.' : '능력치만큼만 지시할 수 있어요. 아직 경험치가 없어서 레벨은 시험용으로 직접 골라요.'}</p>
    <ul class="mg-list${mgr.free ? ' off' : ''}">${Object.keys(MGR_TEXT).map(row).join('')}</ul>`;
}
mgrBody.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  if (t.dataset.mgFree) setMgrFree(t.dataset.mgFree === '1');
  else if (t.dataset.mg) setMgrLv(t.dataset.mg, mgr.lv[t.dataset.mg] + +t.dataset.v);
  renderManager();
});
mgrBody.addEventListener('change', (ev) => { const k = ev.target.dataset.mgLv; if (k) { setMgrLv(k, +ev.target.value); renderManager(); } });
