// =====================================================================
//  저장 / 불러오기 파일
//  - 선수 능력치, 점수, 기록 같은 것을 저장하고 다시 불러와요.
//  - 지금은 브라우저 저장소(localStorage)에 저장해요.
//    리그 시즌처럼 큰 것은 큰 저장소(js/core/bigstore.js)에 저장해요.
//  - 저장이 안 되는 곳(화면 없는 테스트, 리그 계산기 등)에서도 게임은 그대로 돌아가요.
//
//  세이브 슬롯 (3개)
//  - 게임 진행(팀, 선수단, 경기 점수, 리그 시즌, 기록, 감독 설정)은 슬롯마다 따로 저장해요.
//    실제 저장 이름 앞에 "vb_s1:" 처럼 슬롯 번호가 붙어요.
//  - 화면 설정(보고 있던 메뉴, 코트에 보일 것, 자동 진행 방식 등)은 모든 슬롯이 같이 써요.
//  - 슬롯을 바꾸면 페이지를 다시 불러와서 그 슬롯 데이터로 시작해요 (js/view/slots.js).
//
//  슬롯 종류: 리그 / 연습 경기 (12/18 사용자 결정) / 시나리오 (12/19 추가)
//  - 슬롯 하나에는 리그 진행 또는 연습 경기 중 하나만 저장해요. 종류는 "vb_s1:type" 에 적어요.
//  - 빈 슬롯은 종류가 없고, 처음 쓸 때 고른 종류가 붙어요. 지우면 다시 빈 슬롯이 돼요.
//  - 리그 슬롯의 경기 데이터(두 팀, 선수단, 점수, 지난 경기 기록, 서버)는 저장 이름에 "league:"가 더 붙어요
//    (예전에 한 슬롯에 둘 다 저장하던 때와 같은 이름이라 예전 리그 저장을 그대로 읽어요).
// =====================================================================

const SLOT_COUNT = 3;
// 슬롯마다 따로 저장하는 것 (여기 없는 이름은 모든 슬롯이 같이 써요)
const SLOT_KEYS = [
  'vb_format_v1',    // 경기 방식: 정식 경기 / 스피드 매치 (js/core/formats.js)
  'vb_teams_v1',     // 우리 팀 · 상대 팀 고르기
  'vb_court_v1',     // 연습 경기를 하는 경기장 (js/view/homes.js)
  'vb_our_v2',       // 우리 팀 선수단 (능력치 고친 것 포함)
  'vb_opp_v2',       // 상대 팀 선수단
  'vb_entry_v1',     // 우리 팀의 지난 경기 엔트리와 리베로 (js/core/entry.js)
  'vb_match_v1',     // 경기 메뉴의 경기 (점수 · 세트 · 로테이션 · 교체)
  'vb_bigid_v1',     // 큰 저장소에서 이 슬롯의 번호 (리그 시즌 · 지난 시즌, js/core/bigstore.js)
  'vb_seasoninfo_v1', // 리그 시즌 요약 (슬롯 목록에 보여줄 것)
  'vb_book_v1',      // 리그 장부: 팀별 명단 · 연봉 · 계약 · 이적시장 (js/core/contracts.js)
  'vb_season_v1',    // 예전 리그 시즌 (지금은 안 써요. 남아 있으면 지워요)
  'vb_scenario_v1',  // 시나리오 진행 (몇 번째 경기까지 했는지 · 결과)
  'vb_lastbox_v1',   // 지난 경기 기록
  'vb_stats_v1',     // 서브 기록
  'vb_server_v1',    // 서버
  'vb_squadopt_v1',  // 리베로 자동 교대 · 우리 팀도 자동
  'vb_oppknows_v1',  // 상대가 아는 서브
  'vb_mode_v1',      // 강하게 / 안정적으로
  'vb_coach_v1',     // 감독 능력치와 공격 슬롯 (js/core/manager.js)
];
const SLOT_KEY_SET = new Set(SLOT_KEYS);
// 그중에서 연습 경기 / 리그 경기가 따로 쓰는 것
const CTX_KEYS = ['vb_teams_v1', 'vb_our_v2', 'vb_opp_v2', 'vb_entry_v1', 'vb_match_v1', 'vb_lastbox_v1', 'vb_server_v1'];
const CTX_KEY_SET = new Set(CTX_KEYS);
const ACTIVE_SLOT_KEY = 'vb_slot_v1';
const slotPrefix = (n) => `vb_s${n}:`;
const slotTimeKey = (n) => `${slotPrefix(n)}time`; // 마지막으로 저장한 시각

function rawGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function rawSet(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* 무시 */ } }
function rawDel(key) { try { localStorage.removeItem(key); } catch (e) { /* 무시 */ } }
const okSlot = (n) => Number.isInteger(n) && n >= 1 && n <= SLOT_COUNT;

// 지금 쓰는 슬롯 번호 (1~3). 페이지를 여는 동안은 바뀌지 않아요
const activeSlot = (() => {
  const n = Number(rawGet(ACTIVE_SLOT_KEY));
  return okSlot(n) ? n : 1;
})();
const ctxKey = (n) => `${slotPrefix(n)}ctx`; // 예전(슬롯 종류가 생기기 전) 저장: 경기 메뉴가 어느 쪽이었는지
const typeKey = (n) => `${slotPrefix(n)}type`;
const SLOT_TYPES = ['league', 'practice', 'scenario'];
// 슬롯 종류: 'league' | 'practice' | 'scenario' | null (빈 슬롯)
//  시나리오 슬롯의 경기 데이터는 연습 경기와 같은 저장 이름을 써요 (한 슬롯에 한 종류만 있어서 안 겹쳐요)
function slotType(n) { const t = rawGet(typeKey(n)); return SLOT_TYPES.includes(t) ? t : null; }
function setSlotType(n, t) { if (okSlot(n) && SLOT_TYPES.includes(t)) rawSet(typeKey(n), t); }
// 지금 슬롯의 경기 데이터가 연습 경기('practice') 쪽인지 리그('league') 쪽인지 (슬롯 종류를 따라가요. 빈 슬롯은 연습 경기)
let storeCtx = 'practice';
// 실제 저장 이름: 슬롯 데이터면 앞에 슬롯 번호를, 리그 경기 데이터면 "league:"를 붙여요
function storeKey(key, slot = activeSlot, ctx = storeCtx) {
  if (!SLOT_KEY_SET.has(key)) return key;
  return slotPrefix(slot) + (ctx === 'league' && CTX_KEY_SET.has(key) ? 'league:' : '') + key;
}
// 연습 경기 ↔ 리그 경기 바꾸기 (저장 이름만 바꿔요. 다시 불러오기는 js/core/game.js loadGameState)
function setStoreCtx(ctx) {
  storeCtx = ctx === 'league' ? 'league' : 'practice';
}

