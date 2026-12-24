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
  if (s.oppServe) {
    const w = tl.win || { team: null, reason: '랠리 중단' };
    head = w.team ? `${TEAM_ICON[w.team]} ${TEAM_NAME[w.team]} 득점 · ${w.reason}` : w.reason;
    headColor = w.team === 'our' ? '#7fb8ff' : w.team === 'opp' ? '#ff7a7a' : '#cfd6e0';
    endY = tl.lastBall ? tl.lastBall.to.y : 9;
  } else if (s.outcome) {
    head = `${TEAM_ICON.opp} ${TEAM_NAME.opp} 득점 · 서브 범실 (${s.outcome === 'out' ? '아웃' : '네트'})`;
    headColor = GRADE_COLOR.E; endY = s.landing.y;
  } else if (!tl) {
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
  const call = closeCall(s);
  if (call) add(`⚖️ 아슬아슬한 공 · 주심 판정: ${CALL_NAME[call.call]}`, '#ffd9a0');
  const nHead = lines.length;
  if (call) add(`🔍 실제: ${truthText(call)} → ${call.wrong ? '오심이에요' : '맞는 판정이에요'}`, '#ffd9a0');
  pointLines(add);

  // 2) 서브와 첫 리시브 (다른 줄과 같은 글자 크기)
  if (s.oppServe) {
    add(`🔴 상대 서브: ${s.info.who} · ${s.info.what} ${s.info.stars}`, '#ff9f9f');
    s.effects.forEach((t) => add('⚡ ' + t, '#eef3fa'));
  } else {
    add(`서브: ${svName} ${stars(server().skills[s.serveId].lv)}` + (s.mode !== 'none' ? ` · ${POWER_MODES[s.mode].label}` : ''), '#ffd23f');
    if (s.outcome === 'out') add('공이 코트 밖에 떨어졌어요.', '#c9d5e6');
    else if (s.outcome === 'net') add('공이 네트에 걸렸어요.', '#c9d5e6');
    else {
      const g = RULES.GRADES[s.rec.grade];
      const rcv = game.opp[s.rec.receiverIndex];
      add(`리시브 ${s.rec.grade} ${g.label} — ${g.desc}`, GRADE_COLOR[s.rec.grade], true);
      add(`리시버: ${rcv.num}번 ${rcv.name} (리시브 기술 ${rcv.skill} · 궤적 예측 ${rcv.predict})`, '#9fb0c8');
    }
    s.effects.forEach((t) => add('⚡ ' + t, '#eef3fa'));
  }

  // 3) 랠리 기록 (한 줄씩, 팀 색)
  if (tl && tl.log.length) {
    add(`🏐 랠리 (공격 ${tl.attacks}번)`, '#cfd6e0', true);
    tl.log.forEach((l) => add(`${TEAM_ICON[l.team]} ${l.text}`, l.team === 'our' ? '#bcd8ff' : '#ffc6c6'));
  }
  if (s.levelUp) add(`🎉 ${svName} LV${s.levelUp} 달성! 스킬 포인트 +1`, '#ffd23f');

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
  if (!inLeagueCtx()) return '<p class="sb-league practice">연습 경기 · 리그 기록에 안 들어가요</p>';
  const p = leaguePending();
  if (!p) {
    if (match.leagueDone) return '<p class="sb-league">🗓️ 리그 경기 끝 (결과가 리그에 들어갔어요)</p>';
    return '<p class="sb-league practice">지금 할 리그 경기가 없어요 · 리그 메뉴에서 다음 우리 경기를 여세요</p>';
  }
  return `<p class="sb-league">${season.days[p.day].post ? '🌸 봄배구' : '🗓️ 리그'} ${dayName(season, p.day)}</p>`;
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
    `${m.setNo}세트${m.setNo >= MATCH_RULES.MAX_SETS ? ' (15점)' : ''}` +
    (sp ? ` · <b class="sb-sp">${isMatchPoint(sp) ? '매치' : '세트'} 포인트</b>` : '') +
    (!sp && s.our >= setTarget() - 1 && s.our === s.opp ? ' · <b class="sb-sp">듀스</b>' : '');
  scoreEl.innerHTML = `
    <div class="sb-top"><div class="sb-bug">${row('our')}${row('opp')}</div>
      <div class="sb-tag">${tag}<span class="sb-arrow"></span></div></div>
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
  const ten = (i, k, v) => `<td><input type="number" data-t="our" data-i="${i}" data-k="${k}" value="${v}" min="1" max="10"></td>`;
  ourT.innerHTML = '<tr><th>번호</th><th>이름</th><th>포지션</th><th>체력</th><th>정확도</th><th>파워</th><th>키</th><th>윙스팬</th><th>점프력</th><th>타점 (스탠딩/제자리/러닝)</th>' +
    OPP_STATS.map(([, n]) => `<th>${n}</th>`).join('') + '</tr>' +
    game.roster.our.map((p, i) => {
      const r = reachOf(p);
      return `<tr class="${match.lineup.our.includes(i) ? 'on-court' : ''}">
      ${num(i, 'num', p.num, 99)}
      <td><input data-t="our" data-i="${i}" data-k="name" value="${escapeHtml(p.name)}"></td>
      <td>${posTag(p)}</td><td>${Math.floor(p.stamina)}/${staminaMax(p)}</td>
      ${num(i, 'acc', p.acc, 100)}${num(i, 'pow', p.pow, 100)}
      ${num(i, 'height', p.height, 230)}${num(i, 'wingspan', p.wingspan, 250)}${num(i, 'jump', p.jump, 120)}
      <td class="reach">${r.standing} / ${r.standJump} / ${r.running}</td>
      ${OPP_STATS.map(([k]) => ten(i, k, p[k])).join('')}
    </tr>`;
    }).join('');

  const oppT = document.getElementById('oppTable');
  const onum = (i, k, v, min, max) => `<td><input type="number" data-t="opp" data-i="${i}" data-k="${k}" value="${v}" min="${min}" max="${max}"></td>`;
  oppT.innerHTML = '<tr><th>번호</th><th>이름</th><th>포지션</th><th>체력</th><th>서브 정확도</th><th>서브 파워</th>' + OPP_STATS.map(([, n]) => `<th>${n}</th>`).join('') +
    '<th>키</th><th>윙스팬</th><th>점프력</th><th>범위 (리시브/다이빙/인지)</th><th>가진 서브</th></tr>' +
    game.roster.opp.map((p, i) => {
      const rg = RULES.receiveRanges(p);
      return `<tr class="${match.lineup.opp.includes(i) ? 'on-court' : ''}">
      ${onum(i, 'num', p.num, 0, 99)}
      <td><input data-t="opp" data-i="${i}" data-k="name" value="${escapeHtml(p.name)}"></td>
      <td>${posTag(p)}</td><td>${Math.floor(p.stamina)}/${staminaMax(p)}</td>
      ${onum(i, 'acc', p.acc, 0, 100)}${onum(i, 'pow', p.pow, 0, 100)}
      ${OPP_STATS.map(([k]) => onum(i, k, p[k], 1, 10)).join('')}
      ${onum(i, 'height', p.height, 0, 230)}${onum(i, 'wingspan', p.wingspan, 0, 250)}${onum(i, 'jump', p.jump, 0, 120)}
      <td class="reach">${rg.recv.toFixed(2)} / ${rg.dive.toFixed(2)} / ${rg.aware.toFixed(2)}m</td>
      <td class="reach">${SERVE_ORDER.filter((id) => p.skills[id]).map((id) => `${SERVES[id].name} ${p.skills[id].lv}`).join(', ')}</td>
    </tr>`;
    }).join('');

  document.getElementById('oppKnows').innerHTML = ['highBall', 'banana'].map((id) => `
    <label><input type="checkbox" data-know="${id}" ${game.oppKnows[id] ? 'checked' : ''}>
    상대 팀에 ${SERVES[id].name} 서브를 하는 선수가 있음</label>`).join('');

  // 두 팀 세터의 토스 스킬 (지금은 레벨업 없이 정해진 값)
  const tossLine = (team, st) => st ? `<b>${team} 세터: ${st.num}번 ${escapeHtml(st.name)}</b> (토스 능력 ${st.toss}) ·
    가진 토스: ${TOSS_ORDER.filter((id) => !TOSSES[id].attack && TOSS_RULES.owns(st, id))
      .map((id) => `${TOSSES[id].name} ${stars(TOSS_RULES.level(st, id))}`).join(', ')}<br>` : '';
  document.getElementById('tossSkills').innerHTML = `<p class="note">${tossLine(TEAM_NAME.our, game.our.find((r) => r.setter))}
    ${tossLine(TEAM_NAME.opp, game.opp[setterIndex()])}
    세터 덤프(투 어택)는 아직 없어요. 토스 스킬 레벨업도 나중에.</p>`;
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

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
    return `<button class="pick${on}" data-serve="${id}" ${lock}><small>${label}</small>${SERVES[id].name} <span class="st">${stars(p.skills[id].lv)}</span></button>`;
  };
  const others = SERVE_ORDER.filter((id) => p.skills[id] && id !== p.main && id !== p.sub);
  const otherOn = others.includes(game.serveId);
  servePickEl.innerHTML = slotBtn('main', '메인') + slotBtn('sub', '서브') +
    `<label class="pick other${otherOn ? ' on' : ''}"><small>기타</small>
      <select id="otherSel" ${lock} ${others.length ? '' : 'disabled'}>
        <option value="">${others.length ? '골라요 ▾' : '없음'}</option>
        ${others.map((id) => `<option value="${id}" ${game.serveId === id ? 'selected' : ''}>${SERVES[id].name} ${stars(p.skills[id].lv)}</option>`).join('')}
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
    ` · 네트 ${Math.round(pr.netChance * 100)}%` +
    (isCoach() ? ` · miss ${Math.round(RULES.missChance(pr.acc) * 100)}%` : ''); // 감독 모드: 타이밍 대신 확률
  renderCoach();
}

