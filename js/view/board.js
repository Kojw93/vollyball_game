// =====================================================================
//  작전판 파일: 코트 그림 위에서 선수와 자리를 눌러 블록·공격 코스를 지시해요 (1/1 사용자: 버튼 목록 대신 화면 안에서)
//  - 열기: 작전타임·세트 시작 전에 코트의 📋 버튼 또는 지시 창의 "작전판 열기". 바꿀 수 있는 때가 지나면 저절로 닫혀요
//  - 누르면 js/core/lineup.js setTactic 으로 가요 (data-tac 단추를 panels.js 가 받아요)
//  - 쪽: block 막을 곳(상대 공격수마다) · move 블로커(진형, 따라가는 방법) · atk 우리 공격 · slot 지시할 수 있는 공격 (감독 능력치가 켜져 있을 때만, js/core/manager.js)
// =====================================================================
const BOARD = {
  TABS: { block: '막을 곳', move: '블로커', atk: '우리 공격', slot: '공격 슬롯' },
  D: 0.9,          // 그림에서 공격하는 곳이 네트에서 얼마나 떨어졌는지 (m)
  SIDE_X: 0.9,     // 사이드 공격은 사이드라인에서 이만큼 안쪽 (m)
  ROW: 92,         // 네트 너머 선수 줄의 높이 (px)
  TYPE_TIP: { '': '선수가 알아서 골라요', lead: '토스를 보고 따라가요', commit: '맡은 공격에 먼저 떠요 (가운데는 속공)', guess: '짐작해서 먼저 움직여요' },
  // 부채꼴 칸: [값, 이름, 시작 각도, 끝 각도]. 각도는 정면이 0, 사이드 공격은 코트 안쪽이 +, 정면 공격은 화면 오른쪽이 +
  SIDE: [['line', '직선', -8, 15], ['cross', '크로스', 15, 45], ['short', '숏크로스', 45, 82]],
  MID: [['left', '왼쪽 크로스', -75, -15], ['front', '정면', -15, 15], ['right', '오른쪽 크로스', 15, 75]],
  ATK_SIDE: [['straight', '스트레이트', -8, 15], ['cross', '크로스', 15, 82]],
  ATK_MID: [['cross', '크로스', -75, -15], ['straight', '스트레이트', -15, 15], ['cross', '크로스', 15, 75]],
};
const board = { open: false, tab: 'block', foe: null, zone: null, man: null, hitter: null, slot: 0 }; // zone = 'side' | 'mid'
const boardEl = document.createElement('div');
boardEl.id = 'tacBoard';
boardEl.hidden = true;
document.body.appendChild(boardEl);

function openBoard() {
  if (!defWindowOpen()) { ui.hint('⚠ 작전판은 세트 시작 전이나 작전타임에만 열 수 있어요'); return; }
  board.open = true;
  renderBoard();
}
function closeBoard() { board.open = false; boardEl.hidden = true; }

// 선수 목록: 우리 여섯 자리(1번 자리부터), 상대 공격수
function boardMen() {
  const d = game.phase === 'lineup' && game.draft;
  const spots = (d ? d.pos.map((i) => game.roster.our[i]) : [1, 2, 3, 4, 5, 6].map((n) => baseOf(game.our[match.rot.our[n - 1]]))).map((p) => (p && !isLibero(p) ? p : null));
  const foes = match.lineup.opp.map((i) => game.roster.opp[i]).filter((p) => p && p.pos !== 'L' && p.pos !== 'S');
  return { spots, ours: spots.filter(Boolean), foes };
}
// 누르면 지시가 바뀌는 단추의 이름표
const tacAttr = (k, who, v) => `data-tac="${k}" data-who="${who}" data-v="${v}"`;
const boardChip = (act, p, on, sub, given) => `<button class="bd-man${on ? ' on' : ''}${given ? ' set' : ''}" data-bd="${act}" data-v="${p.num}"><b>${p.num}</b> ${escapeHtml(p.name)}<small>${sub}</small></button>`;

