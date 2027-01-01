// =====================================================================
//  중계 멘트 파일 (계산만, 화면은 몰라요)
//  - 경기에서 벌어지는 일을 TV 중계 자막처럼 한 마디씩 알려줘요.
//      예) 김다은 서브 – 좋은 타이밍! → 문정원 리시브 – 좋음 → 이윤정 토스 – 레프트 오픈
//  - 랠리는 미리 전부 계산되지만, 멘트는 그 일이 화면에서 벌어지는 시각(t)이 돼야 나와요 (결과가 먼저 새지 않게).
//  - 멘트 하나 = { t, team, who, act, word, mood }
//      t = 랠리 시작부터 몇 초 뒤인지, team = 'our' | 'opp', who = 선수 이름, act = 한 일, word = 어떻게 됐는지
//      mood = 글자 색: 'good' | 'ok' | 'bad' | 'point'(득점)
//  - 문구를 바꾸고 싶으면 아래 CAST 를 고치면 돼요. 랠리 안의 멘트는 js/core/rally.js 의 say(...) 에 있어요.
// =====================================================================

const CAST = {
  TIMING: { perfect: '퍼펙트 타이밍!', good: '좋은 타이밍!', miss: '타이밍 미스', early: '너무 빨랐어요', late: '너무 늦었어요' },
  TIMING_MOOD: { perfect: 'good', good: 'good', miss: 'bad' },
  // 공 종류(js/core/rally.js incoming 의 kind)마다 받는 동작을 부르는 짧은 이름
  RECV: { serve: '리시브', spike: '디그', tip: '팁 수비', roll: '연타 수비', soft: '원터치 공 수비', free: '찬스볼', over: '넘어온 공', joust: '경합 공 살리기', cover: '블록 커버', net: '네트 공 살리기' },
  PANCAKE: '팬케이크!', // 공 종류와 상관없이 팬케이크로 받으면
  GRADE_MOOD: { '#': 'good', '+': 'good', '!': 'ok', '-': 'bad', '/': 'bad', '=': 'bad' },
};

// 리시브·디그 멘트 (g = 등급 # + ! - / =, pancake = 팬케이크로 받았는지)
const castRecv = (t, team, name, kind, g, pancake = false) => ({
  t, team, who: name, act: pancake ? CAST.PANCAKE : CAST.RECV[kind] || '수비',
  word: RULES.GRADES[g].label + (g === '#' ? '!' : ''), mood: CAST.GRADE_MOOD[g],
});

// ---------- 지금까지 나온 멘트 (이번 랠리) ----------
let castLines = [];
let castNext = 0; // 랠리 타임라인에서 다음에 나올 멘트 번호

function castReset() { castLines = []; castNext = 0; }
function castSay(...lines) {
  castLines.push(...lines);
  // 결과만 보기로 빨리 넘길 때는 화면에 알리지 않아요
  if (!(game.autoPlay && game.autoPlay.fast)) ui.cast(castLines);
}
// 랠리 중 매 프레임: 시각 t 가 된 멘트를 내보내요
function castTick(tl, t) {
  const calls = tl.calls || [];
  const from = castNext;
  while (castNext < calls.length && calls[castNext].t <= t) castNext++;
  if (castNext > from) castSay(...calls.slice(from, castNext));
}

if (typeof module !== 'undefined') module.exports = { CAST, castRecv, castReset, castSay, castTick };
