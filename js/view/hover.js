// =====================================================================
//  선수 능력 카드 파일 (마우스를 올리거나, 폰에서 꾹 누르면 보여요)
//  - 우리가 서브할 때: 상대 선수 → 수비(리시브·블로킹) 능력, 우리 선수 → 공격(서브·공격) 능력
//  - 상대가 서브할 때 (우리가 리시브): 반대로 상대 선수 → 공격 능력, 우리 선수 → 수비 능력
//  - 랠리 중·결과 화면에서는 그 랠리를 누가 서브했는지로 정해요.
//  - 게임 상태는 "읽기만" 해요. 계산은 바꾸지 않아요.
// =====================================================================

const HOVER = {
  PICK_R: 0.75,      // 선수 가운데에서 이 거리(m) 안이면 그 선수를 가리킨 걸로 봐요
  HOLD_MS: 400,      // 폰: 이만큼 꾹 누르면 카드가 떠요
  MOVE_PX: 12,       // 폰: 누른 채로 이만큼 움직이면 꾹 누르기가 아니에요
};

const hoverCard = document.createElement('div');
hoverCard.id = 'hoverCard';
hoverCard.hidden = true;
document.getElementById('courtWrap').appendChild(hoverCard);

// 지금 카드를 띄우는 곳: { x, y = 화면 좌표, touch = 폰에서 꾹 눌러서 띄웠는지 }
let hoverAt = null;
let hoverKey = '';       // 같은 내용이면 다시 그리지 않으려고
let hoverPick = null;    // 지금 가리키는 선수 { team, i }
let press = null;        // 폰: 꾹 누르는 중 { timer, x, y, court }

// ---------- 지금 누가 서브하는 랠리인지 ----------
function weServe() {
  if (game.phase === 'oppServe') return false;
  if (game.shot) return !game.shot.oppServe;
  return match.serving !== 'opp';
}

// ---------- 화면 좌표에 있는 선수 찾기 ----------
function playerAt(clientX, clientY) {
  // 먼저 서 있는 선수 그림 위를 가리켰는지 (앞에 있는 선수부터)
  const rect = canvas.getBoundingClientRect();
  const X = clientX - rect.left, Y = clientY - rect.top;
  const hit = spriteBoxes.filter((b) => X >= b.x0 && X <= b.x1 && Y >= b.y0 && Y <= b.y1).sort((a, b) => b.Y - a.Y)[0];
  if (hit) return { team: hit.team, i: hit.i };
  const c = toCourt(clientX, clientY);
  let best = null, bestD = HOVER.PICK_R;
  const check = (team, i, pos) => {
    const d = Math.hypot(pos.x - c.x, pos.y - c.y);
    if (d < bestD) { bestD = d; best = { team, i }; }
  };
  game.our.forEach((_, i) => check('our', i, ourPos(i)));
  game.opp.forEach((_, i) => check('opp', i, receiverPos(i)));
  return best;
}

// ---------- 카드 내용 ----------
// 1~10 능력치 막대
function statBar(label, v, max = 10, unit = '') {
  const f = Math.max(0, Math.min(1, v / max));
  return `<div class="hc-row"><span class="hc-lab">${label}</span>
    <span class="hc-bar"><i style="width:${Math.round(f * 100)}%"></i></span><b>${v}${unit}</b></div>`;
}
function textRow(label, text) {
  return `<div class="hc-row"><span class="hc-lab">${label}</span><span class="hc-txt">${text}</span></div>`;
}
// 이번 경기 기록 줄 (없으면 null). 읽기만 해요
function boxLine(team, p) {
  const b = match.box;
  if (!b || b.teams.our !== game.teams.our || b.teams.opp !== game.teams.opp) return null;
  return b.p[team][baseOf(p).num] || null;
}

function attackHtml(p, L) {
  const main = p.main && SERVES[p.main] && p.skills[p.main];
  const reach = reachOf(p);
  let h = '';
  if (main) h += textRow('메인 서브', `${SERVES[p.main].name} Lv${p.skills[p.main].lv}`);
  h += textRow('쓰는 손', HAND_LABEL[handOf(p)]);
  h += statBar('서브 정확도', p.acc, 100);
  h += statBar('서브 파워', p.pow, 100);
  h += statBar('공격', p.spike);
  if (p.setter || p.pos === 'S') h += statBar('토스', p.toss);
  h += textRow('공격 타점', `${reach.running}cm <small>(키 ${p.height})</small>`);
  if (L) {
    h += '<div class="hc-sub">이번 경기</div>';
    h += textRow('공격', `${L.kill}/${L.atk} 성공 (${pct(L.kill, L.atk)}%) · 범실 ${L.atkE}`);
    h += textRow('서브', `에이스 ${L.ace} · 범실 ${L.svE} (시도 ${L.sv})`);
  }
  return h;
}
function defenseHtml(p, L) {
  const reach = reachOf(p);
  let h = '';
  h += statBar('리시브 기술', p.skill);
  h += statBar('스텝', p.step);
  h += statBar('반사신경', p.reflex);
  h += statBar('민첩성', p.agility);
  h += statBar('궤적 예측', p.predict);
  h += statBar('팀워크', p.teamwork);
  h += statBar('블로킹', p.block);
  h += textRow('블로킹 타점', `${reach.standJump}cm <small>(키 ${p.height})</small>`);
  if (L) {
    h += '<div class="hc-sub">이번 경기</div>';
    h += textRow('리시브', `정확 ${L.recOk}/${L.rec} · 효율 ${pct(L.recOk - L.recE, L.rec)}%`);
    h += textRow('디그', `${L.dig}/${L.digA} 성공 · 블로킹 득점 ${L.blk}`);
  }
  return h;
}

