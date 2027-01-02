// =====================================================================
//  화면 글자·버튼 파일 (HTML 부분)
//  - 안내 글, 큰 버튼, 결과 상자, 점수판, 서브 기록, 선수 능력치 표, 서브 종류 버튼, 스킬 트리, 감독 지시 버튼
//  - 게임 상태(js/core/)를 "읽기만" 해서 보여줘요.
//  - 맨 아래에서 계산 코드의 ui 알림(js/core/game.js)에 이 함수들을 연결해요.
// =====================================================================

const btn = document.getElementById('actionBtn');
const hint = document.getElementById('hint');

function setButton(text, disabled, cls = '') {
  btn.textContent = text;
  btn.disabled = disabled;
  btn.className = cls;
  renderAutoPlay(); // 단계가 바뀌면 자동 진행 버튼을 누를 수 있는지도 바뀌어요
}
function setHint(text) { hint.classList.remove('cast'); hint.textContent = text; }

// 중계 멘트 (js/core/cast.js): 안내 글 자리에 최근 멘트 몇 개를 → 로 이어서. 방금 나온 멘트가 가장 밝아요
const CAST_SHOW = 3;
function setCast(lines) {
  hint.classList.add('cast');
  hint.innerHTML = '<span>' + lines.slice(-CAST_SHOW).map((l, i, a) =>
    `<span class="cast-line${i === a.length - 1 ? ' now' : ''}">` +
    `${l.who ? `<b class="${l.team}">${escapeHtml(l.who)}</b> ` : ''}` +
    `<span class="${l.word && l.mood !== 'point' ? '' : 'm-' + l.mood}">${escapeHtml(l.act)}</span>` +
    `${l.word ? ` – <span class="m-${l.mood}">${escapeHtml(l.word)}</span>` : ''}</span>`).join(' <i>→</i> ') + '</span>';
}

// ---------- 결과 (캔버스 위에 겹친 글 상자: 길어지면 줄바꿈 + 스크롤) ----------
const resultEl = document.getElementById('resultBox');
function hideResult() { resultEl.hidden = true; resultEl.innerHTML = ''; }

function renderResult() {
  const s = game.shot;
  const tl = s.tl;
  const lines = []; // { text, color, bold }
  const add = (text, color, bold) => lines.push({ text, color, bold });
  const svName = SERVES[s.serveId].name;

  // 1) 누가 점수를 땄는지
  let head, headColor, endY;
  if (!s.oppServe && s.outcome) {
    head = `${TEAM_ICON.opp} ${TEAM_NAME.opp} 득점 · 서브 범실 (${s.outcome === 'out' ? '아웃' : '네트'})`;
    headColor = GRADE_COLOR.E; endY = s.landing.y;
  } else if (!s.oppServe && !tl) {
    head = `${TEAM_ICON.our} ${TEAM_NAME.our} 득점 · 서브 에이스!`;
    headColor = GRADE_COLOR['=']; endY = s.landing.y;
  } else {
    const w = tl.win || { team: null, reason: '랠리 중단' };
    head = w.team ? `${TEAM_ICON[w.team]} ${TEAM_NAME[w.team]} 득점 · ${w.reason}` : w.reason;
    headColor = w.team === 'our' ? '#7fb8ff' : w.team === 'opp' ? '#ff7a7a' : '#cfd6e0';
    endY = tl.lastBall ? tl.lastBall.to.y : 9;
  }
  add(head, headColor, true);
  // 접힌 상자(처음 보이는 것): 누가 점수를 땄는지 + 점수 (+ 세트·경기 끝). 누르면 아래 세부 내용이 펼쳐져요
  const pt = s.point;
  if (pt && !pt.replay) add(`📋 ${TEAM_NAME.our} ${match.score.our} : ${match.score.opp} ${TEAM_NAME.opp}`, '#ffd23f', true);
  if (pt && pt.matchOver) add(`🏆 경기 끝! ${TEAM_NAME[pt.matchOver]} 세트 ${setLine()} 승리`, pt.matchOver === 'our' ? '#7fb8ff' : '#ff7a7a', true);
  else if (pt && pt.over) add(`🏁 ${match.setNo}세트 끝! ${TEAM_NAME[pt.over]} 승리 (세트 ${match.sets.our}:${match.sets.opp})`, pt.over === 'our' ? '#7fb8ff' : '#ff7a7a', true);
  if (pt && pt.tech) add(`⏸ 테크니컬 타임아웃 · 체력 +${SQUAD_RULES.TIMEOUT_REST}`, '#9fe0b0', true);
  const call = closeCall(s);
  if (call) add(`⚖️ 아슬아슬한 공 · 주심 판정: ${CALL_NAME[call.call]}`, '#ffd9a0');
  const nHead = lines.length;
  if (call) add(`🔍 실제: ${truthText(call)} → ${call.wrong ? '오심이에요' : '맞는 판정이에요'}`, '#ffd9a0');
  pointLines(add);

  // 2) 서브와 첫 리시브 (다른 줄과 같은 글자 크기)
  if (s.oppServe) {
    add(`🔴 상대 서브: ${s.info.who} · ${s.info.what} ${s.info.lv || s.info.stars || ''}`, '#ff9f9f');
    s.effects.forEach((t) => add('⚡ ' + t, '#eef3fa'));
  } else {
    add(`서브: ${svName} ${serveLvText(server().skills[s.serveId], s.serveId)}` + (s.mode !== 'none' ? ` · ${POWER_MODES[s.mode].label}` : ''), '#ffd23f');
    if (s.outcome === 'out') add('공이 코트 밖에 떨어졌어요.', '#c9d5e6');
    else if (s.outcome === 'net') add('공이 네트에 걸렸어요.', '#c9d5e6');
    else {
      const g = RULES.GRADES[s.rec.grade];
      const rcv = game.opp[s.rec.receiverIndex];
      add(`리시브 ${s.rec.grade} ${g.label} — ${g.desc}`, GRADE_COLOR[s.rec.grade], true);
      add(`리시버: ${rcv.num}번 ${rcv.name} (리시브 기술 ${rcv.skill} · 수비 센스 ${rcv.predict})`, '#9fb0c8');
    }
    s.effects.forEach((t) => add('⚡ ' + t, '#eef3fa'));
  }

  // 3) 랠리 기록 (한 줄씩, 팀 색)
  if (tl && tl.log.length) {
    add(`🏐 랠리 (공격 ${tl.attacks}번)`, '#cfd6e0', true);
    tl.log.forEach((l) => add(`${TEAM_ICON[l.team]} ${l.text}`, l.team === 'our' ? '#bcd8ff' : '#ffc6c6'));
  }

  const html = (ls) => ls.map((l) =>
    `<p style="color:${l.color}${l.bold ? ';font-weight:700' : ''}">${escapeHtml(l.text)}</p>`).join('');
  resultEl.innerHTML = `<div class="rs-head">${html(lines.slice(0, nHead))}</div>` +
    `<div class="rs-more">${html(lines.slice(nHead))}</div>` +
    '<p class="rs-toggle"><button class="link rs-replay" data-replay>🎬 다시 보기</button><span class="rs-open">▸ 눌러서 자세히 보기</span><span class="rs-close">▴ 접기</span></p>';
  resultEl.classList.remove('open');
  resultEl.style.borderColor = headColor;
  // 공이 죽은 곳을 가리지 않게: 우리 코트에서 끝나면 위쪽, 상대 코트에서 끝나면 아래쪽에
  const low = (endY >= RULES.NET_Y) !== courtFlipped(); // 화면에서 아래쪽 코트인지 (코트가 바뀌어 있으면 반대)
  resultEl.classList.toggle('top', low);
  resultEl.classList.toggle('bottom', !low);
  resultEl.hidden = false;
  resultEl.scrollTop = 0;
  resultEl.querySelector('.rs-head').insertAdjacentHTML('afterend', protestHtml(s));
}
const truthText = (c) => (c.truth === 'touch' ? '블로커 손에 맞고 나간 공'
  : `${CALL_NAME[c.truth]} (선에서 ${Math.round(Math.abs(c.gap) * 100)}cm ${c.truth === 'in' ? '안쪽' : '바깥쪽'})`);

