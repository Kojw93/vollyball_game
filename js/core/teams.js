// =====================================================================
//  팀 파일 (계산만, 화면은 몰라요)
//  - V-리그 여자부 2026-27 시즌 7개 팀의 실제 선수 명단 (번호·이름·포지션)
//    출처: 나무위키 각 구단 "선수단" 틀 (2026-12-17에 확인). 시즌 중에 바뀔 수 있어요.
//  - 키(cm)는 실제 값이에요. 출처: 나무위키 각 구단 "2026-27 시즌" 문서의 선수 등록 현황 표 (2026-12-19에 확인).
//    윙스팬은 실제 값을 몰라서 "키 + 포지션별 차이(4~6cm)"로 정해요 (js/core/players.js benchPlayer).
//  - 서브·리시브·토스·공격·블로킹 능력치는 실제 기록으로 정한 표(js/core/ratings.js)에서 가져와요.
//    팀워크·점프력·체력은 아직 포지션별 같은 임시값이에요.
// =====================================================================

// 포지션 줄은 "번호 이름 키" 를 쉼표로 이어 써요. 이름 뒤 표시: (C) 주장, (VC) 부주장, (부상) 부상 중
//  키(cm)는 빼도 돼요 (그럼 포지션별 임시 키). 예) '11 김수지(C) 188'
//  기본 선발은 각 포지션에서 능력치가 좋은 순이에요 (starterScore, 부상 선수는 빼요). 점수가 같으면 앞에 쓴 선수부터
const TEAM_DATA = [
  { id: 'hk', color: { home: '#e5267b', libero: '#1fa39a' },
     name: '흥국생명', full: '인천 흥국생명 핑크스파이더스', coach: '요시하라 토모코',
    S: '4 서채현 174, 6 이고은 170, 13 박혜진 177, 33 이나연 173',
    OH: '2 자스티스 176, 1 김다은 180, 7 최은지 182, 14 정윤주 176, 15 박민지 176, 18 이신영 181, 19 표승주 182, 22 노윤아 173',
    OP: '23 킨델란 188, 71 문지윤 181',
    MB: '11 김수지(C) 188, 9 변지수 181, 17 정호영 190, 21 임혜림 184',
    L: '3 신연경 177, 5 홍수화 166, 16 고민지 173, 20 박수연 176, 24 강민주 173' },
  { id: 'gs', color: { home: '#1d9ad6', libero: '#f2b705' },
     name: 'GS칼텍스', full: 'GS칼텍스 서울 KIXX', coach: '이영택',
    S: '3 이윤신 172, 6 최윤영 177, 14 김지원 174, 15 박사랑 177',
    OH: '26 타나차 180, 19 유서연(C) 174, 11 김주향 180, 12 이주아 182, 13 박은빈 182, 16 오해솔 183, 17 김미연 178, 18 권민지 178',
    OP: '5 실바 191',
    MB: '1 최가은 185, 4 서채원 181, 10 최유림 190, 54 오세연 180',
    L: '2 김효임 165, 47 한수진 165' },
  { id: 'ex', color: { home: '#1b3f8b', libero: '#f2b705' },
     name: '한국도로공사', full: '김천 한국도로공사 하이패스', coach: '김영래',
    S: '3 김다은 179, 6 이윤정 172, 7 손혜진 171, 19 이수연 177',
    OH: '10 마미 171, 1 박윤서 174, 9 박정아 187, 18 김세인 173, 97 강소휘 181',
    OP: '99 모마 184',
    MB: '11 김세빈 187, 13 이지윤 188, 15 김현아 178, 16 오은채 180, 17 김현지 180, 20 유다은 177',
    L: '12 문정원(C) 174, 21 나민지 161' },
  { id: 'hd', color: { home: '#11875d', libero: '#8e44ad' },
     name: '현대건설', full: '수원 현대건설 힐스테이트', coach: '강성형',
    S: '3 김다인(C) 172, 6 김사랑 173, 23 김윤우 178, 99 구솔 181',
    OH: '21 조던 182, 1 이예림 175, 2 이채영 180, 13 정지윤 180, 19 정가영 179, 20 이민영 173, 28 이한비 178',
    OP: '88 메가 184, 9 나현수 184',
    MB: '10 배유나 182, 11 강서우 184, 15 김희진 185, 17 김수현 183',
    L: '5 이영주 161, 8 김연견 163, 18 한미르 166' },
  { id: 'ibk', color: { home: '#0a5cc2', libero: '#f2b705' },
     name: 'IBK기업은행', full: '화성 IBK기업은행 알토스', coach: '마나베 마사요시',
    S: '3 박은서 173, 10 오드리박 180, 5 김하경 174, 17 최연진 178',
    OH: '7 미와 175, 11 육서영(C) 180, 1 이소영 175, 15 황민경 174, 16 전수민 176',
    OP: '19 빅토리아 192',
    MB: '13 최정민(VC) 180, 2 이주아 185, 6 곽도연 182, 12 김채연 184, 21 하예지 185',
    L: '8 임명옥 175, 14 김채원 167, 20 정솔민 167, 25 남은서 167' },
  { id: 'kgc', color: { home: '#c8102e', libero: '#f2b705' },
     name: '정관장', full: '대전 정관장 레드스파크스', coach: '권순찬',
    S: '3 염혜선(C) 176, 11 김다솔 173, 19 최서현 176',
    OH: '17 종휘 184, 1 오세인 181, 4 전다빈 175, 10 박혜민 181, 12 김지윤 180, 23 박여름 180, 24 곽선옥 176',
    OP: '13 부키리치 198, 16 신은지 177',
    MB: '6 박은진 187, 15 이선우 183, 18 이지수 182',
    L: '2 김아중 163, 5 노란 168, 8 도수빈 165, 20 최효서 167' },
  { id: 'soop', color: { home: '#3a3fd9', libero: '#1fa39a' },
     name: 'SOOP', full: '전남광주 SOOP 수퍼스', coach: '김세진',
    S: '6 김미주 174, 7 김주솔 172, 15 박수빈 174, 23 이원정 176',
    OH: '3 이혜수 166, 10 고의정 181, 11 전새얀 177, 12 송은채 175, 13 박은서 177, 17 고예림 177, 22 서지혜 173',
    OP: '2 오드리아나 198, 8 박연화 177',
    MB: '16 이즈쉬에 192, 5 임주은 181, 18 김서영 180, 77 하혜진 181',
    L: '4 한다혜(C) 164, 20 전하리 172, 21 유가람 166' },
];
//  color = 팀 옷 색 (임시: 구단 상징색을 보고 Claude가 고른 값, 바꾸고 싶으면 여기만 고치면 돼요)
//    home = 평소 옷, libero = 리베로 옷 (실제 규칙: 다른 색)
//    상대 팀 옷 색과 너무 비슷하면 상대 팀은 흰 원정 옷(AWAY_COLOR)을 입고 번호를 팀 색으로 써요
const TEAM_POS_ORDER = ['S', 'OH', 'OP', 'MB', 'L'];
// 처음 시작할 때 두 팀 (임시)
const DEFAULT_TEAMS = { our: 'hk', opp: 'gs' };
// 리그 밖의 팀 (시나리오 팀 등, js/core/scenario.js 가 넣어요). pickName 이 있는 팀만 연습 경기 팀 고르기에 보여요
const EXTRA_TEAMS = [];
const isTeamId = (id) => TEAM_DATA.some((t) => t.id === id) || EXTRA_TEAMS.some((t) => t.id === id);
const teamInfo = (id) => TEAM_DATA.find((t) => t.id === id) || EXTRA_TEAMS.find((t) => t.id === id) || TEAM_DATA[0];
// 연습 경기에서 고를 수 있는 팀: 리그 7팀 + 원더독스 (2027-01-01 사용자 요청)
const practiceTeams = () => [...TEAM_DATA, ...EXTRA_TEAMS.filter((t) => t.pickName)];
// 같은 구단의 다른 시즌이면 원래 구단 id (경기장과 감독은 구단 하나에 하나예요)
const baseTeam = (id) => teamInfo(id).club || id;
// 두 팀의 이름 { our, opp }. 이름이 같으면(원더독스 시즌 1 vs 시즌 2) 시즌까지 붙여요
function teamNames(teams) {
  const a = teamInfo(teams.our), b = teamInfo(teams.opp), same = a.name === b.name;
  return { our: (same && a.pickName) || a.name, opp: (same && b.pickName) || b.name };
}

