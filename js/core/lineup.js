// =====================================================================
//  선수단 명령 파일 (계산만): 버튼이 부르는 선발 · 교체 · 리베로 · 작전타임 · 공격 시스템 · 수비 대형
//  - 규칙(교체 횟수, 체력, CPU 교체)은 js/core/squad.js, 시스템·대형 표는 js/core/formation.js 에 있어요.
//  - 게임 진행(js/core/game.js)의 상태를 바꾸고 화면에 알려요.
// =====================================================================

// ---------- 세트 전: 선발 고르기 ----------
//  1~6번 자리에 들어갈 선수와 리베로를 골라요. 처음엔 지난 세트 선발 (첫 세트는 기본 선발)
//  1세트는 그 전에 엔트리 14명과 리베로부터 정해요 (js/core/entry.js). again = 선발 화면에서 엔트리로 돌아왔을 때 고르던 엔트리
function startLineup(again) {
  const prev = match.prevStarters, R = ENTRY_RULES;
  game.entryDraft = null;
  if (match.entry && !match.entry.opp) match.entry.opp = defaultEntry('opp');
  if (match.entry && !match.entry.our && match.setNo === 1) {
    game.entryDraft = again || firstEntry();
    game.draft = null;
    game.phase = 'lineup';
    game.phaseStart = now();
    ui.score();
    ui.button('엔트리 확정', false);
    ui.hint(`이번 경기에 뛸 선수 ${R.MAX}명과 리베로 ${R.LIBEROS}명을 고르세요`);
    ui.coach();
    ui.servePick();
    ui.lineup();
    return;
  }
  markLiberos('our'); markLiberos('opp');
  const lu = defaultLineup('our', prev && prev.our);
  const rot = match.rot.our;
  game.draft = { pos: rot.map((slot) => lu[slot]), libero: keepLibero(),
    system: match.system.our };
  game.phase = 'lineup';
  game.phaseStart = now();
  ui.score();
  ui.button(`${match.setNo}세트 시작 (선발 확정)`, false);
  ui.hint(`${match.setNo}세트 선발 6명과 리베로를 고르세요 (자리 번호: 앞줄 4·3·2, 뒷줄 5·6·1, 1번이 서버)`);
  ui.coach();
  ui.servePick();
  ui.lineup();
}
// 지난 세트의 리베로를 이어서 (1세트이거나 이번 경기 리베로가 아니면 기본 리베로)
function keepLibero() {
  const i = match.setNo > 1 && match.libero ? match.libero.our.idx : null;
  return i != null && isLibero(game.roster.our[i]) && inEntry('our', i) ? i : defaultLiberoOf('our');
}
// 선발 고르기에 문제가 있으면 이유, 없으면 ''
function lineupProblem(d = game.draft) {
  const r = game.roster.our;
  if (!d) return '선발을 고르는 중이 아니에요';
  if (d.pos.some((i) => i == null || !r[i])) return '6자리를 모두 채워 주세요';
  if (new Set(d.pos).size !== 6) return '같은 선수를 두 자리에 넣었어요';
  if (d.pos.some((i) => !inEntry('our', i))) return '엔트리에 없는 선수가 있어요';
  if (d.pos.some((i) => isLibero(r[i]))) return '리베로는 선발 6명에 못 들어가요';
  if (d.libero != null && d.pos.includes(d.libero)) return '리베로로 고른 선수가 선발에도 있어요';
  // 시스템(5-1·6-2·4-2)에 맞게 세터가 서 있는지 (d.pos 는 1~6번 자리 순서)
  return systemProblem(d.system, d.pos.map((i) => r[i]), [0, 1, 2, 3, 4, 5]);
}
function setDraftSystem(sys) {
  if (game.phase !== 'lineup' || !game.draft || !SYSTEMS[sys]) return;
  game.draft.system = sys;
  ui.lineup();
}
function setDraft(posNo, ri) {
  if (game.phase !== 'lineup' || !game.draft) return;
  const d = game.draft;
  const other = d.pos.indexOf(ri);
  if (other >= 0) d.pos[other] = d.pos[posNo - 1]; // 이미 다른 자리에 있던 선수면 자리 맞바꾸기
  d.pos[posNo - 1] = ri;
  ui.lineup();
}
function setDraftLibero(ri) {
  if (game.phase !== 'lineup' || !game.draft) return;
  game.draft.libero = ri;
  ui.lineup();
}
function draftDefault() {
  if (game.phase !== 'lineup' || !game.draft) return;
  const lu = defaultLineup('our');
  game.draft = { pos: match.rot.our.map((slot) => lu[slot]), libero: defaultLiberoOf('our'), system: game.draft.system };
  ui.lineup();
}
function confirmLineup() {
  if (game.phase !== 'lineup') return;
  if (game.entryDraft) { confirmEntry(); return; }
  const err = lineupProblem();
  if (err) { ui.hint('⚠ ' + err); return; }
  const our = [];
  match.rot.our.forEach((slot, k) => { our[slot] = game.draft.pos[k]; });
  const prevOpp = match.prevStarters && match.prevStarters.opp;
  startSquad({ our, opp: defaultLineup('opp', prevOpp) }, { our: game.draft.libero, opp: defaultLiberoOf('opp') });
  match.system.our = game.draft.system;
  match.sysWindow = -1;
  match.defWindow = -1;
  placeOpp(); // 시스템에 맞는 리시브 대형으로
  match.lineupDone = true;
  game.draft = null;
  game.serverIdx = match.rot.our[0]; // 선수가 바뀌었을 수 있어서 서버 정보를 새로
  game.serveId = null;
  game.mem = {}; game.panic = {};
  refreshProfile();
  ui.tree();
  saveMatch();
  ui.lineup();
  nextServe();
}