// ---------- 감독 항의 (js/core/referee.js) ----------
const PROTEST_BTN = { explain: '🙋 항의하기', yellow: '🙋 계속 항의하기 (옐로카드를 받아요)', red: '🙋 계속 항의하기 (레드카드: 상대 1점)' };
const PROTEST_WHY = { in: '공이 선에 닿았어요. 인이에요.', out: '공이 선 밖에 떨어졌어요. 아웃이에요.', touch: '공이 블로커 손에 맞고 나갔어요. 터치아웃이에요.' };
const PROTEST_SAY = {
  yellow: '🟨 주심: 옐로카드예요. 이번 경기에서 또 계속 항의하면 레드카드예요.',
  red: '🟥 주심: 레드카드예요. 벌점으로 상대가 1점을 얻어요.',
};
// 결과 상자에 넣는 주심의 대답과 항의 버튼
function protestHtml(s) {
  const p = s.protest, next = protestNext(), call = closeCall(s);
  const why = p && p.act === 'explain' && (call.truth === 'touch' && call.call === 'out' ? '블로커 손에 안 맞았어요. 그냥 아웃이에요.' : PROTEST_WHY[call.call]);
  return (p ? `<p class="rs-ref">${why ? `주심: ${why} 판정은 그대로예요.` : PROTEST_SAY[p.act]}</p>` : '') +
    (next ? `<p><button class="small" data-protest>${PROTEST_BTN[next]}</button></p>` : '');
}
// 결과 상자를 누르면 세부 내용(서브·리시브·랠리 기록)을 펼치거나 접어요
resultEl.addEventListener('click', (ev) => {
  ev.stopPropagation();
  if (ev.target.closest('[data-protest]')) { protest(); return; }
  resultEl.classList.toggle('open');
  resultEl.scrollTop = 0;
});

// 점수 · 사이드아웃 · 로테이션 · 세트 끝 (결과 상자 맨 위)
function pointLines(add) {
  const pt = game.shot.point;
  if (!pt) return;
  if (pt.replay) { add('랠리가 중단돼서 점수 없이 다시 서브해요', '#cfd6e0', true); return; }
  const team = pt.winner;
  const nextSv = team === 'our' ? game.our[match.rot.our[0]] : game.opp[match.rot.opp[0]];
  if (pt.matchOver || pt.over) return; // 세트·경기 끝은 접힌 상자 맨 위에 있어요 (renderResult)
  if (pt.sideOut) {
    add(`🔄 사이드아웃! ${TEAM_NAME[team]} 서브권 가져옴, 한 칸 로테이션 → 새 서버 ${nextSv.num}번 ${nextSv.name}`, '#eef3fa');
  } else {
    add(`🏐 ${TEAM_NAME[team]} 서브권 유지 → ${nextSv.num}번 ${nextSv.name} 한 번 더 서브`, '#eef3fa');
  }
}

// ---------- 점수판 ----------
const scoreEl = document.getElementById('scoreBoard');
// 점수판을 누르면 자세한 내용(리그·서버·지난 세트)을 펼치거나 접어요
let scoreOpen = false;
scoreEl.addEventListener('click', () => { scoreOpen = !scoreOpen; scoreEl.classList.toggle('open', scoreOpen); });
// 이긴 팀 기준 세트 점수 (예: 3:1)
const setLine = () => {
  const s = match.sets, w = match.matchOver || (s.our >= s.opp ? 'our' : 'opp');
  return `${s[w]}:${s[otherTeam(w)]}`;
};
// 리그 경기면 점수판에 몇 라운드 경기인지
function leagueLine() {
  if (typeof scenarioLine === 'function' && slotType(activeSlot) === 'scenario') return scenarioLine(); // js/view/scenario.js
  if (!inLeagueCtx()) return '<p class="sb-league practice">연습 경기 · ' + courtNow().name + ' · 리그 기록에 안 들어가요</p>';
  const p = leaguePending();
  if (!p) {
    if (match.leagueDone) return '<p class="sb-league">🗓️ 리그 경기 끝 (결과가 리그에 들어갔어요)</p>';
    return '<p class="sb-league practice">지금 할 리그 경기가 없어요 · 리그 메뉴에서 다음 우리 경기를 여세요</p>';
  }
  return `<p class="sb-league">${season.days[p.day].post ? '🌸 봄배구' : '🗓️ 리그'} ${dayName(season, p.day)} · ${courtNow().name}</p>`;
}
function renderScore() {
  const m = match;
  const s = m.score;
  const serveBall = (t) => (m.serving === t && !m.over ? '<i class="sb-serve" title="서브권">🏐</i>' : '');
  const sv = m.serving === 'our' ? game.our[m.rot.our[0]] : game.opp[m.rot.opp[0]];
  let info;
  if (m.matchOver) {
    info = `🏆 경기 끝! ${TEAM_NAME[m.matchOver]} 세트 ${setLine()} 승리`;
  } else if (m.over) {
    info = `🏁 ${m.setNo}세트 끝! ${TEAM_NAME[m.over]} ${Math.max(s.our, s.opp)}:${Math.min(s.our, s.opp)} 승리`;
  } else {
    const sp = setPointTeam();
    info = (m.coin ? `동전 던지기 → ${TEAM_NAME[m.serving]} 먼저 서브 · ` : '') +
      `서브: ${TEAM_NAME[m.serving]} ${sv.num}번 ${escapeHtml(sv.name)}` +
      (sp ? ` · <b class="sb-sp">${TEAM_NAME[sp]} ${isMatchPoint(sp) ? '매치' : '세트'} 포인트!</b>` : '') +
      (s.our >= setTarget() - 1 && s.our === s.opp ? ' · <b class="sb-sp">듀스</b>' : '');
  }
  const past = m.history.map((h, i) => `<span class="${h.our > h.opp ? 'w-our' : 'w-opp'}">${i + 1}세트 ${h.our}:${h.opp}</span>`).join('');
  // TV 중계 점수판처럼: 팀마다 한 줄 (팀 색 · 이름 · 딴 세트 · 점수 · 서브권). 누르면 아래에 자세한 내용이 열려요
  const row = (t) => `<div class="sb-line ${t}"><i class="team-dot ${t}"></i><span class="sb-name">${escapeHtml(TEAM_NAME[t])}</span>` +
    `<b class="sb-setw">${m.sets[t]}</b><b class="sb-pts">${s[t]}</b><span class="sb-sv">${serveBall(t)}</span></div>`;
  const sp = !m.over && !m.matchOver ? setPointTeam() : null;
  const tag = m.matchOver ? '🏆 경기 끝' : m.over ? `🏁 ${m.setNo}세트 끝` :
    `${m.setNo}세트${setTarget(m) !== 25 ? ` (${setTarget(m)}점)` : ''}` +
    (sp ? ` · <b class="sb-sp">${isMatchPoint(sp) ? '매치' : '세트'} 포인트</b>` : '') +
    (!sp && s.our >= setTarget() - 1 && s.our === s.opp ? ' · <b class="sb-sp">듀스</b>' : '');
  const tech = techNow() ? ' · <b class="sb-sp" style="white-space:nowrap">⏸ 테크니컬</b>' : '';
  scoreEl.innerHTML = `
    <div class="sb-top"><div class="sb-bug">${row('our')}${row('opp')}</div>
      <div class="sb-tag">${tag}${tech}<span class="sb-arrow"></span></div></div>
    <div class="sb-more">${leagueLine()}<p class="sb-info">${info}</p>
    ${past ? `<p class="sb-sets">${past}</p>` : ''}</div>`;
  scoreEl.className = (m.over ? 'over-' + m.over : '') + (scoreOpen ? ' open' : '');
  applyTeamColors();
  if (typeof renderGate === 'function') renderGate(); // 리그에서 할 경기가 없으면 코트 대신 안내 (js/view/home.js)
}