// ---------- 서브 스킬 트리 ----------
// 화면에 놓는 자리 [줄, 칸] (메모의 트리 모양)
const TREE_POS = {
  under: [1, 1], side: [1, 2], float: [1, 3], jumpFloat: [1, 4],
  highBall: [2, 1], banana: [2, 2], topspin: [2, 3], jumpSpike: [2, 4],
  hybrid: [3, 4],
};
let treeSel = 'under';

function renderTree() {
  const p = server();
  document.getElementById('treeHead').textContent = `${p.num}번 ${p.name} · 스킬 포인트 ${p.sp || 0}`;
  document.getElementById('treeGrid').innerHTML = SERVE_ORDER.map((id) => {
    const sk = p.skills[id];
    const [r, c] = TREE_POS[id];
    const can = !sk && canLearn(p, id).ok;
    const cls = sk ? 'own' : can ? 'can' : 'lock';
    const slot = p.main === id ? '<b class="tag">메인</b>' : p.sub === id ? '<b class="tag">서브</b>' : '';
    return `<button class="node ${cls}${treeSel === id ? ' sel' : ''}" data-node="${id}" style="grid-row:${r};grid-column:${c}">
      ${slot}<span class="nm">${SERVES[id].name}</span>
      <span class="st">${sk ? stars(sk.lv) : (can ? '배울 수 있음' : '🔒 ' + SERVES[id].cost + 'P')}</span></button>`;
  }).join('');

  const id = treeSel, s = SERVES[id], sk = p.skills[id];
  const chk = canLearn(p, id);
  let html = `<h4>${s.name} 서브 ${sk ? stars(sk.lv) : ''}</h4><p>${s.desc}</p>
    <p class="note">필요 스킬 포인트 ${s.cost} · 선행 스킬: ${s.prereq.length ? s.prereq.map((q) => SERVES[q].name).join(' + ') : '없음'}
    · 강약 조절 ${s.canPower ? '가능' : '불가'}</p>`;
  if (sk) {
    html += `<p>다음 레벨까지: <b>${levelText(sk, id)}</b></p>
      <button class="small" data-slot="main" ${p.main === id ? 'disabled' : ''}>메인 서브로</button>
      <button class="small" data-slot="sub" ${p.sub === id ? 'disabled' : ''}>서브 서브로</button>`;
  } else {
    html += `<button class="small" data-learn="${id}" ${chk.ok ? '' : 'disabled'}>배우기 (${s.cost}P)</button>
      ${chk.ok ? '' : `<span class="note">${chk.why}</span>`}`;
  }
  document.getElementById('treeDetail').innerHTML = html;
}

