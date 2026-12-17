// =====================================================================
//  팀 파일 (계산만, 화면은 몰라요)
//  - V-리그 여자부 2026-27 시즌 7개 팀의 실제 선수 명단 (번호·이름·포지션)
//    출처: 나무위키 각 구단 "선수단" 틀 (2026-12-17에 확인). 시즌 중에 바뀔 수 있어요.
//  - 능력치·키는 아직 정하지 않아서 전부 포지션별 같은 임시값이에요 (js/core/players.js benchPlayer).
//    그래서 지금은 같은 포지션이면 실력이 똑같아요.
//  - 예전부터 쓰던 연습용 두 팀(우리 팀·상대 팀)도 그대로 고를 수 있어요.
// =====================================================================

// 포지션 줄은 "번호 이름" 을 쉼표로 이어 써요. 이름 뒤 표시: (C) 주장, (VC) 부주장, (부상) 부상 중
//  각 포지션에서 앞에 쓴 선수가 기본 선발이에요 (임시: 외국인·아시아쿼터 → 주장 → 등번호 순, 부상 선수는 빼요)
const TEAM_DATA = [
  { id: 'hk', name: '흥국생명', full: '인천 흥국생명 핑크스파이더스', coach: '요시하라 토모코',
    S: '4 서채현, 6 이고은, 13 박혜진, 33 이나연',
    OH: '2 자스티스, 1 김다은, 7 최은지, 14 정윤주, 15 박민지, 18 이신영, 19 표승주, 22 노윤아',
    OP: '23 킨델란, 71 문지윤',
    MB: '11 김수지(C), 9 변지수, 17 정호영, 21 임혜림',
    L: '3 신연경, 5 홍수화, 16 고민지, 20 박수연, 24 강민주' },
  { id: 'gs', name: 'GS칼텍스', full: 'GS칼텍스 서울 KIXX', coach: '이영택',
    S: '3 이윤신, 6 최윤영, 14 김지원, 15 박사랑',
    OH: '26 타나차, 19 유서연(C), 11 김주향, 12 이주아, 13 박은빈, 16 오해솔, 17 김미연, 18 권민지',
    OP: '5 실바',
    MB: '1 최가은, 4 서채원, 10 최유림, 54 오세연',
    L: '2 김효임, 47 한수진' },
  { id: 'ex', name: '한국도로공사', full: '김천 한국도로공사 하이패스', coach: '김영래',
    S: '3 김다은, 6 이윤정, 7 손혜진, 19 이수연',
    OH: '10 마미, 1 박윤서, 9 박정아, 18 김세인, 97 강소휘',
    OP: '99 모마',
    MB: '11 김세빈, 13 이지윤(부상), 15 김현아, 16 오은채, 17 김현지, 20 유다은',
    L: '12 문정원(C), 21 나민지' },
  { id: 'hd', name: '현대건설', full: '수원 현대건설 힐스테이트', coach: '강성형',
    S: '3 김다인(C), 6 김사랑, 23 김윤우, 99 구솔',
    OH: '21 조던, 1 이예림, 2 이채영, 13 정지윤, 19 정가영, 20 이민영, 28 이한비',
    OP: '88 메가(부상), 9 나현수',
    MB: '10 배유나, 11 강서우, 15 김희진, 17 김수현',
    L: '5 이영주, 8 김연견, 18 한미르' },
  { id: 'ibk', name: 'IBK기업은행', full: '화성 IBK기업은행 알토스', coach: '마나베 마사요시',
    S: '3 박은서, 10 오드리박, 5 김하경, 17 최연진',
    OH: '7 미와(부상), 11 육서영(C), 1 이소영, 15 황민경, 16 전수민',
    OP: '19 빅토리아',
    MB: '13 최정민(VC), 2 이주아, 6 곽도연, 12 김채연, 21 하예지',
    L: '8 임명옥, 14 김채원, 20 정솔민, 25 남은서' },
  { id: 'kgc', name: '정관장', full: '대전 정관장 레드스파크스', coach: '권순찬',
    S: '3 염혜선(C), 11 김다솔, 19 최서현',
    OH: '17 종휘, 1 오세인, 4 전다빈, 10 박혜민, 12 김지윤, 23 박여름, 24 곽선옥',
    OP: '13 부키리치, 16 신은지',
    MB: '6 박은진, 15 이선우, 18 이지수',
    L: '2 김아중, 5 노란, 8 도수빈, 20 최효서' },
  { id: 'soop', name: 'SOOP', full: '전남광주 SOOP 수퍼스', coach: '김세진',
    S: '6 김미주, 7 김주솔, 15 박수빈, 23 이원정',
    OH: '3 이혜수, 10 고의정, 11 전새얀, 12 송은채, 13 박은서, 17 고예림, 22 서지혜',
    OP: '2 오드리아나, 8 박연화',
    MB: '16 이즈쉬에, 5 임주은, 18 김서영, 77 하혜진',
    L: '4 한다혜(C), 20 전하리, 21 유가람' },
];
const TEAM_POS_ORDER = ['S', 'OH', 'OP', 'MB', 'L'];
// 예전부터 쓰던 연습용 팀 (능력치를 따로 정해 둔 가상 선수)
const PRACTICE_TEAMS = {
  practiceOur: { id: 'practiceOur', name: '우리 팀', full: '연습 팀 (우리)' },
  practiceOpp: { id: 'practiceOpp', name: '상대 팀', full: '연습 팀 (상대)' },
};
const DEFAULT_TEAMS = { our: 'practiceOur', opp: 'practiceOpp' };
// 고를 수 있는 팀 목록 [{ id, name, full }]
const teamChoices = () => [PRACTICE_TEAMS.practiceOur, PRACTICE_TEAMS.practiceOpp, ...TEAM_DATA];
const teamInfo = (id) => PRACTICE_TEAMS[id] || TEAM_DATA.find((t) => t.id === id) || PRACTICE_TEAMS.practiceOur;