// ---------- 경기 중: 교체 · 리베로 · 작전타임 (우리 팀) ----------
//  공이 죽어 있을 때만 (우리 서브 전, 상대 서브를 받기 전 "서브 받기"를 기다리는 동안, 결과 화면)
const canSquadAct = () => (['aim', 'result'].includes(game.phase) || (game.phase === 'oppServe' && game.oppWait)) && !match.over && match.lineupDone;
function afterSquad(err) {
  if (err) { ui.hint('⚠ ' + err); ui.squad(); return err; }
  if (!liberoMustLeave('our')) game.blocked = false;
  placeOpp();
  const sv = match.rot.our[0];
  game.serverIdx = sv;
  game.serveId = null;
  refreshProfile();
  ui.tree();
  ui.serverSelect();
  saveMatch();
  savePlayers();
  ui.squad();
  const last = match.news[match.news.length - 1];
  if (last) ui.hint(last.text);
  if (game.phase === 'oppServe') { // 상대 서브를 받기 전: 바뀐 선수로 지시 창을 다시 그리고, 저절로 넘어가는 시간도 새로 세요
    game.phaseStart = now();
    ui.coach();
  }
  // 리베로를 빼서 막혀 있던 다음 랠리로 갈 수 있게
  if (game.phase === 'result' && !liberoMustLeave('our')) ui.button(nextLabel(), false);
  return '';
}
function doSub(slot, ri) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 교체할 수 있어요';
  const err = substitute('our', slot, ri);
  if (!err) match.sysWindow = match.flow.length; // 교체를 했으니 이번 쉬는 시간에는 시스템도 바꿀 수 있어요
  return afterSquad(err);
}
function doLiberoIn(slot) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  return afterSquad(liberoIn('our', slot));
}
function doLiberoOut() {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  return afterSquad(liberoOut('our'));
}
function doLiberoSwitch(ri) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  return afterSquad(liberoSwitch('our', ri));
}
function doTimeout() {
  if (!canSquadAct()) return '공이 죽어 있을 때만 작전타임을 부를 수 있어요';
  const err = callTimeout('our');
  const out = afterSquad(err);
  if (!err) {
    ui.coach(); // 지시 창에 수비 대형 줄이 나오게
    ui.hint(`${match.news[match.news.length - 1].text} · ${game.phase === 'result' ? '다음 서브 전에' : '지금'} 교체와 공격 시스템, 수비 대형, 블록 지시를 바꿀 수 있어요`);
  }
  return out;
}
// ---------- 공격 시스템 (5-1 · 6-2 · 4-2, js/core/formation.js) ----------
//  세트 시작 전 선발 화면, 또는 작전타임·교체를 한 그 쉬는 시간(다음 랠리 점수가 나기 전)에만 바꿀 수 있어요
const sysWindowOpen = () => canSquadAct() && match.sysWindow === match.flow.length;
// 시스템을 바꿀 수 없으면 이유, 바꿀 수 있으면 ''
function systemChangeProblem(sys) {
  if (!canSquadAct()) return '공이 죽어 있을 때만 바꿀 수 있어요';
  if (!sysWindowOpen()) return '시스템은 작전타임(테크니컬 포함)이나 선수 교체를 한 쉬는 시간에만 바꿀 수 있어요';
  return systemProblem(sys, game.our, match.rot.our);
}
function changeSystem(sys) {
  if (!SYSTEMS[sys] || sys === match.system.our) return '';
  const err = systemChangeProblem(sys);
  if (err) { ui.hint('⚠ ' + err); ui.squad(); return err; }
  match.system.our = sys;
  news('our', `📋 공격 시스템을 ${sys}(으)로 바꿨어요`);
  return afterSquad('');
}
// 우리 공격 지시 (감독, 12/27 사용자 결정): 1순위·2순위 공격 유형. 효과는 js/core/attacks.js PLAY_RULES.byPlan
//  서브 전마다 바꿀 수 있고 안 바꾸면 계속 써요. 고를 수 있는 공격과 바꿀 수 있는 횟수는 감독의 코칭 레벨에 따라 달라요 (js/core/manager.js). rank = 'first' | 'second', id = PLAYS 의 id 또는 null(자율)
function setAtkPick(rank, id) {
  const o = match.atkPlan;
  if (!guessOpen() || !['first', 'second'].includes(rank) || (id && !slotPlays().includes(id))) return;
  tryAct('atk', () => {
    o[rank] = id;
    if (!o.first) { o.first = o.second; o.second = null; } // 1순위가 비면 2순위가 올라와요
    if (o.second === o.first) o.second = null; // 같은 공격을 두 번 고르면 1순위만
  });
}
// 득점 못 하고 랠리가 이어지면: 'keep' 계속 유지 / 'free' 이번 랠리 끝까지 선수 자율 (12/27 사용자 결정)
function setAtkOnFail(v) {
  if (!guessOpen() || !['keep', 'free'].includes(v)) return;
  tryAct('atk', () => { match.atkPlan.onFail = v; });
}
// 상대 공격 예측 (12/27 사용자 요청): 서브 전에 상대가 할 공격 유형 하나를 골라 두면, 이번 랠리의 모든 상대 공격에 써요 (효과는 js/core/rally.js GUESS)
//  id = js/core/attacks.js PLAYS 의 id, null = 예측 안 함. 랠리마다 새로 골라요
const guessNow = () => (match.guess && match.guess.at === match.flow.length ? match.guess.play : null);
const guessOpen = () => !game.autoPlay && (game.phase === 'aim' || (game.phase === 'oppServe' && game.oppWait));
function setGuess(id) {
  if (!guessOpen() || (id && !PLAYS[id])) return;
  tryAct('guess', () => { match.guess = id ? { play: id, at: match.flow.length } : null; });
}
// ---------- 상대가 우리 공격을 읽기 (12/27 사용자 결정) ----------
//  상대는 우리 최근 공격 LAST 개를 기억하고, 감독 지시로 같은 공격이 몰리면 그 공격을 노려요.
//  노린 랠리의 효과는 우리 감독의 "상대 공격 예측"과 똑같아요 (js/core/rally.js GUESS): 맞으면 블록·수비가 먼저, 틀리면 늦게.
//  선수 자율로 한 공격은 세터가 알아서 섞은 것이라 안 읽혀요 (CPU 팀끼리 하는 리그 경기도 그대로)
//  감독 능력치가 켜져 있으면 노릴 확률은 상대 감독의 관찰력으로 정해요 (js/core/manager.js foeBlock). FROM 과 LAST 는 같이 써요
//  숫자는 임시값이에요
const ATK_READ = {
  LAST: 10,            // 상대가 기억하는 공격 수
  FROM: 4,             // 그중 같은 공격이 이만큼이면 눈치채기 시작
  PER: 0.17, MAX: 0.7, // 노릴 확률: FROM 이면 17%, 하나 늘 때마다 +17%, 최대 70%
  HOT: 6,              // 화면에 "노리고 있어요"로 바뀌는 수
};
// 랠리가 끝나면: 이번 랠리의 우리 공격을 기억에 더해요
function atkSeen(shot) {
  const mine = ((shot.tl && shot.tl.plays) || []).filter((p) => p.team === 'our');
  match.atkLog = [...match.atkLog, ...mine.map((p) => (p.by ? playLike(p.id) : ''))].slice(-ATK_READ.LAST);
}
// 상대가 눈치챈 공격 { play, n 최근에 한 수 } 또는 null. 이번 로테이션에서 못 하는 공격은 안 노려요
function atkHot() {
  let best = null;
  for (const id of new Set(match.atkLog)) {
    const n = id ? match.atkLog.filter((x) => x === id).length : 0;
    if (n >= ATK_READ.FROM && (!best || n > best.n) && !likeChoices('our').find((c) => c.id === playLike(id)).why) best = { play: id, n };
  }
  return best;
}
// 이번 랠리에 상대가 노리는 공격 (공격 유형 id 또는 null)
function oppGuess(rand = Math.random) {
  const h = atkHot();
  return h && rand() < Math.min(ATK_READ.MAX, (h.n - ATK_READ.FROM + 1) * ATK_READ.PER) ? h.play : null;
}
// 우리 수비 대형 (js/core/formation.js DEF_SYSTEMS). 12/27 사용자 결정: 세트 시작 전 선발 화면, 또는 작전타임을 한 그 쉬는 시간
//  (우리·상대·테크니컬 모두, 다음 랠리가 시작되기 전)에만 바꿀 수 있어요. 선수 교체만으로는 안 돼요
const defWindowOpen = () => game.phase === 'lineup' ||
  canSquadAct() && match.defWindow === match.flow.length;
