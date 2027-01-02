// =====================================================================
//  감독 능력치 파일 (계산만, 1/2 사용자 설계)
//  - 능력치 5개를 0~20레벨로 (선수 능력치처럼 20이 최고): 코칭 · 스카우팅 · 훈련 · 관찰력 · 선수단 관리
//  - 지금 효과가 있는 것은 코칭과 관찰력이에요. 나머지는 숫자만 있고, 스카우트 · 훈련 · 선수 멘탈을 만들 때 이어요.
//  - 경험치가 아직 없어서 레벨은 🧢 감독 메뉴(js/view/manager.js)에서 직접 골라요 (시험용).
//    "제한 없음"(mgr.free)이면 이 파일의 제한과 힌트가 모두 꺼져서 예전과 똑같아요.
//  - 코칭: 지시할 수 있는 공격을 담는 슬롯 수, 랠리마다 지시를 바꿀 수 있는 행동 수, 만점이면 상대 공격 예측에 코스까지
//  - 관찰력: 랠리 전에 상대 감독의 지시를 알아챌 확률. 알아챈 것이 맞는지는 상대 감독의 코칭과 비교해서 정해요 (틀린 예측도 나와요)
//  - 숫자는 모두 임시값이에요.
// =====================================================================
const MANAGER = {
  MAX: 20,
  STATS: { coach: '코칭', scout: '스카우팅', train: '훈련', read: '관찰력', care: '선수단 관리' },
  SLOT_PER: 4,                                                   // 공격 슬롯: 1개에서 이 레벨마다 하나씩, 만점이면 6개
  slots: (lv) => 1 + Math.floor(lv / MANAGER.SLOT_PER),
  acts: (lv) => (lv >= 20 ? 4 : lv >= 14 ? 3 : lv >= 8 ? 2 : 1), // 랠리마다 할 수 있는 행동. 작전타임에 바꿀 수 있는 슬롯 수도 같아요
  COURSE_LV: 20,                                                // 상대 공격 예측에서 코스까지 정할 수 있는 코칭 레벨
  // 관찰력 (1/2 사용자 결정)
  hint: (lv) => 0.1 + 0.04 * lv,                                // 상대 감독의 지시를 알아챌 확률: 0레벨 10% → 20레벨 90%
  sure: (lv, foe) => 0.5 + 0.02 * Math.max(0, lv - foe),        // 알아챈 지시가 맞을 확률: 상대 코칭보다 낮거나 같으면 50%, 1레벨 높을 때마다 +2%
  // CPU 감독 (임시값)
  CPU_ORDER: 0.5,                                               // 랠리마다 공격을 지시할 확률 (나머지는 선수 자율)
  CPU_COACH: { hk: 11, gs: 10, ex: 8, hd: 12, ibk: 12, kgc: 8, soop: 10 }, CPU_COACH_ELSE: 6, // 팀마다 감독의 코칭 레벨
  CPU_READ: { hk: 10, gs: 11, ex: 9, hd: 11, ibk: 12, kgc: 8, soop: 9 }, CPU_READ_ELSE: 6, // 팀마다 감독의 관찰력 레벨 (우리 공격 지시를 읽어요)
  REPEAT: 0.1, SURE_MAX: 0.9,                                   // 같은 공격을 자주 지시하면 (js/core/lineup.js ATK_READ 의 FROM 번부터) 1번마다 CPU 감독의 정확성 +10%, 최대 90%
  SLOT_DEFAULT: ['openL', 'quick', 'openR', 'qopen', 'pipe', 'backR'], // 처음 슬롯에 들어 있는 공격 (레벨이 오르면 앞에서부터 열려요)
};
// 저장된 감독 { free 제한 없음, lv 능력치마다 레벨, slots 공격 6개 (열린 만큼만 써요) }
const mgr = (() => {
  const m = load('vb_coach_v1', null) || {}, lv = {};
  for (const k in MANAGER.STATS) lv[k] = Math.max(0, Math.min(MANAGER.MAX, Math.round((m.lv && m.lv[k]) || 0)));
  const ids = [...new Set([...(Array.isArray(m.slots) ? m.slots.filter((id) => PLAYS[id]) : []), ...MANAGER.SLOT_DEFAULT])];
  return { free: m.free !== false, lv, slots: ids.slice(0, MANAGER.SLOT_DEFAULT.length) };
})();
const saveMgr = () => save('vb_coach_v1', mgr);
function setMgrFree(on) { mgr.free = !!on; mgrChanged(); }
function setMgrLv(k, v) {
  if (!MANAGER.STATS[k]) return;
  mgr.lv[k] = Math.max(0, Math.min(MANAGER.MAX, v));
  mgrChanged();
}
function mgrChanged() {
  saveMgr();
  trimAtkPlan();
  if (!canGuessCourse() && match.guess) delete match.guess.course;
  saveMatch();
  ui.coach();
}