// 부채꼴 칸들. K = { x, y 공격하는 곳(px), m 1m 가 몇 px, dir 사이드 공격의 안쪽(화면 오른쪽이면 1), up 위로 때리면 true, box 코트 네모 }
function boardFan(list, K, attr, cur) {
  const sy = K.up ? -1 : 1, at = (deg, r) => { const a = (deg * Math.PI) / 180; return [K.x + Math.sin(a) * r * K.dir, K.y + Math.cos(a) * r * sy]; };
  const far = K.m * 30, mark = [];
  const areas = list.map(([v, name, a0, a1]) => {
    const on = cur === v, mid = (a0 + a1) / 2;
    // 이름은 칸 한가운데쯤: 부채꼴 가운데 선이 코트 안에 있는 부분의 중간
    let r0 = 0, r1 = 0;
    for (let r = 0; r < far; r += 4) { const [x, y] = at(mid, r), q = K.box; if (x > q.x && x < q.x + q.s && y > q.y && y < q.y + q.s) { r0 ||= r; r1 = r; } }
    const [tx, ty] = at(mid, r0 + (r1 - r0) * 0.58), half = name.length * 7 + 4;
    mark.push(`<text x="${Math.max(K.box.x + half, Math.min(K.box.x + K.box.s - half, tx)).toFixed(0)}" y="${ty.toFixed(0)}" class="${on ? 'on' : ''}">${on ? '✓ ' : ''}${name}</text>`);
    const pts = [[K.x, K.y], at(a0, far), at(mid, far), at(a1, far)].map((q) => q.map((n) => n.toFixed(0)).join()).join(' ');
    return `<polygon points="${pts}" class="bd-area${on ? ' on' : ''}" ${attr(v, on)} role="button" aria-label="${name}"/>`;
  });
  return `<g clip-path="url(#bdClip)">${areas.join('')}</g>${mark.join('')}<circle cx="${K.x}" cy="${K.y}" r="8" class="bd-ball"/>`;
}
// 코트 반쪽 그림. netTop = 네트가 위에 있으면 true (우리 코트), inside = 그 위에 그릴 것
function boardCourt(W, H, box, netTop, inside) {
  const net = netTop ? box.y : box.y + box.s, line3 = netTop ? box.y + box.s / 3 : box.y + (box.s * 2) / 3;
  return `<svg width="${W}" height="${H}"><defs><clipPath id="bdClip"><rect x="${box.x}" y="${box.y}" width="${box.s}" height="${box.s}"/></clipPath></defs>
    <rect x="${box.x}" y="${box.y}" width="${box.s}" height="${box.s}" class="bd-floor"/><line x1="${box.x}" x2="${box.x + box.s}" y1="${line3}" y2="${line3}" class="bd-line"/>
    ${inside}<line x1="${box.x - 8}" x2="${box.x + box.s + 8}" y1="${net}" y2="${net}" class="bd-net"/><text x="${box.x + box.s / 2}" y="${netTop ? box.y + box.s - 10 : box.y + 20}" class="bd-side">${netTop ? '우리 코트' : '상대 코트'}</text></svg>`;
}

