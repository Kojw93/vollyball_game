// =====================================================================
//  벤치 사람들 파일 (감독 · 코치 · 후보 선수) — 그림만, 게임 상태는 읽기만 해요
//  - 감독: 사이드라인 옆에 서서 경기를 봐요. 코치 세 명은 벤치 의자에 앉아 있어요.
//  - 후보 선수: 벤치 쪽 구석, 화면에 거의 안 보이는 곳에 서 있어요. 득점하면 환호하고, 교체 · 리베로 교대 때 뛰어나와서 들어가요. 나온 선수는 구석으로 돌아가요.
//  - 자리는 모두 경기장 좌표예요 (js/view/arena.js arenaP: 코트를 뒤집어도 화면에서 그대로). 왼쪽(y 9~18) 팀 자리를 적고, 반대 팀은 뒤집어 써요.
//  - 2D 시점은 js/view/draw.js 가, 입체 도트 시점은 js/view/hd2d.js 가 그려요. 탑뷰는 감독과 교체로 걷는 선수만 원으로 보여요 (draw.js drawTopStaff).
//  - 끄고 켜기: "코트에 보일 것"의 "감독 · 코치 · 후보 선수" (display.bench)
// =====================================================================

const BENCH = {
  // 시점마다 서는 자리 (m). coach 감독, seats 코치들이 앉는 의자(chair = 벤치 x, first = 첫 의자 y, 의자 간격 0.7m), subs = 후보 구역 [x, 엔드라인에서 몇 m 뒤], far = 반대 팀(화면 위쪽)은 멀어서 화면이 더 넓게 보이니까 그만큼 더 바깥으로
  //  후보 구역은 벤치 쪽 구석이고, 화면 끝에 걸쳐 거의 안 보여요 (12/24 사용자)
  SIDE: { coach: [-2.3, 13], chair: -3.9, subs: [[-0.7, 5], [-2, 4.8], [-3.3, 4.8], [-1.4, 6.1], [-2.7, 6.1], [-0.8, 7.2], [-2.1, 7.2]], far: 0 },
  // 비스듬히: 화면이 좁아서 조금 안쪽으로
  TALL: { coach: [-1.4, 13], chair: -2.7, subs: [[-2.3, 3.4], [-3.4, 3.1], [-3.4, 4.3], [-4.5, 3.4], [-4.5, 4.6], [-5.6, 3.4], [-5.6, 4.6]], far: -3.4 },
  // 탑뷰: 후보 구역은 화면 바로 바깥 구석이라 화면 크기에 따라 달라요 (topSubSpot)
  TOP: { coach: [-1.4, 12.6], chair: -2.7 },
  FIRST: 13.2, GAP: 0.7, SEATS: [1, 3, 5], // 몇 번째 의자에 앉는지 (0부터)
  SEAT_H: 0.33,   // 의자 앉는 높이 (m). 3등신 다리 길이에 맞춰 낮아요
  CHEER: 2.4, SAD: 1.4, // 득점 · 실점 뒤 후보 선수들이 기뻐하고 아쉬워하는 시간 (초)
  WALK: { SPEED: 3.6, MIN: 1.6, MAX: 3 },   // 교체 선수가 걷는 빠르기 (m/초)와 가장 짧게 · 길게 걸리는 시간 (초)
  RETURN: { SPEED: 3.6, MIN: 0.3, MAX: 1.8 },  // 랠리가 끝난 뒤 다음 서브 자리로 돌아가는 빠르기와 시간 (임시)
  LIBERO: { SPEED: 6.5, MIN: 0.8, MAX: 1.8 }, // 리베로 교대: 자주 있어서 더 빨리 뛰어요 (실제로도 뛰어서 바꿔요)
  HIP: 95,        // 그림에서 엉덩이 줄 (칸)
  // 뒷모습 그림: 칸 = [여자 몸, 남자 몸], 줄 = 주심 몸과 같은 6겹. 뒷머리는 HAIR 순서. 만드는 법: 프로젝트 파일 bench/coach.py
  BACK: ['img/bench/back.png', 'img/bench/back-hair.png'],
  HAIR: ['bun', 'ponytail', 'bob', 'short', 'pixie', 'buzz'],
  SUIT: { shirt: '#3a4260', sleeve: '#3a4260', pants: '#2c2c32', trim: '#e6e8f0' }, // 감독 옷: 짙은 남색 정장. 코치는 팀 색 윗옷
  // 감독들 (임시, 실제 감독이 아니에요): 팀 목록 순서대로 한 명씩. 원더독스는 맨 끝 사람, 시나리오 상대 팀들은 팀 id 로 정해져요
  COACHES: [
    { body: 'w', face: '55', hair: 'bob', skin: '#ffb292', hairColor: '#2c2c42', tall: 1.7 },
    { body: 'm', face: '45', hair: 'short', skin: '#ffb292', hairColor: '#2c2c42', tall: 1.8 },
    { body: 'm', face: '55', hair: 'pixie', skin: '#f5aa84', hairColor: '#5c5c6c', tall: 1.8 },
    { body: 'm', face: 'round', hair: 'short', skin: '#ffb292', hairColor: '#3e2c2a', tall: 1.76 },
    { body: 'm', face: '55', hair: 'buzz', skin: '#ffb292', hairColor: '#4a4a58', tall: 1.82 },
    { body: 'm', face: '65', hair: 'pixie', skin: '#ffb292', hairColor: '#96989f', tall: 1.76 },
    { body: 'w', face: '45', hair: 'bun', skin: '#ffb292', hairColor: '#2c2c42', tall: 1.72 },
    { body: 'w', face: '30', hair: 'ponytail', skin: '#ffb292', hairColor: '#2c2c42', tall: 1.82 },
  ],
  STAFF: [ // 코치들 (임시): 팀마다 순서대로 세 명
    { body: 'm', face: '30', hair: 'short', skin: '#ffb292', hairColor: '#2c2c42', tall: 1.8 },
    { body: 'w', face: '30', hair: 'ponytail', skin: '#ffbc9a', hairColor: '#3e2c2a', tall: 1.7 },
    { body: 'm', face: '45', hair: 'buzz', skin: '#f5aa84', hairColor: '#4a4a58', tall: 1.78 },
    { body: 'w', face: '45', hair: 'bob', skin: '#ffb292', hairColor: '#2c2c42', tall: 1.7 },
    { body: 'm', face: '30', hair: 'pixie', skin: '#ffb292', hairColor: '#3e2c2a', tall: 1.8 },
  ],
};
BENCH.BACK.forEach(artImage); // 미리 불러오기

