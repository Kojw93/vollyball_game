// =====================================================================
//  랠리 다시 보기 화면 파일
//  - 🎬 버튼(코트 오른쪽 위, 결과 상자)을 누르면 방금 끝난 랠리를 다시 봐요. 시점·속도 버튼은 평소처럼 쓸 수 있어요.
//  - 아래 막대: 밀어서 원하는 순간으로, ◀ ▶| 로 0.1초씩, 📋 복사 · 💾 파일로 Claude 에게 보여줄 내용 만들기
//  - 공유 글 = 멈춘 순간의 설명(점수, 선수·공 위치, 중계 멘트, 랠리 기록) + 랠리 코드(js/core/replay.js replayPack).
//    사람도 Claude 도 읽을 수 있고, 코드로는 똑같은 랠리를 다시 재생할 수 있어요.
// =====================================================================

const replayBar = document.getElementById('replayBar');
const replaySeekEl = document.getElementById('replaySeek');
const replayTimeEl = document.getElementById('replayTime');
const replayMsgEl = document.getElementById('replayMsg');
const replayPlayBtn = replayBar.querySelector('[data-rp="play"]');
const replayBtn = document.querySelector('#speedBox [data-replay]');
const REPLAY_TIP = '이상한 장면에서 멈추고 📋 복사를 누른 뒤, Claude 와의 채팅에 붙여 넣으세요';
let replayHint = null; // 다시 보기 전에 있던 안내 글
let replayMsgTimer = 0;
let replayCode = '';   // 이 랠리의 코드 (미리 만들어 둬요: 버튼을 누른 바로 그때 복사해야 폰에서도 돼요)

// ---------- 열기 · 닫기 · 순간 옮기기 ----------
function openReplay(rec) {
  const before = { html: hint.innerHTML, cls: hint.className };
  if (!replayOpen(rec)) return;
  replayHint = before;
  replayCode = '';
  replayPack(replay.on.rec).then((c) => { replayCode = c; }).catch((e) => console.warn('리플레이 코드를 만들지 못했어요', e));
  replaySeekEl.max = replay.on.end;
  replayMsg();
  motion.clear();
  showReplay(true);
}
function closeReplay() {
  if (!replay.on) return;
  replayClose();
  hint.innerHTML = replayHint.html;
  hint.className = replayHint.cls;
  motion.clear();
  showReplay(false);
}
// 막대 아래 한 줄. 알림은 잠깐 보여준 뒤 사용법으로 돌아가요 (가로 화면은 좁아서 알림만 보여요, style.css)
function replayMsg(text) {
  clearTimeout(replayMsgTimer);
  replayMsgEl.textContent = text || REPLAY_TIP;
  replayMsgEl.classList.toggle('tip', !text);
  if (text) replayMsgTimer = setTimeout(replayMsg, 6000);
}
function showReplay(on) {
  document.body.classList.toggle('replaying', on); // 경기 버튼·지시 창·결과 상자를 숨겨요 (style.css)
  replayBar.hidden = !on;
}
// 순간 옮기기. 달리는 모습은 "바로 전 위치"와 비교해서 정해지니까(draw.js velocityOf), 0.05초 전 위치부터 알려줘요
function seekReplay(t) {
  motion.clear();
  replaySeek(t - 0.05);
  game.our.forEach((_, i) => velocityOf('our:' + i, ourPos(i)));
  game.opp.forEach((_, i) => velocityOf('opp:' + i, receiverPos(i)));
  replaySeek(t);
}
function stepReplay(d) { setPaused(true); seekReplay(replay.on.t + d); }

// 매 프레임 (js/main.js)
function updateReplay() {
  replayBtn.hidden = !canReplay();
  const r = replay.on;
  if (!r) return;
  if (document.activeElement !== replaySeekEl || !clock.paused) replaySeekEl.value = r.t;
  replayTimeEl.textContent = `${r.t.toFixed(1)} / ${r.end.toFixed(1)}초`;
  replayPlayBtn.textContent = clock.paused ? '▶' : '⏸';
}

// ---------- 공유 글 ----------
const poseName = { receive: '언더 리시브', dig: '디그', over: '오버핸드 리시브', overJump: '점프 오버핸드', dive: '몸 던지기', pancake: '팬케이크', set: '토스', setJump: '점프 토스',
  spike: '스파이크', tip: '팁', block: '블록', serve: '서브', fall: '넘어짐', cheer: '기뻐함', sad: '아쉬워함' };
