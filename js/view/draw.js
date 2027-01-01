// =====================================================================
//  그리기 파일 (2D 캔버스 · 시점: 탑뷰(원) / 비스듬히 · 중계 · 입체 도트(도트 선수))
//  - 게임 상태(js/core/)를 "읽기만" 해서 코트·선수·공·원들을 그려요. 상태를 바꾸지 않아요.
//  - 선수·공 위치 계산은 js/core/scene.js 에 있어요. 여기는 "어떻게 보이게 할지"만.
//  - 그래픽을 도트 그림 / 2.5D / 다른 엔진으로 바꿀 때는 이 파일을 새로 만들면 돼요.
// =====================================================================

// 결과 기호별 색 (우리 서버 입장: 노랑 = 아주 좋음, 빨강 = 아쉬움)
const GRADE_COLOR = {
  '=': '#ffd23f', '/': '#7be07b', '-': '#b6e3a8', '!': '#cfd6e0',
  '+': '#ff9f5a', '#': '#ff5d5d', 'E': '#a58bff',
};

// ---------- 그리기 ----------
// 단색 코트 (탑뷰, 도트 경기장을 껐을 때). 색은 도트 경기장 바닥과 같아요 (js/view/arena.js floorColor)
function drawPlainCourt(W, H) {
  const color = floorColor();
  ctx.fillStyle = color.free[1]; // 바깥(프리존)
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = color.back[1];
  rectM(0, 0, 9, 18);
  ctx.fillStyle = color.front[1]; // 어택 라인 안쪽
  rectM(0, 6, 9, 6);

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.08);
  rectM(0, 0, 9, 18, true);
  for (const y of [6, 12]) {
    line(0, y, 9, y); // 어택 라인, 코트 밖은 점선으로 1.75m
    for (let i = 0; i < 5; i++) { const d = 0.2 + i * 0.35; line(-d, y, -d - 0.15, y); line(9 + d, y, 9.15 + d, y); }
  }
  if (tiltOn()) line(0, 9, 9, 9); // 가운데 선 (탑뷰는 네트 띠에 가려요)
}

