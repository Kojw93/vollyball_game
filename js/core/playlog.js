// =====================================================================
//  플레이 기록 파일 (계산·저장만, 화면은 js/view/playlog.js)
//  - 직접 한 경기를 랠리마다 짧게 적어 둬요: 그때의 지시·선수 자리, 누가 어디로 때렸고 누가 어떻게 받았는지.
//    나중에 파일로 내보내서 Claude 가 검토하고 밸런스를 맞출 때 써요 (12/29 사용자 요청). 읽는 도구: tools/review-playlog.js
//  - 큰 저장소(js/core/bigstore.js)에 넣어요. 세이브 슬롯을 지워도 기록은 남아요 (bigClean 이 'play/' 는 안 치워요).
//      play/m/경기번호/0000   경기 정보: 두 팀, 선수 능력치, 엔트리와 리베로, 어떤 경기인지
//      play/m/경기번호/0001…  랠리 하나씩 (또는 세트 다시 시작·항의 같은 일)
//      play/k/시각            이적시장 소식과 우리가 부른 금액
//  - 다른 팀끼리 하는 경기(리그 계산기)는 안 적어요. 그쪽에서는 이 파일을 안 불러와요.
//  - 줄임말 (파일에 그대로 들어가요). 팀은 'our' | 'opp', 선수 p 는 경기 정보의 명단 순서 번호
//    좌표는 [x, y] m, 공을 다루는 팀 기준 (자기 코트 y 0~9, 네트 9, 상대 코트 9~18. x 는 작을수록 그 팀의 오른쪽). 서브는 받는 팀 기준
//      랠리: set 세트, sc 랠리 전 점수, sv 서브 팀, lu 1~6번 자리 선수, st 그 선수들 체력, au 0 직접·1 자동 관전·2 결과만 보기,
//            od 우리 지시, srv 서브, ev 일어난 일(순서대로), win 득점 팀, why 이유, call 아슬아슬한 판정, news 랠리 전의 교체·작전타임, over·mo 세트·경기 승자, end 세트 점수
//      경기 정보의 en: 그 팀 엔트리 { list 엔트리 선수, lib 그중 리베로 } (명단 순서 번호. 엔트리가 없던 때 시작한 경기에는 없음)
//      다른 줄: again 그 세트를 0:0 부터 다시, protest 항의 결과
//      od: sys 공격 시스템, def 수비 대형, a1·a2 공격 지시 1·2순위, fail 득점 못 하면, g 상대 공격 예측, sv 서브 지시(spot 지정·auto 자율·hand 선수 모드), lib·all 자동 교대·자동 교체
//      ev: rec 리시브·dig 디그 (g 등급, z 방법, at 받은 곳, kd 공 종류, mc 미스커뮤니케이션), set 토스 (how 누가 정했는지, er 오차, hi 2단 연결),
//          atk 공격 (nm 유형, sh 코스, from·to 때린 곳과 간 곳, bn 블로커 수, pr 받는 팀의 예측, pk 예측 효과, res 결과, near 못 받은 선수), blkA·blk·blkEff 블록, free 넘기기, foul 반칙
// =====================================================================

const PLAYLOG_V = 1;
const PLAYLOG_BODY = ['height', 'wingspan', 'jump'];
let playLogFail = false; // 게임을 연 뒤로 저장에 실패한 적이 있는지 (공간 부족 등)
let playLogOpen = null;  // 이번에 게임을 연 뒤 경기 정보를 적은 경기 번호
const r1 = (v) => Math.round(v * 10) / 10;
const xy = (q) => (q ? [r1(q.x), r1(q.y)] : undefined);