// ---------- 감독 모드: 선택 버튼 ----------
const coachPanelEl = document.getElementById('coachPanel');

// 코트 위 경기 지시 창 두 개 (index.html #serveOverlay · #recvOverlay)
//  - 우리 서브: 서브 지시 창을 우리 코트 쪽에 (상대 코트를 보면서 고르게)
//  - 상대 서브 전: 리시브 후 공격 · 수비 대형 창을 상대 코트 쪽에 (우리 코트를 보면서 고르게)
//  코트가 바뀌어 있으면(우리 팀이 위) 위·아래도 바꿔요
const serveOvEl = document.getElementById('serveOverlay');
const recvOvEl = document.getElementById('recvOverlay');
function placeOverlays() {
  const up = courtFlipped(); // 우리 팀이 위쪽 (중계 시점에서는 오른쪽)
  // 중계 시점: 코트 반쪽이 왼쪽·오른쪽이라 창도 네트 왼쪽·오른쪽에 붙여요
  const side = !!(tiltOn() && CAMS[display.cam].side);
  serveOvEl.classList.toggle('ov-left', side && !up);
  serveOvEl.classList.toggle('ov-right', side && up);
  recvOvEl.classList.toggle('ov-left', side && up);
  recvOvEl.classList.toggle('ov-right', side && !up);
  serveOvEl.classList.toggle('ov-top', up);
  serveOvEl.classList.toggle('ov-bottom', !up);
  recvOvEl.classList.toggle('ov-top', !up);
  recvOvEl.classList.toggle('ov-bottom', up);
}

// 수비 대형 버튼 한 줄 (설명은 full 일 때만 글로, 아니면 버튼에 마우스를 올리면)
function defRow(full) {
  const ds = match.defSys.our;
  return `<div class="ov-row"><span class="ov-lab">🛡 수비 대형</span>${DEF_SYSTEM_IDS.map((id) =>
    `<button class="pick${ds === id ? ' on' : ''}" data-def="${id}">${DEF_SYSTEMS[id].label}</button>`).join('')}</div>` +
    (full ? `<p class="note">${escapeHtml(DEF_SYSTEMS[ds].desc)}</p>` : '');
}