function draw() {
  dramaClock(); // 퍼펙트 스파이크 슬로모션 (js/view/drama.js)
  // 리그 · 시나리오 메뉴처럼 코트가 숨어 있으면 캔버스 크기가 0이에요. 그릴 게 없으니 건너뛰어요
  if (!canvas.width || !canvas.height) return;
  flipped = courtFlipped();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = canvas.width / dpr, H = canvas.height / dpr;
  tvCamUpdate(W, H); // 중계 시점: 실제 중계처럼 줌인 (js/view/tvcam.js)

  const gl = glView(), hd = !!gl; // 입체 도트: 코트·네트·선수·공은 뒤쪽 캔버스(js/view/hd2d.js)가 그리고, 여기서는 그 위에 원·글자만 그려요
  if (hd) ctx.clearRect(0, 0, W, H);
  else if (arenaOn() && glBack() && glBack().renderBack()) ctx.clearRect(0, 0, W, H); // 중계: 홈 경기장 그림을 뒤쪽 캔버스에 (js/view/hd2d.js)
  else if (arenaOn()) drawArena(W, H); // 도트 바닥 · 광고판 · 관중석 (js/view/arena.js)
  else drawPlainCourt(W, H);

  if (hd) floorBegin(); // 입체 도트: 여기부터 바닥에 붙는 원·선은 바닥 그림판에 그려요

  const swapping = game.phase === 'swap'; // 코트 체인지: 선수들이 반대쪽으로 걸어가는 중 (원·표시는 숨겨요)
  ctx.globalAlpha = 1;

  // 네트 바로 앞: 이 서브로는 떨어뜨릴 수 없는 곳 (감독 모드는 지정을 골랐을 때만)
  if (game.phase === 'aim' && game.profile && (!isCoach() || game.order.how === 'spot')) {
    const g = game.profile.minGap;
    ctx.fillStyle = 'rgba(20,30,50,0.35)';
    rectM(0, RULES.NET_Y - g, 9, g);
  }

  // 목표 원
  if (game.target && game.phase !== 'result' && !inRally()) drawTarget();
  if (game.phase === 'result' && game.target && !inRally()) {
    ctx.globalAlpha = 0.35; drawTarget(); ctx.globalAlpha = 1;
  }

  // 서로 미룰 수 있는 띠, 궤적 예측 원들 (서브 전 예측 범위, 서브 후 낙하 예상 범위)
  // (랠리 중에는 서브 리시브 때의 원들은 숨겨요)
  const oppServing = game.phase === 'oppServe';
  if (display.showRecv && !inRally() && !oppServing && !swapping) { if (display.layers.mc) drawOverlap(); drawPredictions(); }

  const rt = inRally() ? rallyT() : 0;
  const rangeMark = inRally() ? activeMarks(rt).find((m) => m.type === 'range') : null;

  drawSetterRun(oppServing);
  if (inRally()) drawReach(rt);

  // 선수 목록 (우리 → 상대). 먼저 바닥에 붙는 것(원·그림자·자리 고리)을 다 그리고, 그다음 선수를 먼 쪽부터 세워요
  const people = [];
  game.our.forEach((p, i) => {
    const pos = ourPos(i);
    const active = rangeMark && rangeMark.team === 'our' && rangeMark.idx === i;
    people.push({ team: 'our', i, p, pos, front: isFrontRow(posOf(match.rot.our, i)),
      hi: (!inRally() && !oppServing && !swapping && i === game.serverIdx) || active,
      ranges: display.showRecv && ((rangeMark && rangeMark.team === 'our') || oppServing), active,
      facing: inRally() ? 'our:' + i : null, badge: posOf(match.rot.our, i),
      tags: inRally() ? rallyTags('our:' + i, rt) : [] });
  });
  game.opp.forEach((_, i) => {
    const pos = receiverPos(i);
    const active = inRally() ? !!(rangeMark && rangeMark.team === 'opp' && rangeMark.idx === i)
      : oppServing ? i === match.rot.opp[0]
      : !!(game.shot && game.shot.rec && game.shot.rec.receiverIndex === i);
    const tags = [];
    if (game.panic[i]) tags.push('😵 당황');
    if (inRally()) tags.push(...rallyTags('opp:' + i, rt));
    else { const st = receiverStatus(i); if (st) tags.push(st); }
    people.push({ team: 'opp', i, p: game.opp[i], pos, front: isFrontRow(posOf(match.rot.opp, i)), hi: active,
      ranges: display.showRecv && !oppServing && !swapping && (!inRally() || (rangeMark && rangeMark.team === 'opp')), active,
      facing: inRally() ? 'opp:' + i : swapping ? null : i, badge: posOf(match.rot.opp, i), tags });
  });

  backWalks(people); // 랠리가 끝난 뒤 다음 서브 자리로 걸어가는 선수 (js/view/bench.js)
  for (const e of people) { // 교체로 들어오는 선수: 구석에서 자기 자리까지 (js/view/bench.js)
    const w = subWalkOf(e.team, e.i);
    if (w) Object.assign(e, walkIn(w, e.pos));
  }
  for (const e of people) { // 스파이크: 손이 공에 오게 선수를 살짝 뒤로 (js/view/touch.js)
    const step = touchStep(e.team, e.i);
    if (step) e.pos = { ...e.pos, x: e.pos.x + step.x, y: e.pos.y + step.y };
  }
  // 선수마다 지금 동작 (도트 그림과 입체 도트가 같이 써요)
  for (const e of people) Object.assign(e, actorState(e));

  // 바닥: 리시브 원, 그림자, 전위/후위 고리, 서버·공 다루는 선수 노란 고리, 보는 방향
  for (const e of people) {
    if (e.ranges) drawRanges(e.pos, e.p, e.active);
    if (tiltOn() || hd) drawFloorMarks(e, hd && display.light); // 입체 도트에서 조명을 켜면 선수 모양 그림자가 따로 있어요. 탑뷰는 원에 다 있어요
    if (e.facing != null) drawFacing(e.pos, e.facing);
  }
  const mainBalls = hd ? ballView().balls.filter((b) => b.alpha === 1) : [];
  if (hd) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    if (!display.light) for (const b of mainBalls) circle(b.x, b.y, 0.16, true); // 공 그림자
    floorEnd();
  }
  spriteBoxes = [];
  if (hd) {
    // 입체 도트: 선수·네트·공은 뒤쪽 캔버스에
    gl.render([...people, ...benchPlayers()], mainBalls, flipped);
    for (const e of people) spriteBoxes.push(box3d(e));
  } else if (!tiltOn()) { // 탑뷰: 네트는 바닥에 그린 띠, 선수는 원
    drawNet();
    drawTopStaff();
    for (const e of [...benchPlayers(), ...people]) drawTopPlayer(e); // benchPlayers = 교체되어 걸어 나가는 선수
  } else {
    // 선수 세우기: 화면에서 먼 쪽(위)부터. 비스듬한 시점은 네트도 같이 순서대로
    const order = people.map((e) => ({ e, Y: P(e.pos.x, e.pos.y).Y }));
    if (CAMS[display.cam].side) {
      // 중계 시점: 네트가 앞뒤로 길게 서 있어서, 1m 씩 잘라 선수들 사이 깊이 순서대로 그려요
      const xs = flipped ? [9.9, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -0.9] : [-0.9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9.9];
      for (let k = 0; k + 1 < xs.length; k++) {
        const a = Math.min(xs[k], xs[k + 1]), b = Math.max(xs[k], xs[k + 1]);
        order.push({ net: [a, b], Y: P((a + b) / 2, RULES.NET_Y).Y - 0.01 });
      }
    } else order.push({ net: true, Y: P(4.5, RULES.NET_Y).Y });
    if (arenaOn()) for (const o of arenaProps()) order.push({ prop: o, Y: arenaP(o.x, o.y, 0).Y }); // 심판대 · 벤치 · 카메라
    for (const e of benchPlayers()) order.push({ e, Y: P(e.pos.x, e.pos.y).Y }); // 후보 선수 (js/view/bench.js)
    // 앉은 코치: 뒤에서 보면 의자 등받이에 가리고, 옆에서 보면 의자보다 앞
    for (const o of benchStaff()) order.push({ staff: o, Y: arenaP(o.x, o.y, 0).Y + (o.how === 'seat' ? (CAMS[display.cam].side ? -0.5 : 0.5) : 0) });
    order.sort((a, b) => a.Y - b.Y);
    for (const o of order) {
      if (o.prop) { drawProp(o.prop); if (o.prop.art === 'refStand') drawReferee(); } // 주심은 심판대 위에 (js/view/people.js)
      else if (o.net) drawNet(o.net === true ? null : o.net);
      else if (o.staff) drawBenchStaff(o.staff);
      else if (o.e.bench) { benchShade(P(o.e.pos.x, o.e.pos.y)); drawSpritePlayer(o.e); }
      else { drawSpritePlayer(o.e); drawName(o.e.pos, o.e.p); } // 이름은 그 선수 바로 다음에: 앞(아래)에 선 선수가 뒤 선수 이름을 덮어요
    }
  }

  // 글자: 체력 막대, 자리 번호, 상태 글자 (선수 그림에 안 가리게 맨 위에). 이름은 위에서 선수와 같이 그렸어요
  for (const e of people) {
    if (!inRally() && !swapping) drawStamina(e.pos, e.p);
    if (!inRally() && !swapping) drawPosBadge(e.pos, e.badge, e.p);
    drawTags(e.pos, e.tags, e.p);
  }
  if (inRally()) drawRallyMarks(rt);

  // 공 (입체 도트에서는 지나온 길과 낙하 지점만)
  drawBall(hd);
  drawHoverRing(); // 마우스를 올린 선수 (js/view/hover.js)

  if (swapping) drawSwapBanner(W);
  drawAnnounce(); // 선수 자율: 고른 서브 글자
  drawOppAnnounce(); // 상대 서브: 누가 무슨 서브
  if (game.autoPlay && game.autoPlay.fast) drawFastCover(W, H); // 결과만 보기: 코트를 가리고 점수만
  if (clock.paused && !replay.on) drawPaused(W, H); // 랠리 다시 보기에서는 멈춘 장면이 잘 보이게 안 가려요
}

