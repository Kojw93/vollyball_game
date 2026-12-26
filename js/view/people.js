// =====================================================================
//  경기장 사람들 파일 (주심 · 관중) — 그림만, 게임 상태는 읽기만 해요
//  - 주심: 심판대 위에 서서 공을 보고, 휘슬을 불고, 실제 배구 순서대로 신호를 해요 (국제배구연맹 규칙).
//      서브 전: 휘슬 → 서브 허락 / 랠리 끝: 휘슬 → 서브권을 얻은 팀 쪽으로 팔 → 이유(인 · 아웃 · 터치아웃) / 세트 끝: 가슴 앞에서 팔 엇갈리기
//      판정과 오심, 감독 항의는 js/core/referee.js. 여기는 그 결과를 신호로 보여주기만 해요.
//  - 관중: 관중석 의자에 앉아 있다가, 응원하는 팀이 득점하면 일어나서 환호해요. 화면 왼쪽은 우리 팀 팬, 오른쪽은 상대 팀 팬.
//      얼마나 찼는지는 CROWD.FILL. 나중에 관중 수가 정해지면 여기만 바꾸면 돼요.
//  - 2D 시점은 js/view/arena.js 가, 입체 도트 시점은 js/view/hd2d.js 가 이 그림을 가져다 써요. 탑뷰는 주심만 원으로 보여요 (draw.js drawTopStaff).
// =====================================================================

// ---------- 랠리가 끝난 순간 ----------
// 점수가 난 랠리: { team 득점한 팀, why 이유, s 끝난 뒤 몇 초 }, 아직이면 null
function rallyOver() {
  const shot = game.shot;
  if (!shot) return null;
  if (inRally()) {
    const tl = shot.tl;
    if (!tl.win || !tl.win.team) return null;
    const s = RALLY_RULES.END_SHOW + (game.phase === 'rally' ? rallyT() - tl.end : now() - game.phaseStart);
    return s < 0 ? null : { team: tl.win.team, why: tl.win.reason, s };
  }
  if (game.phase !== 'result') return null;
  return { team: rallyWinner(shot), why: shot.outcome === 'out' ? '아웃' : '', s: now() - game.phaseStart };
}

