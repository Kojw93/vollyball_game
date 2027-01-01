// =====================================================================
//  랠리 리플레이 파일 (계산만, 화면은 몰라요)
//  - 영상을 찍는 게 아니라, 랠리를 만든 데이터(선수·공이 언제 어디에 있는지)를 그대로 기억했다가 다시 재생해요.
//    그래서 시점을 바꾸거나, 느리게 보거나, 아무 순간에나 멈춰서 볼 수 있어요.
//  - 가장 최근에 끝난 랠리 하나만 기억해요 (replay.last). 저장 슬롯에는 안 들어가요.
//  - 다시 보는 동안 진짜 경기는 멈춰 있어요. 게임 상태(game · match)와 시계를 잠깐 그 랠리 때 것으로 바꿔 놓고,
//    닫으면 원래대로 돌려놔요. 화면 쪽은 평소처럼 game 을 읽어서 그리면 돼요.
//  - 공유: replayPack 이 랠리를 글자 코드로 바꾸고, replayFromText 가 그 코드로 랠리를 되살려요.
//    화면(버튼, 공유 글)은 js/view/replay.js
// =====================================================================

const replay = {
  mark: null, // 지금 하는 랠리: 서브하는 순간의 상태 (아직 안 끝남)
  last: null, // 마지막으로 끝난 랠리
  off: false, // 다시 볼 일이 없는 곳(리그 경기 계산기)에서는 켜서, 랠리마다 베껴 두는 시간을 아껴요
  on: null,   // 다시 보는 중이면 { rec, segs, end, cast, said, t, live }
};

// 서브하는 순간에 적어 두는 것 (랠리가 끝나면 점수·로테이션·체력이 바뀌어서 그 전에 베껴 둬요)
const REPLAY_FIELDS = ['teams', 'our', 'opp', 'serverIdx', 'ourDef', 'ourStand', 'ourRecv', 'oppDef', 'oppStand', 'form',
  'target', 'radius', 'pres', 'panic'];
// 다시 보는 동안 비워 두는 것 (자동 진행, 상대 서브 준비, 코트 체인지, 선발 고르기 ...)
const REPLAY_EMPTY = { autoPlay: null, pending: null, announce: null, oppWait: false, swap: null, draft: null };

// 서브가 맞은 순간 (js/core/game.js hit, js/core/match.js runOppServe)
function replayMark() {
  if (replay.off) return;
  const g = {};
  for (const k of REPLAY_FIELDS) g[k] = game[k];
  replay.mark = clone({ game: g, match: { ...match, box: null, news: [] } });
}
// 랠리가 끝난 순간, 점수를 올리기 전 (js/core/game.js finish)
function replayKeep() {
  if (!replay.mark) return;
  replay.last = { ...replay.mark, shot: game.shot, lines: castLines.slice() };
  replay.mark = null;
}

// 랠리를 단계로 나누기: [{ phase, t0 시작 시각 }] 과 전체 길이(초). 시각 0 = 서브가 맞은 순간
function replaySegs(s) {
  if (s.oppServe) return { segs: [{ phase: 'rally', t0: 0 }], end: s.tl.end }; // 상대 서브는 서브부터 타임라인에 들어 있어요
  const f = s.flight * s.flightEnd;
  return { segs: [{ phase: 'flight', t0: 0 }, { phase: s.tl ? 'rally' : 'receive', t0: f }], end: f + (s.tl ? s.tl.end : s.passT) };
}
// 중계 멘트마다 나온 시각: 우리 서브는 서브(0초) → 떨어진 순간 → 랠리 타임라인 순서예요
function replayCast(rec, segs) {
  const calls = rec.shot.tl ? rec.shot.tl.calls.length : 0;
  const before = Math.max(0, rec.lines.length - calls), t1 = segs[segs.length - 1].t0;
  return rec.lines.map((line, k) => ({ line, t: k >= before ? t1 + line.t : k ? t1 : 0 }));
}

const canReplay = () => !!replay.last && !replay.on && !(game.autoPlay && game.autoPlay.fast);

