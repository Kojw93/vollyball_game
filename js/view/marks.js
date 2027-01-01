// =====================================================================
//  코트 위 표시 파일: 랠리 글자, 리시브 원, 예측 범위, 세터가 뛰는 길
//  - "코트에 보일 것"에서 켜고 끄는 것들이에요. js/view/draw.js 의 draw 가 불러요.
// =====================================================================

// ---------- 랠리 그리기 (js/core/rally.js 의 타임라인) ----------
const TAG_BLOCK_H = 3.45; // m
function drawTags(p, tags, player) {
  if (!tags.length) return;
  const block = tags.some((s) => s.includes('🙌')); // 블록 글자는 뻗은 손 위로: 손에 맞는 공을 가리지 않게
  const c = P(p.x, p.y, !tiltOn() ? 1.65 : block ? TAG_BLOCK_H : heightM(player) + 0.55); // 탑뷰는 원 바로 위
  ctx.fillStyle = '#ffd23f';
  ctx.font = fontOf(9, c.k * 0.36);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tags.join(' '), c.X, c.Y);
}
// 글자 + 어두운 배경
function boxLabel(text, x, y, color, h = 0) {
  const c = P(x, y, h);
  ctx.font = fontOf(9, scale * 0.34);
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(10,18,32,0.75)';
  roundRect(c.X - w / 2, c.Y - scale * 0.25, w, scale * 0.5, 6); ctx.fill();
  label(text, x, y, color, h);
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
      let { x, y } = m, h = 0;
      // 선수를 따라다니는 글자: 위쪽(dy < 0)이면 머리 위, 아래쪽이면 발밑
      if (m.follow) { const p = tlPos(tl, m.follow, t); x = p.x; y = p.y; if (m.dy < 0) h = tiltOn() ? 2.9 : 2.2; else y += m.dy; }
      if (m.box) boxLabel(m.text, x, y, m.color, h);
      else label(m.text, x, y, m.color, h);
    }
  }
  drawBubbles(t);
}