// 코트 체인지 자막: 코트 한가운데 (선수들은 코트 밖으로 돌아가서 안 가려요)
function drawSwapBanner(W) {
  const u = Math.max(14, Math.min(26, W / 36));
  const sub = match.midSwap ? `${match.setNo}세트 ${match.score.our} : ${match.score.opp}` : `${match.setNo - 1}세트 끝 → ${match.setNo}세트`;
  const c = P(4.5, 9), bw = u * 11, bh = u * 3, bx = c.X - bw / 2, by = c.Y - bh / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.88)';
  roundRect(bx, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `800 ${Math.round(u)}px sans-serif`;
  ctx.fillText('🔄 코트 체인지', c.X, by + bh * 0.35);
  ctx.fillStyle = '#eef3fa';
  ctx.font = `${Math.round(u * 0.62)}px sans-serif`;
  ctx.fillText(sub, c.X, by + bh * 0.74);
}

// 일시정지: 코트를 살짝 어둡게 하고 가운데 글자
function drawPaused(W, H) {
  ctx.fillStyle = 'rgba(10,16,28,0.35)';
  ctx.fillRect(0, 0, W, H);
  boxLabel('⏸ 일시정지 · ▶ 를 누르면 계속', 4.5, 9, '#fff'); // 코트 가운데 (미터)
}

// 결과만 보기로 넘기는 중: 코트를 어둡게 가리고 지금 점수
function drawFastCover(W, H) {
  ctx.fillStyle = 'rgba(10,16,28,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('결과만 보기로 진행 중…', W / 2, H / 2 - 40);
  ctx.font = '700 30px sans-serif';
  ctx.fillText(`${match.setNo}세트  ${match.score.our} : ${match.score.opp}`, W / 2, H / 2 + 4);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#b8c6da';
  ctx.fillText(`세트 ${TEAM_NAME.our} ${match.sets.our} : ${match.sets.opp} ${TEAM_NAME.opp}`, W / 2, H / 2 + 42);
}

// 굵은 글자. 크기를 정수로 맞춰요: 카메라가 움직이는 동안(서브 직후) 크기가 매번 달라지면 글자를 새로 만드느라 느려요
const fontOf = (min, px) => `700 ${Math.max(min, Math.round(px))}px sans-serif`;
// 로테이션 자리 번호 (1~6) 작은 동그라미: 서브 전에만 보여요
function drawPosBadge(pos, n, p) {
  let c = P(pos.x - 0.42, pos.y, heightM(p) * 0.98);
  if (!tiltOn()) { c = P(pos.x, pos.y); c.X -= c.k * 0.42; c.Y -= c.k * 0.42; } // 탑뷰: 원의 왼쪽 위
  const R = Math.max(6, 0.21 * c.k);
  ctx.fillStyle = 'rgba(10,18,32,0.85)';
  ctx.beginPath(); ctx.arc(c.X, c.Y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = n === 1 ? '#ffd23f' : 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = n === 1 ? '#ffd23f' : '#ffffff';
  ctx.font = fontOf(8, c.k * 0.28);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(n, c.X, c.Y + 0.5);
}

function line(x1, y1, x2, y2) {
  const a = P(x1, y1), b = P(x2, y2);
  ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke();
}
// 바닥에 그린 원 (비스듬한 시점에서는 납작한 타원으로 보여요)
function circle(x, y, r, fill) {
  ctx.beginPath();
  if (!tiltOn()) {
    const c = P(x, y);
    ctx.arc(c.X, c.Y, r * scale, 0, Math.PI * 2);
  } else {
    const n = Math.max(16, Math.min(48, Math.round(r * 24)));
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, q = P(x + Math.cos(a) * r, y + Math.sin(a) * r);
      k ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y);
    }
    ctx.closePath();
  }
  fill ? ctx.fill() : ctx.stroke();
}

