// =====================================================================
//  벤치 사람들 파일 (감독 · 코치 · 후보 선수) — 그림만, 게임 상태는 읽기만 해요
//  - 감독: 사이드라인 옆에 서서 경기를 봐요. 코치 세 명은 벤치 의자에 앉아 있어요.
//  - 후보 선수: 지금 경기장에 없는 선수 7명이 코트 뒤, 벤치 쪽 구석에 서서 봐요. 우리 팀이 득점하면 환호하고, 교체하면 그 선수로 바뀌어요.
//  - 자리는 모두 경기장 좌표예요 (js/view/arena.js arenaP: 코트를 뒤집어도 화면에서 그대로). 왼쪽(y 9~18) 팀 자리를 적고, 반대 팀은 뒤집어 써요.
//  - 2D 시점은 js/view/draw.js 가, 입체 도트 시점은 js/view/hd2d.js 가 그려요. 3D 시점에는 없어요.
//  - 끄고 켜기: "코트에 보일 것"의 "감독 · 코치 · 후보 선수" (display.bench)
// =====================================================================

const BENCH = {
  // 시점마다 서는 자리 (m). coach 감독, seats 코치들이 앉는 의자(chair = 벤치 x, first = 첫 의자 y, 의자 간격 0.7m), subs = 후보 구역 [x, 엔드라인에서 몇 m 뒤]
  //  후보 구역은 실제처럼 벤치 쪽 구석이에요. 화면 밖으로 잘리는 선수가 있어도 괜찮아요 (12/24 사용자)
  SIDE: { coach: [-2.3, 13], chair: -3.9, subs: [[-0.4, 2.6], [-1.6, 2.6], [-2.8, 2.6], [-1, 3.8], [-2.2, 3.8], [-0.4, 5], [-1.6, 5]] },
  // 비스듬히 · 탑뷰: 화면이 좁아서 조금 안쪽으로
  TALL: { coach: [-1.4, 13], chair: -2.7, subs: [[-0.9, 3], [0.25, 3], [1.4, 3], [-0.35, 4.2], [0.8, 4.2], [-0.9, 5.4], [0.25, 5.4]] },
  FIRST: 13.2, GAP: 0.7, SEATS: [1, 3, 5], // 몇 번째 의자에 앉는지 (0부터)
  SEAT_H: 0.33,   // 의자 앉는 높이 (m). 3등신 다리 길이에 맞춰 낮아요
  CHEER: 2.4, SAD: 1.4, // 득점 · 실점 뒤 후보 선수들이 기뻐하고 아쉬워하는 시간 (초)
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

const benchOn = () => display.bench && display.arena;
const benchSpot = () => (CAMS[display.cam].side ? BENCH.SIDE : BENCH.TALL);
// 경기장 좌표 → 코트 좌표 (arenaP 의 반대)
function arenaToCourt(x, y) {
  if (CAMS[display.cam].side) x = 9 - x;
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
  if (id === 'wd') return last;
  return (n < 0 ? [...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) : n) % last;
}
// 지금 있는 감독과 코치: [{ who, wear, how, x, y, h 발(앉으면 엉덩이) 높이 }]
function benchStaff() {
  if (!benchOn()) return [];
  const list = [], at = benchSpot(), color = crowdTeams();
  for (const left of [true, false]) {
    const team = left !== flipped ? 'our' : 'opp', y = (v) => (left ? v : 18 - v);
    const k = coachNo(game.teams[team]);
    list.push({ who: BENCH.COACHES[k], wear: BENCH.SUIT, how: 'stand', x: at.coach[0], y: y(at.coach[1]) });
    if (display.cam === 'top') continue; // 탑뷰에는 벤치가 없어요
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
  // 방금 나온 선발 선수와 리베로 먼저, 그다음 명단 순서 (다친 선수는 빼고)
  const come = [...new Set([...first, ...r.keys()])].filter((i) => r[i] && !on.includes(i) && !r[i].injured).slice(0, N);
  const list = Array.from({ length: N }, (_, n) => (come.includes(seat.list[n]) ? seat.list[n] : null));
  const rest = come.filter((i) => !list.includes(i));
  return (seat.list = list.map((i) => (i == null && rest.length ? rest.shift() : i)));
}
// 후보 선수들: 코트 선수와 같은 모양의 목록이라 같은 방법으로 그려요 (bench = 이름표가 없고 마우스로 고를 수 없음)
function benchPlayers() {
  if (!benchOn() || game.phase === 'swap') return [];
  const out = [], over = rallyOver(), b = ballView().balls, ball = b[b.length - 1] || { x: 4.5, y: 9 };
  for (const team of ['our', 'opp']) {
    const left = (team === 'our') !== flipped;
    subsOf(team).forEach((ri, n) => {
      if (ri == null) return;
      const p = game.roster[team][ri], [x, away] = benchSpot().subs[n];
      const pos = arenaToCourt(x, left ? 18 + away : -away), seed = (n * 0.37) % 1;
      const kind = !over || over.s > (over.team === team ? BENCH.CHEER : BENCH.SAD) ? 'watch' : over.team === team ? 'cheer' : 'sad';
      const fr = spriteFrame({ kind }, null, now(), seed);
      out.push({ team, i: 'b' + n, p, pos, bench: true, look: { x: 4.5, y: CAMS[display.cam].side ? ball.y : 9 }, fr, sideX: 1, lift: fr.hop, kit: kitOf(team, p) });
    });
  }
  return out;
}