// ---------- 말풍선 (1/1 사용자: 심리전이 잘 보이게) ----------
//  think 속마음(구름, 상대는 못 들어요) · say 말(네모) · alert 속은 선수의 느낌표. 만드는 곳은 js/core/rally.js bubble
function drawBubbles(t) {
  if (!display.layers.talk) return;
  const done = [], s = Math.max(scale, 20);
  for (const m of activeMarks(t)) {
    if (m.type !== 'bubble') continue;
    const [team, i] = m.key.split(':'), alert = m.kind === 'alert', think = m.kind === 'think';
    let c;
    if (team === 'coach') {
      const o = benchStaff().find((q) => q.how === 'stand' && q.team === i);
      if (!o) continue;
      c = arenaP(o.x, o.y, tiltOn() ? 2.1 : 0.4);
    } else {
      const q = tlPos(game.shot.tl, m.key, t);
      c = P(q.x, q.y, !tiltOn() ? (alert ? 0.5 : m.kind === 'say' ? 1.4 : m.from ? 0 : 2.2) : m.from ? 1.9 : alert ? 2.3 : m.kind === 'say' ? TAG_BLOCK_H : 2.9);
    }
    ctx.font = fontOf(10, alert ? s * 0.6 : s * 0.36);
    const H = alert ? s * 0.72 : s * 0.58, w = alert ? H : ctx.measureText(m.text).width + s * 0.4, tail = s * 0.2;
    // 다른 글자(머리 위 상태 글자)보다 위에. 말풍선끼리 겹치면 더 위로 쌓아요
    let mid = c.X;
    if (m.from) { // 네트가 세로인 시점은 네트 반대쪽(블로커를 안 가리게), 나머지는 세터 반대쪽
      const q = tlPos(game.shot.tl, m.key, t), f = tlPos(game.shot.tl, m.from, t), away = P(q.x, q.y + (q.y < RULES.NET_Y ? -2 : 2)).X - P(q.x, q.y).X;
      mid += (Math.abs(away) > s ? Math.sign(away) : P(f.x, f.y).X > c.X ? -1 : 1) * (w / 2 + s * 0.3);
    }
    const box = { x: Math.max(3, Math.min(canvas.width / dpr - w - 3, mid - w / 2)), y: c.Y - s * 0.35 - tail - H, w, h: H };
    for (let k = 0; k < done.length; k++) {
      const q = done[k];
      if (box.x < q.x + q.w && box.x + w > q.x && box.y < q.y + q.h && box.y + H > q.y) { box.y = q.y - H - 2; k = -1; }
    }
    done.push(box);
    const bot = box.y + H, tx = Math.max(box.x + s * 0.2, Math.min(box.x + w - s * 0.2, c.X));
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (t - m.t0) / 0.1, (m.t1 - t) / 0.15));
    ctx.fillStyle = alert ? '#ffd23f' : '#ffffff';
    ctx.strokeStyle = alert ? '#d6322c' : think ? '#8a97ab' : '#1b2a41';
    ctx.lineWidth = 1.5;
    if (think) { // 꼬리 대신 작은 동그라미 둘
      for (const [dy, r] of [[0.09, 0.07], [0.22, 0.045]]) { ctx.beginPath(); ctx.arc(tx, bot + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
    roundRect(box.x, box.y, w, H, think || alert ? H / 2 : s * 0.12); ctx.fill(); ctx.stroke();
    if (!think && !alert) {
      ctx.beginPath(); ctx.moveTo(tx - s * 0.1, bot - 1); ctx.lineTo(tx, bot + tail); ctx.lineTo(tx + s * 0.1, bot - 1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(tx - s * 0.1, bot); ctx.lineTo(tx, bot + tail); ctx.lineTo(tx + s * 0.1, bot); ctx.stroke();
    }
    ctx.fillStyle = alert ? '#d6322c' : '#1b2a41';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(m.text, box.x + w / 2, box.y + H / 2 + 1);
    ctx.restore();
  }
}

// ---------- 공격 범위 (1/1 사용자 디자인) ----------
//  토스가 올라가면 공격수가 칠 수 있는 곳을 상대 코트에 색으로: 분홍(막혔거나 수비가 있음) → 노랑 → 초록(득점하기 좋음)
//  공이 날아가는 동안 부드럽게 바뀌고, 때린 뒤에는 마지막 범위가 남아서 공격수의 판단이 좋았는지 볼 수 있어요 (계산은 js/core/hitting.js range)
const REACH_COLOR = ['255,70,120', '255,120,110', '255,180,80', '240,225,80', '150,230,90', '40,215,95'];
function drawReach(t) {
  if (!display.layers.reach) return;
  const m = activeMarks(t).find((q) => q.type === 'reach');
  if (!m) return;
  const C = HIT_RULES.CELL, F = HIT_RULES.FRAMES, n = Math.round(RULES.COURT_W / C);
  const f = Math.max(0, Math.min(1, (t - m.t0) / Math.max(0.01, m.hit - m.t0)));
  let k = 0;
  while (k < F.length - 2 && f > F[k + 1]) k++;
  const mix = Math.max(0, Math.min(1, (f - F[k]) / (F[k + 1] - F[k]))), a = m.cells[k], b = m.cells[k + 1], fade = Math.min(1, (m.t1 - t) / 0.4);
  for (let i = 0; i < a.length; i++) {
    const on = (a[i] !== '.') * (1 - mix) + (b[i] !== '.') * mix;
    if (on < 0.05) continue;
    const lv = a[i] === '.' ? +b[i] : b[i] === '.' ? +a[i] : Math.round(+a[i] * (1 - mix) + +b[i] * mix);
    const q = flip(m.team, { x: ((i % n) + 0.5) * C, y: RULES.NET_Y + (Math.floor(i / n) + 0.5) * C });
    ctx.fillStyle = `rgba(${REACH_COLOR[lv]},${(0.5 * on * fade).toFixed(2)})`;
    rectM(q.x - C / 2, q.y - C / 2, C, C);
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

// 미스커뮤니케이션이 생길 수 있는 가운데 띠 (초록)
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
  const c = P(x, y), K = k * c.k;
  ctx.beginPath(); ctx.moveTo(c.X - K, c.Y - K); ctx.lineTo(c.X + K, c.Y + K);
  ctx.moveTo(c.X + K, c.Y - K); ctx.lineTo(c.X - K, c.Y + K); ctx.stroke();
}

function label(text, x, y, color, h = 0) {
  if (floorPass) { floorPass.labels.push([text, x, y, color, h, ctx.globalAlpha]); return; }
  const c = P(x, y, h);
  ctx.fillStyle = color;
  ctx.font = fontOf(9, scale * 0.32);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.X, c.Y);
}

function drawPredictions() {
  // 토스 중: 받을 것 같은 선수(목표 중심에서 가장 가까운 선수)의 서브 전 예측 범위만
  if (game.phase === 'toss' && game.pres) {
    if (!display.layers.pre) return;
    const near = game.opp.map((r, i) => ({ i, d: game.form.opp.early[i] ? 99 : dist(r, game.target) })).sort((a, b) => a.d - b.d)[0].i;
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

// 서브 전: 리시브하는 팀의 세터가 서브 동작이 시작되면 뛰어갈 길 (점선 화살표, js/core/formation.js)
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