// ---------- 주심 ----------
//  신호를 할 때는 정면, 공을 볼 때는 고개만 돌려요(turn). 몸 + 얼굴 + 머리 모양을 겹쳐서 한 사람을 만들어요
//   img/referee/body.png: 칸 = 자세 9개(FRAMES), 줄 = 여자 6겹 + 남자 6겹. 겹 = [그대로, 살, 셔츠 몸통, 소매, 바지, 깃과 소매 줄]
//   img/referee/signal.png: 칸 = 수신호 20개(SIGNALS), 줄은 body.png 와 같음
//   img/referee/face.png: 칸 = 여자 얼굴 5개 + 남자 얼굴 5개(FACES), 줄 = [눈·눈썹·테두리, 살]
//   img/referee/hair.png: 칸 = 머리 모양(HAIR), 줄 = [몸 뒤로 가는 머리, 얼굴 위에 덮는 머리]
//   img/referee/extra.png: 칸 = 안경과 수염(EXTRA). 수염은 머리색을 곱해요
//   img/referee/turn-*.png: 고개를 화면 오른쪽으로 돌린 얼굴 · 머리 · 안경과 수염. 칸 순서는 위와 같고, 얼굴만 줄 = [그대로, 살, 셔츠, 소매, 깃] (목과 깃까지 들어 있어요)
//   그대로인 겹 말고는 흰색~회색이라, 색을 곱해서 옷·살·머리 색을 마음대로 바꿔요
//   만드는 법: 프로젝트 파일 referee/build.py, 고개 돌린 그림은 turn/, 수신호는 signal/ (힉스필드로 그린 시트를 도트 칸으로 줄이고 겹을 나눔)
const REFEREE = {
  W: 128, H: 142, FOOT: 140, TALL: 129, CHIN: 61, // 한 칸 크기, 발바닥 줄, 키, 턱 줄 (칸). 턱보다 위에 있는 손은 얼굴 앞에 그려요
  FRAMES: ['idle', 'whistle', 'point', 'swing', 'in', 'block', 'touch', 'cross', 'up'], // block = 블로킹 반칙 · 스크린 (아직 안 씀)
  // 국제 규칙 수신호 (signal.png 의 칸). 지금 게임에서 쓰는 것은 net · timeout · sub · courts · out · yellow · red, 나머지는 그 반칙이 생기면 써요
  SIGNALS: ['net', 'over', 'timeout', 'sub', 'courts', // 네트 터치, 오버네트, 작전타임, 선수 교체, 코트 체인지
    'yellow', 'red', 'cards', 'cards2', 'delayY', 'delayR', // 경고, 벌점, 세트 퇴장(두 장 한 손), 경기 퇴장(두 장 따로), 지연 경고 · 지연 벌점(손목에 카드)
    'two', 'four', 'eight', 'catch', 'rotate', 'back', // 더블 컨택, 포히트, 서브 8초, 캐치, 로테이션 반칙, 후위 공격 반칙
    'replay', 'challenge', 'out'], // 노카운트(다시 하기), 비디오 판독, 아웃
  BODY: { w: 0, m: 1 },
  FACES: ['30', '45', '55', '65', 'round'], // 나이대. round = 볼이 통통한 얼굴
  HAIR: ['bun', 'ponytail', 'bob', 'short', 'pixie', 'buzz', // 랜덤 선수 머리에서 가져온 것
    'side', 'sport', 'slick', 'bangs', 'receding', 'combover', 'perm', 'bald'], // 가르마, 스포츠, 올백, 덮은 머리, M자, 숱 적은 머리, 파마, 옆머리만
  EXTRA: ['horn', 'thin', 'beard'], // 뿔테 안경, 얇은 테 안경, 짧은 수염
  // 이번 시즌 여자부 심판 옷: 흰 몸통, 회색 소매, 남색 깃, 검은 바지
  WEAR: { shirt: '#f6f8fd', sleeve: '#80838e', pants: '#2c2c32', trim: '#242e60' },
  // 심판들 (임시): 경기하는 두 팀에 따라 한 명이 정해져요 (능력은 js/core/referee.js REF_RULES.ABILITY, 순서가 같아요)
  PEOPLE: [
    { body: 'w', face: '45', hair: 'bun', skin: '#ffb292', hairColor: '#2c2c42' },
    { body: 'm', face: '55', hair: 'side', skin: '#ffb292', hairColor: '#5c5c6c', glasses: 'thin' },
    { body: 'w', face: '30', hair: 'bob', skin: '#ffbc9a', hairColor: '#3e2c2a', glasses: 'horn' },
    { body: 'm', face: '65', hair: 'receding', skin: '#ffb292', hairColor: '#96989f' },
    { body: 'w', face: '65', hair: 'perm', skin: '#ffb292', hairColor: '#96989f' },
    { body: 'm', face: '30', hair: 'sport', skin: '#f5aa84', hairColor: '#2c2c42' },
    { body: 'w', face: 'round', hair: 'ponytail', skin: '#ffb292', hairColor: '#2c2c42' },
    { body: 'm', face: 'round', hair: 'slick', skin: '#ffb292', hairColor: '#2c2c42', beard: true },
  ],
  X: 10.75, Y: 9, STAND: 1.7, HEIGHT: 1.75, // 서 있는 자리 (경기장 좌표 m, 네트 가운데 선 위), 발판 높이 (네트 위로 얼굴이 보이게 높였어요. 심판대 그림은 arena.js refStand), 키
  LOOK: 1.2, // 공이 네트에서 이만큼(m) 넘게 떨어지면 그쪽으로 고개를 돌려요
  WHISTLE: 0.4, POINT: 1.5, REASON: 3, CROSS: [2, 4], // 랠리가 끝난 뒤 각 동작이 끝나는 때 (초). CROSS = 세트가 끝났을 때 팔을 엇갈리는 동안
  BREAK: 1.3, COURTS: 2.6, // 작전타임 · 교체 신호를 하는 시간, 코트 체인지 신호를 하는 시간 (초)
  CARD: 2.2, // 카드를 들고 있는 시간 (초)
  ALLOW: [0.45, 0.75, 1.3], // 서브 전: 휘슬 · 팔 뻗기 · 팔 접기가 끝나는 때 (초)
};
const REF_SRC = ['img/referee/body.png', 'img/referee/face.png', 'img/referee/hair.png', 'img/referee/extra.png'];
const REF_SIGNAL = 'img/referee/signal.png';
const REF_TURN = ['img/referee/turn-face.png', 'img/referee/turn-hair.png', 'img/referee/turn-extra.png'];
[...REF_SRC, ...REF_TURN, REF_SIGNAL].forEach(artImage); // 미리 불러오기
// 이 경기의 주심
const refPerson = () => REFEREE.PEOPLE[refereeNo()];
// 겹 한 장에 색을 곱하기: 그림 im 의 (col, row) 칸. y, h = 칸 안에서 그릴 줄
function tintCell(im, W, H, col, row, color, y = 0, h = H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const t = c.getContext('2d'), cut = () => t.drawImage(im, col * W, row * H + y, W, h, 0, y, W, h);
  cut();
  if (color) {
    t.globalCompositeOperation = 'multiply'; t.fillStyle = color; t.fillRect(0, 0, W, H);
    t.globalCompositeOperation = 'destination-in'; cut();
  }
  return c;
}
const refFrames = new Map();
// 그림 한 칸: 겹마다 색을 곱해서 겹쳐요 (아직 불러오는 중이면 null). name = FRAMES · SIGNALS 중 하나, 또는 'turn' (가만히 서서 고개만 돌림)
//  who · wear 를 넣으면 다른 사람 (감독 · 코치: js/view/bench.js)
function refFrame(name, who = refPerson(), WEAR = REFEREE.WEAR) {
  const { W, H, CHIN, FRAMES, SIGNALS, BODY, FACES, HAIR, EXTRA } = REFEREE;
  const id = [name, who.body, who.face, who.hair, who.skin, who.hairColor, who.glasses, who.beard, ...Object.values(WEAR)].join();
  let out = refFrames.get(id);
  if (out) return out;
  const turn = name === 'turn', signal = SIGNALS.includes(name);
  const [body, face, hair, extra] = [signal ? REF_SIGNAL : REF_SRC[0], ...(turn ? REF_TURN : REF_SRC.slice(1))].map(artImage);
  if (!body || !face || !hair || !extra) return null;
  out = document.createElement('canvas');
  out.width = W; out.height = H;
  const g = out.getContext('2d');
  const layer = (im, col, row, color, y, h) => g.drawImage(tintCell(im, W, H, col, row, color, y, h), 0, 0);
  const col = signal ? SIGNALS.indexOf(name) : FRAMES.indexOf(turn ? 'idle' : name), top = BODY[who.body] * 6, style = HAIR.indexOf(who.hair);
  const wear = [null, who.skin, WEAR.shirt, WEAR.sleeve, WEAR.pants, WEAR.trim];
  const age = BODY[who.body] * FACES.length + FACES.indexOf(who.face);
  layer(hair, style, 0, who.hairColor);
  wear.forEach((color, k) => layer(body, col, top + k, color, CHIN, H - CHIN));
  (turn ? [null, who.skin, WEAR.shirt, WEAR.sleeve, WEAR.trim] : [null, who.skin]).forEach((color, k) => layer(face, age, k, color));
  if (who.beard) layer(extra, EXTRA.indexOf('beard'), 0, who.hairColor);
  layer(hair, style, 1, who.hairColor);
  if (who.glasses) layer(extra, EXTRA.indexOf(who.glasses), 0);
  if (!turn) wear.forEach((color, k) => layer(body, col, top + k, color, 0, CHIN)); // 얼굴 앞으로 올라온 손
  refFrames.set(id, out);
  return out;
}

