// =====================================================================
//  선수 능력치 파일 (한 선수의 모든 능력치를 보여줘요)
//  - 경기 화면: 코트의 선수를 누르면 능력치 창(#playerCard)이 떠요. ✕ 나 코트 빈 곳을 누르면 닫혀요.
//      점수판·중계 글·서브 지시 창·결과 상자 같은 다른 창이 없는 빈 자리를 찾아서 띄우고, 다른 창이 새로 뜨면 비켜요.
//  - 선수단 화면: 이름을 누르면 그 줄 아래에 펼쳐져요 (js/view/squad.js)
//  - 누르기는 js/view/hover.js 가 받아요. 게임 상태는 "읽기만" 해요.
// =====================================================================

// ---------- 능력치 한 줄 (js/view/hover.js 의 작은 카드도 같이 써요) ----------
// 1~20 능력치 막대 (지쳐서 소수가 되면 한 자리까지만)
function statBar(label, v, max = ABILITY.MAX, unit = '') {
  const f = Math.max(0, Math.min(1, v / max));
  return `<div class="hc-row"><span class="hc-lab">${label}</span>
    <span class="hc-bar"><i style="width:${Math.round(f * 100)}%"></i></span><b>${Math.round(v * 10) / 10}${unit}</b></div>`;
}
function textRow(label, text) {
  return `<div class="hc-row"><span class="hc-lab">${label}</span><span class="hc-txt">${text}</span></div>`;
}
// 서브 막대 (12/30 사용자 결정): 한 막대에 정확도와 기술을 다른 색으로 이어서. 언더는 10점 만점이라(다른 서브는 20점) 막대도 절반 길이예요
function serveBar(p, id) {
  const sk = p.skills[id], a = lvOf(sk.a), t = SERVES[id].noTech ? 0 : lvOf(sk.t), w = (v) => `style="width:${(v / serveLvMax(id)) * 100}%"`;
  return `<div class="hc-row"><span class="hc-lab">${SERVES[id].name}</span>
    <span class="hc-two"><span class="hc-bar${SERVES[id].noTech ? ' half' : ''}" title="${serveLvMore(sk, id)}"><i class="sv-a" ${w(a)}></i><i class="sv-t" ${w(t)}></i></span></span><b>${a + t}</b></div>`;
}
// 보기·접기: 접으면 head 줄만, 펼치면 body 도. 펼친 상태는 모든 선수에게 같이 써요
const abOpen = { serve: false, power: false, toss: false, attack: false, tactic: false };
const foldBox = (k, head, body) => `<details class="ab-fold" data-fold="${k}"${abOpen[k] ? ' open' : ''}><summary>${head}</summary><div class="ab-in">${body}</div></details>`;
document.addEventListener('toggle', (e) => {
  const k = e.target.dataset && e.target.dataset.fold;
  if (!k || abOpen[k] === e.target.open) return;
  abOpen[k] = e.target.open;
  cardKey = ''; // 창 높이가 바뀌어서 자리를 다시 봐요
}, true);
const tossName = (id) => TOSSES[id].name.replace(' 토스', '');
// 토스 막대: 레벨(1~20)과 안정적으로 보낼 수 있는 거리
function tossBar(p, id) {
  const lv = TOSS_RULES.level(p, id);
  return `<div class="hc-row"><span class="hc-lab">${tossName(id)}</span><span class="hc-bar"><i style="width:${Math.round((lv / ABILITY.MAX) * 100)}%"></i></span>
    <small class="hc-far" title="안정적으로 보낼 수 있는 거리">${TOSS_RULES.range(p, id).toFixed(1)}m</small><b>${lv}</b></div>`;
}
// 이번 경기 기록 줄 (없으면 null). 읽기만 해요
function boxLine(team, p) {
  const b = match.box;
  if (!b || b.teams.our !== game.teams.our || b.teams.opp !== game.teams.opp) return null;
  return b.p[team][baseOf(p).num] || null;
}