// 다시 보기 시작
function replayOpen(rec = replay.last) {
  if (!rec || replay.on || (game.autoPlay && game.autoPlay.fast)) return false;
  now(); // 지금까지 흐른 시간은 진짜 경기 쪽에
  const live = { game: {}, match: { ...match }, clock: { t: clock.t, skip: clock.skip, paused: false }, speed: clock.speed };
  for (const k of [...REPLAY_FIELDS, ...Object.keys(REPLAY_EMPTY), 'shot', 'phase', 'phaseStart']) live.game[k] = game[k];
  const { segs, end } = replaySegs(rec.shot);
  replay.on = { rec, segs, end, cast: replayCast(rec, segs), said: -1, t: 0, live };
  Object.assign(game, rec.game, REPLAY_EMPTY, { shot: { ...rec.shot, hitAt: 0 } });
  // 리그·시나리오 경기가 끝났는지는 지금 것 그대로 (안 그러면 코트 대신 "다음 경기" 안내가 떠요)
  //  알림(news)도 그대로: 바뀌면 주심이 지난 교체·작전타임 신호를 다시 해요 (js/view/people.js refBreakSignal)
  replaySwapMatch({ ...rec.match, leagueDone: match.leagueDone, scenarioDone: match.scenarioDone, news: match.news });
  applyTeamNames(game.teams);
  overlapCache = null;
  Object.assign(clock, { t: 0, skip: 0, paused: false, speed: Math.min(1, clock.speed) }); // 빠르게 보던 중이어도 보통 속도로 시작
  replayTick();
  ui.score();
  ui.speed();
  return true;
}
// 다시 보기 끝: 진짜 경기를 멈췄던 그 순간으로 (일시정지하고 열었어도 닫으면 이어져요. 안 그러면 경기가 멈춘 것처럼 보여요)
function replayClose() {
  const r = replay.on;
  if (!r) return;
  now();
  replay.on = null;
  Object.assign(game, r.live.game);
  replaySwapMatch(r.live.match);
  applyTeamNames(game.teams);
  overlapCache = null;
  Object.assign(clock, r.live.clock);
  if (clock.speed !== r.live.speed) setSpeed(r.live.speed); // 느리게 보려고 바꾼 속도는 되돌려요
  ui.score();
  ui.speed();
}
function replaySwapMatch(m) {
  for (const k of Object.keys(match)) delete match[k];
  Object.assign(match, m);
}

// t 초 순간으로 가기
function replaySeek(t) {
  if (!replay.on) return;
  now();
  clock.t = Math.max(0, Math.min(replay.on.end, t));
  replayTick();
}
const replayAtEnd = () => !!replay.on && replay.on.t >= replay.on.end;
// 매 프레임 (js/core/game.js update 대신): 지금 시각에 맞는 단계로
function replayTick() {
  const r = replay.on;
  let t = now();
  if (t >= r.end) { // 끝까지 봤으면 마지막 장면에서 멈춰요
    t = clock.t = r.end;
    if (!clock.paused) { clock.paused = true; ui.speed(); }
  }
  r.t = t;
  const seg = r.segs.filter((s) => s.t0 <= t).pop();
  game.phase = seg.phase;
  game.phaseStart = seg.t0;
  const n = r.cast.filter((c) => c.t <= t).length;
  if (n !== r.said) { r.said = n; ui.cast(r.cast.slice(0, n).map((c) => c.line)); }
}

// ---------- 글자 코드로 바꾸기 / 되살리기 ----------
//  코드 = 'VBR1z:' + 압축한 데이터 (압축을 못 하는 옛날 브라우저는 'VBR1:' + 그냥 데이터)
//  상대 서브의 공 길(path)은 함수라 글자로 못 바꿔서, 표시만 해 두고 되살릴 때 shot.serve 로 다시 만들어요
const REPLAY_CODE = /VBR1(z?):([A-Za-z0-9+/=]+)/;
const replayBytes = async (bytes, Via) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Via('deflate-raw'))).arrayBuffer());

async function replayPack(rec) {
  const text = JSON.stringify(rec, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : k === 'path' && typeof v === 'function' ? 1 : v));
  const raw = new TextEncoder().encode(text);
  const z = typeof CompressionStream !== 'undefined';
  const bytes = z ? await replayBytes(raw, CompressionStream) : raw;
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `VBR1${z ? 'z' : ''}:${btoa(s)}`;
}
// 공유 글(코드가 들어 있는 글 전체)에서 랠리 되살리기. replayOpen 에 넣으면 그대로 다시 볼 수 있어요
async function replayFromText(text) {
  const m = REPLAY_CODE.exec(text);
  if (!m) throw new Error('리플레이 코드가 없어요');
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  const rec = JSON.parse(new TextDecoder().decode(m[1] ? await replayBytes(bytes, DecompressionStream) : bytes));
  toNewScale([...(rec.game.our || []), ...(rec.game.opp || [])]); // 능력치가 1~10 이던 때 공유한 코드 (js/core/teams.js)
  fillPower([...(rec.game.our || []), ...(rec.game.opp || [])]);
  fillTosses([...(rec.game.our || []), ...(rec.game.opp || [])]);
  fillAttack([...(rec.game.our || []), ...(rec.game.opp || [])]);
  toServeLevels([...(rec.game.our || []), ...(rec.game.opp || [])]);
  const s = rec.shot;
  if (s.tl) for (const b of [...s.tl.balls, s.tl.lastBall]) if (b && b.path) b.path = (q) => flip('our', ballPath(s.serve, q));
  return rec;
}
