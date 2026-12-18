// =====================================================================
//  그리기 파일 (지금은 위에서 내려다본 2D 캔버스)
//  - 게임 상태(js/core/)를 "읽기만" 해서 코트·선수·공·원들을 그려요. 상태를 바꾸지 않아요.
//  - 선수·공 위치 계산은 js/core/scene.js 에 있어요. 여기는 "어떻게 보이게 할지"만.
//  - 그래픽을 도트 그림 / 2.5D / 다른 엔진으로 바꿀 때는 이 파일을 새로 만들면 돼요.
// =====================================================================

// 결과 기호별 색 (우리 서버 입장: 노랑 = 아주 좋음, 빨강 = 아쉬움)
const GRADE_COLOR = {
  '=': '#ffd23f', '/': '#7be07b', '-': '#b6e3a8', '!': '#cfd6e0',
  '+': '#ff9f5a', '#': '#ff5d5d', 'E': '#a58bff',
};

// 화면에 보이는 영역(m): 코트 바깥 여유 공간 포함
const VIEW = { x0: -2.2, x1: 11.2, y0: -3, y1: 21.4 };

// 화면에 무엇을 보여줄지 (계산에는 영향 없음)
const display = {
  showRecv: load('vb_showrecv_v1', true), // 리시브 원들을 화면에 보여줄지 (전체 켜기/끄기)
  // 범위별로 보여줄지: 서브 전 예측, 낙하 예상, 리시브 범위, 다이빙 범위, 수비 인지 범위, 겹친 곳, 토스 공격 자리, 공격 목표
  layers: { pre: true, post: true, rng: true, dive: true, aware: true, mc: true, toss: true, atk: true, ...load('vb_layers_v1', {}) },
  flip: load('vb_flip_v1', false), // 세트마다 코트 바꾸기 (켜면 실제처럼 우리 팀이 위·아래로 바뀌어요)
};
// 지금 코트가 바뀌어 있는지 (우리 팀이 위쪽): 2·4세트, 5세트는 한 팀이 8점을 내면 바꿔요
//  계산(js/core)은 늘 우리 팀이 아래인 좌표 그대로이고, 화면에 그릴 때만 180° 돌려요
let flipped = false;
function courtFlipped() {
  if (!display.flip) return false;
  const m = match;
  let f = (m.setNo - 1) % 2 === 1;
  if (m.setNo >= MATCH_RULES.MAX_SETS && Math.max(m.score.our, m.score.opp) >= 8) f = !f;
  return f;
}

const canvas = document.getElementById('court');
const ctx = canvas.getContext('2d');
let scale = 20, dpr = 1;

// ---------- 화면 크기 맞추기 ----------
function resize() {
  const stage = document.getElementById('stage');
  const w = stage.clientWidth, h = stage.clientHeight;
  const vw = VIEW.x1 - VIEW.x0, vh = VIEW.y1 - VIEW.y0;
  scale = Math.min(w / vw, h / vh);
  dpr = window.devicePixelRatio || 1;
  canvas.style.width = vw * scale + 'px';
  canvas.style.height = vh * scale + 'px';
  canvas.width = Math.round(vw * scale * dpr);
  canvas.height = Math.round(vh * scale * dpr);
}

// 미터 → 화면 픽셀 (코트가 바뀌어 있으면 코트 가운데를 기준으로 180° 돌려요)
const sx = (x) => ((flipped ? 9 - x : x) - VIEW.x0) * scale;
const sy = (y) => ((flipped ? 18 - y : y) - VIEW.y0) * scale;
// 미터로 정한 네모 (x, y 에서 w, h 만큼) 칠하기·테두리 (돌려도 맞게)
function rectM(x, y, w, h, stroke = false, pad = 0) {
  const a = sx(x), b = sx(x + w), c = sy(y), d = sy(y + h);
  const args = [Math.min(a, b), Math.min(c, d), Math.abs(b - a) + pad, Math.abs(d - c) + pad];
  stroke ? ctx.strokeRect(...args) : ctx.fillRect(...args);
}
// 화면 픽셀 → 미터 (터치한 곳)
function toCourt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = (clientX - rect.left) / scale + VIEW.x0, y = (clientY - rect.top) / scale + VIEW.y0;
  return flipped ? { x: 9 - x, y: 18 - y } : { x, y };
}

