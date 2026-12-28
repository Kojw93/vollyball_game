// =====================================================================
//  고교 · 대학 · 실업 선수 파일 (선수 한 명 만들기만 해요. 성적은 js/core/amaleague.js, 드래프트는 js/core/draft.js)
//  - 팀 이름은 실제 팀이에요 (2026-12-28 확인: 2026 신인 드래프트·전국대회 기사, U-리그, 실업배구연맹, 나무위키 여자 배구부 목록).
//    남성여고는 2026년 1월부터 배구부를 운영하지 않아서 뺐어요 (부산일보 2026-01-07).
//  - 고교·대학 선수는 모두 지어낸 선수예요. 실제 고등학생은 미성년자라서 이름을 넣지 않았어요. 실제 선수와 이름이 같아지면 건너뛰어요.
//  - 실업 4팀은 실제 선수로 시작해요 (명단·능력치는 js/core/corps.js). 해가 바뀌면서 새로 들어오는 선수는 지어낸 선수예요.
//  - 고유 이름(id) 하나만 있으면 이름·키·능력치·겉모습이 늘 똑같이 나와요. 그래서 저장은 id 만 해요.
//      id = 'am:hanbom.27OH.312.k7' → am: 아마추어 / hanbom 처음 나온 팀 / 27 = 2027년에 그 팀에 들어옴 / OH 포지션 / 312 = 이 리그에서 몇 번째 사람 (이름 순서) / k7 = 리그마다 다른 글자
//      실제 실업 선수는 'am:csuwon.25OH.2.real' → 2 = js/core/corps.js 에서 그 팀의 몇 번째 선수인지 (0부터), real = 실제 선수
//  - 능력치는 요즘 신인 선수들(2024~2026년 드래프트)의 능력치와 비슷하게 맞춘 임시값이에요. 실업 선수는 실제 실업팀 선수들의 기록에 맞췄어요 (CLUB).
// =====================================================================

