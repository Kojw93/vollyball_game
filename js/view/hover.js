// =====================================================================
//  선수 가리키기 파일
//  - 마우스를 올리면: 지금 차례에 맞는 능력만 작은 카드로 (아래 규칙)
//  - 누르면 (폰·마우스): 모든 능력치 창을 열어요 (js/view/ability.js)
//  - 우리가 서브할 때: 상대 선수 → 수비(리시브·블로킹) 능력, 우리 선수 → 공격(서브·공격) 능력
//  - 상대가 서브할 때 (우리가 리시브): 반대로 상대 선수 → 공격 능력, 우리 선수 → 수비 능력
//  - 랠리 중·결과 화면에서는 그 랠리를 누가 서브했는지로 정해요.
//  - 게임 상태는 "읽기만" 해요. 계산은 바꾸지 않아요.
// =====================================================================

const HOVER = {
  PICK_R: 0.75,      // 선수 가운데에서 이 거리(m) 안이면 그 선수를 가리킨 걸로 봐요
  HOLD_MS: 400,      // 이만큼 꾹 누르면 (서브할 곳을 정하는 중에도) 능력치 창이 떠요
  MOVE_PX: 12,       // 누른 채로 이만큼 움직이면 선수 누르기가 아니에요
};

const hoverCard = document.createElement('div');
hoverCard.id = 'hoverCard';
hoverCard.hidden = true;
document.getElementById('courtWrap').appendChild(hoverCard);

// 마우스가 있는 곳 { x, y = 화면 좌표 }
let hoverAt = null;
let hoverKey = '';       // 같은 내용이면 다시 그리지 않으려고
let hoverPick = null;    // 지금 가리키는 선수 { team, i }
let press = null;        // 선수를 누르는 중 { timer, x, y, court, pick }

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

// ---------- 카드 내용 (줄 만들기는 js/view/ability.js) ----------
function attackHtml(p, L) {
  const main = p.main && SERVES[p.main] && p.skills[p.main];
  const reach = reachOf(p);
  let h = '';
  if (main) h += serveBar(p, p.main);
  h += textRow('쓰는 손', HAND_LABEL[handOf(p)]);
  h += statBar('파워', Math.round(powerOf(p)));
  h += statBar('공격 센스', p.atkSense);
  h += statBar('공격 기술', Math.round(ATK_SKILL.level(p)));
  if (p.setter || p.pos === 'S') h += statBar('토스 센스', p.tossSense) + statBar('토스', Math.round(TOSS_RULES.avgLevel(p)));
  h += textRow('공격 타점', `${reach.running} <small>제자리</small> ${reach.standJump}cm`);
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
  h += statBar('수비 센스', p.predict);
  h += statBar('팀워크', p.teamwork);
  h += statBar('블록 센스', p.blkSense);
  h += statBar('블록 기술', p.block);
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

// ---------- 카드 위치 (가리킨 곳 근처, 코트 밖으로 안 나가고 다른 창과 안 겹치게) ----------
function placeCard() {
  const wrap = document.getElementById('courtWrap').getBoundingClientRect();
  const w = hoverCard.offsetWidth, h = hoverCard.offsetHeight, gap = 14;
  const clamp = (v, max) => Math.max(0, Math.min(max, v));
  const mx = hoverAt.x - wrap.left, my = hoverAt.y - wrap.top;
  const others = cardRects(CARD.AVOID);
  // 오른쪽 위 → 왼쪽 위 → 오른쪽 아래 → 왼쪽 아래 → 옆 순서로, 처음으로 안 겹치는 자리 (다 겹치면 첫 자리)
  let first = null, spot = null;
  for (const y0 of [my - h - gap, my + gap, my - h / 2]) {
    for (const x0 of [mx + gap, mx - w - gap]) {
      if (x0 < 0 || x0 + w > wrap.width) continue;
      const x = x0, y = clamp(y0, wrap.height - h);
      const box = { l: wrap.left + x, t: wrap.top + y, r: wrap.left + x + w, b: wrap.top + y + h };
      first = first || { x, y };
      if (!spot && !others.some((o) => boxHit(o, box))) spot = { x, y };
    }
  }
  spot = spot || first || { x: clamp((wrap.width - w) / 2, wrap.width), y: clamp(my + gap, wrap.height - h) };
  hoverCard.style.left = spot.x + 'px';
  hoverCard.style.top = spot.y + 'px';
}

// ---------- 매 프레임: 선수가 움직여도 맞는 선수를 보여줘요 (js/main.js) ----------
function updateHover() {
  // 능력치 창이 떠 있으면 작은 카드는 안 띄워요
  const off = !hoverAt || cardWho || currentTab !== 'game' || (game.autoPlay && game.autoPlay.fast);
  const pick = off ? null : playerAt(hoverAt.x, hoverAt.y);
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

// 가리키고 있거나 능력치 창을 연 선수에 노란 점선 원 (js/view/draw.js 의 draw 끝에서 불러요)
function drawHoverRing() {
  const slot = cardSlot();
  const who = slot >= 0 ? { team: cardWho.team, i: slot } : hoverPick && !hoverCard.hidden ? hoverPick : null;
  if (!who) return;
  const pos = who.team === 'our' ? ourPos(who.i) : receiverPos(who.i);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  circle(pos.x, pos.y, 0.62, false);
  ctx.setLineDash([]);
}

// ---------- 마우스: 올리면 보이고, 코트 밖으로 나가면 숨겨요 ----------
canvas.addEventListener('pointermove', (ev) => {
  if (ev.pointerType === 'mouse') hoverAt = { x: ev.clientX, y: ev.clientY };
  if (press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > HOVER.MOVE_PX) pressEnd('move');
});
canvas.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') hoverAt = null; });

// ---------- 선수를 누르면 모든 능력치 창 ----------
// 상대 코트를 눌러 서브할 곳을 정하는 중인지 (이때 상대 선수를 짧게 누르면 원 놓기, 꾹 누르면 능력치)
const aimingAt = (c) => game.phase === 'aim' && !game.autoPlay && !clock.paused && c.y < RULES.NET_Y - 0.3 && (!isCoach() || game.order.how === 'spot');
// 코트를 눌렀을 때 js/view/input.js 가 먼저 불러요. true 면 원래 누르기(tapCourt)는 안 하거나 미뤄요
function pressStart(ev, court) {
  if (game.phase === 'toss' && !isCoach() && !game.autoPlay) return false; // 서브 타이밍은 바로
  const pick = playerAt(ev.clientX, ev.clientY);
  if (!pick) {
    if (!cardWho || aimingAt(court)) return false;
    closeCard(); // 창이 떠 있을 때 빈 곳을 누르면 닫기만
    return true;
  }
  press = { x: ev.clientX, y: ev.clientY, court, pick, timer: setTimeout(() => pressEnd('hold'), HOVER.HOLD_MS) };
  return true;
}
// how = 'tap' 짧게 누름, 'hold' 꾹 누름, 'move' 누른 채 움직임(선수 누르기가 아님), 'cancel' 취소
function pressEnd(how) {
  if (!press) return;
  clearTimeout(press.timer);
  const { court, pick } = press;
  press = null;
  if (how === 'cancel') return;
  if (how === 'move' || (how === 'tap' && aimingAt(court))) tapCourt(court.x, court.y);
  else openCard(pick.team, pick.i);
}
canvas.addEventListener('pointerup', () => pressEnd('tap'));
canvas.addEventListener('pointercancel', () => pressEnd('cancel'));
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault()); // 꾹 누를 때 메뉴가 뜨지 않게