const benchOn = () => display.bench && (display.arena || display.cam === 'top'); // 탑뷰는 경기장 그림이 없어도 보여요
const benchSpot = () => (display.cam === 'top' ? BENCH.TOP : CAMS[display.cam].side ? BENCH.SIDE : BENCH.TALL);
// 경기장 좌표 → 코트 좌표 (arenaP 의 반대)
function arenaToCourt(x, y) {
  if (topSide() || CAMS[display.cam].side) x = 9 - x;
  return flipped ? { x: 9 - x, y: 18 - y } : { x, y };
}

// ---------- 감독 · 코치 그림 ----------
const benchFrames = new Map();
// 뒷모습 한 장 (아직 불러오는 중이면 null)
function backFrame(who, wear) {
  const { W, H, BODY } = REFEREE, [body, hair] = BENCH.BACK.map(artImage);
  if (!body || !hair) return null;
  return dotCanvas(W, H, (g) => {
    [null, who.skin, wear.shirt, wear.sleeve, wear.pants, wear.trim].forEach((color, k) => g.drawImage(tintCell(body, W, H, BODY[who.body], k, color), 0, 0));
    g.drawImage(tintCell(hair, W, H, BENCH.HAIR.indexOf(who.hair), 0, who.hairColor), 0, 0);
  });
}
// 앉은 그림: 엉덩이까지만 남기고, 옆모습이면 무릎을 굽힌 다리를 그려요. 엉덩이 줄(HIP)이 의자 앉는 높이에 와요
function seatFrame(im, wear, side) {
  const { W, H } = REFEREE, { HIP } = BENCH;
  return dotCanvas(W, H, (g, r) => {
    g.drawImage(im, 0, 0, W, HIP, 0, 0, W, HIP);
    if (!side) { g.clearRect(0, 86, 43, HIP); g.clearRect(82, 86, W, HIP); r('#14121f', 43, HIP, 39, 1); return; } // 손은 무릎 위라 안 보여요
    const leg = (x, c) => { // 허벅지 → 정강이 → 신발
      r('#14121f', x, HIP - 5, 34, 13); r(c, x + 1, HIP - 4, 32, 11);
      r('#14121f', x + 21, HIP + 7, 13, 18); r(c, x + 22, HIP + 6, 11, 16);
      r('#14121f', x + 20, HIP + 21, 20, 5);
    };
    leg(56, shadeDot(wear.pants, 0.8)); leg(50, wear.pants);
  });
}
// 감독이나 코치 한 명의 그림. how = 'stand' 서기 | 'seat' 앉기. 옆에서 보는 시점(중계 · 입체 도트)은 등, 나머지는 코트(화면 오른쪽)를 보는 모습
function benchFrame(who, wear, how) {
  const back = !!CAMS[display.cam].side, key = [who.body, who.face, who.hair, who.hairColor, who.skin, ...Object.values(wear), how, back].join();
  let c = benchFrames.get(key);
  if (c) return c;
  c = back ? backFrame(who, wear) : refFrame('turn', who, wear);
  if (!c) return null;
  if (how === 'seat') c = seatFrame(c, wear, !back);
  if (benchFrames.size > 60) benchFrames.clear(); // 팀을 여러 번 바꿨을 때
  benchFrames.set(key, c);
  return c;
}
// 그 팀의 감독이 COACHES 의 몇 번째인지
function coachNo(id) {
  const last = BENCH.COACHES.length - 1, n = TEAM_DATA.findIndex((t) => t.id === id);
  if (baseTeam(id) === 'wd') return last;
  return (n < 0 ? [...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) : n) % last;
}
// 지금 있는 감독과 코치: [{ who, wear, how, x, y, h 발(앉으면 엉덩이) 높이 }]
function benchStaff() {
  if (!benchOn()) return [];
  const list = [], at = benchSpot(), color = crowdTeams();
  for (const left of [true, false]) {
    const team = left !== flipped ? 'our' : 'opp', y = (v) => (left ? v : 18 - v);
    const k = coachNo(game.teams[team]);
    list.push({ who: BENCH.COACHES[k], wear: BENCH.SUIT, how: 'stand', team, x: at.coach[0], y: y(at.coach[1]) });
    const wear = { shirt: color[team], sleeve: shadeDot(color[team], 0.88), pants: '#2c2c32', trim: '#e6e8f0' };
    BENCH.SEATS.forEach((s, i) => list.push({ who: BENCH.STAFF[(k * 3 + i) % BENCH.STAFF.length], wear, how: 'seat', x: at.chair, y: y(BENCH.FIRST + s * BENCH.GAP) }));
  }
  return list;
}
// 그림 크기와 자리: { canvas, k 한 칸이 몇 m, foot 바닥에 닿는 줄 }
function benchPick(o) {
  const canvas = benchFrame(o.who, o.wear, o.how);
  if (!canvas) return null;
  const k = o.who.tall / REFEREE.TALL;
  return { canvas, k, foot: o.how === 'seat' ? BENCH.HIP + BENCH.SEAT_H / k : REFEREE.FOOT };
}
// 발밑 그림자
function benchShade(c) {
  ctx.fillStyle = 'rgba(8,14,30,0.28)';
  ctx.beginPath(); ctx.ellipse(c.X, c.Y, c.k * 0.36, c.k * 0.14, 0, 0, Math.PI * 2); ctx.fill();
}
// 2D 시점 (js/view/draw.js)
function drawBenchStaff(o) {
  const pick = benchPick(o);
  if (!pick) return;
  const c = arenaP(o.x, o.y, 0), k = pick.k * vzAt(c), { W, H } = REFEREE;
  if (o.how === 'stand') benchShade(c);
  ctx.save();
  ctx.imageSmoothingEnabled = k < 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pick.canvas, c.X - (W / 2 - 2) * k, c.Y - pick.foot * k, W * k, H * k); // 몸 가운데는 62번째 칸
  ctx.restore();
}