// ---------- 그리기 ----------
// ---------- 그리기 ----------
function draw() {
  flipped = courtFlipped();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = canvas.width / dpr, H = canvas.height / dpr;

  // 바깥(프리존)
  ctx.fillStyle = '#1f5f8b';
  ctx.fillRect(0, 0, W, H);

  // 코트
  ctx.fillStyle = '#e0894a';
  rectM(0, 0, 9, 18);

  // 라인
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.08);
  rectM(0, 0, 9, 18, true);
  line(0, 6, 9, 6); line(0, 12, 9, 12); // 어택 라인

  // 지난 서브 낙하 지점
  for (const h of game.history) {
    ctx.fillStyle = GRADE_COLOR[h.key];
    ctx.globalAlpha = 0.55;
    circle(h.x, h.y, 0.16, true);
  }
  ctx.globalAlpha = 1;

  // 감독 모드: 9구역, 목적타 대상 표시
  if (isCoach()) drawCoachOverlay();

  // 네트 바로 앞: 이 서브로는 떨어뜨릴 수 없는 곳 (감독 모드는 ⑤ 단계에서만)
  if (game.phase === 'aim' && game.profile && (!isCoach() || game.order.step === 5)) {
    const g = game.profile.minGap;
    ctx.fillStyle = 'rgba(20,30,50,0.35)';
    rectM(0, RULES.NET_Y - g, 9, g);
  }

  // 목표 원
  if (game.target && game.phase !== 'result' && !inRally()) drawTarget();
  if (game.phase === 'result' && game.target && !inRally()) {
    ctx.globalAlpha = 0.35; drawTarget(); ctx.globalAlpha = 1;
  }

  // 수비 인지 범위 겹친 곳, 궤적 예측 원들 (서브 전 예측 범위, 서브 후 낙하 예상 범위)
  // (랠리 중에는 서브 리시브 때의 원들은 숨겨요)
  const oppServing = game.phase === 'oppServe';
  if (display.showRecv && !inRally() && !oppServing) { if (display.layers.mc) drawOverlap(); drawPredictions(); }

  const rt = inRally() ? rallyT() : 0;
  const rangeMark = inRally() ? activeMarks(rt).find((m) => m.type === 'range') : null;

  drawSetterRun(oppServing);

  // 우리 선수
  game.our.forEach((p, i) => {
    const pos = ourPos(i);
    const active = rangeMark && rangeMark.team === 'our' && rangeMark.idx === i;
    if (display.showRecv && ((rangeMark && rangeMark.team === 'our') || oppServing)) drawRanges(pos, p, active);
    drawPlayer(pos, p, kitOf('our', p), isFrontRow(posOf(match.rot.our, i)), (!inRally() && !oppServing && i === game.serverIdx) || active);
    if (!inRally()) drawStamina(pos, p);
    if (inRally()) drawFacing(pos, 'our:' + i);
    if (!inRally()) drawPosBadge(pos, posOf(match.rot.our, i));
    drawTags(pos, inRally() ? rallyTags('our:' + i, rt) : []);
  });

  // 상대 선수
  game.opp.forEach((_, i) => {
    const p = receiverPos(i);
    const active = inRally() ? !!(rangeMark && rangeMark.team === 'opp' && rangeMark.idx === i)
      : oppServing ? i === match.rot.opp[0]
      : !!(game.shot && game.shot.rec && game.shot.rec.receiverIndex === i);
    if (display.showRecv && !oppServing && (!inRally() || (rangeMark && rangeMark.team === 'opp'))) drawRanges(p, game.opp[i], active);
    drawPlayer(p, game.opp[i], kitOf('opp', game.opp[i]), isFrontRow(posOf(match.rot.opp, i)), active);
    if (!inRally()) drawStamina(p, game.opp[i]);
    drawFacing(p, inRally() ? 'opp:' + i : i);
    if (!inRally()) drawPosBadge(p, posOf(match.rot.opp, i));
    const tags = [];
    if (game.panic[i]) tags.push('😵 당황');
    if (inRally()) tags.push(...rallyTags('opp:' + i, rt));
    else { const st = receiverStatus(i); if (st) tags.push(st); }
    drawTags(p, tags);
  });

  // 네트 (위에서 본 모습)
  drawNet();
  if (inRally()) drawRallyMarks(rt);

  // 공
  drawBall();
  drawHoverRing(); // 마우스를 올린 선수 (js/view/hover.js)

  drawAnnounce(); // 선수 자율: 고른 서브 글자
  drawOppAnnounce(); // 상대 서브: 누가 무슨 서브
  if (game.autoPlay && game.autoPlay.fast) drawFastCover(W, H); // 결과만 보기: 코트를 가리고 점수만
  if (clock.paused) drawPaused(W, H);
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