function renderCoach() {
  // 랠리 다시 보는 중(코트 체인지 설정을 바꾸면 여기로 와요): 진짜 경기의 버튼·지시 창은 그대로 둬요. 안 그러면 닫은 뒤에 사라져 있어요
  if (replay.on) { placeOverlays(); return; }
  const coach = isCoach();
  const o = game.order;
  const ap = !!game.autoPlay; // 자동 진행 중에는 지시 창을 숨겨요
  const ordering = coach && game.phase === 'aim' && !ap;
  const waiting = game.phase === 'oppServe' && game.oppWait && !ap; // 상대 서브 전 고르는 중
  placeOverlays();
  // 우리 서브 지시 창: 서브 고르는 동안만 (감독 모드는 지정·자율부터, 선수 모드는 서브 종류·강도)
  serveOvEl.hidden = !(game.phase === 'aim' && !ap);
  coachPanelEl.hidden = !ordering;
  const showPick = !ap && game.phase === 'aim' && (!coach || o.how === 'spot');
  document.getElementById('servePick').hidden = !showPick;
  document.getElementById('powerPick').hidden = !showPick;
  document.getElementById('serveInfo').hidden = !showPick;
  // 서브 지시 창 첫 단계(선수 모드는 늘)에서도 수비 대형을 바꿀 수 있어요 (서브 다음에 우리가 수비하니까)
  const defEl = document.getElementById('serveDef');
  defEl.hidden = !(game.phase === 'aim' && !ap && (!coach || !o.how));
  if (!defEl.hidden) defEl.innerHTML = defRow(false);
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

// ---------- 상대 서브 전: 리시브 후 공격 지시 (js/core/attacks.js PLAYS) · 수비 대형 ----------
const atkPanelEl = document.getElementById('atkPanel');
let atkCoachOpen = false; // '감독 지시'를 눌러서 유형 버튼을 펼친 상태 (화면에서만)
function renderAtkOrder(show) {
  recvOvEl.hidden = !show;
  if (!show) return;
  const pd = game.pending;
  document.getElementById('recvHead').innerHTML = pd
    ? `🔴 다음 상대 서브 · ${escapeHtml(pd.who)} · ${escapeHtml(pd.what)}` : '🔴 다음 상대 서브';
  const cur = match.atkOrder.our;
  const coachOn = !!cur || atkCoachOpen;
  const b = (val, text, on, small = '', why = '') =>
    `<button class="pick${on ? ' on' : ''}" data-atk="${val}" ${why ? `disabled title="${escapeHtml(why)}"` : ''}>${small ? `<small>${escapeHtml(small)}</small>` : ''}${text}</button>`;
  let html = `<div class="ov-row"><span class="ov-lab">🏐 리시브 후 공격</span>${b('auto', '선수 자율', !coachOn)}${b('coach', '감독 지시', coachOn)}</div>`;
  if (coachOn) {
    const list = atkOrderChoices();
    html += `<div class="pick-grid four">${list.map((c) => b(c.id, c.why ? `${c.name} ✕` : c.name, cur === c.id, '', c.why)).join('')}</div>`;
    const sel = list.find((c) => c.id === cur);
    html += `<p class="note">${!cur ? '공격 유형을 골라 주세요. 바꿀 때까지 계속 써요.'
      : sel && sel.why ? `⚠ ${escapeHtml(sel.why)} → 이번엔 선수 자율로 해요`
      : '리시브가 나쁘면 오픈으로 바꿔요 · 수비 후 반격은 선수 자율'}</p>`;
  }
  atkPanelEl.innerHTML = html + defRow(true);
}
atkPanelEl.addEventListener('click', (ev) => {
  const de = ev.target.closest('[data-def]');
  if (de) { setDefSys(de.dataset.def); return; }
  const el = ev.target.closest('[data-atk]');
  if (!el) return;
  const v = el.dataset.atk;
  if (v === 'auto') { atkCoachOpen = false; setAtkOrder(null); }
  else if (v === 'coach') { atkCoachOpen = true; renderCoach(); }
  else setAtkOrder(v);
});
document.getElementById('serveDef').addEventListener('click', (ev) => {
  const de = ev.target.closest('[data-def]');
  if (de) setDefSys(de.dataset.def);
});

// ---------- 선수단: 세트 전 선발 고르기 ----------
const lineupEl = document.getElementById('lineupPanel');
const posTag = (p) => `<span class="pos pos-${p.pos || 'OH'}" title="${POS_LABEL[p.pos] || ''}">${POS_SHORT[p.pos] || '?'}</span>`;
const pname = (p) => `${p.num}번 ${escapeHtml(p.name)}${p.captain ? ` <small class="cap">${p.captain}</small>` : ''}${p.injured ? ' <small class="inj">부상</small>' : ''}`;
// <option> 안에는 태그를 못 넣어서 글자만
const pnameText = (p) => `${p.num}번 ${escapeHtml(p.name)}${p.captain ? ` (${p.captain})` : ''}${p.injured ? ' (부상)' : ''}`;
// 체력 막대 (절반 아래는 노랑, 30% 아래는 빨강)
function staminaBar(p) {
  const f = Math.max(0, p.stamina) / staminaMax(p);
  const cls = f < SQUAD_RULES.CPU_SUB_LOW ? 'low' : f < SQUAD_RULES.LOW ? 'mid' : '';
  const mul = fatigueMul(p);
  return `<span class="stam ${cls}" title="체력 ${Math.floor(p.stamina)}/${staminaMax(p)}"><i style="width:${Math.round(f * 100)}%"></i></span>` +
    `<small class="stam-n">${Math.floor(p.stamina)}${mul < 1 ? ` · 능력 ${Math.round(mul * 100)}%` : ''}</small>`;
}
// 공격 시스템 고르기 (js/core/formation.js)
const sysOptions = (cur) => SYSTEM_IDS.map((id) => `<option value="${id}" ${cur === id ? 'selected' : ''}>${SYSTEMS[id].label}</option>`).join('');
// 선수단 화면의 시스템 줄: 지금 시스템 · 로테이션 · 바꾸기
function systemBox() {
  const cur = match.system.our;
  const open = sysWindowOpen();
  const f = game.form && game.form.our;
  const runner = f && f.runner != null ? game.our[f.runner] : null;
  const bad = systemProblem(cur, game.our, match.rot.our);
  return `<div class="sq-sys">📋 공격 시스템 <select data-sys="1" ${open ? '' : 'disabled'}>${sysOptions(cur)}</select>
    ${f && f.rotNo ? `· 로테이션 ${f.rotNo}` : ''}${runner ? ` · 토스: ${pname(runner)}` : ''}
    <small class="note">${open ? '작전타임·교체를 해서 지금 바꿀 수 있어요' : '작전타임이나 교체를 하면 그 쉬는 시간에 바꿀 수 있어요'}</small>
    ${bad ? `<div class="sq-alert">⚠ ${escapeHtml(bad)} → 지금은 세터 1명 기준(5-1처럼)으로 움직여요</div>` : ''}</div>`;
}
function renderLineup() {
  if (game.phase !== 'lineup' || !game.draft) { lineupEl.hidden = true; return; }
  lineupEl.hidden = false;
  const r = game.roster.our;
  const d = game.draft;
  const field = r.map((p, i) => ({ p, i })).filter(({ p }) => !isLibero(p));
  const cell = (n) => `<label class="lu-cell"><small>${n}번 자리 · ${POS_NAME[n]}${n === 1 ? ' (서버)' : ''}</small>
    <select data-lu="${n}">${field.map(({ p, i }) => `<option value="${i}" ${d.pos[n - 1] === i ? 'selected' : ''}>${pnameText(p)} (${POS_SHORT[p.pos]})</option>`).join('')}</select></label>`;
  const libs = r.map((p, i) => ({ p, i })).filter(({ p }) => isLibero(p));
  const err = lineupProblem();
  lineupEl.innerHTML = `<h3>${match.setNo}세트 선발 고르기</h3>
    <p class="note">네트 ↑ · 앞줄 4·3·2, 뒷줄 5·6·1. 다른 자리에 있는 선수를 고르면 두 선수 자리가 바뀌어요.</p>
    <label class="lu-lib">공격 시스템 <select data-lusys="1">${sysOptions(d.system)}</select></label>
    <p class="note">${SYSTEMS[d.system].desc}. 6-2·4-2는 세터 2명을 서로 맞은편 자리(1↔4, 2↔5, 3↔6)에 넣어 주세요.</p>
    <div class="lu-grid">${[4, 3, 2, 5, 6, 1].map(cell).join('')}</div>
    <label class="lu-lib">리베로 <select data-lulib="1"><option value="">없음</option>
      ${libs.map(({ p, i }) => `<option value="${i}" ${d.libero === i ? 'selected' : ''}>${pnameText(p)}</option>`).join('')}</select></label>
    <button class="small" data-ludef="1">기본 선발로</button>
    ${err ? `<p class="lu-err">⚠ ${err}</p>` : ''}`;
}

// ---------- 선수단: 교체 · 리베로 · 체력 · 작전타임 ----------
const squadEl = document.getElementById('squadBox');
function renderSquad() {
  if (!squadEl) return;
  const r = game.roster.our;
  const sq = match.subs.our;
  const lib = match.libero.our;
  const can = canSquadAct();
  const toErr = timeoutProblem('our');
  // 리베로 알림
  let libBox = '';
  if (lib.idx != null) {
    const L = r[lib.idx];
    if (lib.slot != null && liberoMustLeave('our')) {
      libBox = `<div class="sq-alert must">🟨 리베로 ${pname(L)}가 ${posOf(match.rot.our, lib.slot) === 1 ? '서브할 차례' : '앞줄로 가야'} 해서
        원래 선수 ${pname(r[lib.orig])}와 바꿔야 해요. <button class="small" data-libout="1" ${can ? '' : 'disabled'}>리베로 빼기</button></div>`;
    } else if (lib.slot != null) {
      libBox = `<div class="sq-alert">🟨 리베로 ${pname(L)}가 ${posOf(match.rot.our, lib.slot)}번 자리에서 ${pname(r[lib.orig])} 대신 뛰고 있어요.
        <button class="small" data-libout="1" ${can ? '' : 'disabled'}>리베로 빼기</button></div>`;
    } else {
      const spots = liberoSpots('our');
      libBox = spots.length ? `<div class="sq-alert tip">💡 리베로 ${pname(L)}를 넣을 수 있어요:
        ${spots.map((s) => `<button class="small" data-libin="${s.slot}" ${can ? '' : 'disabled'}>${s.pos}번 자리 ${pname(r[s.ri])}${s.mb ? ' (미들)' : ''} ↔ 리베로</button>`).join(' ')}</div>` : '';
    }
  }
  // 경기장 6자리 (앞줄 4·3·2, 뒷줄 5·6·1)
  const bySlotPos = (n) => match.rot.our[n - 1];
  const rows = [4, 3, 2, 5, 6, 1].map((n) => {
    const slot = bySlotPos(n);
    const ri = match.lineup.our[slot];
    const p = r[ri];
    const opts = r.map((q, i) => ({ q, i })).filter(({ i }) => !subProblem('our', slot, i));
    const sel = isLibero(p) ? '<small class="note">리베로</small>'
      : opts.length ? `<select data-sub="${slot}" ${can ? '' : 'disabled'}><option value="">교체 ▾</option>
        ${opts.map(({ q, i }) => `<option value="${i}">${pnameText(q)} (${POS_SHORT[q.pos]}, 체력 ${Math.floor(q.stamina)})</option>`).join('')}</select>`
      : `<small class="note" title="${escapeHtml(subProblem('our', slot, -1) || '')}">교체 불가</small>`;
    return `<tr class="${slot === game.serverIdx && match.serving === 'our' ? 'sv' : ''}"><td>${n}</td><td>${posTag(p)} ${pname(p)}</td><td>${staminaBar(p)}</td><td>${sel}</td></tr>`;
  }).join('');
  // 벤치
  const on = new Set(match.lineup.our);
  if (lib.orig != null) on.add(lib.orig);
  const bench = r.map((p, i) => ({ p, i })).filter(({ i }) => !on.has(i)).map(({ p, i }) => {
    const tag = isLibero(p) ? '리베로'
      : sq.starters.includes(i) ? '선발 (자기 자리로만)'
      : sq.entered.includes(i) ? '이번 세트 교체 사용' : '';
    return `<tr><td>${posTag(p)} ${pname(p)}</td><td>${staminaBar(p)}</td><td><small class="note">${tag}</small></td></tr>`;
  }).join('');
  // 상대 팀 (간단히)
  const ro = game.roster.opp;
  const oppRows = [4, 3, 2, 5, 6, 1].map((n) => {
    const p = ro[match.lineup.opp[match.rot.opp[n - 1]]];
    return `<span class="sq-opp">${n} ${posTag(p)} ${pname(p)} ${staminaBar(p)}</span>`;
  }).join('');
  const newsLines = (match.news || []).map((n) => `<li class="${n.team}">${n.team === 'our' ? '🔵' : '🔴'} ${escapeHtml(TEAM_NAME[n.team])} ${escapeHtml(n.text)}</li>`).join('');
  // 리베로를 꼭 빼야 할 때는 경기 화면에도 알림 (안 빼면 다음 랠리로 못 가요). 선수단 메뉴에도 빨간 점
  const must = lib.slot != null && liberoMustLeave('our');
  const alertEl = document.getElementById('squadAlert');
  if (alertEl) alertEl.innerHTML = must ? libBox : '';
  const badge = document.querySelector('#tabs [data-tab="squad"] .badge');
  if (badge) badge.hidden = !must;
  const mb = document.querySelector('#menuBtn .badge'); // 메뉴가 닫혀 있어도 알 수 있게 ☰ 버튼에도 빨간 점
  if (mb) mb.hidden = !must;
  squadEl.innerHTML = `
    <div class="sq-head"><b>🔵 ${escapeHtml(TEAM_NAME.our)}</b> 교체 ${sq.count}/${SQUAD_RULES.SUBS_PER_SET} · 작전타임 ${match.timeouts.our}/${SQUAD_RULES.TIMEOUTS_PER_SET}
      <button class="small" data-to="1" ${can && !toErr ? '' : 'disabled'} title="${escapeHtml(toErr)}">⏸ 작전타임</button></div>
    ${systemBox()}
    ${newsLines ? `<ul class="sq-news">${newsLines}</ul>` : ''}
    ${libBox}
    ${!can && !match.over ? '<p class="note">교체·작전타임은 공이 죽어 있을 때(우리 서브 전, 랠리 결과 화면)만 할 수 있어요.</p>' : ''}
    <table class="sq-table"><tr><th>자리</th><th>경기장</th><th>체력</th><th></th></tr>${rows}</table>
    <h4>벤치</h4>
    <table class="sq-table">${bench}</table>
    <div class="sq-opts">
      <label><input type="checkbox" data-opt="autoLibero" ${game.squadOpt.autoLibero ? 'checked' : ''}> 리베로 자동 교대 (뒷줄 미들과)</label>
      <label><input type="checkbox" data-opt="autoAll" ${game.squadOpt.autoAll ? 'checked' : ''}> 우리 팀 교체·작전타임도 자동 (상대 팀과 같은 규칙)</label>
    </div>
    <h4>🔴 ${escapeHtml(TEAM_NAME.opp)} · 교체 ${match.subs.opp.count}/${SQUAD_RULES.SUBS_PER_SET} · 작전타임 ${match.timeouts.opp}/${SQUAD_RULES.TIMEOUTS_PER_SET}</h4>
    <div class="sq-opps">${oppRows}</div>`;
}

// ---------- 팀 고르기 ----------
const teamEl = document.getElementById('teamBox');
function renderTeams() {
  if (!teamEl) return;
  const choices = teamChoices();
  const pick = (team) => `<label class="tm-pick">${team === 'our' ? '🔵 우리 팀' : '🔴 상대 팀'}
    <select data-team="${team}" ${teamLocked() ? 'disabled' : ''}>
      ${choices.map((c) => `<option value="${c.id}" ${game.teams[team] === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
    </select></label>`;
  // 팀 정보: 정식 이름, 감독, 포지션별 인원
  const info = (team) => {
    const t = teamInfo(game.teams[team]);
    const r = game.roster[team];
    const cnt = Object.keys(POS_LABEL).map((pos) => `${POS_SHORT[pos]} ${r.filter((p) => p.pos === pos).length}`).join(' · ');
    return `${teamLocked() && team === 'our' ? '<li class="bad">🗓️ 리그에서는 팀을 리그가 정해요. 처음 화면에서 연습 경기를 고르면 팀을 마음대로 골라요</li>' : ''}<li><b>${escapeHtml(t.full)}</b>${t.coach ? ` · 감독 ${escapeHtml(t.coach)}` : ''} · ${r.length}명 (${cnt})</li>`;
  };
  teamEl.innerHTML = `<div class="tm-row">${pick('our')}${pick('opp')}</div>
    <ul class="tm-info">${info('our')}${info('opp')}</ul>
    <p class="note">실제 팀 명단은 2026-12-17 기준 (번호·이름·포지션). 능력치·키는 아직 포지션별 임시값이라 같은 포지션이면 실력이 똑같아요.
      팀을 바꾸면 경기가 1세트 0:0부터 새로 시작해요. 서브·랠리 중에는 못 바꿔요.</p>`;
}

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
  if (name === 'team') renderTeams();
  if (name === 'rec') renderRecords();
  if (name === 'league') renderLeague();
  if (name === 'scenario') renderScenario();
  if (name === 'game') renderGate();
  window.scrollTo(0, 0);
}

// ---------- 선수별 기록 (js/core/stats.js) ----------
let recView = load('vb_recview_v1', 'now'); // 이번 경기(now) / 지난 경기(last) / 시즌(season)
if (recView === 'career') recView = 'season';
let recTeam = null; // 시즌 기록에서 보고 있는 팀 (null = 우리 팀 또는 1위 팀)
// 기록표 하나 (lines = { 등번호: 기록 줄 }, crown = 트리플크라운 표시할지)
function recTable(lines, crown) {
  const tb = statTable(lines);
  if (!tb.rows.length) return '<p class="note">아직 기록이 없어요.</p>';
  const c = (v, g = '') => `<td class="${g}${v === 0 || v === '0/0' || v === '0%' ? ' zero' : ''}">${v}</td>`;
  const typeCells = (r) => ATK_TYPES.map(([k], j) => c(`${r.t[k].k}/${r.t[k].a}`, j ? '' : 'g')).join('');
  const row = (r, sum) => `<tr class="${sum ? 'sum' : ''}">
    <td class="nm">${r.num}</td><td class="nm">${escapeHtml(r.name)}${crown && !sum && tripleCrown(r) ? ' <span class="crown">👑 트리플크라운</span>' : ''}</td><td class="nm">${r.pos || ''}</td>
    ${c(r.sets)}${c(r.pts, 'g')}
    ${c(r.atk, 'g')}${c(r.kill)}${c(r.atkE)}${c(r.atkB)}${c(r.atkPct + '%')}${c(sum ? '' : r.share + '%')}
    ${typeCells(r)}
    ${c(r.sv, 'g')}${c(r.ace)}${c(r.svE)}${c(r.svPS)}
    ${c(r.blkA, 'g')}${c(r.blk)}${c(r.blkE)}${c(r.blkPS)}
    ${c(r.digA, 'g')}${c(r.dig)}${c(r.digPS)}
    ${c(r.setA, 'g')}${c(r.set)}${c(r.setPS)}
    ${c(r.rec, 'g')}${c(r.recOk)}${c(r.recE)}${c(r.recEff + '%')}
    ${c(r.err, 'g')}</tr>`;
  const grp = (n, span) => `<th class="g" colspan="${span}">${n}</th>`;
  return `<div class="scroll"><table class="rec-table">
    <tr><th colspan="4"></th>${grp('득점', 1)}${grp('공격 종합', 6)}${grp('공격 종류 (성공/시도)', ATK_TYPES.length)}${grp('서브', 4)}${grp('블로킹', 4)}${grp('디그', 3)}${grp('세트', 3)}${grp('리시브', 4)}${grp('범실', 1)}</tr>
    <tr><th>번호</th><th>이름</th><th>포지션</th><th>세트</th><th class="g"></th>
      <th class="g">시도</th><th>성공</th><th>범실</th><th>차단</th><th>성공률</th><th>점유율</th>
      ${ATK_TYPES.map(([, n], j) => `<th class="${j ? '' : 'g'}">${n}</th>`).join('')}
      <th class="g">시도</th><th>에이스</th><th>범실</th><th>세트당</th>
      <th class="g">시도</th><th>득점</th><th>유효</th><th>세트당</th>
      <th class="g">시도</th><th>성공</th><th>세트당</th>
      <th class="g">시도</th><th>성공</th><th>세트당</th>
      <th class="g">시도</th><th>정확</th><th>실패</th><th>효율</th><th class="g"></th></tr>
    ${tb.rows.map((r) => row(r, false)).join('')}${row(tb.total, true)}
  </table></div>`;
}
// 한 경기 기록 (box = { teams, p: { our, opp } })
function recMatch(box, info, tags = { our: '🔵', opp: '🔴' }) {
  if (!box) return '<p class="note">아직 기록이 없어요. 경기를 하면 랠리마다 기록이 쌓여요.</p>';
  const nm = (side) => escapeHtml(teamInfo(box.teams[side]).name);
  return `<p class="note">${info}</p>` + ['our', 'opp'].map((side) =>
    `<h3 class="rec-team">${tags[side]} ${nm(side)}</h3>${recTable(box.p[side], true)}`).join('');
}
function renderRecords() {
  const view = recView === 'season' && appMode !== 'league' ? 'now' : recView; // 시즌 기록은 리그에서만
  document.querySelectorAll('[data-recview]').forEach((b) => {
    b.classList.toggle('on', b.dataset.recview === view);
    b.hidden = !!b.dataset.modes && !b.dataset.modes.split(' ').includes(appMode);
  });
  const el = document.getElementById('recBody');
  const setLine = (h) => (h && h.length ? ' · 세트 ' + h.map((s) => `${s.our}:${s.opp}`).join(', ') : '');
  if (view === 'now') {
    const m = match;
    const state = m.matchOver ? `경기 끝 (${TEAM_NAME[m.matchOver]} 승리)` : `${m.setNo}세트 진행 중 (${m.score.our}:${m.score.opp})`;
    el.innerHTML = recMatch(m.box, `${TEAM_NAME.our} ${m.sets.our} : ${m.sets.opp} ${TEAM_NAME.opp} · ${state}${setLine(m.history)}`);
  } else if (view === 'last') {
    const b = lastBox;
    el.innerHTML = b ? recMatch(b, `${escapeHtml(teamInfo(b.teams.our).name)} ${b.sets.our} : ${b.sets.opp} ${escapeHtml(teamInfo(b.teams.opp).name)}${setLine(b.history)}`)
      : '<p class="note">지난 경기가 없어요. 경기를 끝까지 하고 새 경기를 시작하면 여기로 와요.</p>';
  } else {
    const ss = seasonStats();
    if (!season || !gamesPlayed()) { el.innerHTML = '<p class="note">리그 시즌 경기가 아직 없어요. 리그 메뉴에서 시즌을 진행하면 경기마다 더해져요.</p>'; return; }
    const order = standings().map((r) => r.id);
    const id = recTeam && ss[recTeam] ? recTeam : (season.my && ss[season.my] ? season.my : order.find((x) => ss[x]));
    const pick = order.map((x) => `<button class="small ${x === id ? 'on' : ''}" data-recteam="${x}" ${ss[x] ? '' : 'disabled'}>${escapeHtml(teamInfo(x).name)}</button>`).join('');
    el.innerHTML = `<p class="note">${escapeHtml(season.name)} · 리그에서 끝난 경기를 모두 더한 기록이에요 (우리 경기 + CPU 경기). 순위 순서로 팀을 골라요.</p>
      <div class="rec-pick wrap">${pick}</div>
      <h3 class="rec-team">${escapeHtml(teamInfo(id).name)} · ${ss[id].games}경기</h3>${recTable(ss[id].p, false)}`;
  }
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
  teams: renderTeams,
  squad: () => { renderSquad(); if (currentTab === 'stat') renderSettings(); },
  autoPlay: renderAutoPlay,
  speed: renderSpeed,
  squadNews: showSquadNews,
  subWalk: startSubWalk,
  subWalking: () => subWalks().length > 0,
  showSwap: () => swapOn(),
  league: () => { if (currentTab === 'league') renderLeague(); renderTeams(); if (typeof renderGate === 'function') renderGate(); },
  goLeague: () => showTab('league'),
  scenario: () => { if (currentTab === 'scenario') renderScenario(); renderScore(); if (typeof renderGate === 'function') renderGate(); },
  goScenario: () => showTab('scenario'),
});
