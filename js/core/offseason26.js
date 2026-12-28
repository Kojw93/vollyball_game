// =====================================================================
//  2026-27 시즌 바로 전 오프시즌 파일 (자료와 작은 규칙만. 진행은 market.js · foreign.js · draft.js 가 해요)
//  - 리그를 처음 시작할 때 "2026-27 오프시즌부터"(book.start 'first')를 고르면 써요. 이 이적시장은 book.market.full 이 true 예요.
//      실제 2026년 신인 16명을 팀에서 빼고 → FA 협상 → 보상 → 외국인 드래프트 → 아시아쿼터 → 트레이드 → 신인 드래프트 순서로 해요.
//  - "바로 1라운드부터"('second')를 고르면 실제 명단 그대로 시작하고, 시즌 중에 외국인 교체 · 트레이드 · 선수 등록만 해요.
//  출처 (2026-12-28 확인)
//   - 신인 드래프트: 스타뉴스 2026102810295063981 · 2026102814032588627 (57명 신청, 16명 지명). 이혜수의 학교는 기사에 "이하수"로 적힌 선수를 같은 사람으로 봤어요
//   - 지난 시즌 팀과 순위: KOVO 공식 기록 2025-26 (외국인·FA 선수가 뛴 팀, 정규리그 승점). GS칼텍스가 3위로 올라가서 도로공사를 이기고 우승했어요
//   - 외국인 드래프트: 경향신문 202605110841003, 마이데일리 2026051018291444602 (실바·모마·빅토리아 재계약)
//   - 외국인 드래프트 구슬 수: 세계일보 20250509516421 (2025년 여자부)
//  임시로 정한 것: CPU 가 재계약하는 기준(KEEP_TOP), 같이 신청하는 지어낸 외국인·고3 선수의 수와 실력
//  안 되돌린 것: 2026년 봄·여름에 트레이드로 옮긴 선수는 지금 팀에 그대로 있어요
// =====================================================================

const OFF26 = {
  // 2026년 신인 → 다니던 학교 (js/core/amateur.js CLUBS). overseas = 재외동포
  ROOKIES: {
    'hk:24': 'hanbom', 'hk:22': 'sehwa', 'hk:5': 'sehwa', 'gs:13': 'sunmyung', 'gs:16': 'sunmyung', 'ex:15': 'jungang', 'ex:21': 'sunmyung', 'ex:20': 'geunyoung',
    'hd:19': 'ilsin', 'ibk:6': 'sunmyung', 'ibk:10': 'overseas', 'kgc:2': 'cheongsu', 'kgc:1': 'jungang', 'soop:6': 'jungang', 'soop:7': 'cheongsu', 'soop:3': 'mokpo',
  },
  // 지난 시즌에 다른 팀에 있던 선수 (안 적은 선수는 지금 팀 그대로)
  FA_FROM: { 'hk:17': 'kgc', 'hk:19': 'kgc', 'ex:9': 'soop', 'hd:28': 'soop', 'hd:10': 'ex', 'kgc:8': 'hk', 'soop:11': 'ex' },
  FREE: ['soop:11'], // 방출돼서 보상 없이 옮긴 선수
  // 지난 시즌에 V-리그에서 뛴 외국인·아시아쿼터 → 그때 팀. 안 적은 선수는 지난 시즌에 한국에 없었어요
  IMPORT_FROM: { 'gs:5': 'gs', 'ex:99': 'ex', 'ibk:19': 'ibk', 'hk:2': 'hd', 'gs:26': 'ex' },
  FIRST_RIGHT: ['hk:2'],       // 한국에서 1년만 뛰어서 원래 팀이 먼저 협상하는 아시아쿼터 선수
  NEW: { F: 4, A: 6 },         // 실제 14명 말고 같이 신청하는 지어낸 선수 수
  BALLS: [5, 10, 15, 20, 25, 30, 35], // 외국인 드래프트 구슬 (지난 시즌 1위 ~ 7위, 모두 140개)
  KEEP_TOP: 3,                 // CPU 는 지난 시즌 외국인이 후보 중 이 순위 안이라고 보면 재계약해요
  RANKS: ['gs', 'ex', 'hd', 'hk', 'ibk', 'soop', 'kgc'], // 2025-26 최종 순위 (SOOP 은 그때 페퍼저축은행)
};
const isRookie26 = (id) => id in OFF26.ROOKIES;
// 첫 이적시장을 열 때: 아직 안 뽑힌 신인들을 팀에서 빼요
function removeRookies26() {
  for (const t of TEAM_IDS) book.squads[t] = squadNow(t).filter((c) => !isRookie26(c.id));
}
// 외국인 선발에 나오는 실제 선수 14명 (js/core/foreign.js openImports 의 list 와 같은 모양)
function takeImports26() {
  const list = [];
  for (const t of TEAM_IDS) {
    for (const c of squadNow(t)) {
      if (c.k === 'D') continue;
      const from = OFF26.IMPORT_FROM[c.id] || null;
      list.push({ id: c.id, num: c.num, k: c.k, from, yr: c.yr || 1, lock: OFF26.FIRST_RIGHT.includes(c.id) ? from : null });
    }
    book.squads[t] = squadNow(t).filter((c) => c.k === 'D');
  }
  return list;
}
if (typeof module !== 'undefined') module.exports = { OFF26 };