const AMATEUR = {
  LEVELS: { H: '고교', U: '대학', C: '실업' },
  CLUBS: [
    ['jungang', '중앙여고', 'H'], ['ilsin', '일신여상', 'H'], ['sehwa', '세화여고', 'H'], ['bugae', '부개여고', 'H'], ['hanbom', '한봄고', 'H'], ['gangneung', '강릉여고', 'H'],
    ['jecheon', '제천여고', 'H'], ['cheongsu', '천안청수고', 'H'], ['yongsan', '대전용산고', 'H'], ['geunyoung', '전주근영여고', 'H'], ['gwangju', '광주체고', 'H'], ['mokpo', '목포여상', 'H'],
    ['daegu', '대구여고', 'H'], ['pohang', '포항여고', 'H'], ['gyeongnam', '경남여고', 'H'], ['sunmyung', '선명여고', 'H'],
    ['ugwangju', '광주여대', 'U'], ['ukyungil', '경일대', 'U'], ['udankook', '단국대', 'U'], ['umokpo', '목포과학대', 'U'], ['uwoosuk', '우석대', 'U'], ['uhonam', '호남대', 'U'],
    ['cdaegu', '대구시청', 'C'], ['csuwon', '수원특례시청', 'C'], ['cyangsan', '양산시청', 'C'], ['cpohang', '포항시체육회', 'C'],
    ['overseas', '재외동포', 'K'], // 팀이 아니라 해외에서 온 한국계 선수 (드래프트에만 나와요, js/core/draft.js)
  ].map(([id, name, lv]) => ({ id, name, lv })),
  // 실력(q)의 [가운데, 퍼진 정도]. 0 = 지금 프로 국내 선수의 평균 (js/core/contracts.js skillZ 와 같은 자)
  LEVEL: { H: [-1.75, 0.95], U: [-2, 0.6], K: [-1, 0.8] },
  // 실업팀에 새로 들어오는 선수의 포지션별 평균 능력치 (RATE 와 같은 순서). 단양 퓨처스 대회(2025·2026)에 실제로 나온 실업 선수 49명의 기록으로 정했어요 (KOVO 공식 기록, 2026-12-28 받음)
  //  - 프로 선수와 같은 식(tools/make-ratings.js)으로 계산하고, 같은 대회에 나온 프로 선수들의 능력치와 견줘서 높낮이를 맞췄어요. 2026년과 많이 뛴 선수를 크게 봐요
  //  - 실제로 프로와 붙은 성적: 수원 6승 3패, 대구 3승 3패, 포항 2승 4패 (2026년에는 도로공사·흥국생명을 이기고 2승 1패), 양산 7패
  CLUB: {
    csuwon: { S: [8.5, 7, 5, 5.4, 6.2, 5.8, 5.6, 7.4, 3, 1], OH: [8.4, 6.1, 8.3, 6.8, 4.6, 6.6, 7.3, 5, 4.5, 2.7], OP: [9.5, 9.9, 5, 3.1, 4.9, 3, 3.5, 5, 6.2, 3.7], MB: [5.5, 7.4, 3, 4, 4.7, 3.5, 2.7, 3, 3.8, 6.4], L: [1.2, 1, 10.5, 9.9, 6.4, 8.8, 10.1, 7, 1, 1] },
    cdaegu: { S: [8.1, 7.2, 5, 4.4, 6, 5.2, 5, 7.6, 3, 2.6], OH: [7.8, 3.2, 6.5, 7.3, 5.6, 7.3, 6.8, 5, 4.2, 2], OP: [10.2, 9.6, 5, 4.4, 6, 4.2, 4.3, 5, 7, 5.5], MB: [6.1, 5.3, 3, 6.1, 4.4, 4.4, 4, 3, 4.8, 7], L: [1.3, 1, 8.2, 9.3, 7.6, 9, 8.8, 7, 1, 1] },
    cpohang: { S: [8.9, 3, 5, 5, 3.9, 4.5, 5.4, 7.2, 3, 1], OH: [7.8, 4.4, 6.3, 6.1, 4.7, 6.3, 6.1, 5, 3.9, 1.7], OP: [8.2, 6.6, 5, 3.9, 6.1, 4, 4, 5, 6.9, 3.1], MB: [3.9, 6.1, 3, 3, 5, 3.2, 2.1, 3, 5.3, 6.6], L: [1.3, 1, 9.9, 10.2, 8.6, 10, 10, 7, 1, 1] },
    cyangsan: { S: [9.1, 5, 5, 4.7, 5.8, 5.3, 5.2, 6.9, 3, 1], OH: [7.5, 3.7, 5.1, 5.6, 3.4, 5.4, 5.3, 5, 1.8, 1.6], OP: [4.4, 5.9, 5, 3.3, 4.8, 3, 3.6, 5, 6.4, 3.2], MB: [4.4, 5.5, 3, 3.6, 5.2, 3.6, 2.5, 3, 2.6, 5.3], L: [1.4, 1, 9.7, 9.7, 5.5, 8.2, 9.7, 7, 1, 1] },
  },
  CLUB_SPREAD: 0.5, // 같은 팀 같은 포지션 선수끼리 실력(q)이 다른 정도
  MOST: { H: 1.8, U: -0.9, K: 1.5 }, // 아무리 잘해도 여기까지. 대학은 드래프트에서 안 뽑혔던 선수들이라 더 낮아요
  MOST_2024: -1.35, // 2024년에 고등학교에 들어온(2026년 고3) 지어낸 선수의 한도: 실제로 뽑힌 2026년 신인들이 위쪽에 있게 (js/core/offseason26.js, 임시)
  // 능력치마다 [프로 국내 선수 평균, q 가 1 오를 때 오르는 만큼]. 서브 정확도, 서브 파워, 리시브 기술, 스텝, 반사신경, 민첩성, 궤적 예측, 토스, 공격, 블로킹 (js/core/ratings.js RATING_KEYS 순서)
  RATE: {
    S: [[7.5, 0.75], [4.75, 1], [4.9, 0], [5.54, 0.64], [5.54, 0.64], [5.38, 0.64], [5.86, 0.48], [8.26, 2.24], [3.3, 0], [2.5, 0.8]],
    OH: [[7.75, 0.75], [7.25, 0.75], [7.14, 0.8], [7.14, 0.64], [5.86, 0.48], [7.3, 0.48], [7.3, 0.64], [4.9, 0], [5.7, 1.92], [3.46, 0.8]],
    OP: [[7.5, 0.75], [8.5, 0.75], [4.9, 0], [3.94, 0.48], [5.86, 0.48], [4.26, 0.48], [4.26, 0.48], [4.9, 0], [5.54, 1.44], [4.42, 0.96]],
    MB: [[4.75, 0.75], [7, 0.75], [3.3, 0], [4.1, 0.48], [5.54, 0.48], [4.26, 0.48], [2.82, 0.32], [3.3, 0], [5.86, 1.6], [8.42, 1.6]],
    L: [[1.5, 0.5], [-1, 0.5], [10.18, 1.28], [10.82, 1.12], [8.9, 1.12], [10.66, 0.96], [10.66, 0.96], [6.5, 0], [1, 0], [1, 0]],
  },
  HEIGHT: { S: 174, OH: 177, OP: 179, MB: 183, L: 166 },
  ABROAD: ['미국', '미국', '미국', '일본', '일본', '캐나다', '호주'], // 재외동포 선수가 사는 나라 (많이 나올수록 여러 번 적어요)
  SURNAMES: { 김: 21, 이: 15, 박: 9, 최: 5, 정: 5, 강: 3, 조: 3, 윤: 3, 장: 3, 임: 3, 한: 2, 오: 2, 서: 2, 신: 2, 권: 2, 황: 2, 안: 2, 송: 2, 유: 2, 홍: 2, 전: 2, 고: 1, 문: 1, 손: 1, 양: 1, 배: 1, 백: 1, 허: 1, 남: 1, 심: 1 },
  NAMES: `가은 가인 가현 강희 경은 고은 규리 규빈 나경 나린 나연 나윤 나은 나현 다경 다연 다영 다은 다인 다현 도연 도영 도희 루아 리안 민경 민서 민선 민아 민영 민유 민정 민주 민지 민채 민희
    보경 보람 보미 보민 봄이 빛나 새봄 서경 서린 서빈 서아 서연 서영 서우 서윤 서은 서인 서정 서진 서하 서현 서희 선아 선영 선우 설아 세라 세린 세아 세연 세영 세윤 세은 세인 세진 세현 소라 소민 소연 소영 소유 소윤 소은 소이 소정 소진 소현 솔비 솔아 솔이
    수경 수민 수빈 수아 수연 수영 수완 수인 수정 수지 수진 수현 승아 승연 승주 승희 시아 시연 시영 시우 시원 시윤 시은 시현 아람 아린 아영 아윤 아인 아현 안나 여원 여진 연수 연아 연우 연재 연주 연지 영은 영주 영채 예나 예담 예령 예린 예빈 예서 예슬 예원 예은 예주 예지 예진 예현
    우주 원영 유경 유나 유라 유리 유림 유민 유빈 유정 유주 유지 유진 유하 윤경 윤서 윤수 윤슬 윤아 윤재 윤주 윤지 윤채 윤하 윤희 은별 은비 은서 은성 은솔 은수 은영 은재 은주 은지 은채 은혜 은희 이나 이든 이레 이솔 이안 이현 인서 인영
    재연 재원 재은 재이 정민 정아 정연 정원 정은 정인 정현 제이 주연 주영 주원 주은 주하 주현 주희 지나 지민 지빈 지선 지수 지아 지안 지연 지영 지예 지우 지원 지유 지율 지은 지인 지현 지혜 지호 지효 진서 진솔 진아 진영 진주 진희
    채령 채린 채민 채빈 채아 채언 채연 채영 채우 채원 채유 채윤 채은 채이 채현 초롱 초아 초원 태연 태희 하늘 하람 하령 하린 하빈 하연 하영 하온 하윤 하은 하정 하진 한나 한별 한솔 해나 해린 해솔 해원 해인 현서 현아 현정 현주 현지 혜린 혜민 혜빈 혜선 혜수 혜연 혜원 혜인 혜주 혜지 혜진 효린 효민 효빈 효원 효정 효주 효진 희수 희연 희원 희정 희주`.split(/\s+/),
};
const clubInfo = (id) => AMATEUR.CLUBS.find((c) => c.id === id);
const isAmateur = (id) => id.startsWith('am:');
const amateurId = (club, year, pos, no, seed) => `am:${club}.${year % 100}${pos}.${no}.${seed}`;
// id → { club 처음 나온 팀, year 들어온 해, pos, no, seed }
function amateurOf(id) {
  const [club, y, no, seed] = id.slice(3).split('.');
  return { club: clubInfo(club), year: 2000 + parseInt(y, 10), pos: y.replace(/\d+/, ''), no: Number(no), seed };
}
// 실제 실업 선수들의 id 목록 (js/core/corps.js)
const realIds = (club) => CORPS[club].map(([, pos, , , y], i) => amateurId(club, y, pos, i, 'real'));
function realPlayer(id) {
  const { club, pos, no } = amateurOf(id), [name, , num, height, , r] = CORPS[club.id][no];
  return { num, name, captain: null, injured: false, id, from: 'am', pos, height, ratings: Object.fromEntries(RATING_KEYS.map((k, i) => [k, r[i]])) };
}
// 종 모양 랜덤 (평균 0, 표준편차 1)
const gauss = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

