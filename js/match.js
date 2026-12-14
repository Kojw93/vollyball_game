// =====================================================================
//  경기 파일 (한 세트: 점수 · 서브권 · 로테이션 · 상대 서브)
//  - 랠리 포인트: 랠리를 이긴 팀이 1점.
//  - 서브권이 없던 팀(리시브한 팀)이 랠리를 이기면 "사이드아웃":
//    서브권을 가져오고, 시계 방향으로 한 칸 로테이션해요.
//    서브권이 있던 팀이 이기면 같은 선수가 한 번 더 서브해요.
//  - 세트: 25점을 먼저 내고 2점 차 이상이면 끝 (24:24 부터는 2점 차가 날 때까지).
//  - 로테이션 자리 (팀이 네트를 보는 기준, 번호는 배구 공식 자리 번호)
//        네트
//      4  3  2      4 = 레프트 앞, 3 = 가운데 앞, 2 = 라이트 앞
//      5  6  1      5 = 레프트 뒤, 6 = 가운데 뒤, 1 = 라이트 뒤 (서버)
//    로테이션 한 칸: 2→1, 3→2, 4→3, 5→4, 6→5, 1→6
//  - 상대 서브는 감독 모드의 "선수 자율"과 같은 규칙으로 상대 선수가 알아서 넣어요.
//    우리 팀은 그 서브를 리시브 시스템(rules.js)으로 받고, 그다음은 랠리(rally.js)로 이어져요.
//  - 숫자는 전부 "임시값"이에요.
// =====================================================================

const MATCH_RULES = {
  SET_POINTS: 25,     // 세트를 끝내는 점수
  WIN_BY: 2,          // 이만큼 앞서야 세트가 끝나요
  OPP_ANNOUNCE: 1.6,  // 상대 서브 전에 누가 무슨 서브를 하는지 보여주는 시간(초)
  AUTO_NEXT: 3,       // "자동 진행"을 켜면 결과를 이만큼(초) 보여준 뒤 다음 랠리
};

// rot = [1번 자리 선수, 2번 자리, 3번, 4번, 5번, 6번] (값은 명단 순서 index)
// 처음 로테이션 = 지금까지 쓰던 자리 그대로 (명단 1·2·3번째 = 뒷줄, 4·5·6번째 = 앞줄)
const START_ROT = [0, 3, 4, 5, 2, 1];
const POS_NAME = { 1: '라이트 뒤', 2: '라이트 앞', 3: '가운데 앞', 4: '레프트 앞', 5: '레프트 뒤', 6: '가운데 뒤' };

// 한 칸 로테이션: 2번 자리 선수가 1번(서버)으로, 1번 자리 선수는 6번으로
const rotateOnce = (rot) => rot.slice(1).concat(rot[0]);
// 자리 잡기(RULES.autoPosition)에 넣는 순서: 뒷줄 오른쪽·가운데·왼쪽, 앞줄 오른쪽·가운데·왼쪽
//  (팀 기준 좌표에서 x 가 작은 쪽이 그 팀의 오른쪽이에요)
const lineupOrder = (rot) => [rot[0], rot[5], rot[4], rot[1], rot[2], rot[3]];
const frontRow = (rot) => [rot[1], rot[2], rot[3]];
const posOf = (rot, i) => rot.indexOf(i) + 1; // 선수 i 의 자리 번호 (1~6)

function newMatch(prev) {
  // 첫 서브: 처음엔 동전 던지기, 다음 세트부터는 지난 세트에 먼저 리시브한 팀이 먼저 서브
  const first = prev && prev.first ? otherTeam(prev.first) : (Math.random() < 0.5 ? 'our' : 'opp');
  return {
    score: { our: 0, opp: 0 },
    serving: first, first, coin: !prev,
    rot: { our: START_ROT.slice(), opp: START_ROT.slice() },
    over: null,          // 세트가 끝나면 이긴 팀
    sets: prev ? { ...prev.sets } : { our: 0, opp: 0 }, // 지금까지 이긴 세트 수
    flow: [],            // 점수 흐름 (득점한 팀 차례대로)
  };
}
function loadMatch() {
  const m = load('vb_match_v1', null);
  const okRot = (r) => Array.isArray(r) && r.length === 6 && [0, 1, 2, 3, 4, 5].every((i) => r.includes(i));
  if (!m || !m.score || !okRot(m.rot && m.rot.our) || !okRot(m.rot && m.rot.opp)) return newMatch(null);
  m.flow ||= []; m.sets ||= { our: 0, opp: 0 };
  return m;
}
const saveMatch = () => save('vb_match_v1', match);

// 랠리 결과 적용. winner = 'our' | 'opp' | null(랠리 중단 → 다시)
function applyPoint(winner) {
  const m = match;
  if (!winner) return { replay: true };
  const before = m.serving;
  m.score[winner]++;
  m.flow.push(winner);
  const sideOut = winner !== before;
  if (sideOut) {
    m.rot[winner] = rotateOnce(m.rot[winner]);
    m.serving = winner;
  }
  m.coin = false;
  const s = m.score;
  if (Math.max(s.our, s.opp) >= MATCH_RULES.SET_POINTS && Math.abs(s.our - s.opp) >= MATCH_RULES.WIN_BY) {
    m.over = s.our > s.opp ? 'our' : 'opp';
    m.sets[m.over]++;
  }
  saveMatch();
  return { winner, sideOut, over: m.over };
}