// "11 김수지(C) 188" → { num: 11, name: '김수지', captain: 'C', injured: false, height: 188 }
//  키가 없으면 height: null
function parsePlayer(txt) {
  const m = txt.trim().match(/^(\d+)\s+([^(\d]+?)\s*(?:\((.+?)\))?\s*(\d{3})?$/);
  if (!m) throw new Error('선수 줄을 읽을 수 없어요: ' + txt);
  const tag = m[3] || '';
  return { num: Number(m[1]), name: m[2], captain: tag === 'C' || tag === 'VC' ? tag : null, injured: tag === '부상',
    height: m[4] ? Number(m[4]) : null };
}

// 기본 선발을 고를 때 쓰는 점수: 포지션마다 중요한 능력치를 더 크게 봐요 (12/27 사용자 결정: 능력치 좋은 순. 비율은 임시)
const starterScore = (p) => ({
  S: TOSS_RULES.avgLevel(p) * 3 + p.block,
  OH: ATK_SKILL.level(p) * 1.5 + p.skill + p.block * 0.5,
  OP: ATK_SKILL.level(p) * 2 + p.block,
  MB: ATK_SKILL.level(p) + p.block * 1.2,
  L: p.skill * 2 + p.step + p.reflex,
}[p.pos]);

// ---------- 선수 한 명 찾기 ----------
//  선수마다 고유 이름(id)이 있어요: '원래 팀:원래 등번호' (예: 'hk:4'). 리그에서 팀을 옮겨도 그대로예요
let leagueSquads = null; // 리그의 지금 명단 { 팀 id: [{ id, num, gone }] } (js/core/contracts.js 장부가 넣어요. null = 원래 명단)
const originalCache = {};
function originalPeople(team) {
  return (originalCache[team] ||= TEAM_POS_ORDER.flatMap((pos) => teamInfo(team)[pos].split(',').map((txt) => {
    const p = parsePlayer(txt);
    const { rate } = teamInfo(team); // 시나리오 팀은 능력치를 따로 정해요 (js/core/scenario-ratings.js)
    return { ...p, id: `${team}:${p.num}`, from: team, pos, ...(rate ? rate({ ...p, pos }) : {}) };
  })));
}
//  리그에 새로 온 외국인 선수는 'new:…' (js/core/newcomers.js), 신인과 고교·대학·실업 선수는 'am:…' (js/core/amateur.js 가 만들어요)
const personOf = (id) => (isNewcomer(id) ? newcomer(id) : isAmateur(id) ? amateur(id) : originalPeople(id.split(':')[0]).find((p) => p.id === id));
// 팀의 지금 선수들 [{ id, from, pos, num, name, height, captain, … }]
function teamPeople(team) {
  const list = leagueSquads && leagueSquads[team];
  if (!list) return originalPeople(team);
  return list.filter((c) => !c.gone).map((c) => {
    const p = personOf(c.id);
    return { ...p, num: c.num, captain: p.from === team ? p.captain : null, ...(c.num !== p.num ? { face: p.num } : {}) };
  });
}
// 등번호로 선수 찾기 (기록표용, 시즌 중에 떠난 선수도 찾아요). squads = 그 시즌의 명단 (null = 원래 명단)
const numberMaps = new WeakMap();
function playerByNumber(team, num, squads = leagueSquads) {
  const list = (squads && squads[team]) || originalPeople(team);
  let map = numberMaps.get(list);
  if (!map) {
    map = new Map(list.map((c) => { const p = personOf(c.id); return [c.num, { id: c.id, num: c.num, name: p.name, pos: p.pos, gone: !!c.gone }]; }));
    numberMaps.set(list, map);
  }
  return map.get(num);
}
// 선수 정보 → 능력치가 있는 선수
function makePlayer(m) {
  return benchPlayer(m.num, m.name, m.pos, 0, {
    id: m.id, // 고유 이름 (나이 찾기용, js/core/ages.js)
    ...(m.height ? bodyOf(m.pos, m.height) : {}),
    ...(m.ratings || ratingOf(m.from, m.name)), rated: true,
    ...(m.look ? { look: m.look } : {}), // 지어낸 선수의 겉모습
    ...(m.linked ? { linked: true } : {}), // 능력치를 연동한 시나리오 선수 (js/core/scenario-ratings.js)
    ...(m.captain ? { captain: m.captain } : {}),
    ...(m.injured ? { injured: true } : {}),
    ...(m.face != null ? { face: m.face } : {}), // 등번호가 바뀐 선수의 원래 번호 (겉모습 찾기용, js/view/look.js)
  });
}

// 팀 하나의 명단과 기본 선발 만들기
//  roster = 선수 전체 (포지션 순서: 세터 → 아웃사이드 히터 → 아포짓 → 미들 블로커 → 리베로)
//  lineup = 경기장 6자리(slot)에 들어갈 명단 순서 번호, libero = 리베로 명단 순서 번호
//  리그에서 선수가 팀을 옮겼으면 그 명단(leagueSquads)으로 만들어요
function buildTeam(id) {
  const roster = [];
  const byPos = {};
  const list = teamPeople(id);
  for (const pos of TEAM_POS_ORDER) {
    byPos[pos] = [];
    for (const m of list) {
      if (m.pos !== pos) continue;
      byPos[pos].push(roster.length);
      roster.push(makePlayer(m));
    }
  }
  // 기본 선발: 포지션마다 능력치 좋은 순 (부상 선수는 빼요. 다 부상이면 그래도 넣어요)
  //  능력치가 같으면 앞에 쓴 선수부터예요
  for (const pos of TEAM_POS_ORDER) byPos[pos].sort((a, b) => starterScore(roster[b]) - starterScore(roster[a]));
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
// 저장된 팀 고르기 불러오기. 없어진 팀(예전 연습 팀)이었으면 기본 팀으로 바꾸고,
//  그 팀 명단과 진행 중이던 경기는 버려요 (선수가 통째로 달라져서)
function loadTeams() {
  const teams = { ...DEFAULT_TEAMS, ...load('vb_teams_v1', {}) };
  let changed = false;
  for (const side of ['our', 'opp']) {
    if (isTeamId(teams[side])) continue;
    teams[side] = DEFAULT_TEAMS[side];
    save(ROSTER_KEY[side], null);
    changed = true;
  }
  if (changed) { save('vb_teams_v1', teams); save('vb_match_v1', null); }
  return teams;
}
function loadRoster(team, id) {
  const fresh = buildTeam(id);
  DEFAULT_LINEUP[team] = fresh.lineup;
  DEFAULT_LIBERO[team] = fresh.libero;
  const saved = load(ROSTER_KEY[team], null);
  if (!Array.isArray(saved) || !saved.length) return fresh.roster;
  fillRealHeights(saved, fresh.roster);
  saved.forEach(commToTeamwork);
  toNewScale(saved, fresh.roster);
  fillRatings(saved, fresh.roster);
  fillPower(saved);
  fillTosses(saved);
  fillAttack(saved);
  toServeLevels(saved); // 서브 레벨이 기술·정확도로 나뉘기 전의 저장 (js/core/players.js)
  // 예전 저장에는 고유 이름(id)이 없어요
  for (const p of saved) if (!p.id) p.id = (fresh.roster.find((q) => q.num === p.num && q.name === p.name) || {}).id;
  // 부상 표시는 명단을 따라가요 (12/27 사용자 요청으로 부상 표시를 모두 뗐어요. 예전 저장에 남은 표시도 지워요)
  saved.forEach((p) => { if (!fresh.roster.some((q) => q.num === p.num && q.name === p.name && q.injured)) delete p.injured; });
  return saved;
}
// 예전 저장에는 팀워크 대신 커뮤니케이션(comm)이 있어요. 그 숫자를 팀워크로 이어받아요 (12/27)
function commToTeamwork(p) {
  if (p.teamwork == null) p.teamwork = p.comm != null ? p.comm : p.scale ? 7 : 5;
  delete p.comm;
}
// 실제 키를 넣기 전에 저장된 명단은 키가 포지션별 임시값이에요.
//  같은 번호·이름 선수의 키·윙스팬이 아직 임시값 그대로면 실제 키로 바꿔요 (직접 고친 값은 그대로 둬요)
function fillRealHeights(saved, fresh) {
  for (const p of saved) {
    const b = POS_BASE[p.pos];
    const f = fresh.find((q) => q.num === p.num && q.name === p.name);
    if (!b || !f || p.height !== b.height || p.wingspan !== b.wingspan) continue;
    p.height = f.height;
    p.wingspan = f.wingspan;
  }
}
// 능력치가 1~10(서브 0~100)이던 때의 저장을 1~20 으로 (12/28). scale = 이미 바꾼 선수
//  안 고친 능력치는 새 표의 값으로, 직접 고친 능력치는 같은 실력이 되게 바꿔요.
//  고쳤는지는 새 표의 값과 비교해요: 예전 표와 새 표의 반올림 때문에 생기는 차이(SCALE_GAP)까지는 안 고친 것으로 봐요
const SCALE_GAP = 1.31;
function toNewScale(saved, fresh = []) {
  for (const p of saved) {
    if (p.scale) continue;
    p.scale = ABILITY.MAX;
    const f = p.rated && fresh.find((q) => q.num === p.num && q.name === p.name && q.pos === p.pos);
    for (const k of ABILITY_KEYS) {
      if (typeof p[k] !== 'number') continue;
      const v = fromOldScale(k, p[k]);
      p[k] = f && Math.abs(v - f[k]) <= SCALE_GAP ? f[k] : toAbility(v);
    }
  }
}
// 실제 기록으로 정한 능력치(ratings.js)를 넣기 전에 저장된 명단은 능력치가 포지션별 임시값이에요.
//  임시값 그대로인 것만 새 능력치로 바꿔요 (직접 고친 값은 그대로). rated = 이미 바꾼 선수
function fillRatings(saved, fresh) {
  for (const p of saved) {
    const f = fresh.find((q) => q.num === p.num && q.name === p.name && q.pos === p.pos);
    if (p.rated && !(f && f.linked && !p.linked)) continue; // 시나리오 선수는 나중에(12/28) 연동해서 한 번 더 봐요
    p.rated = true;
    if (!f) continue;
    if (f.linked) p.linked = true;
    const old = benchPlayer(p.num, p.name, p.pos);
    for (const k of RATING_KEYS) if (p[k] === old[k]) p[k] = f[k];
  }
}

// 두 색이 얼마나 다른지 (RGB 거리, 0 = 똑같음)
function colorGap(a, b) {
  const n = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
const KIT_CLOSE = 110; // 이보다 가까우면 "비슷한 색"으로 봐요
const AWAY_COLOR = '#f2f2f2';
const LIBERO_SPARE = ['#f2b705', '#1fa39a', '#8e44ad', '#7cc242', '#e5267b', '#e8e8e8'];
// 경기에서 두 팀이 입을 옷 색 { our: { main, text, libero }, opp: { main, text, libero } }
//  우리 팀은 늘 home. 상대 home 이 우리 색과 비슷하면 상대는 흰 원정 옷을 입어요 (text = 번호 글자 색).
//  리베로 색이 다른 옷 색과 겹치면 남는 색 중에서 골라요.
function teamKits(teams) {
  const a = teamInfo(teams.our).color, b = teamInfo(teams.opp).color;
  const away = colorGap(b.home, a.home) < KIT_CLOSE;
  const oppMain = away ? AWAY_COLOR : b.home;
  const clash = (c, list) => list.some((d) => colorGap(c, d) < KIT_CLOSE);
  const pickLibero = (own, avoid) => (!clash(own, avoid) ? own : LIBERO_SPARE.find((c) => !clash(c, avoid)) || own);
  const ourLib = pickLibero(a.libero, [a.home, oppMain]);
  const oppLib = pickLibero(b.libero, [a.home, ourLib, oppMain]);
  const our = { main: a.home, text: '#fff', libero: ourLib };
  return { our, opp: { main: oppMain, text: away ? b.home : '#fff', libero: oppLib } };
}

// 화면·기록에 쓰는 팀 이름 바꾸기 (js/core/rally.js 의 TEAM_NAME)
function applyTeamNames(teams) {
  Object.assign(TEAM_NAME, teamNames(teams));
}

if (typeof module !== 'undefined') module.exports = { TEAM_DATA, EXTRA_TEAMS, teamKits, colorGap, buildTeam, teamInfo, parsePlayer };