// ---------- 코칭: 공격 슬롯 ----------
//  공격 지시는 슬롯에 넣은 공격만 할 수 있어요. 선수 자율에는 제한이 없어요. 세트 시작 전과 작전타임에 바꿔요
const slotPlays = () => (mgr.free ? PLAY_ORDER : mgr.slots.slice(0, MANAGER.slots(mgr.lv.coach)));
// 슬롯에서 빠진 공격은 지시에서도 빼요
function trimAtkPlan() {
  const o = match.atkPlan, ok = slotPlays();
  if (!ok.includes(o.first)) o.first = null;
  if (!ok.includes(o.second)) o.second = null;
  if (!o.first) { o.first = o.second; o.second = null; }
}
// 이번 작전타임에 더 바꿀 수 있는 슬롯 수 (세트 시작 전에는 마음대로)
function slotSwapsLeft() {
  if (game.phase === 'lineup') return Infinity;
  const b = match.slotBase, now = slotPlays();
  return MANAGER.acts(mgr.lv.coach) - (b && b.at === match.flow.length ? now.filter((id) => !b.ids.includes(id)).length : 0);
}
// n 번째 슬롯(0부터)의 공격을 id 로
function setSlot(n, id) {
  const now = slotPlays();
  if (mgr.free || !PLAYS[id] || !(n >= 0 && n < now.length) || now.includes(id)) return;
  if (!defWindowOpen()) { ui.hint('⚠ 공격 슬롯은 세트 시작 전이나 작전타임에만 바꿀 수 있어요'); return; }
  if (game.phase !== 'lineup' && !(match.slotBase && match.slotBase.at === match.flow.length)) match.slotBase = { at: match.flow.length, ids: now };
  const old = mgr.slots[n], other = mgr.slots.indexOf(id);
  mgr.slots[n] = id;
  if (other >= 0) mgr.slots[other] = old; // 아직 안 열린 슬롯에 있던 공격이면 자리를 맞바꿔요
  if (slotSwapsLeft() < 0) {
    mgr.slots[n] = old;
    if (other >= 0) mgr.slots[other] = id;
    ui.hint(`⚠ 지금 코칭 레벨로는 작전타임에 슬롯을 ${MANAGER.acts(mgr.lv.coach)}개까지 바꿀 수 있어요`);
    return;
  }
  const b = actBase(), same = samePlan(b.atk, match.atkPlan);
  trimAtkPlan();
  if (same) b.atk = { ...match.atkPlan }; // 슬롯 때문에 지시가 빠진 것은 행동으로 안 세요
  saveMgr();
  saveMatch();
  ui.coach(); ui.lineup(); ui.squad();
}

// ---------- 코칭: 랠리마다 할 수 있는 행동 ----------
//  공격 지시를 바꾸기 = 행동 1, 상대 공격 예측 = 행동 1. 하던 지시를 그대로 두는 것은 안 세고, 되돌리면 행동도 돌아와요 (1/2 사용자 결정)
//  match.acts = { at 이번 랠리까지 난 점수 수, atk 이번 랠리를 시작할 때의 공격 지시 }
const samePlan = (a, b) => a.first === b.first && a.second === b.second && (a.onFail === b.onFail || !b.first);
function actBase() {
  if (!match.acts || match.acts.at !== match.flow.length) match.acts = { at: match.flow.length, atk: { ...match.atkPlan } };
  return match.acts;
}
const actsMax = () => (mgr.free ? Infinity : MANAGER.acts(mgr.lv.coach));
const actsDone = () => ({ atk: !samePlan(actBase().atk, match.atkPlan), guess: !!guessNow() });
const actsUsed = () => Object.values(actsDone()).filter(Boolean).length;
// 이 지시(k = 'atk' | 'guess')를 지금 바꿀 수 있는지: 이미 쓴 행동이면 다시 고쳐도 돼요
const canAct = (k) => actsDone()[k] || actsUsed() < actsMax();
// 지시 바꾸기. 행동 수를 넘으면 되돌려요
function tryAct(k, change) {
  if (!canAct(k)) { ui.hint(`⚠ 이번 랠리의 행동 ${actsMax()}번을 다 썼어요`); return; }
  change();
  saveMatch();
  ui.coach();
}

