// =====================================================================
//  수비 대형 그림 (🛡 수비 대형 버튼에 마우스를 올리면, 폰은 버튼을 누르면)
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

// ---------- 그림 창 띄우기 ----------
const defTipEl = document.createElement('div');
defTipEl.id = 'defTip';
defTipEl.hidden = true;
document.body.appendChild(defTipEl);
let defTipFor = null; // 지금 그림을 보여주는 버튼

function showDefTip(btnEl) {
  const sys = btnEl.dataset.def;
  if (!DEF_SYSTEMS[sys]) return;
  defTipFor = btnEl;
  defTipEl.innerHTML = defPicHtml(sys);
  defTipEl.hidden = false;
  // 버튼 위쪽에 (자리가 없으면 아래쪽에), 화면 밖으로 안 나가게
  const r = btnEl.getBoundingClientRect(), tw = defTipEl.offsetWidth, th = defTipEl.offsetHeight;
  const vw = document.documentElement.clientWidth;
  let left = r.left + r.width / 2 - tw / 2;
  left = Math.max(6, Math.min(left, vw - tw - 6));
  let top = r.top - th - 8;
  if (top < 6) top = Math.max(6, Math.min(r.bottom + 8, document.documentElement.clientHeight - th - 6));
  defTipEl.style.left = left + window.scrollX + 'px';
  defTipEl.style.top = top + window.scrollY + 'px';
}
function hideDefTip() { defTipEl.hidden = true; defTipFor = null; }

// 마우스: 올리면 보이고 떼면 사라져요. 폰: 버튼을 누르면 (고르기도 같이) 보이고, 다른 곳을 누르면 사라져요
document.addEventListener('pointerover', (ev) => {
  if (ev.pointerType !== 'mouse') return;
  const b = ev.target.closest && ev.target.closest('[data-def]');
  if (b && b !== defTipFor) showDefTip(b);
});
document.addEventListener('pointerout', (ev) => {
  if (ev.pointerType !== 'mouse' || !defTipFor) return;
  const to = ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('[data-def]');
  if (to !== defTipFor) hideDefTip();
});
document.addEventListener('pointerdown', (ev) => {
  if (ev.pointerType === 'mouse') return;
  const b = ev.target.closest && ev.target.closest('[data-def]');
  if (b) { const sys = b.dataset.def; setTimeout(() => { // 고른 뒤 창이 다시 그려지면 새 버튼 옆에
    const nb = b.isConnected ? b : [...document.querySelectorAll(`[data-def="${sys}"]`)].find((x) => x.offsetParent);
    if (nb) showDefTip(nb); }, 0); }
  else if (!ev.target.closest('#defTip')) hideDefTip();
}, true);