// 방금 부른 작전타임 · 선수 교체 신호 (알림 match.news 에 새로 생긴 것을 보고 알아요). 없으면 null
const refBreak = { news: null, n: 0, list: [] };
function refBreakSignal() {
  const news = match.news || [], t = now();
  if (news !== refBreak.news || news.length < refBreak.n) {
    // 화면을 처음 열었을 때 이미 있던 알림은 지난 일이라 건너뛰어요
    refBreak.n = refBreak.news ? 0 : news.length;
    refBreak.news = news; refBreak.list = [];
  }
  for (; refBreak.n < news.length; refBreak.n++) {
    const { team, text } = news[refBreak.n], act = /^⏸/.test(text) ? 'timeout' : /^🔁/.test(text) ? 'sub' : null;
    const last = refBreak.list[refBreak.list.length - 1];
    if (!act || last && last.act === act && last.team === team && t < last.to) continue; // 한꺼번에 여러 명을 바꾸면 한 번만
    const over = team === 'both' && rallyOver(); // 테크니컬 타임아웃: 누가 점수를 땄는지 먼저 알린 뒤 T 자
    const start = over ? t + Math.max(0, REFEREE.POINT - over.s) : t;
    const from = last ? Math.max(start, last.to) : start;
    refBreak.list.push({ act, team, from, to: from + REFEREE.BREAK });
  }
  return refBreak.list.find((b) => t >= b.from && t < b.to) || null;
}
// 감독이 항의했을 때 (js/core/referee.js): 설명 = 방금 판정 신호를 다시, 카드 = 휘슬 → 카드 (레드카드는 이어서 점수를 얻은 상대 팀 쪽으로 팔). 끝났으면 null
function protestSignal(over) {
  const p = game.phase === 'result' && game.shot && game.shot.protest, R = REFEREE;
  if (!p || !over) return null;
  const s = now() - p.at;
  if (s < 0) return null;
  if (p.act === 'explain') return s < R.POINT ? reasonSignal(over) : null;
  if (s < R.WHISTLE) return { act: 'whistle' };
  if (s < R.WHISTLE + R.CARD) return { act: p.act };
  return p.act === 'red' && s < R.WHISTLE + R.CARD + R.BREAK ? { act: 'point', team: 'opp' } : null;
}
// 점수가 난 이유를 알리는 신호
function reasonSignal(over) {
  if (/네트 터치/.test(over.why)) return { act: 'net', team: otherTeam(over.team) }; // 반칙한 팀 쪽 네트
  return { act: /터치아웃/.test(over.why) ? 'touch' : /아웃/.test(over.why) ? 'out' : 'in', team: over.team };
}
// 지금 주심이 하는 신호: { act, team } (team = 팔로 가리킬 팀, 흔드는 신호는 s = 시작한 뒤 몇 초)
function refSignal() {
  const R = REFEREE, over = rallyOver(), stop = refBreakSignal();
  if (stop) {
    const s = now() - stop.from;
    return stop.act === 'timeout' && stop.team !== 'both' && s > R.BREAK / 2 ? { act: 'point', team: stop.team } : { act: stop.act, s }; // 작전타임: T 자 → 부른 팀
  }
  if (game.phase === 'swap') { const s = now() - game.phaseStart; return s < R.COURTS ? { act: 'courts', s } : { act: 'idle' }; }
  const answer = protestSignal(over);
  if (answer) return answer;
  if (over) {
    if (over.s < R.WHISTLE) return { act: 'whistle' };
    if (over.s < R.POINT) return { act: 'point', team: over.team };
    if (match.over && over.s >= R.CROSS[0]) return { act: over.s < R.CROSS[1] ? 'cross' : 'idle' };
    if (over.s < R.REASON) return reasonSignal(over);
    return { act: 'idle' };
  }
  // 서브 허락: 서버 쪽으로 팔을 뻗었다가 가슴 앞으로
  const serve = game.phase === 'announce' || game.phase === 'toss' && !isCoach() ? 'our' : game.phase === 'oppServe' && !game.oppWait ? 'opp' : null;
  if (serve) {
    const t = now() - game.phaseStart, [a, b, c] = R.ALLOW;
    if (t < a) return { act: 'whistle' };
    if (t < b) return { act: 'point', team: serve };
    if (t < c) return { act: 'swing', team: serve };
  }
  return { act: 'idle' };
}
// 지금 그릴 그림: { canvas, flip 좌우 뒤집기 }, 아직 못 불러왔으면 null
function refPick() {
  const { act, team, s } = refSignal();
  const mid = P(4.5, 9), side = CAMS[display.cam].side;
  const at = team ? P(4.5, team === 'our' ? 13.5 : 4.5) : mid;
  let name = act, flip = false; // 그림 속 팔은 화면 오른쪽을 가리켜요 ('up' 만 왼쪽)
  if (side) { // 카메라를 마주 보고 서 있어요: 팀은 화면 왼쪽 · 오른쪽
    flip = !!team && at.X < mid.X;
    if (act === 'idle') { // 공이 멀리 있으면 그쪽을 봐요
      const list = ballView().balls, b = list[list.length - 1], d = b ? P(b.x, b.y).X - mid.X : 0;
      if (Math.abs(d) > REFEREE.LOOK * mid.k) { name = 'turn'; flip = d < 0; }
    }
  } else { // 코트가 화면 왼쪽: 팀은 화면 위 · 아래
    if (act === 'idle') name = 'turn'; // 코트를 봐요
    if (act === 'point') name = at.Y < mid.Y ? 'up' : 'in';
    flip = name !== 'up';
  }
  if (act === 'sub' || act === 'courts') flip = Math.floor(s / (act === 'sub' ? 0.22 : 0.5)) % 2 === 1; // 두 팔을 번갈아 돌리기
  const canvas = refFrame(name);
  return canvas && { canvas, flip };
}
// 2D 시점: 심판대 바로 다음에 그려요 (js/view/draw.js)
function drawReferee() {
  const pick = refPick();
  if (!pick) return;
  const R = REFEREE, base = arenaP(REFEREE.X, REFEREE.Y, 0), c = arenaP(REFEREE.X, REFEREE.Y, R.STAND);
  const k = (R.HEIGHT * vzAt(base)) / R.TALL;
  ctx.save();
  ctx.imageSmoothingEnabled = k < 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(c.X, c.Y);
  if (pick.flip) ctx.scale(-1, 1);
  ctx.drawImage(pick.canvas, -R.W / 2 * k, -R.FOOT * k, R.W * k, R.H * k);
  ctx.restore();
}