// ---------- 코칭 만점: 상대 공격 예측에 코스까지 ----------
const canGuessCourse = () => !mgr.free && mgr.lv.coach >= MANAGER.COURSE_LV;
// 예측한 공격에서 고를 수 있는 코스 { id: 이름 }: 사이드 공격은 직선·크로스·숏크로스, 정면 공격은 왼쪽·정면·오른쪽
const guessCourses = (play) => (HITTING.wing(PLAYS[play].spot.x) ? BLOCK_COURSE_NAME : BLOCK_MID_NAME);
const guessCourseNow = () => (guessNow() && match.guess.course) || null;
function setGuessCourse(v) {
  const play = guessNow();
  if (!guessOpen() || !play || !canGuessCourse() || (v && !guessCourses(play)[v])) return;
  match.guess.course = v || null;
  saveMatch();
  ui.coach();
}

// ---------- 관찰력: 랠리 전에 상대 감독의 지시를 알아채기 ----------
//  상대 감독의 지시 = 이번 랠리에 막으려는 우리 공격(foe) · 자기 팀에 시킨 공격(aim). 선수가 스스로 고르는 것은 안 보여요
//  match.brief = { at, foe, aim (지시를 안 했으면 null), seeFoe·seeAim 우리 감독이 알아챈 것 (못 알아챘으면 null, 틀릴 수도 있어요) }
//  aim 은 평소 고르는 비율대로 뽑아서, 상대가 하는 공격의 비율은 지시가 없을 때와 같아요 (js/core/rally.js AIM_FOLLOW)
const foeCoach = () => MANAGER.CPU_COACH[game.teams.opp] ?? MANAGER.CPU_COACH_ELSE;
// ---------- CPU 감독의 관찰력: 우리 공격 지시를 읽고 막기 ----------
//  우리가 CPU 감독을 읽는 것과 같은 규칙이에요: 알아챌 확률은 CPU 감독의 관찰력, 정확성은 우리 코칭과의 차이. 반복한 공격은 더 정확하게 읽혀요
//  랠리 전에 정해서, 읽힌 것을 눈치채고 지시를 바꾸면 피할 수 있어요. 선수 자율만 쓰면 읽을 지시가 없어요
const foeRead = () => MANAGER.CPU_READ[game.teams.opp] ?? MANAGER.CPU_READ_ELSE;
const foeSure = (n = 0) => Math.min(MANAGER.SURE_MAX, MANAGER.sure(foeRead(), mgr.lv.coach) + MANAGER.REPEAT * Math.max(0, n - ATK_READ.FROM + 1)); // n = 최근에 같은 공격을 지시한 수
// 이번 랠리에 CPU 감독이 막으려는 우리 공격 (못 읽으면 null). 몰아준 공격이 있으면 그것, 없으면 지금 내려져 있는 지시를 읽어요
function foeBlock(our, rand) {
  const hot = atkHot(), o = match.atkPlan, now = [o.first, o.second].find((id) => id && our.some((c) => playLike(c.id) === playLike(id)));
  const play = hot ? hot.play : now && playLike(now);
  if (!play || rand() >= MANAGER.hint(foeRead())) return null;
  const other = our.filter((c) => playLike(c.id) !== playLike(play));
  return rand() < foeSure(hot ? hot.n : 0) || !other.length ? play : playLike(PLAY_RULES.pick(other, rand).id);
}
function mgrBrief(rand = Math.random) {
  const at = match.flow.length;
  if (mgr.free || game.autoPlay || (match.brief && match.brief.at === at)) return;
  const lv = mgr.lv.read, can = (team) => playChoices(team).filter((c) => !c.why), opp = can('opp');
  // 지시 id 를 알아챈 것: 못 알아채면 null, 틀리면 할 만한 다른 공격 (wrong 중에서)
  const see = (id, wrong, pick) => {
    if (!id || rand() >= MANAGER.hint(lv)) return null;
    const other = wrong.filter((c) => playLike(c.id) !== playLike(id));
    return rand() < MANAGER.sure(lv, foeCoach()) || !other.length ? id : pick(other).id;
  };
  const our = can('our'), foe = foeBlock(our, rand), aim = opp.length && rand() < MANAGER.CPU_ORDER ? PLAY_RULES.pick(opp, rand).id : null;
  const mine = our.filter((c) => slotPlays().some((id) => playLike(id) === playLike(c.id))); // 우리가 지시할 수 있는 공격이라야 그럴듯해요
  match.brief = { at, foe, aim,
    seeFoe: see(foe, mine.some((c) => playLike(c.id) !== playLike(foe)) ? mine : our, (l) => l[Math.floor(rand() * l.length)]),
    seeAim: see(aim, opp, (l) => PLAY_RULES.pick(l, rand)) };
  saveMatch();
}
const briefNow = () => (match.brief && match.brief.at === match.flow.length ? match.brief : null);
// 화면에 보여줄 것 { foe, aim }
function mgrHints() {
  const b = !mgr.free && briefNow();
  return { foe: (b && b.seeFoe) || null, aim: (b && b.seeAim) || null };
}