// ---------- 후보 선수 ----------
// 자리마다 누가 서 있는지 (선수 번째). 교체가 있어도 다른 선수들은 제자리에 있게 기억해 둬요
const subSeats = { our: { id: '', list: [] }, opp: { id: '', list: [] } };
function subsOf(team) {
  const r = game.roster && game.roster[team], on = match.lineup && match.lineup[team];
  if (!r || !on) return [];
  const N = BENCH.SIDE.subs.length, seat = subSeats[team], id = game.teams[team] + r.length;
  if (seat.id !== id) { seat.id = id; seat.list = []; }
  const sq = match.subs && match.subs[team], first = [...((sq && sq.starters) || []), match.libero && match.libero[team].idx];
  // 방금 나온 선발 선수와 리베로 먼저, 그다음 명단 순서 (다친 선수와 엔트리에 없는 선수는 빼고)
  const come = [...new Set([...first, ...r.keys()])].filter((i) => r[i] && inEntry(team, i) && !on.includes(i) && !r[i].injured).slice(0, N);
  const list = Array.from({ length: N }, (_, n) => (come.includes(seat.list[n]) ? seat.list[n] : null));
  const rest = come.filter((i) => !list.includes(i));
  return (seat.list = list.map((i) => (i == null && rest.length ? rest.shift() : i)));
}
// 탑뷰: 벤치 쪽 구석, 엔드라인 뒤 화면 끝 바로 바깥 (가로 화면은 캔버스가 코트보다 넓어서 flat 만큼 더 멀리)
function topSubSpot(team, n) {
  const left = (team === 'our') !== flipped, x = -1 - (n % 3) * 0.5 - flat.oy / scale, off = flat.ox / scale + 0.6;
  if (portMode) { const far = 4.5, sx = -1 - (n % 3) * 0.5; return left ? arenaToCourt(sx, VIEW.y1 + far) : arenaToCourt(sx, VIEW.y0 - far); } // 세로 화면 밖
  return left ? arenaToCourt(x, VIEW.y1 + off) : arenaToCourt(x, VIEW.y0 - off);
}
// 후보 구역의 n번째 자리 (코트 좌표)
function subSpot(team, n) {
  if (display.cam === 'top') return topSubSpot(team, n);
  const [x, away] = benchSpot().subs[n], left = (team === 'our') !== flipped;
  return left ? arenaToCourt(x, 18 + away) : arenaToCourt(x + benchSpot().far, -away);
}
// 후보 선수들: 코트 선수와 같은 모양의 목록이라 같은 방법으로 그려요 (bench = 이름표가 없고 마우스로 고를 수 없음)
//  평소에는 가만히 서서 보다가, 득점하면 환호하고 실점하면 아쉬워해요
function benchPlayers() {
  if (!benchOn() || game.phase === 'swap') return [];
  const out = [], walks = subWalks(), over = rallyOver();
  for (const team of ['our', 'opp']) subsOf(team).forEach((ri, n) => {
    if (ri == null) return;
    const won = over && over.team === team, kind = !over || !over.team || over.s > (won ? BENCH.CHEER : BENCH.SAD) ? 'watch' : won ? 'cheer' : 'sad';
    const p = game.roster[team][ri], home = subSpot(team, n), kit = kitOf(team, p);
    const w = walks.find((o) => o.team === team && o.out === ri), e = { team, i: 'b' + n, p, bench: true, sideX: 1, kit };
    if (w) { // 방금 교체된 선수: 코트에서 구석으로 걸어 나가는 중
      const pos = walkPos(w.from, home, w.t0, w.end), v = velocityOf(team + ':b' + n, pos);
      const fr = spriteFrame(null, moveKind(v, home, pos), now(), 0, v.step);
      out.push({ ...e, pos, look: home, fr, lift: fr.hop });
    } else if (display.cam !== 'top') { // 탑뷰는 후보 구역이 화면 밖이에요
      const fr = spriteFrame({ kind }, null, now(), (n * 0.37) % 1);
      out.push({ ...e, pos: home, look: { x: 4.5, y: 9 }, fr, lift: fr.hop });
    }
  });
  return out;
}