// ---------- 모든 능력치 (묶음마다 한 칸) ----------
//  p = 명단 선수. 지치기 전 원래 능력치를 보여주고, 지쳤으면 지금 몇 % 로 뛰는지 따로 적어요
function abilityHtml(team, p) {
  const r = reachOf(p), rg = RULES.receiveRanges(p), L = boxLine(team, p), mul = fatigueMul(p);
  const at = game.roster[team].indexOf(p), tree = (html, id) => (at < 0 ? html : `<button class="ab-go" data-tree="${team}:${at}:${id}" title="서브 스킬 트리 보기">${html}</button>`); // 누르면 서브 스킬 트리로
  const group = (title, rows) => `<section class="ab-group"><h5>${title}</h5>${rows}</section>`;
  const others = SERVE_ORDER.filter((id) => p.skills[id] && id !== p.main);
  const serves = foldBox('serve', serveBar(p, p.main), others.map((id) => tree(serveBar(p, id), id)).join('')
    + textRow('서브 자리', SERVE_SPOTS[serveSpotOf(p)].label) + '<p class="ab-key"><i class="sv-a"></i>정확도 <i class="sv-t"></i>기술</p>');
  const power = foldBox('power', statBar('파워', Math.round(powerOf(p))), POWER_PARTS.map(([k, n]) => statBar(n, p[k])).join(''));
  // 레벨 · 안정적으로 보낼 수 있는 거리 (근력이 좋을수록 멀리)
  const tosses = TOSS_ORDER.filter((id) => !TOSSES[id].attack && TOSS_RULES.owns(p, id))
    .map((id) => tossBar(p, id)).join('');
  const toss = foldBox('toss', statBar('토스', Math.round(TOSS_RULES.avgLevel(p))), // 평균 레벨 (12/30 사용자 결정: 파워처럼 접기)
    statBar('토스 센스', p.tossSense) + (p.pos === 'S' ? textRow('토스 리듬', RHYTHM_LABEL[rhythmOf(p)]) : '') + tosses);
  // 공격 기술 (1/1 사용자 결정): 접으면 평균, 펼치면 코스 5개와 종류 5개
  const lvBars = (names, lv) => Object.entries(names).map(([k, n]) => statBar(n, lv[k])).join('');
  const attack = foldBox('attack', statBar('공격 기술', Math.round(ATK_SKILL.level(p))),
    `<p class="ab-key">코스 (정확도)</p>${lvBars(COURSE_SKILLS, p.courseLv)}<p class="ab-key">종류 (세기)</p>${lvBars(KIND_SKILLS, p.kindLv)}`
    + (p.pos === 'L' ? '' : textRow('좋아하는 코스', COURSE_SKILLS[ATK_SKILL.prefs(p)[0]])));
  return group('체력', statBar('체력', Math.max(0, Math.round(p.stamina)), staminaMax(p))
      + (mul < 1 ? `<p class="ab-tired">지쳐서 지금은 능력의 ${Math.round(mul * 100)}%로 뛰어요</p>` : ''))
    + group('공격', statBar('공격 센스', p.atkSense) + attack + (p.pos === 'L' || p.pos === 'S' ? '' : textRow('공격 리듬', RHYTHM_LABEL[rhythmOf(p)])))
    + group('블록', statBar('블록 센스', p.blkSense) + statBar('블록 기술', p.block))
    + group('수비', ['skill', 'step', 'reflex', 'agility', 'predict', 'teamwork']
      .map((k) => statBar(OPP_STATS.find(([id]) => id === k)[1], p[k])).join(''))
    + group(at < 0 ? '서브' : tree('서브 ›', p.main), serves) + group('파워', power)
    + group('토스', toss)
    + group('몸 · 타점', textRow('국적', nationOf(p)) + (ageText(p.id) ? textRow('나이', ageText(p.id)) : '') + textRow('키 · 윙스팬', `${p.height}·${p.wingspan}cm`) + textRow('점프력', `${p.jump}cm`) + textRow('쓰는 손', HAND_LABEL[handOf(p)])
      + textRow('러닝 공격', `${r.running}cm`) + textRow('제자리 공격', `${r.standJump}cm`) + textRow('블로킹', `${r.standJump}cm`)
      + textRow('리시브 범위', `${rg.recv.toFixed(1)}m`) + textRow('다이빙 범위', `${rg.dive.toFixed(1)}m`))
    + (L ? group('이번 경기', textRow('공격', `${L.kill}/${L.atk} 성공 (${pct(L.kill, L.atk)}%)`)
      + textRow('서브 에이스', L.ace) + textRow('서브 범실', L.svE)
      + textRow('블로킹', `${L.blk}득점`)
      + textRow('리시브', `정확 ${L.recOk}/${L.rec}`)
      + textRow('디그', `${L.dig}/${L.digA} 성공`)) : '');
}