function cardHtml(team, i) {
  const p = game[team][i];
  const atk = (team === 'our') === weServe();
  const L = boxLine(team, p);
  const st = Math.max(0, Math.round(p.stamina));
  const tag = team === 'our' ? '🔵' : '🔴';
  return `<div class="hc-head ${team}">${tag} <b>${p.num} ${escapeHtml(p.name)}</b>
      <span class="hc-pos">${POS_LABEL[p.pos] || p.pos || ''}</span></div>
    <div class="hc-kind ${atk ? 'atk' : 'def'}">${atk ? '⚔️ 공격 능력' : '🛡️ 수비 능력'}
      <small>${weServe() ? '우리 서브 차례' : '상대 서브 차례'}</small></div>
    ${statBar('체력', st, staminaMax(p))}
    ${atk ? attackHtml(p, L) : defenseHtml(p, L)}`;
}

// ---------- 카드 위치 (가리킨 곳 근처, 코트 밖으로 안 나가게) ----------
function placeCard() {
  const wrap = document.getElementById('courtWrap').getBoundingClientRect();
  const w = hoverCard.offsetWidth, h = hoverCard.offsetHeight;
  const gap = hoverAt.touch ? 28 : 14; // 폰은 손가락에 안 가리게 조금 더 멀리
  let x = hoverAt.x - wrap.left + gap;
  let y = hoverAt.y - wrap.top - h - gap; // 기본은 위쪽
  if (x + w > wrap.width) x = hoverAt.x - wrap.left - w - gap;
  if (x < 0) x = Math.max(0, (wrap.width - w) / 2);
  if (y < 0) y = hoverAt.y - wrap.top + gap; // 위에 자리가 없으면 아래쪽
  y = Math.max(0, Math.min(wrap.height - h, y));
  hoverCard.style.left = x + 'px';
  hoverCard.style.top = y + 'px';
}

// ---------- 매 프레임: 선수가 움직여도 맞는 선수를 보여줘요 (js/main.js) ----------
function updateHover() {
  const off = !hoverAt || currentTab !== 'game' || (game.autoPlay && game.autoPlay.fast);
  if (off && hoverAt && hoverAt.touch) hoverAt = null; // 다른 메뉴로 가면 폰 카드는 닫아요
  // 폰에서 꾹 누른 카드는 그 선수에 고정, 마우스는 매번 그 자리에 있는 선수
  const pick = off ? null : hoverAt.touch ? hoverPick : playerAt(hoverAt.x, hoverAt.y);
  hoverPick = pick;
  if (!pick) {
    if (!hoverCard.hidden) { hoverCard.hidden = true; hoverKey = ''; }
    return;
  }
  const p = game[pick.team][pick.i];
  const key = [pick.team, pick.i, p.num, weServe(), Math.round(p.stamina), match.score.our, match.score.opp].join('|');
  if (key !== hoverKey) {
    hoverKey = key;
    hoverCard.innerHTML = cardHtml(pick.team, pick.i);
    hoverCard.hidden = false;
  }
  placeCard();
}

// 가리키고 있는 선수에 노란 점선 원 (js/view/draw.js 의 draw 끝에서 불러요)
function drawHoverRing() {
  if (!hoverPick || hoverCard.hidden) return;
  const pos = hoverPick.team === 'our' ? ourPos(hoverPick.i) : receiverPos(hoverPick.i);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  circle(pos.x, pos.y, 0.62, false);
  ctx.setLineDash([]);
}

// ---------- 마우스: 올리면 보이고, 코트 밖으로 나가면 숨겨요 ----------
canvas.addEventListener('pointermove', (ev) => {
  if (ev.pointerType === 'mouse') { hoverAt = { x: ev.clientX, y: ev.clientY, touch: false }; return; }
  if (press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > HOVER.MOVE_PX) pressCancel(true);
});
canvas.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') hoverAt = null; });

// ---------- 폰: 선수를 꾹 누르면 카드, 짧게 누르면 원래 누르기 ----------
// 코트를 눌렀을 때 js/view/input.js 가 먼저 불러요. true 면 원래 누르기는 잠깐 미뤄요
function pressStart(ev, court) {
  if (ev.pointerType === 'mouse') return false;
  // 폰 카드가 떠 있으면: 이번 누르기는 카드 닫기만 (서브 타이밍 누르기는 그대로)
  if (hoverAt && hoverAt.touch) {
    hoverAt = null;
    if (game.phase !== 'toss') return true;
  }
  if (game.phase === 'toss') return false; // 서브 타이밍은 바로
  const pick = playerAt(ev.clientX, ev.clientY);
  if (!pick) return false;
  press = { x: ev.clientX, y: ev.clientY, court, timer: setTimeout(() => {
    hoverPick = pick;
    hoverAt = { x: press.x, y: press.y, touch: true };
    press = null;
  }, HOVER.HOLD_MS) };
  return true;
}
// 꾹 누르기 전에 손을 떼거나 움직였으면: 원래 누르기를 그대로 해요
function pressCancel(tap) {
  if (!press) return;
  clearTimeout(press.timer);
  const c = press.court;
  press = null;
  if (tap) tapCourt(c.x, c.y);
}
canvas.addEventListener('pointerup', () => pressCancel(true));
canvas.addEventListener('pointercancel', () => pressCancel(false));
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault()); // 꾹 누를 때 메뉴가 뜨지 않게
// 폰 카드가 떠 있을 때 코트 밖(버튼 등)을 눌러도 카드는 닫아요 (그 버튼은 그대로 눌려요)
document.addEventListener('pointerdown', (ev) => {
  if (hoverAt && hoverAt.touch && ev.target !== canvas) hoverAt = null;
}, true);