// 로테이션 자리 번호 (1~6) 작은 동그라미: 서브 전에만 보여요
function drawPosBadge(pos, n) {
  const x = pos.x - 0.42, y = pos.y - 0.42, r = 0.21;
  ctx.fillStyle = 'rgba(10,18,32,0.85)';
  circle(x, y, r, true);
  ctx.strokeStyle = n === 1 ? '#ffd23f' : 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  circle(x, y, r, false);
  ctx.fillStyle = n === 1 ? '#ffd23f' : '#ffffff';
  ctx.font = `700 ${Math.max(8, scale * 0.28)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(n, sx(x), sy(y) + 0.5);
}

// ---------- 랠리 그리기 (js/core/rally.js 의 타임라인) ----------
function drawTags(p, tags) {
  if (!tags.length) return;
  ctx.fillStyle = '#ffd23f';
  ctx.font = `700 ${Math.max(9, scale * 0.36)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(tags.join(' '), sx(p.x), sy(p.y - 0.75));
}
// 글자 + 어두운 배경
function boxLabel(text, x, y, color) {
  ctx.font = `700 ${Math.max(9, scale * 0.34)}px sans-serif`;
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(10,18,32,0.75)';
  roundRect(sx(x) - w / 2, sy(y) - scale * 0.25, w, scale * 0.5, 6); ctx.fill();
  label(text, x, y, color);
}
function drawRallyMarks(t) {
  const tl = game.shot.tl;
  for (const m of activeMarks(t)) {
    if (m.layer && !display.layers[m.layer]) continue;
    if (m.type === 'spot') {
      ctx.strokeStyle = m.on ? '#ffd23f' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = m.on ? 2.5 : 1.5;
      dashed(true); circle(m.x, m.y, 0.5, false); dashed(false);
      const up = m.y < RULES.NET_Y ? -0.85 : 0.85;
      boxLabel(m.label + ' 자리', m.x, m.y + up, m.on ? '#ffd23f' : 'rgba(255,255,255,0.8)');
    } else if (m.type === 'circle') {
      ctx.strokeStyle = m.color; ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(255,107,74,0.15)';
      circle(m.x, m.y, m.r, true); circle(m.x, m.y, m.r, false);
    } else if (m.type === 'line') {
      ctx.strokeStyle = m.color; ctx.lineWidth = 2;
      if (m.dash) dashed(true);
      line(m.x1, m.y1, m.x2, m.y2);
      dashed(false);
    } else if (m.type === 'x') {
      drawX(m.x, m.y, m.k || 0.25, m.color, 3);
    } else if (m.type === 'text') {
      let { x, y } = m;
      if (m.follow) { const p = tlPos(tl, m.follow, t); x = p.x; y = p.y + m.dy; }
      if (m.box) boxLabel(m.text, x, y, m.color);
      else label(m.text, x, y, m.color);
    }
  }
}

// ---------- 리시브 원 그리기 ----------
const PRE_COLOR = '#7fd3ff';   // 서브 전 예측 범위
const POST_COLOR = '#c59bff';  // 서브 후 낙하 예상 범위

function dashed(on) { ctx.setLineDash(on ? [scale * 0.18, scale * 0.14] : []); }

// 세 겹 원: 몸쪽(안) / 리시브 범위(가운데) / 다이빙 범위(바깥, 점선)
function drawRanges(pos, r, active) {
  const rg = RULES.receiveRanges(r);
  const L = display.layers;
  ctx.globalAlpha = active ? 0.9 : 0.4;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  if (L.rng) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    circle(pos.x, pos.y, rg.recv, true);
    circle(pos.x, pos.y, rg.recv, false);
  }
  if (L.dive) {
    dashed(true);
    circle(pos.x, pos.y, rg.dive, false);
    dashed(false);
  }
  // 수비 인지 범위 (가장 바깥, 점점이)
  if (L.aware) {
    ctx.globalAlpha = active ? 0.7 : 0.3;
    ctx.setLineDash([2, scale * 0.2]);
    circle(pos.x, pos.y, rg.aware, false);
    dashed(false);
  }
  ctx.globalAlpha = 1;
}