function renderBoard() {
  const btn = document.querySelector('#speedBox [data-board]'), can = defWindowOpen() && !game.entryDraft && !game.autoPlay;
  btn.hidden = !can;
  if (!board.open) return;
  if (!can) { closeBoard(); return; }
  if (mgr.free && board.tab === 'slot') board.tab = 'block';
  const P = match.blkPlan, { spots, ours, foes } = boardMen(), T = board.tab;
  boardEl.hidden = false;
  boardEl.innerHTML = `<div class="bd-head">${Object.entries(BOARD.TABS).filter(([id]) => id !== 'slot' || !mgr.free).map(([id, n]) => `<button class="pick${T === id ? ' on' : ''}" data-bd="tab" data-v="${id}">${n}</button>`).join('')}
    <button class="pick bd-done" data-bd="close">✓ 완료</button></div><div class="bd-court"></div><div class="bd-tools"></div>`;
  const courtEl = boardEl.querySelector('.bd-court'), tools = boardEl.querySelector('.bd-tools');
  const row = (k, list, cur, who = '') => `<div class="bd-row">${Object.entries(list).map(([v, t]) => `<button class="pick${cur === v ? ' on' : ''}" ${tacAttr(k, who, v)}>${t}</button>`).join('')}</div>`;
  const name = (p) => `<b>${p.num} ${escapeHtml(p.name)}</b>`;
  let draw = () => '';

  if (T === 'slot') { // 위는 슬롯, 아래는 넣을 공격
    const now = slotPlays(), at = Math.min(board.slot, now.length - 1), left = slotSwapsLeft();
    tools.innerHTML = `<p>지시할 수 있는 공격은 슬롯에 넣은 것뿐이에요. 바꿀 슬롯을 누르고 넣을 공격을 고르세요.</p><p>${left === Infinity ? '세트 시작 전이라 마음대로 바꿀 수 있어요.' : `이번 작전타임에 <em>${Math.max(0, left)}개</em> 더 바꿀 수 있어요.`}</p>`;
    courtEl.classList.add('bd-slots');
    courtEl.innerHTML = `<div class="pick-grid three">${MANAGER.SLOT_DEFAULT.map((_, i) => (now[i] ? `<button class="pick bd-slot${i === at ? ' on' : ''}" data-bd="slot" data-v="${i}"><small>슬롯 ${i + 1}</small>${PLAYS[now[i]].name}</button>`
      : `<button class="pick bd-slot" disabled><small>슬롯 ${i + 1}</small>🔒 코칭 ${i * MANAGER.SLOT_PER}</button>`)).join('')}</div>` +
      Object.values(PLAY_GROUPS).map((G) => `<h4>${G.name}</h4><div class="pick-grid three">${G.ids.map((id) => `<button class="pick${now[at] === id ? ' on' : ''}" data-bd="put" data-v="${id}" ${now.includes(id) ? 'disabled' : ''}>${PLAYS[id].name}</button>`).join('')}</div>`).join('');
    return;
  }
  if (T === 'block') {
    const p = foes.find((q) => q.num === board.foe) || foes[0];
    if (!p) return;
    const mid = (board.zone || (p.pos === 'MB' ? 'mid' : 'side')) === 'mid', k = mid ? 'mid' : 'course', cur = P[k][p.num], NAME = mid ? BLOCK_MID_NAME : BLOCK_COURSE_NAME;
    tools.innerHTML = `<div class="bd-row"><button class="pick${mid ? '' : ' on'}" data-bd="zone" data-v="side">사이드 공격</button><button class="pick${mid ? ' on' : ''}" data-bd="zone" data-v="mid">정면 공격</button></div>
      <p>${name(p)} ${cur ? `선수의 ${mid ? '정면' : '사이드'} 공격은 <em>${NAME[cur]}</em>${cur === 'front' ? '을' : cur === 'line' ? '을' : '를'} 막아요. 한 번 더 누르면 자율` : '선수의 공격은 블로커가 알아서 막아요. 막을 곳을 코트에서 눌러 주세요'}</p>`;
    draw = (W, H) => {
      const s = Math.min(W - 24, H - BOARD.ROW - 10), box = { x: (W - s) / 2, y: BOARD.ROW, s }, m = s / 9, right = p.pos !== 'OP'; // 상대 레프트는 화면 오른쪽에서 때려요
      const K = { x: box.x + (mid ? 4.5 : right ? 9 - BOARD.SIDE_X : BOARD.SIDE_X) * m, y: box.y - BOARD.D * m, m, dir: mid || !right ? 1 : -1, box };
      const given = (q) => [P.course[q.num] && BLOCK_COURSE_NAME[P.course[q.num]], P.mid[q.num] && `정면: ${BLOCK_MID_NAME[P.mid[q.num]].replace(' 크로스', '')}`].filter(Boolean).join(' · ');
      return boardCourt(W, H, box, true, boardFan(mid ? BOARD.MID : BOARD.SIDE, K, (v) => tacAttr(k, p.num, v), cur))
        + `<div class="bd-men" style="top:0">${foes.map((q) => boardChip('foe', q, q === p, given(q) || '자율', given(q))).join('')}</div>`;
    };
  } else if (T === 'move') {
    const p = ours.find((q) => q.num === board.man) || ours[0];
    if (!p) return;
    const cur = P.type[p.num] || '';
    tools.innerHTML = `<p>${name(p)} ${BOARD.TYPE_TIP[cur]}</p>${row('type', { '': '자율', ...BLOCK_TYPES }, cur, p.num)}
      <label>진형</label>${row('shape', { spread: '스프레드', bunch: '번치' }, P.shape)}<label>3인 블록</label>${row('third', THIRD_BLOCK, P.third)}<label>둘이 막을 때</label>${row('pair', BLOCK_PAIRS, P.pair || 'auto')}`;
    draw = (W, H) => {
      const s = Math.min(W - 24, H - 18), box = { x: (W - s) / 2, y: 10, s }, xs = { 4: 1.5, 3: 4.5, 2: 7.5, 5: 1.5, 6: 4.5, 1: 7.5 }, front = P.shape === 'bunch' ? { 4: 2.25, 2: 6.75 } : {};
      return boardCourt(W, H, box, true, '') + spots.map((q, i) => {
        if (!q) return '';
        const n = i + 1, fr = n >= 2 && n <= 4;
        return `<div class="bd-at" style="width:${(fr && P.shape === 'bunch' ? 0.245 : 0.31) * s}px;left:${box.x + ((front[n] || xs[n]) / 9) * s}px;top:${box.y + (fr ? 0.17 : 0.66) * s}px">${boardChip('man', q, q === p, BLOCK_TYPES[P.type[q.num]] || '자율', P.type[q.num])}</div>`;
      }).join('');
    };
  } else {
    const list = ours.filter((q) => q.pos !== 'S'), p = list.find((q) => q.num === board.hitter) || list[0];
    if (!p) return;
    const mid = p.pos === 'MB', cur = match.atkCourse[p.num];
    tools.innerHTML = `<p>${name(p)} ${cur ? `선수는 <em>${ATK_COURSE[cur]}</em>로 때려요. 한 번 더 누르면 자율` : '선수는 알아서 골라요. 노릴 곳을 상대 코트에서 눌러 주세요'}</p>
      <label>공을 안 때릴 때</label><div class="bd-row">${[['', '미끼로 뛰기'], ['1', '체력 아끼기 (안 뜀)']].map(([v, t]) => `<button class="pick${!!match.atkRest[p.num] === !!v ? ' on' : ''}" ${tacAttr('rest', p.num, v)}>${t}</button>`).join('')}</div>`;
    draw = (W, H) => {
      const s = Math.min(W - 24, H - BOARD.ROW - 10), box = { x: (W - s) / 2, y: 10, s }, m = s / 9, right = p.pos === 'OP';
      const K = { x: box.x + (mid ? 4.5 : right ? 9 - BOARD.SIDE_X : BOARD.SIDE_X) * m, y: box.y + s + BOARD.D * m, m, dir: mid || !right ? 1 : -1, up: true, box };
      return boardCourt(W, H, box, false, boardFan(mid ? BOARD.ATK_MID : BOARD.ATK_SIDE, K, (v, on) => tacAttr('atk', p.num, on ? '' : v), cur))
        + `<div class="bd-men" style="top:${box.y + s + BOARD.ROW - 48}px">${list.map((q) => boardChip('hitter', q, q === p, (match.atkCourse[q.num] ? ATK_COURSE[match.atkCourse[q.num]].replace(' 위주', '') : '자율') + (match.atkRest[q.num] ? ' · 쉼' : ''), match.atkCourse[q.num] || match.atkRest[q.num])).join('')}</div>`;
    };
  }
  const W = courtEl.clientWidth, H = courtEl.clientHeight, used = Math.min(H, W - 14 + (T === 'move' ? 8 : BOARD.ROW)); // 위아래 남는 자리는 반씩
  courtEl.innerHTML = `<div class="bd-mid" style="top:${(H - used) / 2}px;height:${used}px">${draw(W, used)}</div>`; // 아래 단추 칸의 높이가 정해진 다음에 남은 크기에 맞춰 그려요
}

boardEl.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-bd]');
  if (!t) return;
  const v = t.dataset.v, k = t.dataset.bd;
  if (k === 'close') { closeBoard(); return; }
  if (k === 'tab') board.tab = v;
  else if (k === 'zone') board.zone = v;
  else if (k === 'put') { setSlot(Math.min(board.slot, slotPlays().length - 1), v); return; }
  else { board[k] = +v; if (k === 'foe') board.zone = null; }
  renderBoard();
});
document.addEventListener('click', (ev) => { const t = ev.target.closest('[data-board]'); if (t) { t.blur(); openBoard(); } });
document.addEventListener('keydown', (ev) => { if (ev.code === 'Escape' && board.open) closeBoard(); });
window.addEventListener('resize', () => { if (board.open) renderBoard(); });