// 세트 포인트인 팀 (한 점만 더 내면 세트가 끝나는 팀)
function setPointTeam() {
  const s = match.score;
  for (const t of ['our', 'opp']) {
    const o = otherTeam(t);
    if (s[t] + 1 >= MATCH_RULES.SET_POINTS && s[t] + 1 - s[o] >= MATCH_RULES.WIN_BY) return t;
  }
  return null;
}

// ---------- 점수판 ----------
const scoreEl = document.getElementById('scoreBoard');
function renderScore() {
  const m = match;
  const s = m.score;
  const serveBall = (t) => (m.serving === t && !m.over ? '<i class="sb-serve" title="서브권">🏐</i>' : '');
  const sv = m.serving === 'our' ? game.our[m.rot.our[0]] : game.opp[m.rot.opp[0]];
  let info;
  if (m.over) {
    info = `🏆 세트 끝! ${TEAM_NAME[m.over]} ${Math.max(s.our, s.opp)}:${Math.min(s.our, s.opp)} 승리`;
  } else {
    const sp = setPointTeam();
    info = (m.coin ? `동전 던지기 → ${TEAM_NAME[m.serving]} 먼저 서브 · ` : '') +
      `서브: ${TEAM_NAME[m.serving]} ${sv.num}번 ${escapeHtml(sv.name)}` +
      (sp ? ` · <b class="sb-sp">${TEAM_NAME[sp]} 세트 포인트!</b>` : '') +
      (s.our >= MATCH_RULES.SET_POINTS - 1 && s.our === s.opp ? ' · <b class="sb-sp">듀스</b>' : '');
  }
  scoreEl.innerHTML = `
    <div class="sb-row">
      <div class="sb-team our"><span class="sb-name">🔵 우리 팀</span>${serveBall('our')}<b class="sb-pts">${s.our}</b></div>
      <div class="sb-mid">세트 ${m.sets.our}:${m.sets.opp}</div>
      <div class="sb-team opp"><b class="sb-pts">${s.opp}</b>${serveBall('opp')}<span class="sb-name">상대 팀 🔴</span></div>
    </div>
    <p class="sb-info">${info}</p>`;
  scoreEl.className = m.over ? 'over-' + m.over : '';
}

// ---------- 상대 서브 ----------
//  계산은 "받는 팀(우리 팀) 기준 좌표"로 해요: 우리 코트가 위쪽(y 0~9), 서버는 SERVER_SPOT.
//  그러면 우리가 서브할 때와 똑같은 함수(landingPoint, ballPath ...)를 그대로 쓸 수 있고,
//  화면에 그릴 때만 flip('our', ...) 으로 돌려요.

// 서브 고르기 (선수 자율과 같은 규칙: 가장 강한 서브 70%, 강하게 70%, 위치는 랜덤)
function pickOppServe() {
  const si = match.rot.opp[0];
  const p = game.opp[si];
  const pick = autoPick(p);
  const def = SERVES[pick.id];
  const prof = { ...serveProfile(p, pick.id, pick.mode) };
  const radius = RULES.circleRadius(prof.acc);
  const maxY = RULES.NET_Y - prof.minGap;
  const target = { x: Math.random() * RULES.COURT_W, y: Math.random() * maxY };
  return {
    si, def, prof, radius, target,
    who: `${p.num}번 ${p.name}`,
    what: def.name + (def.canPower ? ` · ${POWER_MODES[pick.mode].label}` : ''),
    stars: stars(p.skills[pick.id].lv),
  };
}