function drawNet(part = null) {
  if (tiltOn()) { arenaOn() ? drawArenaNet(part) : drawNetTilt(part); return; }
  const NY = RULES.NET_Y;
  const Y0 = NY - 0.175, Y1 = NY + 0.175; // 탑뷰 네트 띠의 두께 (m)
  ctx.fillStyle = 'rgba(20,20,20,0.35)';
  rectM(-0.5, Y0, 10, Y1 - Y0);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  for (let x = -0.5; x <= 9.5; x += 0.25) line(x, Y0, x, Y1);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.1);
  line(-0.5, Y0, 9.5, Y0);
  ctx.fillStyle = '#ddd';
  for (const px of [-0.9, 9.6]) rectM(px, NY - 0.35, 0.3, 0.7);
}

// 비스듬한 시점의 네트: 바닥에서 세워진 그물 (여자부 네트 높이 2.24m)
//  part = [x0, x1]: 그 구간만 그려요 (중계 시점에서 선수와 깊이 순서를 맞출 때)
function drawNetTilt(part = null) {
  const NY = RULES.NET_Y, TOP = 2.24, BOT = 1.24;
  const [X0, X1] = part || [-0.9, 9.9];
  const L = Math.max(-0.5, X0), R = Math.min(9.5, X1); // 그물 부분
  const seg2 = (a, b) => { ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke(); };
  // 기둥
  ctx.strokeStyle = '#d9dde3';
  for (const px of [-0.9, 9.9]) {
    if (px < X0 - 1e-6 || px > X1 + 1e-6) continue;
    const g = P(px, NY); ctx.lineWidth = Math.max(2, g.k * 0.12); seg2(g, P(px, NY, 2.55));
  }
  if (R <= L) return;
  // 그물
  const q = [P(L, NY, TOP), P(R, NY, TOP), P(R, NY, BOT), P(L, NY, BOT)];
  ctx.fillStyle = 'rgba(15,18,24,0.3)';
  ctx.beginPath(); q.forEach((c, i) => (i ? ctx.lineTo(c.X, c.Y) : ctx.moveTo(c.X, c.Y))); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let x = -0.5; x <= 9.5 + 1e-6; x += 0.25) if (x >= L - 1e-6 && x <= R + 1e-6) seg2(P(x, NY, BOT), P(x, NY, TOP));
  for (let h = BOT; h <= TOP + 1e-6; h += 0.25) seg2(P(L, NY, h), P(R, NY, h));
  // 위·아래 띠
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, scale * 0.08);
  seg2(P(L, NY, TOP), P(R, NY, TOP));
  ctx.lineWidth = Math.max(1, scale * 0.04);
  seg2(P(L, NY, BOT), P(R, NY, BOT));
  // 안테나 (빨강·흰색 줄무늬, 사이드라인 위)
  ctx.lineWidth = Math.max(2, scale * 0.06);
  for (const ax of [0, 9]) {
    if (ax < X0 - 1e-6 || ax > X1 + 1e-6) continue;
    for (let k = 0; k < 8; k++) {
      ctx.strokeStyle = k % 2 ? '#ffffff' : '#e8413c';
      seg2(P(ax, NY, TOP - 0.2 + k * 0.1), P(ax, NY, TOP - 0.1 + k * 0.1));
    }
  }
}

function drawTarget() {
  const { x, y } = game.target;
  ctx.fillStyle = 'rgba(255,210,63,0.25)';
  circle(x, y, game.radius, true);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  circle(x, y, game.radius, false);
  ctx.fillStyle = '#ffd23f';
  circle(x, y, 0.08, true);

  if (game.phase === 'toss' && !isCoach()) { // 줄어드는 타이밍 링은 선수 모드에서만
    const e = (game.ring - game.radius) / game.radius;
    const ok = Math.abs(e) <= RULES.GOOD_WINDOW;
    ctx.strokeStyle = ok ? '#3ecf7a' : '#ffffff';
    ctx.lineWidth = ok ? 5 : 3;
    circle(x, y, game.ring, false);
  }
}

