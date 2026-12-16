// =====================================================================
//  저장 / 불러오기 파일
//  - 선수 능력치, 점수, 기록 같은 것을 저장하고 다시 불러와요.
//  - 지금은 브라우저 저장소(localStorage)에 저장해요.
//    나중에 데이터가 많아지면(리그, 시즌 기록 등) 이 파일만 바꾸면 돼요.
//  - 저장이 안 되는 곳(화면 없는 테스트 등)에서도 게임은 그대로 돌아가요.
// =====================================================================

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 무시 */ }
}
const clone = (o) => JSON.parse(JSON.stringify(o));