async function playLogPut(key, value) {
  if (!(await bigWrite([[key, clone(value)]]))) playLogFail = true;
}
let playLogSeq = 0;
// 이름 = 시각 + 순서 + 랜덤 (이름 순서가 곧 시간 순서). 뒤의 4글자를 빼면 시각이에요
const playLogNew = () => Date.now().toString(36) + (playLogSeq++ % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
// 지금 경기 기록에 하나 더하기. 경기 정보부터 적어요 (게임을 새로 열 때마다 한 번 더 적어서, 저장되기 전에 창이 닫혔어도 남게).
//  번호는 경기와 같이 저장돼서 새로 고침해도 이어져요
function playLogAdd(o) {
  if (savesOff) return;
  if (!match.logId) { match.logId = playLogNew(); match.logN = 0; }
  if (playLogOpen !== match.logId) { playLogOpen = match.logId; playLogPut(`play/m/${match.logId}/0000`, playLogHead()); }
  match.logN++;
  playLogPut(`play/m/${match.logId}/${String(match.logN).padStart(4, '0')}`, { at: Date.now(), ...o });
  saveMatch(); // 번호도 저장해야, 창을 닫았다 와도 마지막 줄을 덮어쓰지 않아요
}
// 방금 점수로 세트나 경기가 끝났으면 그 결과도
const playLogOver = () => (match.over ? { over: match.over, end: [match.score.our, match.score.opp], mo: match.matchOver || undefined } : {});
// 경기 정보
function playLogHead() {
  const p = typeof leaguePending === 'function' && inLeagueCtx() ? leaguePending() : null;
  const side = (t) => ({ id: game.teams[t], name: teamInfo(game.teams[t]).name, en: (match.entry && match.entry[t]) || undefined,
    players: game.roster[t].map((q) => [q.id || '', q.num, q.name, q.pos, ...PLAYLOG_BODY.map((k) => q[k]), ...ABILITY_KEYS.map((k) => q[k])]) });
  return { head: true, v: PLAYLOG_V, id: match.logId, at: parseInt(match.logId.slice(0, -4), 36), slot: activeSlot, type: slotType(activeSlot), format: matchFormat,
    league: p ? { year: seasonYear(season), day: p.day, name: dayName(season, p.day), home: season.days[p.day].games[p.gi].home } : null,
    stage: typeof scenarioPending === 'function' && slotType(activeSlot) === 'scenario' ? scenarioPending() : null,
    keys: ['id', 'num', 'name', 'pos', ...PLAYLOG_BODY, ...ABILITY_KEYS], our: side('our'), opp: side('opp') };
}

// 랠리가 끝나고 점수를 올리기 전 (js/core/game.js endPoint): 이 랠리를 짧게
function playLogRally(shot) {
  if (savesOff) return null;
  const at = (t, slot) => match.lineup[t][slot], two = (f) => ({ our: f('our'), opp: f('opp') });
  const m = match, ap = game.autoPlay, ev = [];
  const srv = shot.oppServe
    ? { id: shot.serveId, mode: shot.mode, tm: shot.timing, aim: xy(shot.info.target), to: xy(shot.serve.landing) }
    : { id: shot.serveId, mode: shot.mode, tm: shot.timing, aim: xy(game.target), to: xy(shot.landing) };
  srv.res = shot.outcome || (shot.oppServe ? undefined : shot.rec.grade === '=' ? 'ace' : 'in');
  if (!shot.oppServe && !shot.outcome) { // 우리 서브의 첫 리시브는 랠리 사건(tl.ev)에 없어요
    const { grade, receiverIndex, touched, plan } = shot.rec;
    ev.push({ k: 'rec', t: 'opp', p: at('opp', receiverIndex), g: grade, z: plan.zone, at: xy(shot.hitPoint || shot.landing), no: !touched || undefined, mc: plan.miscomm ? plan.miscomm.type : undefined });
  }
  for (const e of (shot.tl && shot.tl.ev) || []) {
    if (e.k === 'srv') { srv.res = e.res; continue; }
    const { k, team, i, set, near, noTouch, ...rest } = e; // set 은 바로 앞 토스를 가리켜서 빼요
    for (const c of ['at', 'from', 'to']) if (rest[c]) rest[c] = xy(rest[c]);
    for (const c of ['er', 'pk']) if (rest[c] != null) rest[c] = r1(rest[c]);
    ev.push({ k, t: team, p: at(team, i), ...rest, near: near != null ? at(otherTeam(team), near) : undefined, no: noTouch });
  }
  const call = closeCall(shot);
  return {
    set: m.setNo, sc: [m.score.our, m.score.opp], sv: m.serving, lu: two((t) => m.rot[t].map((s) => at(t, s))),
    st: two((t) => m.rot[t].map((s) => Math.round(game.roster[t][at(t, s)].stamina))), au: ap ? (ap.fast ? 2 : 1) : 0,
    od: { sys: m.system.our, def: m.defSys.our, a1: m.atkPlan.first, a2: m.atkPlan.second, fail: m.atkPlan.onFail, g: guessNow(), gc: guessCourseNow() || undefined, mg: mgr.free ? undefined : { ...mgr.lv, slots: slotPlays(), hint: mgrHints() }, bk: m.blkPlan, ac: m.atkCourse, rs: m.atkRest,
      sv: shot.oppServe ? undefined : isCoach() ? game.order.how : 'hand', lib: game.squadOpt.autoLibero, all: game.squadOpt.autoAll },
    srv, ev, win: rallyWinner(shot), why: shot.tl && shot.tl.win ? shot.tl.win.reason : undefined,
    call: call ? { call: call.call, wrong: call.wrong } : undefined,
    news: (m.news || []).filter((n) => !n.text.startsWith('🟨')).map((n) => [n.team, n.text]), // 리베로 교대는 lu 로 알 수 있어요
  };
}

// 이적시장 소식 (js/core/market.js addNews)과 우리가 부른 금액. 나중에 없는 선수가 돼도 알 수 있게 이름도 같이
function playLogMarket(type, o) {
  if (savesOff || !book) return;
  const my = book.market ? book.market.my : season && season.my;
  if (!my) return; // CPU끼리 리그
  const nm = {};
  for (const id of [o.id, o.pick, o.out, ...(o.give || []), ...(o.get || [])]) if (typeof id === 'string' && !isPick(id)) nm[id] = `${personOf(id).name} (${personOf(id).pos})`;
  playLogPut(`play/k/${playLogNew()}`, { at: Date.now(), lg: bigId(), year: book.year, my, type, ...o, nm });
}

// ---------- 내보내기 ----------
// 모아 둔 경기들 [{ head, rows }] (오래된 것부터). 경기 정보 다음에 그 경기의 줄들이 이어져요
async function playLogMatches() {
  const out = [];
  for (const r of await bigList('play/m/')) {
    if (r.head) out.push({ head: r, rows: [] });
    else if (out.length) out[out.length - 1].rows.push(r);
  }
  return out;
}
// 파일에 넣을 것 전부: 직접 한 경기들 + 이적시장 + 슬롯마다 리그·시나리오 진행
async function playLogData() {
  const slots = [];
  for (let n = 1; n <= SLOT_COUNT; n++) {
    const type = slotType(n);
    if (!type) continue;
    const id = slotLoad(n, 'vb_bigid_v1'), s = { n, type, format: slotLoad(n, 'vb_format_v1', 'real') };
    if (type === 'league' && id) {
      const b = slotLoad(n, 'vb_book_v1');
      Object.assign(s, { lg: id, season: (await bigGet(`${id}/a/season`)) || null, past: await bigList(`${id}/a/hist/`),
        book: b && { year: b.year, start: b.start, squads: b.squads, cash: b.cash, picks: b.picks } });
    }
    if (type === 'scenario') s.scenario = slotLoad(n, 'vb_scenario_v1');
    slots.push(s);
  }
  return { v: PLAYLOG_V, at: Date.now(), abilityKeys: ABILITY_KEYS, matches: await playLogMatches(), market: await bigList('play/k/'), slots };
}
// 경기 하나의 결과 { hist: 끝난 세트 점수, over: 경기를 이긴 팀 (도중이면 null) }. 세트를 다시 시작했으면 나중 것만
function playLogResult(x) {
  const hist = [];
  let over = null;
  for (const r of x.rows) {
    if (r.again) { hist.length = r.again - 1; continue; }
    if (r.over) hist[r.set - 1] = r.end;
    if (r.mo) over = r.mo;
  }
  return { hist: Array.from(hist, (h) => h || ['?', '?']), over };
}
const playLogTitle = ({ head: h }) => `${h.our.name} vs ${h.opp.name} · ${h.league ? `리그 ${h.league.name}` : h.type === 'scenario' ? '시나리오' : h.type === 'league' ? '리그' : '연습 경기'}`;
// 글자 코드 = 'VBP1z:' + 압축한 데이터 (js/core/replay.js replayPack 과 같은 방법)
async function playLogCode(data) {
  const raw = new TextEncoder().encode(JSON.stringify(data)), z = typeof CompressionStream !== 'undefined';
  const bytes = z ? await replayBytes(raw, CompressionStream) : raw;
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `VBP1${z ? 'z' : ''}:${btoa(s)}`;
}