// ---------- 경기 화면의 능력치 창 ----------
const CARD = {
  // 한 줄에 묶음 몇 칸인지마다 너비(px). min 까지는 좁혀도 돼요 (작은 폰)
  COLS: [{ n: 1, w: 200, min: 200 }, { n: 2, w: 356, min: 304 }, { n: 3, w: 520, min: 480 }, { n: 4, w: 690, min: 640 }, { n: 5, w: 850, min: 700 }],
  GAP: 6,       // 다른 창과 띄우는 거리
  MIN_H: 110,   // 빈 자리가 이보다 낮으면 못 써요
  // 비켜야 하는 다른 창들
  AVOID: ['header', '#scoreBoard', '#speedBox', '#squadToast', '#resultBox', '#squadAlert', '#lineupPanel', '#timeoutBtn', '#hint',
    '#serveOverlay', '#recvOverlay', '#actionBtn', '#replayBar', '#defTip', 'body.more-open #moreBox', 'body:not(.land) #controls'],
  SOFT: ['body:not(.land) #controlsMore', 'body:not(.land) #layers'], // 자리가 모자라면 대신 잠깐 숨기는 것 (세로 화면 맨 아래 버튼들)
};
const cardEl = document.createElement('div');
cardEl.id = 'playerCard';
cardEl.hidden = true;
document.body.appendChild(cardEl);
let cardWho = null;   // 보고 있는 선수 { team, p = 명단 선수 }
let cardKey = '';     // 같은 내용이면 다시 그리지 않으려고
let cardSig = '';     // 다른 창들의 자리. 바뀌면 겹치는지 다시 봐요
let cardBox = null;   // 지금 창 자리 { l, t, r, b, full = 내용이 다 보이는지 }
let cardSizes = [];   // 칸 수마다 내용 높이

function openCard(team, i) {
  const p = baseOf(game[team][i]);
  if (cardWho && cardWho.p === p) { closeCard(); return; } // 같은 선수를 또 누르면 닫기
  cardWho = { team, p };
  cardKey = ''; cardBox = null;
  cardEl.scrollTop = 0;
}
function closeCard() { cardWho = null; cardEl.hidden = true; document.body.classList.remove('card-over'); }
// 코트에 서 있으면 몇 번째 자리인지 (벤치로 나갔으면 -1)
const cardSlot = () => (cardWho ? game[cardWho.team].findIndex((q) => baseOf(q) === cardWho.p) : -1);

// 화면에 보이는 다른 창들의 자리
function cardRects(list, unseen = false) { // unseen = 잠깐 숨긴 것도 셀지
  return [...document.querySelectorAll(list.join(','))].map((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || (!unseen && getComputedStyle(el).visibility === 'hidden')) return null;
    const g = CARD.GAP;
    return { l: r.left - g, t: r.top - g, r: r.right + g, b: r.bottom + g };
  }).filter(Boolean);
}
const boxHit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