// 상대 서브부터 공이 죽을 때까지 전부 계산해서 타임라인으로
function buildOppServe(o) {
  const { def, radius, target, si } = o;
  const prof = { ...o.prof };
  const auto = RULES.autoTiming(prof.acc);
  if (auto.timing === 'miss') {
    prof.speed *= RULES.MISS_POWER.speed;
    prof.spin *= RULES.MISS_POWER.spin;
    prof.move *= RULES.MISS_POWER.move;
  }
  let landing = RULES.landingPoint(target, radius, auto.timing, auto.e);
  let outcome = null;
  if (Math.random() < RULES.netChance(prof, target)) {
    outcome = 'net'; landing = { x: landing.x, y: RULES.NET_Y + 0.15 };
  } else {
    const fx = RULES.fixLanding(landing, prof.minGap);
    landing = fx.landing;
    if (fx.net) outcome = 'net';
    else if (!RULES.isIn(landing)) outcome = 'out'; // 아웃 공도 우리 리시버가 잘못 보고 받을 수 있어요
  }
  const effects = [];
  if (auto.timing === 'miss') effects.push('상대 서버가 타이밍을 못 맞췄어요 (miss) → 서브 파괴력·정확도 ↓');
  if (auto.timing === 'perfect') effects.push('상대 서버 퍼펙트 타이밍!');
  let penalty = def.recvPenalty || 0;
  if (def.lostChance && Math.random() < def.lostChance) {
    penalty += def.lostPenalty;
    effects.push('공이 너무 높아서 우리 리시버가 공을 놓쳤어요!');
  }

  const flight = outcome === 'net' ? 0.7 : RULES.flightTime(prof.speed, def.extraFlight || 0);
  const base = {
    landing, outcome, serveId: prof.id, mode: prof.mode, speed: prof.speed, move: prof.move, spin: prof.spin,
    contact: FLIGHT[prof.id].contact || (prof.reach ? prof.reach / 100 : 2.5),
    curveDir: Math.random() < 0.5 ? -1 : 1,
    seed: [Math.random(), Math.random(), Math.random()],
    from: { x: SERVER_SPOT.x, y: SERVER_SPOT.y }, netCord: null,
  };
  const path = (q) => flip('our', ballPath(base, q)); // 화면 좌표

  const tl = makeTimeline();
  game.our.forEach((_, i) => { tl.tracks['our:' + i] = [{ t: 0, ...game.ourRecv[i] }]; });
  game.opp.forEach((_, i) => { tl.tracks['opp:' + i] = [{ t: 0, ...(i === si ? OPP_SERVE_SPOT : game.oppDef[i]) }]; });
  tl.log.push({ team: 'opp', text: `${o.who} 서브: ${o.what}` });

  if (outcome === 'net') {
    const np = path(1);
    const s1 = { t0: 0, dur: flight, qEnd: 1, from: path(0), to: np, arc: 0, path };
    const s2 = { t0: flight, dur: 0.5, qEnd: 1, from: np, to: { x: np.x, y: np.y - 0.8, h: 0 }, arc: 0.2 };
    tl.balls.push(s1, s2);
    tl.lastBall = s2;
    tl.marks.push({ type: 'x', t0: flight + 0.5, t1: 99, x: np.x, y: np.y - 0.8, color: '#ffffff' });
    tl.log.push({ team: 'opp', text: '서브가 네트에 걸렸어요' });
    tl.win = { team: 'our', reason: '상대 서브 범실 (네트)' };
    tl.end = flight + 0.5 + RALLY_RULES.END_SHOW;
  } else {
    const teams = {
      opp: { players: game.opp, front: frontRow(match.rot.opp), def: game.oppDef },
      our: { players: game.our, front: frontRow(match.rot.our), def: game.ourDef },
    };
    // 우리 리시버들의 서브 전 예측 범위 (우리 팀 기준 좌표)
    const pres = game.our.map((r, i) => RULES.preServePrediction({ ...r, ...flip('our', game.ourRecv[i]) }, target, radius));
    rallyBuilder(teams, tl).incoming('our', {
      t0: 0, from: path(0), land: flip('our', landing), dur: flight, arc: 0, path,
      power: prof.speed, kind: 'serve', pres, descent: descentOf(prof.id, prof.mode),
      recv: { timing: auto.timing, move: prof.move, spin: prof.spin, floaty: FLOATY.includes(prof.id), penalty },
    });
  }
  return { oppServe: true, tl, serveId: prof.id, mode: prof.mode, timing: auto.timing, outcome, effects, info: o };
}

function startOppServe() {
  game.pending = pickOppServe();
  game.phase = 'oppServe';
  game.phaseStart = now();
  setButton('...', true);
  setHint(`상대 서브: ${game.pending.who} · ${game.pending.what}`);
  renderCoach();
  renderServePick();
}
function runOppServe() {
  game.shot = buildOppServe(game.pending);
  game.pending = null;
  game.phase = 'rally';
  game.phaseStart = now();
}

// 상대 서브 전: 누가 무슨 서브를 하는지 상대 코트 위에 보여줌
function drawOppAnnounce() {
  if (game.phase !== 'oppServe' || !game.pending) return;
  const o = game.pending;
  const W = canvas.width / dpr;
  const bx = W * 0.08, bw = W * 0.84, by = sy(1.6), bh = scale * 3.2;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = 3;
  roundRect(bx, by, bw, bh, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc6c6';
  ctx.font = `${scale * 0.5}px sans-serif`;
  ctx.fillText(`🔴 상대 서브 · ${o.who}`, W / 2, by + bh * 0.28);
  ctx.fillStyle = '#ff9f9f';
  const text = `${o.what} ${o.stars}`;
  let fs = scale * 0.8;
  ctx.font = `800 ${fs}px sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > bw - 20) { fs *= (bw - 20) / w; ctx.font = `800 ${fs}px sans-serif`; } // 상자보다 길면 글자를 줄여요
  ctx.fillText(text, W / 2, by + bh * 0.68);
}

if (typeof module !== 'undefined') module.exports = { MATCH_RULES, START_ROT, rotateOnce, lineupOrder, frontRow, posOf };