// "11 김수지(C)" → { num: 11, name: '김수지', captain: 'C', injured: false }
function parsePlayer(txt) {
  const m = txt.trim().match(/^(\d+)\s+([^(]+?)\s*(?:\((.+)\))?$/);
  if (!m) throw new Error('선수 줄을 읽을 수 없어요: ' + txt);
  const tag = m[3] || '';
  return { num: Number(m[1]), name: m[2], captain: tag === 'C' || tag === 'VC' ? tag : null, injured: tag === '부상' };
}

// 팀 하나의 명단과 기본 선발 만들기
//  roster = 선수 전체 (포지션 순서: 세터 → 아웃사이드 히터 → 아포짓 → 미들 블로커 → 리베로)
//  lineup = 경기장 6자리(slot)에 들어갈 명단 순서 번호, libero = 리베로 명단 순서 번호
function buildTeam(id) {
  if (id === 'practiceOpp') return { roster: clone(DEFAULT_OPP), lineup: [0, 6, 2, 3, 4, 5], libero: 1 };
  const t = TEAM_DATA.find((x) => x.id === id);
  if (!t) return { roster: clone(DEFAULT_OUR), lineup: [0, 1, 2, 3, 4, 5], libero: 6 };
  const roster = [];
  const byPos = {};
  for (const pos of TEAM_POS_ORDER) {
    byPos[pos] = [];
    for (const txt of t[pos].split(',')) {
      const p = parsePlayer(txt);
      const i = roster.length;
      roster.push(benchPlayer(p.num, p.name, pos, 0, {
        ...(p.captain ? { captain: p.captain } : {}),
        ...(p.injured ? { injured: true } : {}),
      }));
      byPos[pos].push(i);
    }
  }
  // 기본 선발: 포지션마다 앞에 쓴 선수부터 (부상 선수는 빼요. 다 부상이면 그래도 넣어요)
  const fit = (pos) => byPos[pos].filter((i) => !roster[i].injured);
  const pick = (pos, n) => { const a = fit(pos); return a.length >= n ? a.slice(0, n) : a.concat(byPos[pos]).slice(0, n); };
  const [s] = pick('S', 1), [op] = pick('OP', 1), [oh1, oh2] = pick('OH', 2), [mb1, mb2] = pick('MB', 2);
  // 자리 1~6번: 세터·레프트·미들·아포짓·레프트·미들 (세터와 아포짓, 레프트끼리, 미들끼리 서로 마주 보게)
  const byRotPos = [s, oh1, mb1, op, oh2, mb2];
  const lineup = [];
  START_ROT.forEach((slot, k) => { lineup[slot] = byRotPos[k]; });
  return { roster, lineup, libero: pick('L', 1)[0] };
}

// 저장된 명단 불러오기 (없으면 새로 만들기). 그 팀의 기본 선발·리베로도 같이 정해요
const ROSTER_KEY = { our: 'vb_our_v2', opp: 'vb_opp_v2' };
function loadRoster(team, id) {
  const fresh = buildTeam(id);
  DEFAULT_LINEUP[team] = fresh.lineup;
  DEFAULT_LIBERO[team] = fresh.libero;
  const saved = load(ROSTER_KEY[team], null);
  if (!Array.isArray(saved) || !saved.length) return fresh.roster;
  // 연습용 팀: 예전에 저장된 데이터에 새 항목이 없으면 채워 넣기
  if (id === 'practiceOur') return fixPlayers(saved);
  if (id === 'practiceOpp') {
    saved.forEach((r, i) => { if (r.comm == null) r.comm = (DEFAULT_OPP[i] || DEFAULT_OPP[0]).comm; });
    fixTossers(saved);
  }
  return saved;
}

// 화면·기록에 쓰는 팀 이름 바꾸기 (js/core/rally.js 의 TEAM_NAME)
function applyTeamNames(teams) {
  TEAM_NAME.our = teamInfo(teams.our).name;
  TEAM_NAME.opp = teamInfo(teams.opp).name;
}

if (typeof module !== 'undefined') module.exports = { TEAM_DATA, buildTeam, teamChoices, teamInfo, parsePlayer };