function setDefSys(id) {
  if (!DEF_SYSTEMS[id]) return;
  if (!defWindowOpen()) { ui.hint('⚠ 수비 대형은 세트 시작 전이나 작전타임에만 바꿀 수 있어요'); return; }
  match.defSys.our = id;
  saveMatch();
  ui.coach();
  ui.lineup();
  ui.squad();
}
// 블록 지시와 공격 코스 지시 (12/31·1/1 사용자 결정): 세트 시작 전, 작전타임에만. 안 정하면 선수 자율 (js/core/blocking.js, js/core/hitting.js)
//  k = 'shape' 진형 · 'third' 3인 블록 · 'pair' 두 블로커의 간격 · 'type' 우리 블로커마다 · 'course' 상대 공격수마다 사이드 공격에서 막을 코스 · 'mid' 정면 공격에서 막을 쪽 · 'atk' 우리 공격수마다 노릴 코스 · 'rest' 미끼로 안 뛰고 체력 아끼기
//  who = 선수 등번호 (앞의 셋은 없음), v = 고른 값 (null = 자율). 상대 공격수마다 정한 코스는 우리 블로커가 바뀌어도 그대로예요
const THIRD_BLOCK = { never: '안 뜀', high: '높은 공만', always: '갈 수 있으면' };
function setTactic(k, who, v) {
  if (!defWindowOpen()) { ui.hint('⚠ 블록과 코스 지시는 세트 시작 전이나 작전타임에만 바꿀 수 있어요'); return; }
  const P = match.blkPlan;
  if (k === 'shape' && BLOCK_SHAPES[v]) { P.shape = v; if (game.phase !== 'lineup') placeOpp(); }
  else if (k === 'third' && THIRD_BLOCK[v]) P.third = v;
  else if (k === 'pair' && BLOCK_PAIRS[v]) P.pair = v;
  else if (k === 'course' && BLOCK_COURSES.includes(v)) {
    if (P.course[who] === v) delete P.course[who]; else P.course[who] = v; // 켜진 버튼을 다시 누르면 자율
  } else if (k === 'mid' && BLOCK_MID_NAME[v]) {
    if (P.mid[who] === v) delete P.mid[who]; else P.mid[who] = v;
  } else if (k === 'type' || k === 'atk') {
    const o = k === 'type' ? P.type : match.atkCourse;
    if (v && (k === 'type' ? BLOCK_TYPES : ATK_COURSE)[v]) o[who] = v; else delete o[who];
  } else if (k === 'rest') {
    if (v) match.atkRest[who] = 1; else delete match.atkRest[who];
  } else return;
  saveMatch();
  ui.coach();
  ui.lineup();
  ui.squad();
}
const ATK_COURSE = { cross: '크로스 위주', straight: '스트레이트 위주' };
// 화면용: 지금 로테이션에서 그 팀이 할 수 있는 공격 유형 (why = 못 하는 이유, i = 때리는 선수 slot 또는 null)
//  우리 팀은 공격 지시, 상대 팀은 공격 예측에 써요
function playChoices(team) {
  const f = game.form && game.form[team];
  const ctx = { players: game[team], roles: f ? f.roles : null, front: frontRow(match.rot[team]), tosser: f ? f.runner : null };
  return PLAY_ORDER.map((id) => ({ id, name: PLAYS[id].name, i: PLAY_RULES.attacker(id, ctx), why: PLAY_RULES.rotationProblem(id, ctx) }));
}
const atkOrderChoices = () => playChoices('our');
// 공격 예측용: 비슷한 공격은 대표 하나로 묶어요 (js/core/attacks.js playLike). 그중 하나라도 할 수 있으면 고를 수 있어요
const likeChoices = (team) => {
  const all = playChoices(team);
  return Object.keys(LIKE_NAME).map((id) => { const same = all.filter((c) => playLike(c.id) === id); return { ...(same.find((c) => !c.why) || same[0]), id, name: LIKE_NAME[id] }; });
};
function setSquadOpt(k, on) {
  game.squadOpt[k] = on;
  save('vb_squadopt_v1', game.squadOpt);
  ui.squad();
}