// ---------- 교체: 들어올 선수는 구석에서 자기 자리로, 나갈 선수는 구석으로 걸어가요 ----------
//  그림만이에요. 교체는 이미 끝났고, 서브는 다 걸어온 뒤에 넣어요 (js/core/game.js update 의 ui.subWalking).
//  리베로 교대도 같은데, 자주 있어서 더 빨리 뛰어요 (libero)
let walkList = []; // { team, slot, out 나간 선수, ri 들어온 선수, pace 빠르기, from 나간 선수가 서 있던 곳, t0 ~ end 나가는 시간, leg 들어올 선수가 걷는 길 { a, to, t0, end } }
// 교체하기 바로 전에 불러요 (js/core/squad.js substitute, liberoIn, liberoOut)
function startSubWalk(team, slot, out, ri, libero = false) {
  walkList = walkList.filter((w) => w.team !== team || w.slot !== slot);
  if (!benchOn() || (game.autoPlay && game.autoPlay.fast)) return;
  const at = team === 'our' ? ourPos(slot) : receiverPos(slot), seat = Math.max(0, subsOf(team).indexOf(ri));
  if (!at || !Number.isFinite(at.x)) return;
  const from = { x: at.x, y: at.y }, home = subSpot(team, seat), pace = libero ? BENCH.LIBERO : BENCH.WALK, t0 = now(), end = t0 + walkTime(from, home, pace);
  walkList.push({ team, slot, out, ri, pace, from, t0, end, leg: { a: home, to: from, t0, end } });
  motion.delete(team + ':' + slot); motion.delete(team + ':b' + seat);
}
// 지금 걷고 있는 교체들. 랠리가 시작됐거나 자리가 또 바뀌었으면 그만 걸어요
function subWalks() {
  if (!walkList.length || replay.on) return [];
  const t = now(), still = ['aim', 'announce', 'toss', 'oppServe', 'result'].includes(game.phase);
  return (walkList = walkList.filter((w) => still && t >= w.t0 && t < Math.max(w.end, w.leg.end) && match.lineup[w.team][w.slot] === w.ri));
}
const subWalkOf = (team, slot) => subWalks().find((w) => w.team === team && w.slot === slot);
// a → b 길에서 지금 있는 곳. t0 에 a 를 떠나 end 에 b 에 도착해요
function walkPos(a, b, t0, end) {
  const q = Math.min(1, (now() - t0) / (end - t0));
  return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q };
}
// 걷는 데 걸리는 시간 (초)
function walkTime(a, b, { SPEED, MIN, MAX }, min = MIN) {
  return Math.max(min, Math.min(MAX, dist(a, b) / SPEED));
}
// 들어오는 선수가 지금 있는 곳과 보는 곳. to = 가야 할 자리 (걷는 중에 바뀌면 지금 있는 곳에서 새 자리로 이어서 걸어요)
function walkIn(w, to) {
  const { leg } = w;
  if (dist(leg.to, to) > 0.01) {
    const a = walkPos(leg.a, leg.to, leg.t0, leg.end), t0 = now();
    w.leg = { a, to: { x: to.x, y: to.y }, t0, end: Math.max(leg.end, t0 + walkTime(a, to, w.pace, 0.2)) };
  }
  return { pos: { ...to, ...walkPos(w.leg.a, to, w.leg.t0, w.leg.end) }, walkTo: { x: to.x, y: to.y }, facing: null };
}

