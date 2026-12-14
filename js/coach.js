// =====================================================================
//  감독 모드 파일 (서브)
//  - 감독은 선수를 직접 조종하지 않고, 서브 전에 "지시"만 내려요.
//  - 서브 전 선택 순서 (메모 그대로)
//      ① 선수 자율 / 감독 지시
//      ② (감독 지시) 목적타 지시 / 구역 지정
//      ③ 목적타 대상 선수 고르기 / 9구역 중 하나 고르기
//      ④ 세부 지시 (위험을 감수하는 선택, 안 골라도 됨)
//      ⑤ 서브 종류 / 강도
//  - 그다음은 선수가 알아서 서브해요. 타이밍은 선수의 서브 능력(정확도)에 따라 가끔 miss 가 나요.
//    (miss 확률 계산은 rules.js 의 autoTiming)
//  - 숫자는 전부 "임시값"이에요. 밸런스는 나중에 여기서 고치면 됩니다.
// =====================================================================

const COACH = {
  ANNOUNCE_TIME: 2,      // 선수 자율: 선수가 고른 서브를 글자로 보여주는 시간(초)
  AUTO_BEST_CHANCE: 0.7, // 선수 자율: 가장 강한 서브를 고를 확률 (나머지 30%는 다른 보유 서브 중 랜덤)
  AUTO_STRONG_CHANCE: 0.7, // 선수 자율: 공격(강하게) 70%, 안정(안정적으로) 30%
  TARGET_NEAR: 1.0,      // 목적타: 대상 선수 중심에서 이 거리(m) 안에 서브 원 중심을 랜덤으로
  EDGE_IN: 0.3,          // 사이드라인·뒷라인에 붙일 때 원 중심을 라인 안쪽 몇 m에 둘지 (원 일부가 밖으로 나가서 아웃 위험)
  BODY_DIST: 0.8,        // 선수 몸쪽: 공이 대상 선수가 서 있던 곳에서 이 거리(m) 안에 떨어지면 "몸쪽 서브"
  BODY_PENALTY: 8,       // 몸쪽 서브: 상대 리시브 감소
};

// ④ 세부 지시 (위험을 감수하고 노리는 곳)
//  - 뒷라인과 네트 가까이는 같이 고를 수 없어요.
//  - 선수 몸쪽은 위치가 선수 몸으로 정해져서 다른 세부 지시와 같이 고를 수 없어요.
const DETAILS = [
  { id: 'side', name: '사이드라인에 붙이기', tip: '아웃 위험↑' },
  { id: 'long', name: '뒷라인에 길게', tip: '아웃 위험↑' },
  { id: 'net', name: '네트 가까이', tip: '네트 위험↑' },
  { id: 'body', name: '선수 몸쪽으로', tip: '빗나가면 효과 없음' },
];
const DETAIL_CLASH = { long: ['net', 'body'], net: ['long', 'body'], side: ['body'], body: ['side', 'long', 'net'] };

// ---------- 9구역 ----------
//  상대 코트(9m × 9m)를 3 × 3 으로 나눠요. 화면에서 보이는 그대로 번호를 붙여요.
//    네트 쪽 줄: 1 2 3 / 가운데 줄: 4 5 6 / 뒷라인 쪽 줄: 7 8 9 (왼쪽 → 오른쪽)
function zoneRect(z) {
  const row = Math.floor((z - 1) / 3), col = (z - 1) % 3;
  return { x0: col * 3, x1: col * 3 + 3, y0: RULES.NET_Y - (row + 1) * 3, y1: RULES.NET_Y - row * 3 };
}
function zoneAt(x, y) {
  if (x < 0 || x > RULES.COURT_W || y < 0 || y > RULES.NET_Y) return null;
  const col = Math.min(2, Math.floor(x / 3));
  const row = Math.min(2, Math.floor((RULES.NET_Y - y) / 3));
  return row * 3 + col + 1;
}

const newOrder = () => ({ step: 1, how: null, kind: null, player: null, zone: null, detail: {} });

// ---------- 선수 자율: 서브 고르기 ----------
// 가장 강한 서브 = 보유 서브 중 "강하게" 쳤을 때 속도가 가장 빠른 서브
function strongestServe(p) {
  const own = SERVE_ORDER.filter((id) => p.skills[id]);
  return own.slice().sort((a, b) => serveProfile(p, b, 'strong').speed - serveProfile(p, a, 'strong').speed)[0];
}
function autoPick(p) {
  const best = strongestServe(p);
  const others = SERVE_ORDER.filter((id) => p.skills[id] && id !== best);
  const id = (others.length && Math.random() >= COACH.AUTO_BEST_CHANCE)
    ? others[Math.floor(Math.random() * others.length)] : best;
  const mode = Math.random() < COACH.AUTO_STRONG_CHANCE ? 'strong' : 'stable';
  return { id, mode };
}