// ---------- 관중 ----------
const CROWD = {
  FILL: [0.88, 0.5], // 1층 · 2층이 찬 정도 (0~1). 임시값
  FANS: 0.55,        // 응원하는 팀 색 옷을 입은 사람 비율
  LIGHT: [0.7, 0.5], // 1층 · 2층 밝기. 선수가 더 눈에 띄게 어둑하게
  CHEER: 2.6, CHEER_WIN: 7, // 득점 · 세트를 이겼을 때 환호하는 시간 (초)
  BEAT: 0.2,         // 환호할 때 그림이 바뀌는 간격 (초)
  H: 44,             // 그림 높이 (칸). 맨 아래 = 의자 앉는 곳
  KINDS: 5,          // 줄마다 다른 사람들이 앉게 돌려 쓰는 그림 수
  SKIN: ['#f9d3b4', '#f2c39e', '#e3ac84'],
  HAIR: ['#1d1a24', '#2b2320', '#3b2a22', '#5a3d2a', '#1d1a24'],
  WEAR: ['#e9ecf2', '#39404f', '#7b8496', '#b98a5e', '#5d7a62', '#a8505a', '#d9c49a', '#54688f'],
};
// 지금 관중 모습: { our, opp } = 0 앉음 · 1, 2 환호 (번갈아)
//  득점한 팀 쪽 관중이 환호해요. 홈팀이 득점하면 관중 모두가 환호해요 (js/view/homes.js homeSide)
function crowdPose() {
  const out = { our: 0, opp: 0 }, over = rallyOver();
  if (over && over.s < (match.over && game.phase === 'result' ? CROWD.CHEER_WIN : CROWD.CHEER)) {
    out[over.team] = 1 + (Math.floor(over.s / CROWD.BEAT) % 2);
    if (over.team === homeSide()) out[otherTeam(over.team)] = out[over.team];
  }
  return out;
}
// 팬 옷 색 = 팀 상징색 (선수들이 흰 원정 옷을 입어도 팬은 팀 색)
const crowdTeams = () => ({ our: teamInfo(game.teams.our).color.home, opp: teamInfo(game.teams.opp).color.home });