// 이름: 몇 번째 사람(no)인지로 정해져요. 이름 목록을 리그마다 다른 순서로 돌고, 한 바퀴 돌 때마다 성을 바꿔서 같은 이름이 안 나와요
const amaNames = {};
function amateurName(no, seed) {
  const { names, families } = (amaNames[seed] ||= (() => {
    const rand = textRandom('am-names' + seed), real = new Set([...TEAM_DATA.flatMap((t) => originalPeople(t.id)).map((p) => p.name), ...Object.values(CORPS).flat().map(([name]) => name)]), families = {};
    const names = AMATEUR.NAMES.map((n) => [n, rand()]).sort((a, b) => a[1] - b[1]).map(([n]) => n);
    for (const n of names) {
      families[n] = Object.entries(AMATEUR.SURNAMES).map(([f, w]) => [f, rand() ** (1 / w)]).sort((a, b) => b[1] - a[1]).map(([f]) => f).filter((f) => !real.has(f + n));
    }
    return { names, families };
  })());
  const n = names[no % names.length], f = families[n];
  return f[Math.floor(no / names.length) % f.length] + n;
}
// id → 선수 정보 (teams.js personOf 와 같은 모양 + ratings 능력치, look 겉모습)
const amateurCache = {};
function amateur(id) { return (amateurCache[id] ||= id.endsWith('.real') ? realPlayer(id) : makeAmateur(id)); }
function makeAmateur(id) {
  const { club, year, pos, no, seed } = amateurOf(id), A = AMATEUR, rand = textRandom(id);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const base = A.CLUB[club.id], [mid, sd] = base ? [0, A.CLUB_SPREAD] : A.LEVEL[club.lv];
  const cut = 'HK'.includes(club.lv) ? 0 : rand() * 0.4;
  const most = club.lv === 'H' && year === 2024 ? A.MOST_2024 : A.MOST[club.lv];
  const q = Math.min(base ? 2 * sd : most - cut, mid + sd * gauss(rand));
  const ratings = {};
  RATING_KEYS.forEach((k, i) => {
    const [mean, up] = A.RATE[pos][i], m = base ? base[pos][i] : mean, serve = i < 2;
    const v = m + up * q + gauss(rand) * (serve ? 1.25 : up ? 0.72 : 0.32);
    ratings[k] = toAbility(Math.min(13, v));
  });
  const look = [pick(['low_pony', 'low_pony-see', 'low_pony-blunt', 'low_pony-curtain', 'low_pony-sweep', 'pony_st', 'pony_st-see', 'pony_st-blunt', 'bun_lo', 'bun_lo-see', 'bun_hi-see', 'bob_bang', 'bob_side', 'halfup-see']),
    pick([...'KKKKDDB']), pick(['round', 'almond', 'calm', 'droop', 'cat']), pick(['straight_thin', 'curve_thin', 'straight', 'curve'])].join(' ');
  return { num: 1 + Math.floor(rand() * 20), name: amateurName(no, seed), captain: null, injured: false, id, from: 'am', pos, look, ratings, ...(club.lv === 'K' ? { nat: pick(A.ABROAD) } : {}),
    height: Math.round(A.HEIGHT[pos] + gauss(rand) * 3.5) };
}
// 경기 계산기(js/sim-worker.js)와 순위표가 팀 이름을 찾을 수 있게 넣어 둬요 (팀 고르기에는 안 나와요)
EXTRA_TEAMS.push(...AMATEUR.CLUBS.map((c) => ({ id: c.id, name: c.name, coach: '', color: { home: '#3b6fb5', libero: '#f2b705' } })));