// 수비 인지 범위가 두 명 이상 겹치는 곳 = 미스커뮤니케이션이 생길 수 있는 곳 (초록)
function drawOverlap() {
  const G = OVERLAP_GRID;
  const cells = overlapCells();
  ctx.fillStyle = 'rgba(70,230,110,0.28)';
  for (const [x, y] of cells) rectM(x - G / 2, y - G / 2, G, G, false, 0.5);
}

// 선수 시야 방향 (공 또는 서버 쪽을 봄)
function drawFacing(pos, key) {
  const look = lookAt(pos, key);
  const dx = look.x - pos.x, dy = look.y - pos.y, d = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  line(pos.x + (dx / d) * 0.42, pos.y + (dy / d) * 0.42, pos.x + (dx / d) * 0.7, pos.y + (dy / d) * 0.7);
}

function drawX(x, y, k, color, width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  const X = sx(x), Y = sy(y), K = k * scale;
  ctx.beginPath(); ctx.moveTo(X - K, Y - K); ctx.lineTo(X + K, Y + K);
  ctx.moveTo(X + K, Y - K); ctx.lineTo(X - K, Y + K); ctx.stroke();
}

function label(text, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.max(9, scale * 0.32)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sx(x), sy(y));
}

function drawPredictions() {
  // 토스 중: 받을 것 같은 선수(목표 중심에서 가장 가까운 선수)의 서브 전 예측 범위만
  if (game.phase === 'toss' && game.pres) {
    if (!display.layers.pre) return;
    const near = game.opp.map((r, i) => ({ i, d: dist(r, game.target) })).sort((a, b) => a.d - b.d)[0].i;
    game.pres.forEach((pr, i) => {
      if (i !== near) return;
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = PRE_COLOR; ctx.lineWidth = 1.5;
      dashed(true); circle(pr.x, pr.y, pr.r, false); dashed(false);
      drawX(pr.x, pr.y, 0.12, PRE_COLOR, 1.5);
      label(game.opp[i].num, pr.x + 0.3, pr.y - 0.3, PRE_COLOR);
      ctx.globalAlpha = 1;
    });
    return;
  }
  const plan = game.shot && game.shot.rec && game.shot.rec.plan;
  if (!plan) return;
  const pre = plan.pre;

  // 서브 친 뒤: 받는 선수의 서브 전 예측 범위
  if (pre && display.layers.pre) {
    ctx.strokeStyle = PRE_COLOR; ctx.lineWidth = 2;
    dashed(true); circle(pre.x, pre.y, pre.r, false); dashed(false);
    drawX(pre.x, pre.y, 0.15, PRE_COLOR);
    label('서브 전 예측', pre.x, pre.y + pre.r + 0.3, PRE_COLOR);

    // 역동작 판정선: 리시버 → 서브 전 예측 중심, 좌우 45°
    const st = plan.start;
    const a = Math.atan2(pre.y - st.y, pre.x - st.x);
    const L = 3.2;
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = plan.wrongFoot ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = 1.2;
    dashed(true);
    for (const s of [-1, 1]) {
      const b = a + s * RULES.WRONG_FOOT_ANGLE * Math.PI / 180;
      line(st.x, st.y, st.x + Math.cos(b) * L, st.y + Math.sin(b) * L);
    }
    dashed(false);
    ctx.globalAlpha = 1;
  }

  // 서브 후 낙하 예상 범위: 공이 떨어질 때가 가까울수록 작아짐
  if (!display.layers.post) return;
  const p = flightProgress();
  const c = RULES.predAt(plan.post, p);
  ctx.fillStyle = 'rgba(197,155,255,0.15)';
  circle(c.x, c.y, c.r, true);
  ctx.strokeStyle = POST_COLOR; ctx.lineWidth = 2;
  circle(c.x, c.y, c.r, false);
  drawX(c.x, c.y, 0.15, POST_COLOR);
  // 최초 낙하 예상 중심 (역동작 판정에 쓰인 점)
  ctx.fillStyle = POST_COLOR;
  circle(plan.post.c0.x, plan.post.c0.y, 0.09, true);
  if (game.phase !== 'flight') label(plan.thinksIn ? '낙하 예측 (인)' : '낙하 예측 (아웃)', c.x, c.y + c.r + 0.3, POST_COLOR);
}

