// =====================================================================
//  경기 방식 파일 (정식 경기 / 스피드 매치)
//  - 새 게임의 옵션 화면(js/view/start.js)에서 고르고, 슬롯마다 저장해요 (vb_format_v1). 안 골랐으면 정식 경기.
//  - rules 는 게임을 열 때 MATCH_RULES(js/core/match.js)에 들어가요. 점수·세트 숫자는 여기서만 바꾸면 돼요.
//  - 그 슬롯의 모든 경기(리그의 다른 팀 경기까지)가 같은 방식이에요.
// =====================================================================

const MATCH_FORMATS = {
  real: {
    name: '정식 경기', icon: '🏐',
    desc: '실제 V-리그 규칙. 3세트를 먼저 이기면 승리 · 1~4세트 25점, 5세트 15점',
    rules: {
      SET_POINTS: 25,      // 세트를 끝내는 점수
      LAST_SET_POINTS: 15, // 마지막 세트를 끝내는 점수
      SETS_TO_WIN: 3,      // 이만큼 세트를 먼저 이기면 경기 승리
      MAX_SETS: 5,         // 경기는 최대 몇 세트인지
      WIN_BY: 2,           // 이만큼 앞서야 세트가 끝나요 (듀스)
      SWAP_AFTER: 2,       // 이 세트가 끝나면 코트를 바꿔요
      SWAP_POINT: 8,       // 마지막 세트는 한 팀이 먼저 이 점수를 내면 코트를 바꿔요
      TECH_TO: [8, 16],    // 테크니컬 타임아웃: 앞선 팀이 이 점수가 되면 저절로 (마지막 세트는 없어요)
      CPU_LATE: 20,        // CPU 가 "세트 후반"으로 보는 점수 (더블 스위치 · 원포인트 서버 · 작전타임)
      SUBS_PER_SET: 6, TIMEOUTS_PER_SET: 2, // 세트당 교체 횟수, 작전타임 횟수
    },
  },
  // 세트 수와 점수(2선승, 15 · 15 · 8점)는 12/25 사용자 결정. 듀스 · 코트 체인지 · CPU_LATE 도 12/25 사용자가 좋다고 함. TECH_TO 는 임시값
  speed: {
    name: '스피드 매치', icon: '⚡',
    desc: '짧고 빠른 경기. 2세트를 먼저 이기면 승리 · 1~2세트 15점, 3세트 8점 · 세트마다 교체 3번, 작전타임 1번',
    rules: {
      SET_POINTS: 15, LAST_SET_POINTS: 8, SETS_TO_WIN: 2, MAX_SETS: 3, WIN_BY: 2,
      SWAP_AFTER: 1, SWAP_POINT: 4, TECH_TO: [8], CPU_LATE: 12,
      SUBS_PER_SET: 3, TIMEOUTS_PER_SET: 1, // 점수가 반이라 반으로 (1/1 사용자 결정)
    },
  },
};
const formatId = (id) => (Object.prototype.hasOwnProperty.call(MATCH_FORMATS, id) ? id : 'real');
