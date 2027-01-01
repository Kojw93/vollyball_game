// =====================================================================
//  수비 대형 · 공격 지시 그림 (🛡 수비 대형이나 공격 유형 버튼에 마우스를 올리면, 폰은 버튼을 누르면)
//  - 계산 코드의 수비 자리 표(js/core/formation.js DEF_BASE · defTable)를 그대로 읽어서 작은 코트 3개로 그려요.
//    상대 공격이 우리 왼쪽 / 가운데 / 오른쪽으로 올 때, 블록에 안 뜨는 선수들이 어디로 가는지.
//  - 그림은 경기 화면과 같은 방향: 네트가 위, 우리 엔드라인이 아래 (우리 팀이 네트를 보는 쪽 기준 왼쪽·오른쪽)
// =====================================================================

const DEF_PIC = {
  S: 11,      // 1m = 11px
  PAD: 6,     // 코트 바깥 여유(px)
  OPP: 1.6,   // 네트 너머 상대 쪽을 이만큼(m) 보여줘요 (공격 지점)
  // 공격이 오는 곳 (팀 기준 x: 작을수록 우리 오른쪽) · 블록에 뜨는 앞줄 자리
  CASES: [
    { title: '상대 공격 → 우리 왼쪽', hitX: 8.0, block: ['L', 'M'] },
    { title: '가운데', hitX: 4.5, block: ['M', 'R'] },
    { title: '우리 오른쪽', hitX: 1.0, block: ['R', 'M'] },
  ],
  // 점 위 글자: 앞줄은 포지션, 뒷줄은 자리 번호
  LABEL: { L: 'OH', M: 'MB', R: 'OP', B1: '1', B6: '6', B5: '5' },
};

// 팀 기준 좌표 → 그림 좌표 (네트가 위)
function dpXY(p) {
  const { S, PAD, OPP } = DEF_PIC;
  return { x: PAD + (9 - p.x) * S, y: PAD + (OPP + 9 - p.y) * S };
}

function defPanelSvg(sys, c) {
  const { S, PAD, OPP } = DEF_PIC;
  const W = PAD * 2 + 9 * S, H = PAD * 2 + (OPP + 9) * S;
  const spots = defTable(sys, c.hitX);
  const net = PAD + OPP * S, line3 = net + 3 * S;
  let g = `<rect x="${PAD}" y="${net}" width="${9 * S}" height="${9 * S}" fill="#e0894a" stroke="#fff" stroke-width="1.5"/>`
    + `<rect x="${PAD}" y="${PAD}" width="${9 * S}" height="${OPP * S}" fill="#c9773f" opacity="0.6"/>`
    + `<line x1="${PAD - 3}" y1="${line3}" x2="${PAD + 9 * S + 3}" y2="${line3}" stroke="#fff" stroke-width="1" opacity="0.8"/>`
    + `<line x1="${PAD - 4}" y1="${net}" x2="${PAD + 9 * S + 4}" y2="${net}" stroke="#eef3fa" stroke-width="3"/>`;
  // 상대 공격 지점 (네트 너머)과 공이 오는 쪽
  const hit = dpXY({ x: c.hitX, y: 9.8 });
  g += `<text x="${hit.x}" y="${hit.y + 4}" text-anchor="middle" font-size="13" fill="#ff5d5d">✸</text>`;
  // 블록 (네트 앞, 공격 지점 앞에 두 명)
  const bx = Math.min(Math.max(hit.x, PAD + 12), PAD + 9 * S - 12);
  g += `<rect x="${bx - 11}" y="${net + 1}" width="22" height="5" rx="2" fill="#ff7a7a"/>`;
  // 블록에 안 뜨는 선수: 서브 직후 자리(흐린 점) → 수비 자리(우리 팀 색 점), 점선으로 이어요
  for (const [name, p] of Object.entries(spots)) {
    if (c.block.includes(name)) continue;
    const a = dpXY(DEF_BASE[name]), b = dpXY(p);
    g += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#0b1526" stroke-width="1.2" stroke-dasharray="3 2" opacity="0.7"/>`
      + `<circle cx="${a.x}" cy="${a.y}" r="3" fill="#0b1526" opacity="0.35"/>`
      + `<circle cx="${b.x}" cy="${b.y}" r="7" fill="${teamKits(game.teams).our.main}" stroke="#fff" stroke-width="1.2"/>`
      + `<text x="${b.x}" y="${b.y + 3}" text-anchor="middle" font-size="${DEF_PIC.LABEL[name].length > 1 ? 6.5 : 8.5}" font-weight="700" fill="#fff">${DEF_PIC.LABEL[name]}</text>`;
  }
  return `<figure class="dp-panel"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}</svg><figcaption>${c.title}</figcaption></figure>`;
}

