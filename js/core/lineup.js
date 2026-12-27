// =====================================================================
//  선수단 명령 파일 (계산만): 버튼이 부르는 선발 · 교체 · 리베로 · 작전타임 · 공격 시스템 · 수비 대형
//  - 규칙(교체 횟수, 체력, CPU 교체)은 js/core/squad.js, 시스템·대형 표는 js/core/formation.js 에 있어요.
//  - 게임 진행(js/core/game.js)의 상태를 바꾸고 화면에 알려요.
// =====================================================================

// ---------- 세트 전: 선발 고르기 ----------
//  1~6번 자리에 들어갈 선수와 리베로를 골라요. 처음엔 지난 세트 선발 (첫 세트는 기본 선발)
function startLineup() {
  const prev = match.prevStarters;
  const lu = defaultLineup('our', prev && prev.our);
  const rot = match.rot.our;
  game.draft = { pos: rot.map((slot) => lu[slot]), libero: match.libero && match.libero.our.idx != null ? match.libero.our.idx : defaultLiberoOf('our'),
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
// 선발 고르기에 문제가 있으면 이유, 없으면 ''
function lineupProblem(d = game.draft) {
  const r = game.roster.our;
  if (!d) return '선발을 고르는 중이 아니에요';
  if (d.pos.some((i) => i == null || !r[i])) return '6자리를 모두 채워 주세요';
  if (new Set(d.pos).size !== 6) return '같은 선수를 두 자리에 넣었어요';
  if (d.pos.some((i) => isLibero(r[i]))) return '리베로는 선발 6명에 못 들어가요';
  if (d.libero != null && d.pos.includes(d.libero)) return '리베로로 고른 선수가 선발에도 있어요';
  // 시스템(5-1·6-2·4-2)에 맞게 세터가 서 있는지 (d.pos 는 1~6번 자리 순서)
  return systemProblem(d.system, d.pos.map((i) => r[i]), [0, 1, 2, 3, 4, 5]);
}
function setDraftSystem(sys) {
  if (game.phase !== 'lineup' || !SYSTEMS[sys]) return;
  game.draft.system = sys;
  ui.lineup();
}
function setDraft(posNo, ri) {
  if (game.phase !== 'lineup') return;
  const d = game.draft;
  const other = d.pos.indexOf(ri);
  if (other >= 0) d.pos[other] = d.pos[posNo - 1]; // 이미 다른 자리에 있던 선수면 자리 맞바꾸기
  d.pos[posNo - 1] = ri;
  ui.lineup();
}
function setDraftLibero(ri) {
  if (game.phase !== 'lineup') return;
  game.draft.libero = ri;
  ui.lineup();
}
function draftDefault() {
  if (game.phase !== 'lineup') return;
  const lu = defaultLineup('our');
  game.draft = { pos: match.rot.our.map((slot) => lu[slot]), libero: defaultLiberoOf('our'), system: game.draft.system };
  ui.lineup();
}
function confirmLineup() {
  if (game.phase !== 'lineup') return;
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
//  공이 죽어 있을 때만 (우리 서브 전, 결과 화면)
const canSquadAct = () => ['aim', 'result'].includes(game.phase) && !match.over && match.lineupDone;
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
function doTimeout() {
  if (!canSquadAct()) return '공이 죽어 있을 때만 작전타임을 부를 수 있어요';
  const err = callTimeout('our');
  if (!err) match.sysWindow = match.flow.length; // 작전타임 동안 시스템도 바꿀 수 있어요 (수비 대형은 callTimeout 이 열어요)
  const out = afterSquad(err);
  if (!err) {
    ui.coach(); // 지시 창에 수비 대형 줄이 나오게
    ui.hint(`${match.news[match.news.length - 1].text} · ${game.phase === 'aim' ? '지금' : '다음 서브 전에'} 수비 대형을 바꿀 수 있어요`);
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
// 우리 공격 지시 (감독, 12/27 사용자 결정): 1순위·2순위를 공격 유형이나 선수로 골라요. 효과는 js/core/attacks.js PLAY_RULES.byPlan
//  서브 전마다 바꿀 수 있고 안 바꾸면 계속 써요. 선수는 자리가 아니라 명단 번호로 기억해서 로테이션이 돌아도 그 선수예요
//  rank = 'first' | 'second', sel = { play } 또는 { slot 코트 자리 } 또는 null(자율)
function setAtkPick(rank, sel) {
  const o = match.atkPlan;
  if (!guessOpen() || !['first', 'second'].includes(rank) || (sel && sel.play && !PLAYS[sel.play])) return;
  o[rank] = !sel ? null : sel.play ? { play: sel.play } : { ri: match.lineup.our[sel.slot] };
  if (!o.first) { o.first = o.second; o.second = null; } // 1순위가 비면 2순위가 올라와요
  saveMatch();
  ui.coach();
}
// 득점 못 하고 랠리가 이어지면: 'keep' 계속 유지 / 'switch' 순위 바꾸기
function setAtkOnFail(v) {
  if (!guessOpen() || !['keep', 'switch'].includes(v)) return;
  match.atkPlan.onFail = v;
  saveMatch();
  ui.coach();
}
// 랠리 계산에 넘기는 모양: 선수를 지금 코트 slot 으로 (교체로 나가 있으면 -1 = 못 함). 지시가 없으면 null
function atkPlanNow() {
  const o = match.atkPlan;
  if (!o || !o.first) return null;
  const at = (s) => (s && s.ri != null ? { i: match.lineup.our.indexOf(s.ri) } : s);
  return { first: at(o.first), second: at(o.second), onFail: o.onFail };
}
// 상대 공격 예측 (12/27 사용자 요청): 서브 전에 상대가 할 공격 유형 하나를 골라 두면, 이번 랠리의 모든 상대 공격에 써요 (효과는 js/core/rally.js GUESS)
//  id = js/core/attacks.js PLAYS 의 id, null = 예측 안 함. 랠리마다 새로 골라요
const guessNow = () => (match.guess && match.guess.at === match.flow.length ? match.guess.play : null);
const guessOpen = () => !game.autoPlay && (game.phase === 'aim' || (game.phase === 'oppServe' && game.oppWait));
function setGuess(id) {
  if (!guessOpen() || (id && !PLAYS[id])) return;
  match.guess = id ? { play: id, at: match.flow.length } : null;
  saveMatch();
  ui.coach();
}
// 우리 수비 대형 (js/core/formation.js DEF_SYSTEMS). 12/27 사용자 결정: 세트 시작 전 선발 화면, 또는 작전타임을 한 그 쉬는 시간
//  (우리·상대·테크니컬 모두, 다음 랠리가 시작되기 전)에만 바꿀 수 있어요. 선수 교체만으로는 안 돼요
const defWindowOpen = () => game.phase === 'lineup' ||
  (canSquadAct() || (game.phase === 'oppServe' && game.oppWait)) && match.defWindow === match.flow.length;
function setDefSys(id) {
  if (!DEF_SYSTEMS[id]) return;
  if (!defWindowOpen()) { ui.hint('⚠ 수비 대형은 세트 시작 전이나 작전타임에만 바꿀 수 있어요'); return; }
  match.defSys.our = id;
  saveMatch();
  ui.coach();
  ui.lineup();
  ui.squad();
}
// 화면용: 지금 로테이션에서 그 팀이 할 수 있는 공격 유형 (why = 못 하는 이유, i = 때리는 선수 slot 또는 null)
//  우리 팀은 공격 지시, 상대 팀은 공격 예측에 써요
function playChoices(team) {
  const f = game.form && game.form[team];
  const ctx = { players: game[team], roles: f ? f.roles : null, front: frontRow(match.rot[team]), tosser: f ? f.runner : null };
  return PLAY_ORDER.map((id) => ({ id, name: PLAYS[id].name, i: PLAY_RULES.attacker(id, ctx), why: PLAY_RULES.rotationProblem(id, ctx) }));
}
const atkOrderChoices = () => playChoices('our');
function setSquadOpt(k, on) {
  game.squadOpt[k] = on;
  save('vb_squadopt_v1', game.squadOpt);
  ui.squad();
}