// 몸쪽 서브의 대상 선수 번호(index): 목적타면 그 선수, 구역이면 구역 한가운데에 가장 가까운 선수
function bodyTargetIndex() {
  const o = game.order;
  if (o.kind === 'target') return o.player;
  const z = zoneRect(o.zone);
  const c = { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 };
  return game.opp.map((r, i) => ({ i, d: dist(r, c) })).sort((a, b) => a.d - b.d)[0].i;
}

// ---------- 서브 원의 중심 정하기 ----------
function coachTarget() {
  const o = game.order;
  const maxY = RULES.NET_Y - game.profile.minGap; // 이 서브로 떨어뜨릴 수 있는 가장 네트 가까운 곳
  let c;
  if (o.how === 'auto') {
    c = { x: Math.random() * RULES.COURT_W, y: Math.random() * maxY }; // 서브 가능한 곳 어디든 랜덤
  } else if (o.kind === 'target') {
    c = randomInCircle(game.opp[o.player], COACH.TARGET_NEAR, Math.random);
  } else {
    const z = zoneRect(o.zone);
    c = { x: z.x0 + Math.random() * 3, y: z.y0 + Math.random() * 3 };
  }
  const d = o.detail || {};
  if (d.body) {
    const p = game.opp[bodyTargetIndex()];
    c = { x: p.x, y: p.y };
  } else {
    if (d.side) c.x = c.x < RULES.COURT_W / 2 ? COACH.EDGE_IN : RULES.COURT_W - COACH.EDGE_IN;
    if (d.long) c.y = COACH.EDGE_IN;
    if (d.net) c.y = maxY;
  }
  c.x = Math.max(0, Math.min(RULES.COURT_W, c.x));
  c.y = Math.max(0, Math.min(maxY, c.y));
  return c;
}

// 지시 내용을 한 줄로 (결과 화면에 보여줌)
function orderText() {
  const o = game.order;
  if (o.how === 'auto') return '선수 자율';
  const what = o.kind === 'target'
    ? `목적타 → ${game.opp[o.player].num}번 ${game.opp[o.player].name}`
    : `구역 ${o.zone}번`;
  const ds = DETAILS.filter((d) => o.detail[d.id]).map((d) => d.name);
  return `감독 지시: ${what}` + (ds.length ? ` · ${ds.join(', ')}` : '');
}

// ---------- 진행 ----------
function startAutoServe() {
  const p = server();
  const pick = autoPick(p);
  game.serveId = pick.id;
  game.mode = pick.mode;
  refreshProfile();
  game.target = coachTarget();
  const def = SERVES[pick.id];
  game.announce = {
    who: `${p.num}번 ${p.name}`,
    what: def.name + (def.canPower ? ` · ${POWER_MODES[pick.mode].label}` : ''),
  };
  game.phase = 'announce';
  game.phaseStart = now();
  setHint(`${game.announce.who} 선수가 고른 서브: ${game.announce.what}`);
  renderCoach();
}

function beginCoachServe() {
  refreshProfile();
  game.target = coachTarget();
  startToss();
}

function coachAction(act, val) {
  const o = game.order;
  if (game.phase !== 'aim') return;
  if (act === 'restart') game.order = newOrder();
  else if (act === 'auto') { o.how = 'auto'; startAutoServe(); return; }
  else if (act === 'coach') { o.how = 'coach'; o.step = 2; }
  else if (act === 'kind') { o.kind = val; o.step = 3; }
  else if (act === 'player') { o.player = +val; o.step = 4; }
  else if (act === 'zone') { o.zone = +val; o.step = 4; }
  else if (act === 'detail') {
    if (o.detail[val]) delete o.detail[val];
    else { o.detail[val] = true; (DETAIL_CLASH[val] || []).forEach((k) => delete o.detail[k]); }
  } else if (act === 'next') o.step = 5;
  else if (act === 'go') { beginCoachServe(); return; }
  renderCoach();
}

// 코트를 눌러서 ③ 고르기 (구역 / 목적타 대상 선수)
function coachTap(x, y) {
  const o = game.order;
  if (game.phase !== 'aim' || o.step !== 3) return;
  if (o.kind === 'zone') {
    const z = zoneAt(x, y);
    if (z) coachAction('zone', z);
  } else if (o.kind === 'target') {
    const near = game.opp.map((r, i) => ({ i, d: dist(r, { x, y }) })).sort((a, b) => a.d - b.d)[0];
    if (near.d < 1.2) coachAction('player', near.i);
  }
}