// 서브 전: 리시브하는 팀의 세터가 서브가 맞자마자 뛰어갈 길 (점선 화살표, js/core/formation.js)
function drawSetterRun(oppServing) {
  if (inRally() || !game.form) return;
  const ours = oppServing;
  if (!ours && !['aim', 'announce', 'toss'].includes(game.phase)) return;
  const f = game.form[ours ? 'our' : 'opp'];
  if (!f || f.runner == null) return;
  const from = ours ? ourPos(f.runner) : receiverPos(f.runner);
  const to = flip(ours ? 'our' : 'opp', RALLY_RULES.SETTER_SPOT);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([scale * 0.15, scale * 0.12]);
  line(from.x, from.y, to.x, to.y);
  ctx.setLineDash([]);
  circle(to.x, to.y, 0.22, false);
  ctx.fillStyle = 'rgba(255, 210, 63, 0.9)';
  circle(to.x, to.y, 0.07, true);
  ctx.restore();
}

function line(x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(sx(x1), sy(y1)); ctx.lineTo(sx(x2), sy(y2)); ctx.stroke();
}
function circle(x, y, r, fill) {
  ctx.beginPath(); ctx.arc(sx(x), sy(y), r * scale, 0, Math.PI * 2);
  fill ? ctx.fill() : ctx.stroke();
}