function load(key, fallback) {
  try {
    const v = rawGet(storeKey(key));
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
let savesOff = false; // 빈 슬롯이거나 저장소가 없으면 켜져요 (파일 맨 아래): 저장하지 않아요
function save(key, value) {
  if (savesOff) return;
  try {
    rawSet(storeKey(key), JSON.stringify(value));
    if (SLOT_KEY_SET.has(key)) rawSet(slotTimeKey(activeSlot), String(Date.now()));
  } catch (e) { /* 무시 */ }
}
const clone = (o) => JSON.parse(JSON.stringify(o));

// 다른 슬롯 데이터 읽기 (슬롯 목록 요약용, 경기는 그 슬롯 종류 쪽)
function slotLoad(n, key, fallback = null, ctx = slotType(n) || 'practice') {
  try {
    const v = rawGet(storeKey(key, n, ctx));
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
const slotSavedAt = (n) => Number(rawGet(slotTimeKey(n))) || 0;
const slotUsed = (n) => SLOT_KEYS.some((k) => rawGet(storeKey(k, n, 'practice')) != null || rawGet(storeKey(k, n, 'league')) != null);
// 슬롯 바꾸기: 다음에 페이지를 열 때 그 슬롯으로 시작해요 (바로 다시 불러와야 해요)
function setActiveSlot(n) { if (okSlot(n)) rawSet(ACTIVE_SLOT_KEY, String(n)); }
// 슬롯 지우기 (그 슬롯은 처음 상태로)
function clearSlot(n) {
  if (!okSlot(n)) return;
  for (const k of SLOT_KEYS) { rawDel(storeKey(k, n, 'practice')); rawDel(storeKey(k, n, 'league')); }
  rawDel(slotTimeKey(n));
  rawDel(ctxKey(n));
  rawDel(typeKey(n));
}

// 슬롯이 생기기 전에 저장된 게임은 슬롯 1로 옮겨요 (한 번만)
function migrateToSlots() {
  if (typeof localStorage === 'undefined' || rawGet(ACTIVE_SLOT_KEY) != null) return;
  const old = SLOT_KEYS.filter((k) => rawGet(k) != null);
  if (old.length && !slotUsed(1)) {
    for (const k of old) rawSet(storeKey(k, 1), rawGet(k));
    rawSet(slotTimeKey(1), String(Date.now()));
  }
  for (const k of old) rawDel(k);
  rawDel(ctxKey(1));
  rawDel('vb_pstats_v1'); // 예전 누적 기록 (지금은 안 써요)
  rawSet(ACTIVE_SLOT_KEY, '1');
}
migrateToSlots();

// 연습/리그 경기를 나누기 전에 저장된 슬롯: 진행 중이던 리그 경기는 리그 경기 쪽으로 옮겨요 (한 번만)
function migrateCtx() {
  if (typeof localStorage === 'undefined' || slotType(activeSlot) || !slotUsed(activeSlot) || rawGet(ctxKey(activeSlot)) != null) return;
  const get = (k, ctx) => { try { return JSON.parse(rawGet(storeKey(k, activeSlot, ctx))); } catch (e) { return null; } };
  const season = get('vb_season_v1', 'practice');
  const m = get('vb_match_v1', 'practice');
  if (season && season.pending) {
    for (const k of CTX_KEYS) {
      const v = rawGet(storeKey(k, activeSlot, 'practice'));
      if (v != null) rawSet(storeKey(k, activeSlot, 'league'), v);
    }
    rawDel(storeKey('vb_match_v1', activeSlot, 'practice')); // 연습 경기는 새로
    rawDel(storeKey('vb_lastbox_v1', activeSlot, 'practice'));
  } else if (m && m.leagueDone) rawDel(storeKey('vb_match_v1', activeSlot, 'practice')); // 끝난 리그 경기는 연습 경기에 안 남겨요
  rawSet(ctxKey(activeSlot), 'done');
}
migrateCtx();

// 슬롯 종류가 생기기 전 슬롯 (한 슬롯에 리그와 연습 경기가 같이 있던 때): 슬롯마다 한 번만
//  - 리그 시즌이 있으면 리그 슬롯. 같이 있던 연습 경기는 빈 슬롯이 있으면 그리로 옮기고, 없으면 지워요.
//  - 리그 시즌이 없으면 연습 경기 슬롯 (리그 쪽 경기 데이터는 지워요).
function migrateSlotTypes() {
  if (typeof localStorage === 'undefined') return;
  const free = (n) => !slotType(n) && !slotUsed(n);
  for (let n = 1; n <= SLOT_COUNT; n++) {
    if (slotType(n) || !slotUsed(n)) continue;
    let season = null;
    try { season = JSON.parse(rawGet(storeKey('vb_season_v1', n, 'practice'))); } catch (e) { season = null; }
    const practiceKeys = CTX_KEYS.filter((k) => rawGet(storeKey(k, n, 'practice')) != null);
    if (season && Array.isArray(season.days)) {
      setSlotType(n, 'league');
      if (practiceKeys.length) {
        const to = Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).find((x) => x !== n && free(x));
        if (to) {
          // 연습 경기 + 같이 쓰던 설정(서브 기록, 상대가 아는 서브 등)을 빈 슬롯으로
          for (const k of SLOT_KEYS) {
            if (k === 'vb_season_v1') continue;
            const v = rawGet(storeKey(k, n, 'practice'));
            if (v != null) rawSet(storeKey(k, to, 'practice'), v);
          }
          setSlotType(to, 'practice');
          rawSet(slotTimeKey(to), rawGet(slotTimeKey(n)) || String(Date.now()));
        }
        for (const k of practiceKeys) rawDel(storeKey(k, n, 'practice'));
      }
    } else {
      setSlotType(n, 'practice');
      rawDel(storeKey('vb_season_v1', n, 'practice'));
      for (const k of CTX_KEYS) rawDel(storeKey(k, n, 'league'));
    }
    rawDel(ctxKey(n));
  }
}
migrateSlotTypes();
setStoreCtx(slotType(activeSlot) || 'practice');
// 빈 슬롯(종류를 아직 안 고름)에는 저장하지 않아요. 처음 화면에서 고르면 종류를 붙이고 다시 불러와요 (js/view/slots.js)
// 저장소가 없는 곳(리그 경기 계산기, tools/)에서도 꺼요. 저장할 글자로 바꾸는 시간을 아껴요
if (typeof localStorage === 'undefined' || !slotType(activeSlot)) savesOff = true;