// 팀 옷 색 (js/core/teams.js teamKits). 리베로는 다른 색 옷 (실제 규칙)
const ROW_EDGE = { front: '#ffffff', back: '#14181f' }; // 원 가장자리: 전위 = 흰색, 후위 = 검은색
const isFrontRow = (posNo) => posNo >= 2 && posNo <= 4; // 2·3·4번 자리가 전위
// 밝은 바탕이면 검은 글자, 어두우면 흰 글자
function inkOn(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 170 ? '#14181f' : '#ffffff';
}
let kitMemo = { key: '', kits: null }; // 선수마다 매 화면 불러서, 팀이 그대로면 지난번 것을 써요
function kitOf(team, p) {
  const key = game.teams.our + '|' + game.teams.opp;
  if (kitMemo.key !== key) kitMemo = { key, kits: teamKits(game.teams) };
  const k = kitMemo.kits[team];
  if (isLibero(p)) return { fill: k.libero, text: inkOn(k.libero) };
  return { fill: k.main, text: k.text };
}
// 선수 아래 작은 체력 막대 (절반 아래 노랑, 30% 아래 빨강)
function drawStamina(pos, p) {
  const f = Math.max(0, Math.min(1, p.stamina / staminaMax(p)));
  const c = P(pos.x, pos.y);
  const w = 0.7 * c.k, h = 0.09 * c.k + 1;
  // 이름(drawName) 바로 아래. 화면 기준이라 코트를 뒤집어도 선수 아래쪽이에요
  const left = c.X - w / 2, top = nameTop(c) + Math.max(9, c.k * 0.26) + 2; // 화면에서 왼쪽부터 차요
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = f < SQUAD_RULES.CPU_SUB_LOW ? '#ff5d5d' : f < SQUAD_RULES.LOW ? '#ffd23f' : '#5fd08a';
  ctx.fillRect(left, top, w * f, h);
}
// 선수 키(m)
const heightM = (p) => ((p && p.height) || 180) / 100;

// 선수 발밑 바닥 표시: 그림자, 전위(흰색)/후위(검은색) 고리, 서버·공 다루는 선수 노란 고리
function drawFloorMarks(e, lit = false) {
  const { pos } = e;
  if (!lit) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    circle(pos.x, pos.y, 0.3, true);
  }
  ctx.strokeStyle = e.front ? ROW_EDGE.front : ROW_EDGE.back;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = Math.max(1.5, scale * 0.06);
  circle(pos.x, pos.y, 0.42, false);
  ctx.globalAlpha = 1;
  if (e.hi) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    circle(pos.x, pos.y, 0.55, false);
  }
}