// ---------- 랠리가 끝난 뒤: 코트 선수들이 다음 서브 자리로 걸어가요 (서버는 공을 들고 서브 자리로) ----------
//  계산(js/core/)에서는 다음 랠리로 넘어가는 순간 새 자리에 있어요. 화면에서만 마지막에 보인 자리에서 걸어오게 하고,
//  서브는 다 걸어온 뒤에 넣어요 (js/core/game.js update 의 ui.subWalking)
const backMem = new Map(); // 선수 자리('our:0')마다 { id 선수, pos 마지막에 보인 곳, ready 서브 전이었는지, w 걷는 길 }
const backWalkOn = (w) => !!w && !replay.on && now() >= w.leg.t0 && now() < w.leg.end;
const backWalkOf = (team, i) => { const m = backMem.get(team + ':' + i); return m && backWalkOn(m.w) ? m.w : undefined; };
const backWalking = () => [...backMem.values()].some((m) => backWalkOn(m.w));
// 화면을 그릴 때마다 선수 목록에서 걷는 중인 선수의 자리를 바꿔요 (js/view/draw.js)
function backWalks(people) {
  const ready = ['aim', 'announce', 'toss', 'oppServe'].includes(game.phase), skip = replay.on || (game.autoPlay && game.autoPlay.fast);
  for (const e of people) {
    const key = e.team + ':' + e.i, b = baseOf(e.p), id = game.teams[e.team] + b.num + b.name, old = backMem.get(key);
    const m = old && old.id === id && !skip ? old : { id, pos: null, ready, w: null }; // 처음 보거나 교체된 선수는 새로 (교체는 위 startSubWalk)
    if (ready && !m.ready && m.pos && dist(m.pos, e.pos) > 0.3) { // 방금 다음 랠리로 넘어왔어요
      const t0 = now();
      m.w = { pace: BENCH.RETURN, leg: { a: m.pos, to: { x: e.pos.x, y: e.pos.y }, t0, end: t0 + walkTime(m.pos, e.pos, BENCH.RETURN) } };
    }
    if (!ready || !backWalkOn(m.w)) m.w = null;
    if (m.w) Object.assign(e, walkIn(m.w, e.pos));
    m.pos = { x: e.pos.x, y: e.pos.y };
    m.ready = ready;
    backMem.set(key, m);
  }
}