// ---------- 화면: 선택 버튼 ----------
const coachPanelEl = document.getElementById('coachPanel');
const STEP_HINT = {
  1: '① 서브를 선수에게 맡길까요, 감독이 지시할까요?',
  2: '② 어떤 지시를 내릴까요?',
  3: '③ 고르세요 (버튼이나 코트를 눌러도 돼요)',
  4: '④ 세부 지시 (위험을 감수하는 선택, 안 골라도 돼요)',
  5: '⑤ 서브 종류와 강도를 고르고 서브!',
};

function renderCoach() {
  const coach = isCoach();
  const o = game.order;
  const ordering = coach && game.phase === 'aim';
  coachPanelEl.hidden = !ordering;
  // 선수 모드에서 쓰는 서브 종류/강도 버튼은 감독 모드에서는 ⑤ 단계에서만 보여요
  // 상대 서브 차례(상대 서브 · 그 랠리 · 다음이 상대 서브인 결과 화면)에는 숨겨요 (js/match.js)
  const oppTurn = game.phase === 'oppServe' || (game.phase === 'rally' && game.shot && game.shot.oppServe)
    || (game.phase === 'result' && !nextIsOurs());
  const showPick = !oppTurn && (!coach || (ordering && o.step === 5));
  document.getElementById('servePick').hidden = !showPick;
  document.getElementById('powerPick').hidden = !showPick;
  document.getElementById('serveInfo').hidden = !showPick;
  btn.hidden = coach && !(ordering && o.step === 5) && game.phase !== 'result';
  if (!coach) return;
  if (ordering && o.step === 5) setButton('서브 지시!', false);
  if (!ordering) return;

  const b = (act, val, text, on = false, small = '') =>
    `<button class="pick${on ? ' on' : ''}" data-act="${act}" data-val="${val}">${small ? `<small>${small}</small>` : ''}${text}</button>`;
  let path = '';
  if (o.how === 'coach') {
    const parts = ['감독 지시'];
    if (o.kind) parts.push(o.kind === 'target' ? '목적타' : '구역 지정');
    if (o.player != null) parts.push(`${game.opp[o.player].num}번 ${game.opp[o.player].name}`);
    if (o.zone) parts.push(`${o.zone}번 구역`);
    if (o.step === 5) {
      const ds = DETAILS.filter((d) => o.detail[d.id]).map((d) => d.name);
      parts.push(ds.length ? ds.join(', ') : '세부 지시 없음');
    }
    path = `<p class="coach-path">${parts.join(' › ')} <button class="link" data-act="restart">처음부터</button></p>`;
  }
  let rows = '';
  if (o.step === 1) {
    rows = `<div class="pick-row">${b('auto', '', '선수 자율', false, '선수가 알아서')}${b('coach', '', '감독 지시', false, '내가 정함')}</div>`;
  } else if (o.step === 2) {
    rows = `<div class="pick-row">${b('kind', 'target', '목적타 지시', false, '선수 노리기')}${b('kind', 'zone', '구역 지정', false, '9구역')}</div>`;
  } else if (o.step === 3 && o.kind === 'target') {
    rows = `<div class="pick-grid three">${game.opp.map((r, i) => b('player', i, r.name, false, r.num + '번')).join('')}</div>`;
  } else if (o.step === 3) {
    rows = `<div class="pick-grid three">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((z) => b('zone', z, z + '번', false,
      z <= 3 ? '네트 쪽' : z <= 6 ? '가운데' : '뒷라인 쪽')).join('')}</div>`;
  } else if (o.step === 4) {
    rows = `<div class="pick-grid two">${DETAILS.map((d) => b('detail', d.id, d.name, !!o.detail[d.id], d.tip)).join('')}</div>
      <div class="pick-row">${b('next', '', Object.keys(o.detail).length ? '다음 ▶' : '세부 지시 없이 다음 ▶')}</div>`;
  }
  coachPanelEl.innerHTML = path + rows;
  setHint(STEP_HINT[o.step]);
}

coachPanelEl.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el) coachAction(el.dataset.act, el.dataset.val);
});

// ---------- 화면: 코트 위 표시 ----------
function drawCoachOverlay() {
  const o = game.order;
  if (game.phase === 'aim' && o.how === 'coach') {
    // 9구역 (구역 지정을 골랐을 때)
    if (o.kind === 'zone') {
      for (let z = 1; z <= 9; z++) {
        const r = zoneRect(z);
        const on = o.zone === z;
        ctx.fillStyle = on ? 'rgba(255,210,63,0.35)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(sx(r.x0), sy(r.y0), 3 * scale, 3 * scale);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(sx(r.x0), sy(r.y0), 3 * scale, 3 * scale);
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