// 의자 한 줄(18m)에 앉은 사람들. color = 팬 옷 색, kind = 몇 번째 그림, fill = 찬 정도, pose = 0~2, light = 밝기
function crowdRow(color, kind, fill, pose, light) {
  const W = SEAT_TILE * WALL_PPM, H = CROWD.H, SEAT = 16;
  const empty = (x) => AISLES.some((a) => x + SEAT > a * WALL_PPM && x < (a + AISLE_W) * WALL_PPM); // 통로
  return dotCanvas(W, H, (g, r0) => {
    const r = (c, x, y, w, h) => r0(shadeDot(c, light), x, y, w, h);
    const OUT = '#171a2b';
    for (let x = 0; x < W; x += SEAT) {
      const n = x / SEAT, rnd = (k) => dotNoise(Math.floor(dotNoise(n + 1, kind * 97 + 13) * 1e6), k * 31 + kind + 7);
      if (empty(x) || rnd(0) > fill) continue;
      const pick = (list, k) => list[Math.floor(rnd(k) * list.length)];
      const fan = rnd(1) < CROWD.FANS, wear = fan ? color : pick(CROWD.WEAR, 2);
      const skin = pick(CROWD.SKIN, 3), hair = pick(CROWD.HAIR, 4), long = rnd(5) < 0.45;
      // 환호: 두 그림에서 서로 번갈아 뛰어요. 팬이 아니면 앉아서 박수
      const up = pose && (fan || rnd(6) < 0.35), jump = up && (rnd(7) < 0.5) === (pose === 1);
      const lift = up ? 7 + (jump ? 3 : 0) : Math.round(rnd(8) * 2);
      const cx = x + 8, hip = H - 2 - lift, neck = hip - 10; // 엉덩이 줄, 목 줄
      if (up) { r(OUT, cx - 5, hip, 10, lift + 2); r('#39425c', cx - 4, hip, 8, lift + 2); r(OUT, cx, hip + 2, 1, lift); } // 다리
      else { r(OUT, cx - 6, hip - 2, 12, H - hip + 2); r('#39425c', cx - 5, hip - 1, 10, H - hip + 1); }
      // 몸
      r(OUT, cx - 6, neck, 12, 11);
      r(wear, cx - 5, neck, 10, 10);
      r(shadeDot(wear, 0.78), cx + 3, neck, 2, 10);
      // 머리
      const hy = neck - 9;
      if (long) { r(OUT, cx - 6, hy + 2, 12, 9); r(hair, cx - 5, hy + 2, 10, 8); }
      r(OUT, cx - 5, hy - 1, 10, 11);
      r(skin, cx - 4, hy, 8, 9);
      r(hair, cx - 4, hy, 8, 3); r(hair, cx - 4, hy + 3, 1, 2); r(hair, cx + 3, hy + 3, 1, 2);
      r(OUT, cx - 2, hy + 5, 1, 2); r(OUT, cx + 1, hy + 5, 1, 2);
      if (up) r('#b4434d', cx - 1, hy + 7, 2, 1);
      // 팔
      if (up) for (const s of [-1, 1]) {
        const ax = s < 0 ? cx - 8 : cx + 5, top = hy - (jump ? 4 : 1);
        r(OUT, ax, top - 1, 3, neck + 4 - top);
        r(wear, ax + 1, neck - 1, 1, 4); r(skin, ax + 1, top, 1, neck - 1 - top);
        if (fan && rnd(9) < 0.5) { r(OUT, ax, top - 7, 3, 7); r(shadeDot(color, 1.35), ax + 1, top - 6, 1, 6); } // 응원 막대
      } else {
        const clap = pose === 2 ? 1 : 0;
        r(shadeDot(wear, 0.7), cx - 5, neck + 3, 1, 5); r(shadeDot(wear, 0.7), cx + 4, neck + 3, 1, 5);
        r(skin, cx - 3 + clap, neck + 7 - (pose ? 3 : 0), 2, 2); r(skin, cx + 1 - clap, neck + 7 - (pose ? 3 : 0), 2, 2);
      }
    }
  });
}
// 2D 시점용 그림 (멀리서 보는 작은 그림까지). 빈 곳은 0 이에요. 처음 쓸 때 만들어서 기억해요
const crowdTexs = new Map();
function crowdTex(color, tier, kind, pose) {
  const key = [color, tier, kind, pose].join();
  let t = crowdTexs.get(key);
  if (t) return t;
  if (crowdTexs.size > 80) crowdTexs.clear(); // 팀을 여러 번 바꿨을 때
  const c = crowdRow(color, kind + tier * CROWD.KINDS, CROWD.FILL[tier], pose, CROWD.LIGHT[tier]);
  t = [{ data: canvasPixels(c), w: c.width, h: c.height, ppm: WALL_PPM }];
  while (t.length < 4) { // 절반씩 줄이기: 네 칸 중 두 칸 넘게 차 있으면 칠해요
    const a = t[t.length - 1], w = a.w >> 1, h = a.h >> 1, out = new Int32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * a.w + x) * 2, on = [a.data[i], a.data[i + 1], a.data[i + a.w], a.data[i + a.w + 1]].filter((v) => v);
      if (on.length >= 2) out[y * w + x] = mix32(mix32(on[0], on[1], 128), on.length > 2 ? mix32(on[2], on[3] || on[2], 128) : mix32(on[0], on[1], 128), 128);
    }
    t.push({ data: out, w, h, ppm: a.ppm / 2 });
  }
  crowdTexs.set(key, t);
  return t;
}
// 환호하는 그림을 한 화면에 한 장씩 미리 만들어 둬요 (득점하는 순간에 한꺼번에 만들면 화면이 끊겨요)
let crowdWarmed = '', crowdWarmAt = 0;
function crowdWarm(color) {
  const key = color.our + color.opp, K = CROWD.KINDS;
  if (key !== crowdWarmed) { crowdWarmed = key; crowdWarmAt = 0; }
  if (crowdWarmAt >= 2 * 2 * 2 * K) return;
  const n = crowdWarmAt++;
  crowdTex(n % 2 ? color.opp : color.our, (n >> 1) % 2, (n >> 3) % K, 1 + ((n >> 2) % 2));
}