// 다른 창이 없는 빈 네모 중에서 가장 좋은 자리 (내용이 다 보이고, 누른 선수를 안 가리고, 가까운 곳)
function findCardBox(avoid, who) {
  const W = document.documentElement.clientWidth, H = window.innerHeight, g = CARD.GAP;
  const edges = (lo, hi, a, b) => [...new Set([lo, hi, ...avoid.flatMap((o) => [o[a], o[b]])])].filter((v) => v >= lo && v <= hi).sort((x, y) => x - y);
  const xs = edges(g, W - g, 'l', 'r'), ys = edges(g, H - g, 't', 'b');
  let best = null;
  for (const l of xs) for (const r of xs) {
    if (r - l < CARD.COLS[0].min) continue;
    for (const t of ys) for (const b of ys) {
      if (b - t < CARD.MIN_H) continue;
      if (avoid.some((o) => boxHit(o, { l, t, r, b }))) continue;
      CARD.COLS.forEach((c, k) => {
        if (r - l < c.min) return;
        const w = Math.min(c.w, r - l), need = cardSizes[k], h = Math.min(need, b - t);
        const near = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const x0s = who ? [near(who.x + 34, l, r - w), near(who.x - 34 - w, l, r - w)] : [r - w];
        const y0s = who ? [near(who.y - h / 2, t, b - h), t, b - h] : [t];
        for (const x of x0s) for (const y of y0s) {
          const box = { l: x, t: y, r: x + w, b: y + h, full: h >= need, n: c.n };
          const cover = who && boxHit(box, { l: who.x - 22, r: who.x + 22, t: who.y - 40, b: who.y + 12 });
          const far = who ? Math.hypot(x + w / 2 - who.x, y + h / 2 - who.y) : 0;
          box.score = Math.min(1, h / need) * 1000 - (cover ? 150 : 0) - far * 0.1;
          if (!best || box.score > best.score) best = box;
        }
      });
    }
  }
  return best;
}
function placePlayerCard(who) {
  const hard = cardRects(CARD.AVOID), soft = cardRects(CARD.SOFT, true);
  const sig = JSON.stringify([window.innerWidth, window.innerHeight, cardSizes, hard, soft]);
  if (sig === cardSig && cardBox) return;
  cardSig = sig;
  // 그대로 둬도 안 겹치고 내용이 다 보이면 안 움직여요
  const size = cardBox && cardSizes[cardBox.n - 1];
  const stay = cardBox && cardBox.full && size <= cardBox.b - cardBox.t && cardBox.r <= window.innerWidth && cardBox.b <= window.innerHeight
    && !hard.some((o) => boxHit(o, cardBox));
  if (!stay) {
    const a = findCardBox([...hard, ...soft], who);
    cardBox = a && a.full ? a : findCardBox(hard, who) || a;
  }
  cardEl.classList.toggle('no-room', !cardBox); // 빈 자리가 아예 없으면 생길 때까지 숨겨요
  document.body.classList.toggle('card-over', !!cardBox && soft.some((o) => boxHit(o, cardBox))); // 겹쳐 보이지 않게 숨겨요
  if (!cardBox) return;
  cardEl.dataset.cols = cardBox.n;
  cardEl.style.left = cardBox.l + 'px';
  cardEl.style.top = cardBox.t + 'px';
  cardEl.style.width = cardBox.r - cardBox.l + 'px';
  cardEl.style.maxHeight = cardBox.b - cardBox.t + 'px';
}

// 매 프레임 (js/main.js)
function updateCard() {
  if (!cardWho) return;
  const { team, p } = cardWho;
  if (currentTab !== 'game' || !game.roster[team].includes(p) || (game.autoPlay && game.autoPlay.fast)) { closeCard(); return; }
  const key = [team, p.num, p.name, Math.round(p.stamina), JSON.stringify(boxLine(team, p)), window.innerWidth].join('|');
  if (key !== cardKey) {
    cardKey = key;
    const top = cardEl.scrollTop;
    cardEl.innerHTML = `<div class="ab-head"><span>${team === 'our' ? '🔵' : '🔴'} ${posTag(p)} <b>${pname(p)}</b></span>
      <button data-close aria-label="닫기">✕</button></div><div class="ab-body">${abilityHtml(team, p)}</div>`;
    cardEl.hidden = false;
    // 칸 수마다 높이를 미리 재요
    cardEl.style.maxHeight = 'none';
    cardSizes = CARD.COLS.map((c) => {
      cardEl.dataset.cols = c.n;
      cardEl.style.width = Math.max(c.min, Math.min(c.w, document.documentElement.clientWidth - CARD.GAP * 2)) + 'px';
      return cardEl.offsetHeight;
    });
    cardSig = '';
    if (cardBox) cardEl.dataset.cols = cardBox.n;
    placePlayerCard(cardSpot());
    cardEl.scrollTop = top;
    return;
  }
  placePlayerCard(cardSpot());
}
// 보고 있는 선수가 화면 어디에 있는지 (코트에 없으면 null)
function cardSpot() {
  const i = cardSlot();
  if (i < 0) return null;
  const rect = canvas.getBoundingClientRect();
  const b = spriteBoxes.find((s) => s.team === cardWho.team && s.i === i);
  if (b) return { x: rect.left + (b.x0 + b.x1) / 2, y: rect.top + (b.y0 + b.y1) / 2 };
  const pos = cardWho.team === 'our' ? ourPos(i) : receiverPos(i), s = P(pos.x, pos.y);
  return { x: rect.left + s.X, y: rect.top + s.Y };
}
cardEl.addEventListener('click', (ev) => { if (ev.target.closest('[data-close]')) closeCard(); });
document.addEventListener('keydown', (ev) => { if (ev.code === 'Escape') closeCard(); });
