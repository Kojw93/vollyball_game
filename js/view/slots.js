// =====================================================================
//  세이브 슬롯 글자 · 들어가기 (시작 화면 start.html 과 게임 화면 index.html 이 같이 써요)
//  - 슬롯 하나에는 리그 또는 연습 경기 중 하나만 저장돼요 (js/core/storage.js 슬롯 종류).
//  - 시작 화면에서 슬롯을 고르면 "지금 슬롯"을 바꾸고, 이 탭에 "들어가는 중" 표시(PLAY_KEY)를 남긴 뒤
//    게임 화면으로 가요. 게임 화면은 이 표시가 없으면 시작 화면으로 돌려보내요.
//  - 계산(요약)은 js/core/slots.js, 저장은 js/core/storage.js
// =====================================================================

// 글자를 HTML 에 안전하게 넣기 (이름에 < 같은 글자가 있어도 화면이 깨지지 않게)
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const PLAY_KEY = 'vb_play_v1'; // 이 탭에서 게임 화면에 들어가 있는지 (sessionStorage: 탭을 닫으면 지워져요)
const TYPE_NAME = { league: '🗓️ 리그', practice: '🏐 연습 경기', scenario: '🎬 시나리오' };

function playFlag() { try { return sessionStorage.getItem(PLAY_KEY); } catch (e) { return 'practice'; } }
function setPlayFlag(t) { try { sessionStorage.setItem(PLAY_KEY, t); } catch (e) { /* 무시 */ } }
function clearPlayFlag() { try { sessionStorage.removeItem(PLAY_KEY); } catch (e) { /* 무시 */ } }

// 슬롯 n 으로 게임 화면에 들어가기 (빈 슬롯이면 type 으로 새로 시작)
function playSlot(n, type) {
  if (!slotType(n)) setSlotType(n, type);
  setActiveSlot(n);
  setPlayFlag(slotType(n));
  location.href = 'index.html';
}

function fmtSavedAt(t) {
  if (!t) return '';
  const d = new Date(t), p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
// 슬롯 내용 한두 줄 (s = js/core/slots.js slotSummary)
function slotLines(s) {
  const lines = [];
  if (s.type === 'league') {
    if (s.season) {
      const se = s.season;
      const who = se.my ? `우리 팀 <b>${escapeHtml(se.my)}</b>${se.rank ? ` (${se.rank}위)` : ''}` : 'CPU끼리 리그';
      lines.push(`${escapeHtml(se.name)} · ${who} · 정규리그 ${se.played}/${se.total}경기${se.champion ? ` · 🏆 ${escapeHtml(se.champion)} 우승` : se.post ? ' · 🌸 봄배구 중' : ''}${se.pending ? ' · 우리 경기 진행 중' : ''}`);
    } else lines.push('시즌을 아직 시작하지 않았어요');
  } else if (s.type === 'scenario') {
    const sc = s.scenario;
    if (sc) lines.push(`${escapeHtml(sc.title)} · ${sc.over ? `🏁 끝 (${sc.win}승 ${sc.lose}패)` : `${sc.done}/${sc.total}경기 (${sc.win}승 ${sc.lose}패)${sc.pending ? ' · 경기 진행 중' : ` · 다음 상대 ${escapeHtml(sc.next)}`}`}`);
    else lines.push('시나리오를 아직 시작하지 않았어요');
  } else if (s.type === 'practice' && s.teams) {
    const m = s.match;
    const score = m && m.started ? ` · ${m.over ? '경기 끝' : `${m.setNo}세트 ${m.score.our}:${m.score.opp}`} (세트 ${m.sets.our}:${m.sets.opp})` : ' · 새 경기';
    lines.push(`${escapeHtml(s.teams.our)} vs ${escapeHtml(s.teams.opp)}${score}`);
  }
  if (s.type && s.format !== 'real') lines.push(`${MATCH_FORMATS[s.format].icon} ${MATCH_FORMATS[s.format].name}`);
  if (s.savedAt) lines.push(`<span class="note">마지막 저장 ${fmtSavedAt(s.savedAt)}</span>`);
  return lines;
}