// ---------- 기록 ----------
function renderStats() {
  const keys = ['#', '+', '!', '-', '/', '=', 'E'];
  const labels = { E: '서브미스' };
  const grid = document.getElementById('statGrid');
  grid.innerHTML = keys.map((k) => `
    <div class="stat">
      <div class="sym" style="color:${GRADE_COLOR[k]}">${k === 'E' ? 'X' : k}</div>
      <div class="lab">${labels[k] || RULES.GRADES[k].label}</div>
      <div class="num">${game.stats[k] || 0}</div>
    </div>`).join('');
  const total = keys.reduce((a, k) => a + (game.stats[k] || 0), 0);
  const ace = game.stats['='] || 0, err = game.stats.E || 0;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0) + '%';
  document.getElementById('statSummary').textContent = total
    ? `서브 ${total}개 · 에이스 ${ace} (${pct(ace)}) · 범실 ${err} (${pct(err)}) · 서브 효율 ${pct(ace - err)}`
    : '아직 서브 기록이 없어요.';
}

// ---------- 선수 설정 ----------
// 서버는 로테이션으로 정해져요 (우리 팀 1번 자리 선수). 고를 수는 없고 보여주기만
function renderServerSelect() {
  const sel = document.getElementById('serverSelect');
  sel.innerHTML = game.our.map((p, i) =>
    `<option value="${i}" ${i === game.serverIdx ? 'selected' : ''}>${p.num}번 ${escapeHtml(p.name)}</option>`).join('');
  sel.disabled = true;
  sel.title = '서버는 로테이션으로 정해져요 (1번 자리 선수)';
}
function renderSettings() {
  renderServerSelect();

  const ourT = document.getElementById('ourTable');
  const num = (i, k, v, max) => `<td><input type="number" data-t="our" data-i="${i}" data-k="${k}" value="${v}" min="0" max="${max}"></td>`;
  const stat = (i, k, v) => `<td><input type="number" data-t="our" data-i="${i}" data-k="${k}" value="${v}" min="1" max="${ABILITY.MAX}"></td>`;
  const hand = (team, i, p) => `<td><select data-t="${team}" data-i="${i}" data-k="hand">${Object.entries(HAND_LABEL)
    .map(([v, n]) => `<option value="${v}" ${handOf(p) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></td>`;
  const powerHead = POWER_PARTS.map(([, n]) => `<th>${n}</th>`).join('');
  // 메인 서브의 정확도·기술 (js/core/serves.js). 고치면 그 레벨부터 다시 시작해요
  const serveCells = (team, i, p) => {
    const sk = p.skills[p.main], cell = (k, v) => `<td><input type="number" data-t="${team}" data-i="${i}" data-k="${k}" value="${lvOf(v)}" min="1" max="${SERVE_LV_MAX}"></td>`;
    return `<td>${SERVES[p.main].name}</td>${cell('serveA', sk.a)}${SERVES[p.main].noTech ? '<td>-</td>' : cell('serveT', sk.t)}`;
  };
  // 토스마다 레벨 (js/core/tosses.js). 세터가 아니면 언더핸드만
  // 공격 코스·종류마다 레벨 (js/core/attackskills.js)
  const atkCols = [...Object.entries(COURSE_SKILLS).map(([k, n]) => ['course', k, n]), ...Object.entries(KIND_SKILLS).map(([k, n]) => ['kind', k, n])];
  const atkHead = atkCols.map(([, , n]) => `<th>${n}</th>`).join('');
  const atkCells = (team, i, p) => atkCols.map(([g, k]) => `<td><input type="number" data-t="${team}" data-i="${i}" data-k="${g}:${k}" value="${p[g + 'Lv'][k]}" min="1" max="${ABILITY.MAX}"></td>`).join('');
  const tossIds = TOSS_ORDER.filter((id) => !TOSSES[id].attack), tossHead = tossIds.map((id) => `<th>${tossName(id)} </th>`).join('');
  const tossCells = (team, i, p) => tossIds.map((id) => (TOSS_RULES.owns(p, id)
    ? `<td><input type="number" data-t="${team}" data-i="${i}" data-k="toss:${id}" value="${TOSS_RULES.level(p, id)}" min="1" max="${ABILITY.MAX}"></td>` : '<td>-</td>')).join('');
  ourT.innerHTML = '<tr><th>번호</th><th>이름</th><th>포지션</th><th>쓰는 손</th><th>체력</th><th>메인 서브</th><th>정확도 (1~10)</th><th>기술 (1~10)</th>' + powerHead + '<th>키</th><th>윙스팬</th><th>점프력</th><th>타점 (스탠딩/제자리/러닝)</th>' +
    OPP_STATS.map(([, n]) => `<th>${n}</th>`).join('') + atkHead + tossHead + '</tr>' +
    game.roster.our.map((p, i) => {
      const r = reachOf(p);
      return `<tr class="${match.lineup.our.includes(i) ? 'on-court' : ''}">
      ${num(i, 'num', p.num, 99)}
      <td><input data-t="our" data-i="${i}" data-k="name" value="${escapeHtml(p.name)}"></td>
      <td>${posTag(p)}</td>${hand('our', i, p)}<td>${Math.floor(p.stamina)}/${staminaMax(p)}</td>
      ${serveCells('our', i, p)}${POWER_KEYS.map((k) => stat(i, k, p[k])).join('')}
      ${num(i, 'height', p.height, 230)}${num(i, 'wingspan', p.wingspan, 250)}${num(i, 'jump', p.jump, 120)}
      <td class="reach">${r.standing} / ${r.standJump} / ${r.running}</td>
      ${OPP_STATS.map(([k]) => stat(i, k, p[k])).join('')}${atkCells('our', i, p)}${tossCells('our', i, p)}
    </tr>`;
    }).join('');

  const oppT = document.getElementById('oppTable');
  const onum = (i, k, v, min, max) => `<td><input type="number" data-t="opp" data-i="${i}" data-k="${k}" value="${v}" min="${min}" max="${max}"></td>`;
  oppT.innerHTML = '<tr><th>번호</th><th>이름</th><th>포지션</th><th>쓰는 손</th><th>체력</th><th>메인 서브</th><th>정확도 (1~10)</th><th>기술 (1~10)</th>' + powerHead + OPP_STATS.map(([, n]) => `<th>${n}</th>`).join('') + atkHead + tossHead +
    '<th>키</th><th>윙스팬</th><th>점프력</th><th>범위 (리시브/다이빙/인지)</th><th>가진 서브</th></tr>' +
    game.roster.opp.map((p, i) => {
      const rg = RULES.receiveRanges(p);
      return `<tr class="${match.lineup.opp.includes(i) ? 'on-court' : ''}">
      ${onum(i, 'num', p.num, 0, 99)}
      <td><input data-t="opp" data-i="${i}" data-k="name" value="${escapeHtml(p.name)}"></td>
      <td>${posTag(p)}</td>${hand('opp', i, p)}<td>${Math.floor(p.stamina)}/${staminaMax(p)}</td>
      ${serveCells('opp', i, p)}${POWER_KEYS.map((k) => onum(i, k, p[k], 1, ABILITY.MAX)).join('')}
      ${OPP_STATS.map(([k]) => onum(i, k, p[k], 1, ABILITY.MAX)).join('')}${atkCells('opp', i, p)}${tossCells('opp', i, p)}
      ${onum(i, 'height', p.height, 0, 230)}${onum(i, 'wingspan', p.wingspan, 0, 250)}${onum(i, 'jump', p.jump, 0, 120)}
      <td class="reach">${rg.recv.toFixed(2)} / ${rg.dive.toFixed(2)} / ${rg.aware.toFixed(2)}m</td>
      <td class="reach">${SERVE_ORDER.filter((id) => p.skills[id]).map((id) => `${SERVES[id].name} ${serveLvText(p.skills[id], id)}`).join(', ')}</td>
    </tr>`;
    }).join('');

  document.getElementById('oppKnows').innerHTML = ['highBall', 'banana'].map((id) => `
    <label><input type="checkbox" data-know="${id}" ${game.oppKnows[id] ? 'checked' : ''}>
    상대 팀에 ${SERVES[id].name} 서브를 하는 선수가 있음</label>`).join('');

}

// 팀 옷 색을 CSS 변수로 (점수판 점·숫자 색). 글자용은 어두운 바탕에서 보이게 흰색을 섞어요
//  --our / --opp = 옷 색 그대로, --our-ink / --opp-ink = 글자용
function applyTeamColors() {
  const k = teamKits(game.teams), root = document.documentElement.style;
  const mix = (c, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - t) + 255 * t).toString(16).padStart(2, '0')).join('');
  for (const team of ['our', 'opp']) {
    const main = k[team].main === AWAY_COLOR ? k[team].text : k[team].main; // 흰 원정 옷이면 팀 색으로
    root.setProperty('--' + team, k[team].main);
    root.setProperty('--' + team + '-ink', mix(main, 0.35));
  }
}

// ---------- 서브 종류 / 세기 고르기 ----------
const servePickEl = document.getElementById('servePick');
const powerPickEl = document.getElementById('powerPick');

function renderServePick() {
  if (!game.profile) return;
  const p = server();
  const lock = canChoose() ? '' : 'disabled';
  const slotBtn = (slot, label) => {
    const id = p[slot];
    if (!id) return `<button class="pick" disabled><small>${label}</small>비어 있음</button>`;
    const on = game.serveId === id ? ' on' : '';
    return `<button class="pick${on}" data-serve="${id}" ${lock}><small>${label}</small>${SERVES[id].name} <span class="st">${serveLvText(p.skills[id], id)}</span></button>`;
  };
  const others = SERVE_ORDER.filter((id) => p.skills[id] && id !== p.main && id !== p.sub);
  const otherOn = others.includes(game.serveId);
  servePickEl.innerHTML = slotBtn('main', '메인') + slotBtn('sub', '서브') +
    `<label class="pick other${otherOn ? ' on' : ''}"><small>기타</small>
      <select id="otherSel" ${lock} ${others.length ? '' : 'disabled'}>
        <option value="">${others.length ? '골라요 ▾' : '없음'}</option>
        ${others.map((id) => `<option value="${id}" ${game.serveId === id ? 'selected' : ''}>${SERVES[id].name} ${serveLvText(p.skills[id], id)}</option>`).join('')}
      </select></label>`;

  const def = SERVES[game.serveId];
  powerPickEl.innerHTML = def.canPower
    ? ['strong', 'stable'].map((m) => `<button class="pick power${game.mode === m ? ' on' : ''}" data-mode="${m}" ${lock}>${POWER_MODES[m].label}</button>`).join('')
    : '<span class="note">이 서브는 강약 조절이 안 돼요</span>';

  const pr = game.profile;
  const r = pr.reachType ? ` · ${REACH_LABEL[pr.reachType]} 타점 ${pr.reach}cm` : '';
  document.getElementById('serveInfo').textContent =
    `체력 ${p.stamina} · 속도 ${Math.round(pr.speed)} · 정확도 ${Math.round(pr.acc)}` +
    (pr.move ? ` · 볼 변화 ${Math.round(pr.move)}` : '') + (pr.spin ? ` · 회전 ${Math.round(pr.spin)}` : '') + r +
    ` · 네트 앞 ${pr.minGap.toFixed(1)}m 안은 걸림` +
    (isCoach() ? ` · miss ${Math.round(RULES.missChance(pr) * 100)}%` : ''); // 감독 모드: 타이밍 대신 확률
  renderCoach();
}

// ---------- 서브 스킬 트리 ----------
// 화면에 놓는 자리 [줄, 칸] (메모의 트리 모양)
const TREE_POS = {
  under: [1, 1], float: [1, 2], jumpFloat: [1, 3],
  highBall: [2, 1], topspin: [2, 2], jumpSpike: [2, 3],
  banana: [3, 1], hybrid: [3, 3],
};
let treeSel = 'under';
let treeWho = null; // 보고 있는 선수 { team, p = 명단 선수 }
// 명단이 바뀌어서 없는 선수가 됐으면 지금 서버
const treePlayer = () => (treeWho && game.roster[treeWho.team].includes(treeWho.p) ? treeWho.p : baseOf(server()));
function openServeTree(team, p, id = p.main) {
  treeWho = { team, p };
  treeSel = id;
  closeCard();
  renderTree();
  showTab('serve');
}

function renderTree() {
  const p = treePlayer(), mine = game.roster.our.includes(p); // 상대 선수는 보기만
  document.getElementById('spPlus').hidden = !mine;
  document.getElementById('treeHead').textContent = `${p.num}번 ${p.name} · 스킬 포인트 ${p.sp || 0}`;
  document.getElementById('treeGrid').innerHTML = SERVE_ORDER.map((id) => {
    const sk = p.skills[id];
    const [r, c] = TREE_POS[id];
    const can = !sk && canLearn(p, id).ok;
    const cls = sk ? 'own' : can ? 'can' : 'lock';
    const slot = p.main === id ? '<b class="tag">메인</b>' : p.sub === id ? '<b class="tag">서브</b>' : '';
    return `<button class="node ${cls}${treeSel === id ? ' sel' : ''}" data-node="${id}" style="grid-row:${r};grid-column:${c}">
      ${slot}<span class="nm">${SERVES[id].name}</span>
      <span class="st">${sk ? serveLvText(sk, id) : (!mine ? '안 배움' : can ? '배울 수 있음' : '🔒 ' + SERVES[id].cost + 'P')}</span></button>`;
  }).join('');

  const id = treeSel, s = SERVES[id], sk = p.skills[id];
  const chk = canLearn(p, id);
  let html = `<h4>${s.name} 서브 ${sk ? serveLvText(sk, id) : ''}</h4><p>${s.desc}</p>
    <p class="note">필요 스킬 포인트 ${s.cost} · 선행 스킬: ${s.prereq.length ? s.prereq.map((q) => SERVES[q].name).join(' + ') : '없음'}
    · 강약 조절 ${s.canPower ? '가능' : '불가'}</p>`;
  if (sk) {
    html += `${s.noTech ? '' : `<p>기술 <b>${lvOf(sk.t)}</b>/${SERVE_LV_MAX}</p>`}
      <p>정확도 <b>${lvOf(sk.a)}</b>/${SERVE_LV_MAX}</p>
${mine ? `
      <button class="small" data-slot="main" ${p.main === id ? 'disabled' : ''}>메인 서브로</button>
      <button class="small" data-slot="sub" ${p.sub === id ? 'disabled' : ''}>서브 서브로</button>` : ''}`;
  } else if (mine) {
    html += `<button class="small" data-learn="${id}" ${chk.ok ? '' : 'disabled'}>배우기 (${s.cost}P)</button>
      ${chk.ok ? '' : `<span class="note">${chk.why}</span>`}`;
  }
  document.getElementById('treeDetail').innerHTML = html;
}

// ---------- 감독 모드: 선택 버튼 ----------
const coachPanelEl = document.getElementById('coachPanel');

// 경기 지시 창 두 개 (index.html #serveOverlay · #recvOverlay): 아래 중계 글(#hint) 옆에 보여요
//  - 우리 서브: 서브 지시 창 / 상대 서브 전: 공격 지시 창 (공격 지시와 예측은 두 창에 다 있어요)
//  - 수비 대형 줄은 바꿀 수 있을 때(작전타임 뒤, js/core/lineup.js defWindowOpen)만 나와요
const serveOvEl = document.getElementById('serveOverlay');
const recvOvEl = document.getElementById('recvOverlay');

// 수비 대형 버튼 한 줄 (설명은 full 일 때만 글로, 아니면 버튼에 마우스를 올리면)
function defRow(full) {
  const ds = match.defSys.our;
  return `<div class="ov-row"><span class="ov-lab">🛡 수비 대형</span>${DEF_SYSTEM_IDS.map((id) =>
    `<button class="pick${ds === id ? ' on' : ''}" data-def="${id}">${DEF_SYSTEMS[id].label}</button>`).join('')}</div>` +
    (full ? `<p class="note">${escapeHtml(DEF_SYSTEMS[ds].desc)}</p>` : '');
}

// 블록 지시와 공격 코스 지시는 코트 위 작전판에서 해요 (js/view/board.js). 여기에는 여는 단추와 지금 지시 수만
function tacticBox() {
  const P = match.blkPlan, n = [P.course, P.mid, P.type, match.atkCourse, match.atkRest].reduce((v, o) => v + Object.keys(o).length, 0);
  return `<button class="pick bd-open" data-board>📋 블록 · 공격 코스${mgr.free ? '' : ' · 공격 슬롯'} 작전판 열기 <small>${n ? `선수 지시 ${n}개` : '모두 자율'}</small></button>`;
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-tac]');
  if (t) setTactic(t.dataset.tac, t.dataset.who, t.dataset.v || null);
});

// 공격 유형 버튼들 (공격 지시와 공격 예측이 같이 써요). attr = 버튼에 붙일 data 이름, players = 때리는 팀 선수들
//  any = 이번 로테이션에서 못 하는 것도 고를 수 있게 (공격 지시는 다음 랠리에도 계속 쓰니까)
const playGrid = (attr, list, cur, players, any, cls = 'four') => `<div class="pick-grid ${cls}">${list.map((c) =>
  `<button class="pick${cur === c.id ? ' on' : ''}" data-${attr}="${c.id}" ${c.why ? `${any ? 'data-off' : 'disabled'} title="${escapeHtml(c.why)}"` : ''}>${
    c.why ? `${c.role ? `<small>${c.role}</small>` : ''}${c.name} ✕` : `<small>${players[c.i].num} ${escapeHtml(players[c.i].name)}</small>${c.name}`}</button>`).join('')}</div>`;

// 상대 공격 예측: 랠리마다 새로 골라요 (js/core/lineup.js setGuess)
//  "예측하기"를 누르면 공격 유형 버튼이 펼쳐지고, "안 함"을 누를 때까지 다음 랠리에도 펼쳐져 있어요
let guessGridOpen = false;
// 우리 공격 지시 (js/core/lineup.js setAtkPick): 1순위·2순위 버튼을 누르면 큰 종류 5개가 펼쳐지고, 그중 하나를 고르면 세부 공격이 나와요 (1/1 사용자 결정). 우리 서브·상대 서브 창에 똑같이 나와요
let atkPickOpen = null; // 지금 고르는 순위 'first' | 'second' | null
let atkGroup = null;    // 펼친 큰 종류 (js/core/attacks.js PLAY_GROUPS)
const PLAY_ROLE = { OH: '아웃사이드', OPP: '아포짓', MB: '미들' };
// 세부 공격 버튼들. 괄호 속 역할은 버튼 위 작은 글자(선수 이름)로 알 수 있어서 빼요. 뒷줄에 없는 미들의 후위 공격은 고를 일이 드물어서 숨겨요
function atkSub(plays, cur) {
  const list = plays.filter((c) => PLAY_GROUPS[atkGroup].ids.includes(c.id) && !(c.why && c.id !== cur && ['pipeM', 'backM'].includes(c.id)))
    .map((c) => ({ ...c, name: c.name.replace(/\(.*/, ''), role: c.name.includes('(') && c.id !== 'qopen' ? PLAY_ROLE[PLAYS[c.id].role] : '' }));
  if (atkGroup !== 'back') return playGrid('atk', list, cur, game.our, true, list.length === 2 ? 'two' : 'three');
  return ['pipe', 'backR'].map((k) => playGrid('atk', list.filter((c) => playLike(c.id) === k), cur, game.our, true, 'three')).join(''); // 자리(가운데·오른쪽)마다 한 줄
}
const ATK_RANKS = [['first', '1순위'], ['second', '2순위']];
const atkPickName = (sel) => (sel ? PLAYS[sel].name : '선수 자율');
// 감독 능력치가 켜져 있으면 안 보여줘요: 상대의 수는 관찰력으로만 알아채고, 틀린 예측이 들통나지 않게 (js/core/manager.js)
const hotShown = () => (mgr.free ? atkHot() : null);
const hotIcon = (hot) => (hot.n >= ATK_READ.HOT ? '🚨' : '👀');
const josaEul = (w) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');
function atkRows() {
  const o = match.atkPlan, plays = atkOrderChoices(), lock = !canAct('atk'), slots = mgr.free ? null : slotPlays();
  if (lock) atkPickOpen = null;
  // 고른 것이 이번 로테이션에서 안 되면 ✕ (그동안은 다음 순위로)
  const off = (sel) => !!sel && !!plays.find((c) => c.id === sel).why;
  const top = ATK_RANKS.map(([k, label]) => `<button class="pick${o[k] ? ' on' : ''}${atkPickOpen === k ? ' open' : ''}" data-rank="${k}" ${lock || k === 'second' && (!o.first || slots && slots.length < 2) ? 'disabled' : ''}><small>${label} ${atkPickOpen === k ? '▴' : '▾'}</small>${
    k === 'second' && !o.second ? '없음' : escapeHtml(atkPickName(o[k]))}${off(o[k]) ? ' ✕' : ''}</button>`).join('');
  let html = mgrRows() + `<div class="ov-row"><span class="ov-lab">🏐 우리<br>공격 지시</span>${top}</div>`;
  const hot = hotShown(); // 상대가 눈치챈 공격 (이번 랠리에 정말 노리는지는 안 알려줘요)
  if (hot) html += `<p class="note atk-hot">${hotIcon(hot)} 상대가 <b>${LIKE_NAME[hot.play]}</b>${josaEul(LIKE_NAME[hot.play])} ${hot.n >= ATK_READ.HOT ? '노리고 있어요' : '눈치채기 시작했어요'}</p>`;
  if (o.first && !atkPickOpen) html += `<div class="ov-row"><span class="ov-lab">🔁 득점<br>못 하면</span>${[['keep', '계속 유지'], ['free', '선수 자율']].map(([v, t]) =>
    `<button class="pick${o.onFail === v ? ' on' : ''}" data-onfail="${v}" ${lock ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
  if (!atkPickOpen || lock) return html;
  const cur = o[atkPickOpen], K = PLAY_RULES.ORDER, pct = (n) => Math.round(n * 100) + '%';
  return html + `<p class="note atk-how"><span>1순위 ${pct(K.FIRST)} · 2순위 ${pct(K.SECOND)} · 다른 공격 ${pct(1 - K.FIRST - K.SECOND)}</span><button class="link" data-atk="auto" ${cur ? '' : 'disabled'}>${atkPickOpen === 'first' ? '자율로' : '2순위 빼기'}</button></p>` + (slots // 감독 능력치가 켜져 있으면 슬롯에 넣은 공격만 (js/core/manager.js)
    ? playGrid('atk', plays.filter((c) => slots.includes(c.id)), cur, game.our, true, 'three') + '<p class="note">슬롯은 세트 시작 전과 작전타임에 📋 작전판에서 바꿔요</p>' :
    `<div class="pick-grid five">${Object.entries(PLAY_GROUPS).map(([g, G]) => `<button class="pick${cur && playGroup(cur) === g ? ' on' : ''}${atkGroup === g ? ' open' : ''}" data-group="${g}">${G.name.replace(' 공격', '')}</button>`).join('')}</div>` +
    (atkGroup ? atkSub(plays, cur) : '<p class="note">공격 종류를 먼저 고르면 세부 공격이 나와요</p>'));
}
// 감독 능력치가 켜져 있을 때: 이번 랠리에 남은 행동, 알아챈 상대 감독의 지시 (틀릴 수도 있어요, js/core/manager.js)
function mgrRows() {
  if (mgr.free) return '';
  const h = mgrHints(), left = Math.max(0, actsMax() - actsUsed());
  return `<p class="note mgr-acts">🧢 남은 행동 <b>${left}</b> / ${actsMax()}${left ? '' : ' · 고른 것을 되돌리면 다시 쓸 수 있어요'}</p>` +
    (h.foe ? `<p class="note mgr-hint">💡 상대 감독이 <b>${LIKE_NAME[playLike(h.foe)]}</b>${josaEul(LIKE_NAME[playLike(h.foe)])} 막으려는 것 같아요</p>` : '') +
    (h.aim ? `<p class="note mgr-hint">💡 상대 감독이 <b>${LIKE_NAME[playLike(h.aim)]}</b>${josaEul(LIKE_NAME[playLike(h.aim)])} 지시한 것 같아요</p>` : '');
}
function guessRow() {
  const cur = guessNow(), lock = !canAct('guess'), at = guessCourseNow();
  const b = (val, text, on) => `<button class="pick${on ? ' on' : ''}" data-guess="${val}" ${lock && val === 'open' ? 'disabled' : ''}>${text}</button>`;
  const course = cur && canGuessCourse() ? `<div class="ov-row guess-row"><span class="ov-lab">🎯 막을<br>코스까지</span>${Object.entries({ '': '안 정함', ...guessCourses(cur) }).map(([v, t]) =>
    `<button class="pick${(at || '') === v ? ' on' : ''}" data-gcourse="${v}">${BLOCK_MID_NAME[v] ? t.replace(' 크로스', '') : t}</button>`).join('')}</div>` : '';
  return `<div class="ov-row guess-row"><span class="ov-lab">🔮 상대<br>공격 예측</span>${b('off', '안 함', !cur)}${b('open', cur ? LIKE_NAME[playLike(cur)] : '예측하기', !!cur)}</div>` + course +
    (guessGridOpen && !atkPickOpen && !lock ? playGrid('guess', likeChoices('opp'), cur && playLike(cur), game.opp, false, 'three') + `<p class="note">${cur ? '맞으면 블록이 빨라지고, 틀리면 늦거나 먼저 떠요 (빠른 공격일수록 크게)' : '상대가 할 것 같은 공격을 고르세요. 이번 랠리에만 써요'}</p>` : '');
}
document.querySelectorAll('.court-ov').forEach((el) => el.addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-rank], [data-group], [data-atk], [data-onfail]');
  if (a) {
    const d = a.dataset;
    if (d.rank) {
      atkPickOpen = atkPickOpen === d.rank ? null : d.rank;
      const sel = match.atkPlan[d.rank];
      atkGroup = sel ? playGroup(sel) : null; // 이미 고른 것이 있으면 그 종류를 펼쳐 둬요
      renderCoach();
    } else if (d.group) { atkGroup = d.group; renderCoach(); }
    else if (d.onfail) setAtkOnFail(d.onfail);
    else {
      const rank = atkPickOpen;
      if (d.atk === 'auto') atkPickOpen = null;
      setAtkPick(rank, d.atk === 'auto' ? null : d.atk);
    }
    return;
  }
  const gc = ev.target.closest('[data-gcourse]');
  if (gc) { setGuessCourse(gc.dataset.gcourse); return; }
  const g = ev.target.closest('[data-guess]');
  if (!g) return;
  const v = g.dataset.guess;
  if (v === 'open') { guessGridOpen = !guessGridOpen || !!atkPickOpen; atkPickOpen = null; renderCoach(); return; }
  if (v === 'off') guessGridOpen = false;
  setGuess(v === 'off' ? null : v);
}));

// 지시 창 접기: 코트 선수를 안 가리게 한 줄로 줄여요 (무엇을 골랐는지만 보여요). 다음 랠리에도 그대로예요
let ordersFolded = load('vb_ovfold_v1', false);
function renderFold() {
  const o = match.atkPlan, g = guessNow(), hot = hotShown(), h = mgrHints();
  const sum = `${h.foe || h.aim ? '💡 ' : ''}🏐 ${atkPickName(o.first)}${o.second ? ` › ${atkPickName(o.second)}` : ''}${hot ? ' ' + hotIcon(hot) : ''} · 🔮 ${g ? LIKE_NAME[playLike(g)] : '예측 안 함'}`;
  for (const el of [serveOvEl, recvOvEl]) {
    el.classList.toggle('folded', ordersFolded);
    el.querySelector('.ov-fold').textContent = ordersFolded ? '펼치기 ▴' : '접기 ▾';
    el.querySelector('.ov-sum').textContent = sum;
  }
}
document.querySelectorAll('.ov-fold').forEach((b) => b.addEventListener('click', () => {
  ordersFolded = !ordersFolded;
  save('vb_ovfold_v1', ordersFolded);
  b.blur();
  hideDefTip();
  renderCoach();
}));

// 작전타임 버튼 (중계 글 위): 서브 전이나 결과 화면에서, 이번 세트에 남아 있을 때만
const timeoutBtnEl = document.getElementById('timeoutBtn');
function renderTimeoutBtn() {
  if (replay.on) return;
  timeoutBtnEl.hidden = !!game.autoPlay || !canSquadAct() || !!timeoutProblem('our');
  timeoutBtnEl.textContent = `⏸ 작전타임 (${MATCH_RULES.TIMEOUTS_PER_SET - match.timeouts.our}번)`;
  timeoutBtnEl.title = "이번 세트에 남은 횟수";
}
timeoutBtnEl.addEventListener('click', () => { timeoutBtnEl.blur(); doTimeout(); });

function renderCoach() {
  renderBoard(); // 작전판 (js/view/board.js)
  renderTimeoutBtn();
  // 랠리 다시 보는 중(코트 체인지 설정을 바꾸면 여기로 와요): 진짜 경기의 버튼·지시 창은 그대로 둬요. 안 그러면 닫은 뒤에 사라져 있어요
  if (replay.on) return;
  const coach = isCoach();
  const o = game.order;
  const ap = !!game.autoPlay; // 자동 진행 중에는 지시 창을 숨겨요
  const ordering = coach && game.phase === 'aim' && !ap;
  const waiting = game.phase === 'oppServe' && game.oppWait && !ap; // 상대 서브 전 고르는 중
  if (!waiting && game.phase !== 'aim') atkPickOpen = null; // 랠리가 시작되면 펼친 버튼은 접어요
  // 우리 서브 지시 창: 서브 고르는 동안만 (감독 모드는 지정·자율부터, 선수 모드는 서브 종류·강도)
  serveOvEl.hidden = !(game.phase === 'aim' && !ap);
  coachPanelEl.hidden = !ordering;
  const showPick = !ap && game.phase === 'aim' && (!coach || o.how === 'spot');
  document.getElementById('servePick').hidden = !showPick;
  document.getElementById('powerPick').hidden = !showPick;
  document.getElementById('serveInfo').hidden = !showPick;
  // 상대 공격 예측은 서브할 때도 골라요 (서브 다음에 우리가 수비하니까). 작전타임 뒤에는 수비 대형도 바꿀 수 있어요
  const defEl = document.getElementById('serveDef');
  defEl.hidden = !(game.phase === 'aim' && !ap);
  if (!defEl.hidden) defEl.innerHTML = atkRows() + guessRow() + (defWindowOpen() ? defRow(false) + tacticBox() : '');
  renderFold();
  // 상대 서브 전 창
  renderAtkOrder(waiting);
  btn.hidden = ap || coach && !(ordering && o.how === 'spot') && game.phase !== 'result' && game.phase !== 'lineup' && game.phase !== 'swap' && !waiting;
  if (!ordering) return;
  const who = `🎯 ${server().num}번 ${escapeHtml(server().name)} 서브`;
  const b = (act, text, small) => `<button class="pick" data-act="${act}"><small>${small}</small>${text}</button>`;
  if (o.how === 'spot') {
    coachPanelEl.innerHTML = `<p class="coach-path">${who} › 지정 <button class="link" data-act="back">뒤로</button></p>`;
    setButton('서브 지시!', !game.target);
    setHint(game.target ? '서브 종류와 강도를 고르고 서브 지시! (다시 누르면 원을 옮겨요)' : '상대 코트를 눌러 서브할 곳을 원으로 지정하세요');
  } else {
    coachPanelEl.innerHTML = `<p class="coach-path">${who}</p>
      <div class="pick-row">${b('spot', '지정', '원으로 위치 정하기')}${b('auto', '자율', '선수가 알아서')}</div>`;
    setHint('서브할 곳을 지정할까요, 선수에게 맡길까요?');
  }
}

// ---------- 상대 서브 전: 공격 지시 (atkRows) · 상대 공격 예측 · 수비 대형 ----------
const atkPanelEl = document.getElementById('atkPanel');
function renderAtkOrder(show) {
  recvOvEl.hidden = !show;
  if (!show) return;
  const pd = game.pending;
  document.getElementById('recvHead').innerHTML = pd
    ? `🔴 다음 상대 서브 · ${escapeHtml(pd.who)} · ${escapeHtml(pd.what)}` : '🔴 다음 상대 서브';
  atkPanelEl.innerHTML = atkRows() + guessRow() + (defWindowOpen() ? defRow(true) + tacticBox()
    : guessGridOpen || atkPickOpen ? '' // 버튼이 펼쳐져 있으면 창이 길어서 이 줄은 빼요
    : `<p class="note">🛡 수비 대형: ${DEF_SYSTEMS[match.defSys.our].label} (세트 전·작전타임에 바꿔요)</p>`);
}
atkPanelEl.addEventListener('click', (ev) => {
  const de = ev.target.closest('[data-def]');
  if (de) setDefSys(de.dataset.def);
});
document.getElementById('serveDef').addEventListener('click', (ev) => {
  const de = ev.target.closest('[data-def]');
  if (de) setDefSys(de.dataset.def);
});

// ---------- 메뉴(탭) ----------
//  화면에만 관계있어서 계산 쪽(game)이 아니라 여기서 기억해요
//  시작 화면(start.html)에서 연습 경기 / 리그를 고르면 그쪽 메뉴만 보여요 (appMode, js/view/home.js)
let currentTab = 'game';
let tabBack = []; // 지나온 메뉴 (← 뒤로 버튼, js/view/home.js goBack)
let appMode = 'practice'; // 'practice' = 연습 경기, 'league' = 리그, 'scenario' = 시나리오 (js/view/home.js startGamePage 가 정해요)
const MODE_HOME_TAB = { practice: 'game', league: 'league', scenario: 'scenario' }; // 들어가면 처음 보이는 메뉴
// 지금 볼 수 있는 메뉴인지 (메뉴 버튼의 data-modes 에 없는 쪽이면 못 봐요)
function tabAllowed(name) {
  if (!document.querySelector(`.tab-page[data-page="${name}"]`)) return false;
  const b = document.querySelector(`#tabs [data-tab="${name}"]`);
  return !b || !b.dataset.modes || b.dataset.modes.split(' ').includes(appMode);
}
function showTab(name, back = false) {
  if (name === 'home') { goStartPage(); return; } // 🏠 처음 = 시작 화면 페이지로 (js/view/home.js)
  if (!tabAllowed(name)) name = MODE_HOME_TAB[appMode];
  if (!back && name !== currentTab) tabBack.push(currentTab); // 뒤로 가면 여기로 돌아와요
  if (currentTab === 'game' && name !== 'game' && typeof leagueEndOpen !== 'undefined') leagueEndOpen = false; // 끝난 리그 경기 화면을 떠나요
  currentTab = name;
  document.querySelectorAll('.tab-page').forEach((el) => { el.hidden = el.dataset.page !== name; });
  document.querySelectorAll('#tabs [data-tab]').forEach((el) => el.classList.toggle('on', el.dataset.tab === name));
  document.body.classList.toggle('wide', name === 'stat' || name === 'squad' || name === 'rec' || name === 'league' || name === 'scenario');
  if (name === 'game') resize(); // 숨어 있던 코트 크기 다시 맞추기
  if (name === 'stat') renderSettings();
  if (name === 'squad') renderSquad();
  if (name === 'manager') renderManager();
  if (name === 'rec') renderRecords();
  if (name === 'send') renderSend();
  if (name === 'time') renderPlayTime(document.getElementById('timeBody'));
  if (name === 'league') renderLeague();
  if (name === 'scenario') renderScenario();
  if (name === 'game') renderGate();
  renderNoTeam(name);
  window.scrollTo(0, 0);
}

// ---------- 자동 진행 버튼 ----------
//  자동 진행 중에는 시작 버튼 대신 "멈추기"와 진행 상황을 보여줘요
const autoView = { fast: load('vb_autoview_v1', 'watch') === 'fast' }; // 직접 관전 / 결과만 보기 (화면 설정)
function renderAutoPlay() {
  const ap = game.autoPlay;
  const box = document.getElementById('autoBox');
  box.classList.toggle('on', !!ap);
  box.querySelectorAll('[data-auto]').forEach((b) => {
    b.hidden = !!ap;
    b.disabled = !canStartAuto();
  });
  document.getElementById('autoView').hidden = !!ap;
  document.getElementById('autoView').value = autoView.fast ? 'fast' : 'watch';
  const stop = document.getElementById('autoStop');
  stop.hidden = !ap;
  stop.disabled = !!(ap && ap.stopping);
  stop.textContent = ap && ap.stopping ? '이번 랠리 끝나면 멈춰요' : '⏹ 멈추기';
  const label = box.querySelector('.auto-label');
  label.textContent = ap ? `▶ ${AUTO_SCOPE_NAME[ap.scope]} 자동 진행 중 (${ap.fast ? '결과만 보기' : '직접 관전'})` : '자동 진행';
  document.getElementById('actionBtn').hidden = !!ap;
  renderTimeoutBtn();
}

// ---------- 일시정지 · 경기 속도 (코트 오른쪽 위) ----------
function renderSpeed() {
  const box = document.getElementById('speedBox');
  box.classList.toggle('paused', clock.paused);
  const pb = box.querySelector('[data-speed="pause"]');
  pb.textContent = clock.paused ? '▶' : '⏸';
  pb.title = clock.paused ? '계속 (P)' : '일시정지 (P)';
  box.querySelector('[data-speed="slow"]').disabled = clock.speed <= SPEEDS[0];
  box.querySelector('[data-speed="fast"]').disabled = clock.speed >= SPEEDS[SPEEDS.length - 1];
  document.getElementById('speedLabel').textContent = clock.speed + '×';
}

// 코트 위 알림: CPU 가 한 교체·작전타임. 누를 때까지 떠 있어요
//  닫기 전에 새 알림이 오면 아래에 이어 붙여요 (안 읽은 알림이 사라지지 않게)
function showSquadNews(items) {
  const el = document.getElementById('squadToast');
  if (!el) return;
  const list = el.querySelector('.st-list');
  const lines = items.map((n) => `<p><i class="team-dot ${n.team}"></i> <b>${escapeHtml(TEAM_NAME[n.team])}</b> ${escapeHtml(n.text)}</p>`).join('');
  if (!el.hidden && list) list.insertAdjacentHTML('beforeend', lines);
  else el.innerHTML = `<div class="st-list">${lines}</div><small class="st-close">눌러서 닫기 ✕</small>`;
  el.hidden = false;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); // 새 알림마다 다시 튀어나오게
}
document.getElementById('squadToast')?.addEventListener('click', (e) => { e.currentTarget.hidden = true; });

// ---------- 계산 코드의 알림(ui)에 연결 ----------
Object.assign(ui, {
  hint: setHint,
  cast: setCast,
  button: setButton,
  servePick: renderServePick,
  coach: renderCoach,
  score: () => { renderScore(); if (currentTab === 'rec') renderRecords(); },
  result: renderResult,
  hideResult,
  tree: renderTree,
  stats: renderStats,
  serverSelect: renderServerSelect,
  settings: renderSettings,
  lineup: renderLineup,
  squad: () => { renderSquad(); if (currentTab === 'stat') renderSettings(); },
  autoPlay: renderAutoPlay,
  speed: renderSpeed,
  squadNews: showSquadNews,
  subWalk: startSubWalk,
  subWalking: () => subWalks().length > 0 || backWalking(),
  showSwap: () => swapOn(),
  league: () => { if (currentTab === 'league') renderLeague(); if (typeof renderGate === 'function') renderGate(); },
  goLeague: () => showTab('league'),
  scenario: () => { if (currentTab === 'scenario') renderScenario(); renderScore(); if (typeof renderGate === 'function') renderGate(); },
  goScenario: () => showTab('scenario'),
});

// 결과만 보기(js/main.js)는 한 화면 사이에 랠리 여러 개가 지나가요. 그동안의 알림은 적어만 뒀다가 끝나면 자리마다 마지막 것만 그려요
//  UI_NOW = 바로 해야 하는 알림: 답을 돌려주는 것, 이어 붙이는 것, 메뉴를 옮기는 것
//  UI_SPOT = 같은 자리를 바꾸는 알림끼리 묶기 (나중에 온 쪽만 남아요)
const UI_NOW = ['squadNews', 'subWalk', 'subWalking', 'showSwap', 'goLeague', 'goScenario'];
const UI_SPOT = { hideResult: 'result', cast: 'hint' };
let uiHeld = null; // 적어 두는 중이면 자리 → 할 일 (마지막에 온 것이 맨 뒤)
for (const [name, show] of Object.entries(ui)) {
  if (UI_NOW.includes(name)) continue;
  const spot = UI_SPOT[name] || name;
  ui[name] = (...args) => {
    if (!uiHeld) { show(...args); return; }
    uiHeld.delete(spot);
    uiHeld.set(spot, () => show(...args));
  };
}
function holdUi(run) {
  uiHeld = new Map();
  try { run(); } finally {
    const held = uiHeld;
    uiHeld = null;
    held.forEach((show) => show());
  }
}