function drawNet() {
  const y = sy(RULES.NET_Y), h = scale * 0.35;
  ctx.fillStyle = 'rgba(20,20,20,0.35)';
  ctx.fillRect(Math.min(sx(-0.5), sx(9.5)), y - h / 2, 10 * scale, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  for (let x = -0.5; x <= 9.5; x += 0.25) {
    ctx.beginPath(); ctx.moveTo(sx(x), y - h / 2); ctx.lineTo(sx(x), y + h / 2); ctx.stroke();
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, scale * 0.1);
  ctx.beginPath(); ctx.moveTo(sx(-0.5), y - h / 2); ctx.lineTo(sx(9.5), y - h / 2); ctx.stroke();
  ctx.fillStyle = '#ddd';
  for (const px of [-0.9, 9.6]) ctx.fillRect(Math.min(sx(px), sx(px + 0.3)), y - h, scale * 0.3, h * 2);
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

  if (game.phase === 'toss') {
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
function kitOf(team, p) {
  const k = teamKits(game.teams)[team];
  if (isLibero(p)) return { fill: k.libero, text: inkOn(k.libero) };
  return { fill: k.main, text: k.text };
}
// 선수 아래 작은 체력 막대 (절반 아래 노랑, 30% 아래 빨강)
function drawStamina(pos, p) {
  const f = Math.max(0, Math.min(1, p.stamina / staminaMax(p)));
  const w = 0.7 * scale, h = 0.09 * scale + 1;
  const left = sx(pos.x) - w / 2, top = Math.min(sy(pos.y + 1.04), sy(pos.y + 1.04 + 0.09)); // 화면에서 왼쪽부터 차요
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = f < SQUAD_RULES.CPU_SUB_LOW ? '#ff5d5d' : f < SQUAD_RULES.LOW ? '#ffd23f' : '#5fd08a';
  ctx.fillRect(left, top, w * f, h);
}
function drawPlayer(pos, p, kit, front, highlight) {
  const r = 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  circle(pos.x + 0.08, pos.y + 0.1, r, true);
  ctx.fillStyle = kit.fill;
  circle(pos.x, pos.y, r, true);
  // 가장자리 띠: 전위/후위 색. 흰 옷에서도 보이게 띠 안쪽·바깥쪽에 얇은 어두운 선
  const band = 0.1;
  ctx.strokeStyle = front ? ROW_EDGE.front : ROW_EDGE.back;
  ctx.lineWidth = band * scale;
  circle(pos.x, pos.y, r - band / 2, false);
  ctx.strokeStyle = 'rgba(10,14,20,0.55)';
  ctx.lineWidth = 1;
  circle(pos.x, pos.y, r - band, false);
  circle(pos.x, pos.y, r, false);
  // 서버·지금 공을 다루는 선수: 바깥에 노란 고리
  if (highlight) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    circle(pos.x, pos.y, r + 0.1, false);
  }
  ctx.fillStyle = kit.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(10, scale * 0.42)}px sans-serif`;
  ctx.fillText(p.num, sx(pos.x), sy(pos.y) + 1);
  ctx.font = `${Math.max(9, scale * 0.34)}px sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(p.name, sx(pos.x), sy(pos.y + r + 0.35));
}

// 공: 바닥 그림자 + 높이만큼 위로 그린 공
function drawBallAt(x, y, h, rot = null, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  if (alpha === 1) circle(x, y, 0.18, true);
  const by = y - h * 0.45;
  const r = 0.2 + h * 0.02;
  ctx.fillStyle = '#fff6c7';
  circle(x, by, r, true);
  ctx.strokeStyle = '#2459c4';
  ctx.lineWidth = 1.5;
  circle(x, by, r, false);
  if (rot !== null && alpha === 1) {
    // 공의 줄무늬: 돌아가는 속도로 회전이 보여요 (플로터는 거의 안 돌아요)
    const cx = sx(x), cy = sy(by), rr = r * scale * 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(rot) * rr, cy - Math.sin(rot) * rr);
    ctx.lineTo(cx + Math.cos(rot) * rr, cy + Math.sin(rot) * rr);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 공 (위치는 js/core/scene.js 의 ballView)
function drawBall() {
  const v = ballView();
  if (v.cross) {
    // 낙하 지점 표시
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    const L = sx(v.cross.x), T = sy(v.cross.y), k = scale * 0.22;
    ctx.beginPath(); ctx.moveTo(L - k, T - k); ctx.lineTo(L + k, T + k);
    ctx.moveTo(L + k, T - k); ctx.lineTo(L - k, T + k); ctx.stroke();
  }
  for (const b of v.balls) drawBallAt(b.x, b.y, b.h, b.rot, b.alpha);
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

// ---------- 감독 모드: 코트 위 표시 ----------
function drawCoachOverlay() {
  const o = game.order;
  if (game.phase === 'aim' && o.how === 'coach') {
    // 9구역 (구역 지정을 골랐을 때)
    if (o.kind === 'zone') {
      for (let z = 1; z <= 9; z++) {
        const r = zoneRect(z);
        const on = o.zone === z;
        ctx.fillStyle = on ? 'rgba(255,210,63,0.35)' : 'rgba(255,255,255,0.06)';
        rectM(r.x0, r.y0, 3, 3);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        rectM(r.x0, r.y0, 3, 3, true);
        ctx.setLineDash([]);
        ctx.globalAlpha = on ? 1 : 0.7;
        ctx.fillStyle = on ? '#ffd23f' : '#ffffff';
        ctx.font = `800 ${scale * 0.9}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(z, sx(r.x0 + 1.5), sy(r.y0 + 1.5));
        ctx.globalAlpha = 1;
      }
    }
    // 목적타 대상 선수
    if (o.kind === 'target') {
      const list = o.player != null ? [o.player] : game.opp.map((_, i) => i);
      list.forEach((i) => {
        const p = game.opp[i];
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = o.player != null ? 3 : 1.5;
        ctx.globalAlpha = o.player != null ? 1 : 0.6;
        ctx.setLineDash([5, 4]);
        circle(p.x, p.y, COACH.TARGET_NEAR, false);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      });
    }
  }
}

// 선수 자율: 선수가 고른 서브를 2초 동안 크게 보여줌
function drawAnnounce() {
  if (game.phase !== 'announce' || !game.announce) return;
  const W = canvas.width / dpr;
  const bx = W * 0.08, bw = W * 0.84, by = sy(11.2), bh = scale * 3.6;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb0c8';
  ctx.font = `${scale * 0.5}px sans-serif`;
  ctx.fillText(`선수 자율 · ${game.announce.who}`, W / 2, by + bh * 0.25);
  ctx.fillStyle = '#ffd23f';
  ctx.font = `800 ${scale * 0.85}px sans-serif`;
  ctx.fillText(game.announce.what, W / 2, by + bh * 0.55);
  ctx.fillStyle = '#eef3fa';
  ctx.font = `${scale * 0.45}px sans-serif`;
  const left = Math.max(0, COACH.ANNOUNCE_TIME - (now() - game.phaseStart));
  ctx.fillText(`서브로 갈게요! (${left.toFixed(1)}초)`, W / 2, by + bh * 0.82);
}

// 상대 서브 전: 누가 무슨 서브를 하는지 상대 코트 위에 보여줌
function drawOppAnnounce() {
  if (game.phase !== 'oppServe' || !game.pending || game.oppWait) return; // 고르는 중에는 코트 위 고르기 창이 보여요
  const o = game.pending;
  const W = canvas.width / dpr;
  const bx = W * 0.08, bw = W * 0.84, by = sy(1.6), bh = scale * 3.2;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc6c6';
  ctx.font = `${scale * 0.5}px sans-serif`;
  ctx.fillText(`🔴 상대 서브 · ${o.who}`, W / 2, by + bh * 0.28);
  ctx.fillStyle = '#ff9f9f';
  const text = `${o.what} ${o.stars}`;
  let fs = scale * 0.8;
  ctx.font = `800 ${fs}px sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > bw - 20) { fs *= (bw - 20) / w; ctx.font = `800 ${fs}px sans-serif`; } // 상자보다 길면 글자를 줄여요
  ctx.fillText(text, W / 2, by + bh * 0.68);
}