// 탑뷰 사람 한 명의 바탕: 그림자 + 색 원
const TOP_R = 0.42, TOP_STAFF_R = 0.5; // 원 반지름 (m): 선수 / 주심·감독 (글자가 들어가게 조금 커요)
const TOP_REF_X = 10.6; // 주심 자리: 세로 화면에서 안 잘리게 네트 기둥 쪽으로
function topDisc(pos, color, r = TOP_R) {
  const c = P(pos.x, pos.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(c.X + 0.08 * c.k, c.Y + 0.1 * c.k, r * c.k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  circle(pos.x, pos.y, r, true);
  return c;
}
// 탑뷰 주심과 감독: 원 안에 글자. 주심 = 흰 옷에 남색 테두리, 감독 = 남색 정장에 팀 색 테두리 (12/24 사용자)
function drawTopStaff() {
  const r = TOP_STAFF_R;
  const one = (o, name, fill, edge, text) => {
    const half = portMode ? canvas.width / dpr / 2 / scale - r - 0.05 : 99; // 세로 화면 양옆에서 안 잘리게
    const pos = arenaToCourt(Math.max(4.5 - half, Math.min(4.5 + half, o.x)), o.y), c = topDisc(pos, fill, r), w = 0.08;
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(2, w * scale);
    circle(pos.x, pos.y, r - w / 2, false);
    ctx.fillStyle = text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontOf(9, scale * 0.35);
    ctx.fillText(name, c.X, c.Y + 1);
  };
  one({ x: TOP_REF_X, y: REFEREE.Y }, '주심', REFEREE.WEAR.shirt, REFEREE.WEAR.trim, REFEREE.WEAR.trim);
  const color = crowdTeams();
  for (const o of benchStaff()) if (o.how === 'stand') one(o, '감독', BENCH.SUIT.shirt, color[o.team], '#ffffff');
}

// 탑뷰 선수: 옷 색 원 + 전위/후위 띠 + 등번호, 이름은 원 아래 (도트 그림 전의 초창기 모양. 12/24 사용자: 탑뷰는 원으로)
function drawTopPlayer(e) {
  const { pos, p, kit } = e, r = TOP_R, band = 0.1;
  const c = topDisc(pos, kit.fill);
  // 가장자리 띠: 전위(흰색) / 후위(검은색). 흰 옷에서도 보이게 띠 안쪽·바깥쪽에 얇은 어두운 선
  ctx.strokeStyle = e.front ? ROW_EDGE.front : ROW_EDGE.back;
  ctx.lineWidth = band * scale;
  circle(pos.x, pos.y, r - band / 2, false);
  ctx.strokeStyle = 'rgba(10,14,20,0.55)';
  ctx.lineWidth = 1;
  circle(pos.x, pos.y, r - band, false);
  circle(pos.x, pos.y, r, false);
  if (e.hi) { // 서버 · 지금 공을 다루는 선수
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    circle(pos.x, pos.y, r + 0.1, false);
  }
  ctx.fillStyle = kit.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontOf(10, scale * 0.42);
  ctx.fillText(p.num, c.X, c.Y + 1);
  drawName(pos, p);
}

// 선수가 바라보는 곳 (코트 좌표)
function lookOfPlayer(e, pos) {
  if (game.phase === 'swap') return swapLook(e.team + ':' + e.i, pos);
  if (inRally() || e.team === 'opp') return lookAt(pos, e.facing != null ? e.facing : e.i);
  if (game.phase === 'oppServe') return oppServeSpot();
  return { x: pos.x, y: pos.y - 5 }; // 우리 서브 전후: 네트 쪽
}
// 선수가 화면에서 어느 쪽을 보는지: 'back'(화면 위쪽을 봄 = 등이 보임) 'front' 'left' 'right'
function facingDir(e, pos, look = lookOfPlayer(e, pos)) {
  if (e.touch) return e.touch.dir;
  const a = P(pos.x, pos.y), b = P(look.x, look.y);
  const dx = b.X - a.X, dy = b.Y - a.Y;
  if (Math.abs(dy) >= Math.abs(dx) * 0.7) return dy < 0 ? 'back' : 'front';
  return dx > 0 ? 'right' : 'left';
}

// 발걸음: 1초에 달리기 한 바퀴(두 걸음)를 BASE + PER_M × 빠르기(m/초) 번. BACK = 이보다 느리면 공을 보면서 뒷걸음(옆걸음 그림)
const STEP = { BASE: 0.8, PER_M: 0.3, BACK: 2.5, HOLD: 0.12 };
// 움직이는 빠르기와 발걸음(step, 1 = 한 바퀴): 지난번 그린 위치와 비교 (게임 시계 기준, 멈춰 있으면 그대로). { vx, vy } m/초
const motion = new Map();
function velocityOf(key, pos) {
  const t = now();
  const m = motion.get(key);
  if (!m) { motion.set(key, { x: pos.x, y: pos.y, t, vx: 0, vy: 0, step: 0 }); return { vx: 0, vy: 0, step: 0 }; }
  const dt = t - m.t;
  if (dt > 0.03) {
    const k = dt > 0.5 ? 0 : 0.6;
    m.vx = m.vx * (1 - k) + ((pos.x - m.x) / dt) * k;
    m.vy = m.vy * (1 - k) + ((pos.y - m.y) / dt) * k;
    m.step += dt * (STEP.BASE + STEP.PER_M * Math.hypot(m.vx, m.vy)); // 빨리 뛸수록 발도 빨리
    m.x = pos.x; m.y = pos.y; m.t = t;
  }
  return { vx: m.vx, vy: m.vy, step: m.step };
}
// 달리기 / 옆으로 걷기 / 서 있음: 보는 방향과 움직이는 방향이 거의 직각이면 사이드 스텝
//  turn = 뛰는 쪽을 보는 그림이 있는 선수: 보는 쪽 반대로 천천히 가면 뒷걸음, 빠르면 그쪽으로 돌아서 달려요
function moveKind(v, look, pos, turn = false) {
  const sp = Math.hypot(v.vx, v.vy);
  if (sp < 0.6) return null;
  const lx = look.x - pos.x, ly = look.y - pos.y, ll = Math.hypot(lx, ly) || 1;
  const cos = (v.vx * lx + v.vy * ly) / (ll * sp), along = Math.abs(cos);
  if (turn && cos < 0 && sp < STEP.BACK) return 'shuffle';
  return along < 0.45 && sp < 4.5 ? 'shuffle' : 'run';
}

// 몸을 돌리거나 걸음을 바꾸는 건 STEP.HOLD 초 넘게 이어질 때만 (방향이 순간순간 깜빡이지 않게)
const steadyMem = new Map();
function steady(key, pos, look, move) {
  const id = move + facingDir({}, pos, look), t = now(), off = { x: look.x - pos.x, y: look.y - pos.y };
  const m = steadyMem.get(key);
  if (!m || m.id === id || t < m.t || t - m.t > 0.5) { steadyMem.set(key, { id, move, off, t, want: id, since: t }); return { look, move }; } // t = 마지막으로 그린 때
  m.t = t;
  if (m.want !== id) { m.want = id; m.since = t; }
  if (t - m.since >= STEP.HOLD) { Object.assign(m, { id, move, off }); return { look, move }; }
  return { look: { x: pos.x + m.off.x, y: pos.y + m.off.y }, move: m.move };
}

// 도트 선수 세우기 (js/view/sprites.js)
let spriteBoxes = []; // 이번 화면에서 선수 그림이 차지한 곳 (js/view/hover.js 가 마우스로 선수를 고를 때)
//  actorState: 지금 동작·보는 곳·점프 높이. sideX = 공이 코트 x 로 어느 쪽인지(+/-)
function actorState(e) {
  const { pos, p } = e;
  const pose = e.walkTo ? null : poseAt(e.team, e.i);
  const seed = ((e.i * 0.37) + (e.team === 'opp' ? 0.5 : 0)) % 1;
  const sideX = pose && pose.side ? Math.sign(pose.side) : (seed < 0.5 ? -1 : 1); // 모르면 선수마다 정해진 쪽
  const key = e.team + ':' + e.i, v = velocityOf(key, pos), turn = artRuns(p);
  // 때리거나 블록하는 동안은 공이 어디 있든 네트 쪽을 봐요 (공을 맞히는 선수는 touch 가 방향을 정해요)
  const net = pose && /^(spike|tip|block)$/.test(pose.kind) ? { x: pos.x, y: netAhead(e.team, pos.y) } : null;
  let look = e.walkTo || net || lookOfPlayer(e, pos), move = moveKind(v, look, pos, turn);
  if (turn && !pose) {
    if (move === 'run') look = { x: pos.x + v.vx * 5, y: pos.y + v.vy * 5 }; // 달릴 때는 뛰는 쪽을 봐요
    ({ look, move } = steady(key, pos, look, move));
  }
  const fr = spriteFrame(pose, move, now(), seed, v.step);
  if (fr.move) { // 화면에서 움직이는 쪽 (+1 오른쪽, -1 왼쪽). 거의 앞뒤로만 갈 때는 지난번 쪽 그대로
    const m = motion.get(key), a = P(pos.x, pos.y), dX = P(pos.x + v.vx, pos.y + v.vy).X - a.X;
    if (Math.abs(dX) > a.k * Math.hypot(v.vx, v.vy) * 0.3) m.going = Math.sign(dX);
    fr.going = m.going || 1;
  }
  return { pose, look, fr, sideX, lift: poseLift(pose, p) + fr.hop, kit: kitOf(e.team, p), touch: e.walkTo ? null : touchFace(e.team, e.i) }; // touch = 공에 닿는 중이면 고정할 방향 (js/view/touch.js)
}
// 얼굴을 화면 어느 쪽으로 돌릴지 (+1 오른쪽, -1 왼쪽): 보는 곳(랠리 중엔 공)이 화면에서 왼쪽/오른쪽 어디인지.
//  거의 정면(바로 앞·뒤)이면 지난번 쪽을 그대로 써요 (좌우로 깜빡이지 않게). 처음엔 코트 가운데 쪽을 봐요
const faceMem = new Map();
function faceSide(e, pos, base) {
  const key = e.team + ':' + e.i;
  if (e.touch) { faceMem.set(key, e.touch.face); return e.touch.face; }
  if (e.fr && e.fr.keep && faceMem.has(key)) return faceMem.get(key); // 몸을 던지거나 넘어지는 동안은 돌아눕지 않아요
  if (e.fr && e.fr.lie && e.sideX && !CAMS[display.cam].side) { const f = flipped ? -e.sideX : e.sideX; faceMem.set(key, f); return f; } // 공이 떨어지는 쪽으로 몸을 던져요
  const dx = P(e.look.x, e.look.y).X - base.X;
  const tol = Math.max(3, base.k * 0.5);
  let f = faceMem.get(key);
  if (Math.abs(dx) > tol) f = Math.sign(dx);
  else if (f == null) f = P(RULES.COURT_W / 2, pos.y).X >= base.X ? 1 : -1;
  faceMem.set(key, f);
  return f;
}
function drawSpritePlayer(e) {
  const { pos, p } = e;
  const base = P(pos.x, pos.y);
  const vz = vzAt(base);
  const sideScreen = flipped ? -e.sideX : e.sideX; // 공이 화면에서 어느 쪽인지 (몸 던지기·옆 리시브 방향)
  const box = blitSprite(p, e.kit, base.X, base.Y - e.lift * vz, vz, facingDir(e, pos, e.look), e.fr, sideScreen, faceSide(e, pos, base));
  if (!e.bench) spriteBoxes.push({ team: e.team, i: e.i, Y: base.Y, ...box });
}
// 입체 도트 선수가 화면에서 차지하는 네모 (마우스로 고를 때)
function box3d(e) {
  const f = P(e.pos.x, e.pos.y), hd = P(e.pos.x, e.pos.y, heightM(e.p) + e.lift);
  const w = 0.35 * f.k * CAMS[display.cam].VZ;
  return { team: e.team, i: e.i, Y: f.Y, x0: f.X - w, x1: f.X + w, y0: hd.Y, y1: f.Y + 2 };
}

// 이름이 시작하는 높이: 발 바로 아래, 탑뷰는 원 아래
const nameTop = (c) => c.Y + (tiltOn() ? 0 : c.k * 0.5) + Math.max(4, c.k * 0.12);
// 이름 (발밑): 화면에서 발 바로 아래에 써요. 코트를 뒤집어도 늘 선수 아래쪽이라 몸을 안 가려요
function drawName(pos, p) {
  const c = P(pos.x, pos.y);
  const size = Math.max(9, Math.round(c.k * 0.26)); // 정수로: 줌인 중에 크기가 매번 달라지면 글자를 새로 만드느라 느려요
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `${size}px sans-serif`;
  const Y = nameTop(c);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(10,16,28,0.7)';
  ctx.strokeText(`${p.num} ${p.name}`, c.X, Y);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillText(`${p.num} ${p.name}`, c.X, Y);
}

// 공: 바닥 그림자 + 높이만큼 위로 그린 공
function drawBallAt(x, y, h, rot = null, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  if (alpha === 1) circle(x, y, 0.16, true);
  const c = P(x, y, h);
  const R = tiltOn() ? Math.max(3, c.k * 0.17 * (1 + h * 0.03)) : (0.2 + h * 0.02) * scale;
  ctx.fillStyle = '#fff6c7';
  ctx.beginPath(); ctx.arc(c.X, c.Y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2459c4';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (rot !== null && alpha === 1) {
    // 공의 줄무늬: 돌아가는 속도로 회전이 보여요 (플로터는 거의 안 돌아요)
    const rr = R * 0.9;
    ctx.beginPath();
    ctx.moveTo(c.X - Math.cos(rot) * rr, c.Y - Math.sin(rot) * rr);
    ctx.lineTo(c.X + Math.cos(rot) * rr, c.Y + Math.sin(rot) * rr);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 공 (위치는 js/core/scene.js 의 ballView)
function drawBall(hd = false) {
  const v = ballView();
  if (v.cross) {
    // 낙하 지점 표시
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    const c = P(v.cross.x, v.cross.y), L = c.X, T = c.Y, k = c.k * 0.22;
    ctx.beginPath(); ctx.moveTo(L - k, T - k); ctx.lineTo(L + k, T + k);
    ctx.moveTo(L + k, T - k); ctx.lineTo(L - k, T + k); ctx.stroke();
  }
  if (hd && display.streak) return; // 지나온 길은 빛줄기로 (js/view/hd2d.js)
  for (const b of v.balls) if (!(hd && b.alpha === 1)) drawBallAt(b.x, b.y, b.h, b.rot, b.alpha);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 서브 알림 상자 자리. 보통은 코트 너비만큼 크게, 중계 줌인 때는 서버를 안 가리게 반대쪽 아래에 작게
//  u = 글자 크기 기준 (1m 가 몇 픽셀)
function announceBox(top, tall, server) {
  const W = canvas.width / dpr, H = canvas.height / dpr;
  if (!topSide() && (!tvSide() || tvShot() === 'wide')) return { bx: W * 0.08, bw: W * 0.84, by: top, bh: scale * tall, u: scale };
  const slide = topSide() || CAMS[display.cam].slide; // 서브 때 코트 전체가 보여서, 코트를 덜 가리게 더 작게 더 아래에
  const u = slide ? Math.max(13, Math.min(28, H / 28)) : Math.max(16, Math.min(30, H / 15));
  const bw = Math.min(W * 0.44, u * 14), bh = u * tall;
  const bx = P(server.x, server.y).X < W / 2 ? W * 0.97 - bw : W * 0.03;
  return { bx, by: H - bh - (landMode ? (slide ? 46 : 64) : 8), bw, bh, u };
}

// 선수 자율: 선수가 고른 서브를 2초 동안 크게 보여줌
function drawAnnounce() {
  if (game.phase !== 'announce' || !game.announce) return;
  const { bx, by, bw, bh, u } = announceBox(P(4.5, 11.2).Y, 3.6, ourServeSpot());
  const mid = bx + bw / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb0c8';
  ctx.font = `${u * 0.5}px sans-serif`;
  ctx.fillText(`선수 자율 · ${game.announce.who}`, mid, by + bh * 0.25);
  ctx.fillStyle = '#ffd23f';
  ctx.font = `800 ${u * 0.85}px sans-serif`;
  ctx.fillText(game.announce.what, mid, by + bh * 0.55);
  ctx.fillStyle = '#eef3fa';
  ctx.font = `${u * 0.45}px sans-serif`;
  const left = Math.max(0, COACH.ANNOUNCE_TIME - (now() - game.phaseStart));
  ctx.fillText(`서브로 갈게요! (${left.toFixed(1)}초)`, mid, by + bh * 0.82);
}

// 상대 서브 전: 누가 무슨 서브를 하는지 상대 코트 위에 보여줌
function drawOppAnnounce() {
  if (game.phase !== 'oppServe' || !game.pending || game.oppWait) return; // 고르는 중에는 아래 고르기 창이 보여요
  const o = game.pending;
  const { bx, by, bw, bh, u } = announceBox(P(4.5, 1.6).Y, 3.2, oppServeSpot());
  const mid = bx + bw / 2;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc6c6';
  ctx.font = `${u * 0.5}px sans-serif`;
  ctx.fillText(`🔴 상대 서브 · ${o.who}`, mid, by + bh * 0.28);
  ctx.fillStyle = '#ff9f9f';
  const text = `${o.what} ${o.lv || o.stars || ''}`;
  let fs = u * 0.8;
  ctx.font = `800 ${fs}px sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > bw - 20) { fs *= (bw - 20) / w; ctx.font = `800 ${fs}px sans-serif`; } // 상자보다 길면 글자를 줄여요
  ctx.fillText(text, mid, by + bh * 0.68);
}