function defPicHtml(sys) {
  const d = DEF_SYSTEMS[sys];
  return `<p class="dp-head"><b>🛡 ${d.label}</b> · ${escapeHtml(d.desc)}</p>
    <div class="dp-row">${DEF_PIC.CASES.map((c) => defPanelSvg(sys, c)).join('')}</div>
    <p class="dp-legend"><span style="color:#ff5d5d">✸</span> 상대 공격 · <i class="dp-blk"></i> 블록(2명) · <i class="dp-dot"></i> 수비 자리 · 점선 = 서브 직후 자리에서 움직이는 길<br>
    OH 아웃사이드 · MB 미들 · OP 아포짓/세터 (앞줄) · 1 · 6 · 5 = 뒷줄 자리 (5번은 보통 리베로)</p>`;
}

// ---------- 공격 지시 그림: 누가 어디서 뛰어서 어디서 때리는지 (js/core/attacks.js PLAYS 를 그대로 읽어요) ----------
const ATK_PIC = {
  S: 17, PAD: 8, OPP: 1.2, DEPTH: 6.4, // 1m = 17px, 네트에서 우리 쪽으로 이만큼(m)만 보여줘요
  DESC: {
    openL: '왼쪽 앞에서 높고 느린 공을 때려요. 안전하지만 상대 블록이 따라올 시간이 있어요.',
    openR: '오른쪽 앞에서 높고 느린 공을 때려요. 안전하지만 상대 블록이 따라올 시간이 있어요.',
    qopen: '왼쪽 코트 끝에서 낮고 빠른 공을 때려요. 블록이 덜 따라와요.',
    quick: '미들 블로커가 세터 바로 앞에서 아주 빠른 공을 때려요.',
    quickB: '미들 블로커가 세터에서 2~3m 떨어진 곳에서 빠른 공을 때려요.',
    backA: '미들 블로커가 세터 바로 뒤에서 아주 빠른 공을 때려요.',
    backB: '미들 블로커가 세터 뒤로 조금 떨어진 곳에서 빠른 공을 때려요.',
    backC: '아포짓이 오른쪽 코트 끝에서 낮고 빠른 공을 때려요.',
    slide: '미들 블로커가 세터 뒤쪽, 오른쪽으로 달려가며 때려요.',
    slideO: '아포짓이 안쪽에서 오른쪽 끝으로 달려가며 때려요.',
    time: '속공인 척해서 상대 가운데 블로커를 먼저 뛰게 하고, 한 박자 늦게 때려요.',
    timeH: '미들이 속공처럼 먼저 뜨고, 아웃사이드가 그 옆으로 들어와 때려요.',
    timeO: '미들이 속공처럼 먼저 뜨고, 아포짓이 세터 뒤로 들어와 때려요.',
    ...Object.fromEntries(['pipe', 'pipeO', 'pipeM'].map((id) => [id, '뒷줄 선수가 가운데 3m 라인 뒤에서 뛰어 때려요.'])),
    ...Object.fromEntries(['backR', 'backH', 'backM'].map((id) => [id, '뒷줄 선수가 오른쪽 3m 라인 뒤에서 뛰어 때려요.'])),
  },
  // 이 공격을 할 수 있는 가장 나쁜 리시브 등급 → 설명
  PASS: { '-': '리시브가 조금 나빠도 할 수 있어요', '!': '리시브가 보통은 돼야 해요', '+': '리시브가 좋아야 해요', '#': '리시브가 완벽해야 해요' },
};
function atkPicHtml(id) {
  const c = atkOrderChoices().find((x) => x.id === id);
  if (!c || c.i == null) return '';
  const S = window.innerHeight < 480 ? 12 : ATK_PIC.S; // 눕힌 폰은 작게
  const { PAD, OPP, DEPTH } = ATK_PIC, pl = PLAYS[id], p = game.our[c.i];
  const W = PAD * 2 + 9 * S, H = PAD * 2 + (OPP + DEPTH) * S, net = PAD + OPP * S;
  const xy = (q) => ({ x: PAD + (9 - q.x) * S, y: net + (9 - q.y) * S });
  const set = xy(RALLY_RULES.SETTER_SPOT), a = xy(pl.approach), h = xy(pl.spot);
  const kit = teamKits(game.teams).our;
  const dot = (q, r, fill, txt, col) => `<circle cx="${q.x}" cy="${q.y}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="1.5"/>`
    + `<text x="${q.x}" y="${q.y + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="${col}">${txt}</text>`;
  const top = Math.min(set.y, h.y) - Math.max(10, Math.min(26, pl.flight * 18)); // 높은 토스일수록 크게 휘어요
  const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><marker id="apTip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8z" fill="#0b1526"/></marker></defs>
    <rect x="${PAD}" y="${PAD}" width="${9 * S}" height="${OPP * S}" fill="#c9773f" opacity="0.6"/>
    <rect x="${PAD}" y="${net}" width="${9 * S}" height="${DEPTH * S}" fill="#e0894a"/>
    <line x1="${PAD}" y1="${net + 3 * S}" x2="${PAD + 9 * S}" y2="${net + 3 * S}" stroke="#fff" opacity="0.8"/>
    <line x1="${PAD - 4}" y1="${net}" x2="${PAD + 9 * S + 4}" y2="${net}" stroke="#eef3fa" stroke-width="3"/>
    <line x1="${a.x}" y1="${a.y}" x2="${h.x}" y2="${h.y + 7}" stroke="#0b1526" stroke-width="2.5" marker-end="url(#apTip)"/>
    <path d="M${set.x} ${set.y}Q${(set.x + h.x) / 2} ${top} ${h.x} ${h.y}" fill="none" stroke="#fff" stroke-width="1.8" stroke-dasharray="4 3"/>
    ${dot(set, 8, '#5b6b84', 'S', '#fff')}${dot(a, 11, kit.main, p.num, kit.text)}
    <text x="${h.x}" y="${h.y + 5}" text-anchor="middle" font-size="15" fill="#ffe14d" stroke="#0b1526" stroke-width="0.6">✸</text></svg>`;
  const worst = ['-', '!', '+', '#'].find((g) => PLAY_RULES.PASS_OK[g].includes(id));
  return `<p class="dp-head"><b>🏐 ${pl.name}</b></p><div class="dp-atk">${svg}<div>
    <p>때리는 선수<br>${posTag(p)} <b class="atk-who">${pname(p)}</b></p><p>${ATK_PIC.DESC[id]}</p><p>${ATK_PIC.PASS[worst]}.</p></div></div>
    <p class="dp-legend">S 세터 · 흰 점선 = 토스 · 화살표 = 뛰어가는 길 · <span style="color:#ffe14d">✸</span> 때리는 곳</p>`;
}

// ---------- 그림 창 띄우기 ----------
// 그림이 있는 버튼: 수비 대형(data-def) · 공격 유형(data-atk, 자율 버튼은 빼고)
const TIP_BTN = '[data-def], [data-atk]:not([data-atk="auto"])';
const tipHtml = (b) => (b.dataset.atk ? atkPicHtml(b.dataset.atk) : DEF_SYSTEMS[b.dataset.def] ? defPicHtml(b.dataset.def) : '');
const defTipEl = document.createElement('div');
defTipEl.id = 'defTip';
defTipEl.hidden = true;
document.body.appendChild(defTipEl);
let defTipFor = null; // 지금 그림을 보여주는 버튼

function showDefTip(btnEl) {
  const html = tipHtml(btnEl);
  if (!html) { hideDefTip(); return; } // 이번 로테이션에서 못 하는 공격
  defTipFor = btnEl;
  defTipEl.innerHTML = html;
  defTipEl.hidden = false;
  // 버튼 가까이, 화면 안에서 다른 버튼과 창을 가장 덜 가리는 곳에
  const r = btnEl.getBoundingClientRect(), w = defTipEl.offsetWidth, h = defTipEl.offsetHeight, g = 6;
  const maxX = document.documentElement.clientWidth - w - g, maxY = window.innerHeight - h - g;
  const picks = cardRects(['.pick', '#actionBtn']), wins = cardRects(CARD.AVOID.filter((q) => q !== '#defTip' && !q.endsWith('#controls')));
  const over = (list, x, y) => list.reduce((n, o) => n + Math.max(0, Math.min(o.r, x + w) - Math.max(o.l, x)) * Math.max(0, Math.min(o.b, y + h) - Math.max(o.t, y)), 0);
  let best = null;
  for (let y = g; y <= Math.max(g, maxY); y += 4) for (let x = g; x <= Math.max(g, maxX); x += 8) {
    const cost = over(picks, x, y) * 10 + over(wins, x, y) + Math.hypot(x + w / 2 - r.left - r.width / 2, y + h / 2 - r.top);
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  defTipEl.style.left = best.x + window.scrollX + 'px';
  defTipEl.style.top = best.y + window.scrollY + 'px';
}
function hideDefTip() { defTipEl.hidden = true; defTipFor = null; }

// 마우스: 올리면 보이고 떼면 사라져요. 폰: 버튼을 누르면 (고르기도 같이) 보이고, 다른 곳을 누르면 사라져요
document.addEventListener('pointerover', (ev) => {
  if (ev.pointerType !== 'mouse') return;
  const b = ev.target.closest && ev.target.closest(TIP_BTN);
  if (b && b !== defTipFor) showDefTip(b);
});
document.addEventListener('pointerout', (ev) => {
  if (ev.pointerType !== 'mouse' || !defTipFor) return;
  const to = ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest(TIP_BTN);
  if (to !== defTipFor) hideDefTip();
});
document.addEventListener('pointerdown', (ev) => {
  if (ev.pointerType === 'mouse') return;
  const b = ev.target.closest && ev.target.closest(TIP_BTN);
  if (b) { const same = b.dataset.atk ? `[data-atk="${b.dataset.atk}"]` : `[data-def="${b.dataset.def}"]`; setTimeout(() => { // 고른 뒤 창이 다시 그려지면 새 버튼 옆에
    const nb = b.isConnected ? b : [...document.querySelectorAll(same)].find((x) => x.offsetParent);
    if (nb) showDefTip(nb); }, 0); }
  else if (!ev.target.closest('#defTip')) hideDefTip();
}, true);