function replayText() {
  const r = replay.on, s = r.rec.shot, m = match, N = TEAM_NAME, n1 = (v) => v.toFixed(1);
  const why = s.tl ? (s.tl.win ? s.tl.win.reason : '랠리 중단') : s.outcome ? `서브 범실 (${s.outcome === 'out' ? '아웃' : '네트'})` : '서브 에이스';
  const win = rallyWinner(s);
  const man = (team, p, i, pos) => {
    const pose = poseAt(team, i);
    return `- ${p.num}번 ${p.name} (${POS_SHORT[p.pos] || '?'}, ${posOf(m.rot[team], i)}번 자리) x ${n1(pos.x)}, y ${n1(pos.y)}` +
      (pose && poseName[pose.kind] ? ` · ${poseName[pose.kind]}` : '');
  };
  const ball = ballView().balls.pop();
  return [
    '🎬 배구 게임 랠리 리플레이',
    `${m.setNo}세트 · ${N.our}(우리) ${m.score.our} : ${m.score.opp} ${N.opp}(상대) · ${N[m.serving]} 서브`,
    `결과: ${win ? N[win] + ' 득점 · ' : ''}${why}`,
    `멈춘 순간: ${r.t.toFixed(2)}초 (전체 ${r.end.toFixed(2)}초) · 시점: ${CAMS[display.cam].label}${flipped ? ' (코트 체인지로 우리 팀이 반대쪽)' : ''}`,
    '',
    '[멈춘 순간 위치] 단위 m. x 0~9 = 옆줄 사이, y 0 = 상대 끝줄, 9 = 네트, 18 = 우리 끝줄',
    ball ? `공: x ${n1(ball.x)}, y ${n1(ball.y)}, 높이 ${n1(ball.h)}` : '공: 없음',
    `${N.our}(우리)`, ...game.our.map((p, i) => man('our', p, i, ourPos(i))),
    `${N.opp}(상대)`, ...game.opp.map((p, i) => man('opp', p, i, receiverPos(i))),
    '',
    '[중계 멘트]',
    ...r.cast.map(({ t, line: l }) => `${t.toFixed(2)}초 ${l.who ? l.who + ' ' : ''}${l.act}${l.word ? ' - ' + l.word : ''}`),
    '',
    '[랠리 기록]',
    ...(s.effects || []).map((e) => '- ' + e),
    ...(s.tl ? s.tl.log.map((l) => `- ${N[l.team]}: ${l.text}`) : []),
    '',
    '[랠리 코드] Claude 가 똑같은 랠리를 다시 재생할 때 써요',
    replayCode,
    '',
  ].join('\n');
}
function copyReplay() {
  if (!replayCode) { replayMsg('아직 준비 중이에요. 잠시 뒤 다시 눌러 주세요'); return; }
  setPaused(true); // 복사한 순간과 보이는 장면이 같게
  const text = replayText();
  const ok = () => { replayMsg(`✅ ${replay.on ? replay.on.t.toFixed(1) + '초 장면을 ' : ''}복사했어요! Claude 와의 채팅에 붙여 넣고, 무엇이 이상한지 적어 주세요`); };
  const no = () => { replayMsg('⚠ 이 브라우저에서는 복사가 안 돼요. 💾 파일로 저장해서 채팅에 올려 주세요'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, no);
  else no();
}
function saveReplay() {
  if (!replayCode) { replayMsg('아직 준비 중이에요. 잠시 뒤 다시 눌러 주세요'); return; }
  setPaused(true);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([replayText()], { type: 'text/plain;charset=utf-8' }));
  a.download = `rally_set${match.setNo}_${match.score.our}-${match.score.opp}_${replay.on.t.toFixed(1)}s.txt`; // 한글 이름은 'download' 로 바뀌는 브라우저가 있어서 영어로
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  replayMsg('✅ 파일로 저장했어요! Claude 와의 채팅에 올리고, 무엇이 이상한지 적어 주세요');
}

// ---------- 버튼 · 막대 · 키보드 ----------
// 결과 상자의 버튼은 상자를 펼치는 누르기보다 먼저 받아요 (capture)
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-replay]');
  if (!b) return;
  ev.stopPropagation();
  b.blur();
  openReplay();
}, true);
replayBar.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-rp]');
  if (!b) return;
  b.blur();
  const act = b.dataset.rp;
  if (act === 'play') togglePause();
  else if (act === 'back') stepReplay(-0.1);
  else if (act === 'fwd') stepReplay(0.1);
  else if (act === 'copy') copyReplay();
  else if (act === 'save') saveReplay();
  else closeReplay();
});
replaySeekEl.addEventListener('input', () => { if (replay.on) { setPaused(true); seekReplay(+replaySeekEl.value); } });
replaySeekEl.addEventListener('change', () => replaySeekEl.blur());
document.addEventListener('keydown', (ev) => {
  if (currentTab !== 'game' || ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
  if (!replay.on) { if (ev.code === 'KeyR' && !ev.ctrlKey && !ev.metaKey && canReplay()) openReplay(); return; }
  if (ev.code === 'ArrowLeft') stepReplay(-0.1);
  else if (ev.code === 'ArrowRight') stepReplay(0.1);
  else if (ev.code === 'Escape') closeReplay();
  else return;
  ev.preventDefault();
});

// 다른 메뉴로 가면 다시 보기를 닫아요 (게임 상태를 먼저 원래대로)
const showTabReplay = showTab;
showTab = function (name, back) {
  if (name !== 'game') closeReplay();
  showTabReplay(name, back);
};
