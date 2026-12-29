// =====================================================================
//  새 외국인 · 아시아쿼터 선수 파일 (지어낸 선수들이에요. 실제 선수가 아니에요)
//  - 리그가 2027-28 시즌으로 넘어가면 실제 명단이 없어서, 새로 오는 외국인 선수는 여기서 만들어요.
//  - 선수 고유 이름(id) 하나만 있으면 이름·키·능력치·겉모습이 늘 똑같이 나와요. 그래서 저장은 id 만 해요.
//      id = 'new:F26-3-k7'  → new: 지어낸 선수 / F 외국인, A 아시아쿼터 (뒤에 b 가 붙으면 시즌 중 대체 선수, s 면 스타, l 이면 레전드) / 26 = 2026년에 나타남 / 3 = 이 리그에서 몇 번째로 만든 선수 (이름 순서) / k7 = 리그마다 다른 글자
//  - 능력치는 지금 뛰는 실제 외국인·아시아쿼터 선수 14명과 비슷한 수준으로 맞춘 임시값이에요 (NEWCOMER 숫자).
// =====================================================================

const NEWCOMER = {
  // 나라: [뽑힐 비율, 평균 키에 더하기(cm), 피부색 후보, 머리색 후보, 이름들]
  F: {
    브라질: [5, 0, ['tan', 'brown', ''], 'KDB', ['타이나라', '줄리에타', '베아트리즈', '라리사', '카밀라', '레티시아', '브루나', '이자도라', '마리엘라', '제나이나']],
    미국: [4, 1, ['', 'brown', 'deep', ''], 'DLYK', ['매디슨', '브리아나', '헤일리', '테일러', '모건', '켄달', '시드니', '페이튼', '자스민', '애슐린']],
    쿠바: [3, 2, ['brown', 'deep'], 'K', ['야넬리스', '리스베트', '다야나', '마일린', '오달리스', '율리아나']],
    세르비아: [3, 2, [''], 'LYDG', ['밀리차', '요바나', '산야', '드라가나', '네벤카', '스베틀라나']],
    튀르키예: [2, 0, ['', 'tan'], 'DBK', ['엘리프', '제이넵', '데리야', '멜리스', '세빌']],
    이탈리아: [2, 0, [''], 'DBL', ['키아라', '마르티나', '베네데타', '라우라', '줄리아']],
    우크라이나: [3, 2, [''], 'YLPG', ['올레나', '다리나', '이리나', '크세니아', '나스티야']],
    카메룬: [2, 1, ['deep'], 'K', ['에스텔', '크리스틴', '아이샤투', '마리솔', '베르나데트']],
    도미니카공화국: [2, 1, ['brown', 'deep'], 'K', ['예이미', '로살바', '가이라', '브렌다', '욘카이라']],
    네덜란드: [2, 3, [''], 'YLP', ['로스', '플뢰르', '산네', '리케', '아네커']],
    폴란드: [2, 2, [''], 'YLG', ['카롤리나', '아그니에슈카', '모니카', '조피아', '마그다']],
  },
  A: {
    일본: [6, -5, [''], 'KDBA', ['하루나', '미유키', '아야노', '유이카', '치히로', '나나미', '린카', '사쿠라코', '마이카', '호노카', '코토네', '미사토']],
    태국: [5, -2, ['tan', ''], 'KD', ['핌차녹', '수파와디', '나리사라', '완위사', '카니타', '짜루완', '싸이룽', '파차라']],
    인도네시아: [3, -2, ['tan', 'brown'], 'KD', ['데위', '아율라', '리나와티', '시티', '푸트리', '율리아']],
    필리핀: [3, -1, ['tan', ''], 'KDB', ['마리벨', '크리스타', '제마린', '안젤리카', '로웨나', '다이애나']],
    베트남: [2, -3, ['', 'tan'], 'K', ['투이린', '응옥안', '프엉짱', '민투', '탄하']],
    중국: [4, 4, [''], 'KD', ['리쉐', '장이판', '왕즈한', '저우팅', '쑨멍', '천위통']],
    대만: [2, 0, [''], 'KD', ['천이쥔', '린즈얼', '황신위', '우페이산']],
    카자흐스탄: [2, 3, [''], 'DLG', ['아이게림', '카밀라벡', '다나라', '사비나', '율두즈']],
    호주: [1, 3, ['', 'tan'], 'LYB', ['매들린', '시에나', '조지아', '클로이']],
  },
  POS: { F: { OP: 62, OH: 33, MB: 5 }, A: { OH: 42, MB: 25, OP: 18, S: 9, L: 6 } }, // 포지션 비율
  // 평균 능력치: 서브 정확도, 서브 파워, 리시브 기술, 스텝, 반사신경, 민첩성, 궤적 예측, 토스, 공격, 블로킹 (js/core/ratings.js RATING_KEYS 순서)
  RATE: {
    F: { OP: [6, 10.5, 4.9, 5.7, 6.02, 5.22, 5.06, 4.9, 10.66, 6.82], OH: [6.75, 9.5, 7.14, 7.3, 5.7, 6.82, 7.14, 4.9, 10.66, 6.18], MB: [6.5, 9, 3.3, 4.9, 5.7, 4.9, 3.3, 3.3, 10.18, 11.3] },
    A: { OP: [6.5, 9, 4.9, 5.54, 6.18, 5.22, 5.22, 4.9, 9.7, 6.5], OH: [8.25, 9.75, 8.74, 8.9, 5.38, 8.1, 8.58, 4.9, 9.54, 5.38], MB: [6.5, 8.5, 3.3, 4.9, 5.54, 4.9, 3.3, 3.3, 8.58, 10.34],
      S: [9, 7, 4.9, 7.46, 7.46, 7.14, 6.66, 11.3, 3.3, 3.94], L: [2, -0.5, 11.94, 12.26, 10.34, 11.94, 12.1, 6.5, 1, 1] },
  },
  KEY: { OP: [8], OH: [2, 8], MB: [8, 9], S: [7], L: [2] }, // 실력(q)에 따라 크게 달라지는 능력치 (위 순서의 번호)
  SPREAD: 0.9,  // 선수마다 실력이 얼마나 다른지
  BACKUP: -0.8, // 시즌 중에 구하는 대체 선수는 이만큼 약해요
  // 스타 · 레전드 (12/29 사용자 요청: 평균적인 선수만 나오지 말고 낮은 확률로). 숫자는 모두 임시값이에요
  //  key: 포지션에서 가장 중요한 능력치(KEY)의 [최저, 최고], up: 나머지 능력치에 더하기, serve: 서브에 더하기, max: 나머지 능력치의 최고
  STAR: {
    s: { name: '스타', icon: '⭐', key: { F: [15, 17], A: [14, 16] }, up: 1.5, serve: 2, max: 15 },   // 세계 정상급
    l: { name: '레전드', icon: '👑', key: { F: [18, 20], A: [17, 19] }, up: 3, serve: 4, max: 17 }, // 역대 최고
  },
  HEIGHT: { F: { OP: 191, OH: 187, MB: 192 }, A: { OP: 185, OH: 180, MB: 189, S: 178, L: 169 } },
};

// 글자로 정해지는 랜덤 (같은 글자면 늘 같은 순서로 나와요)
function textRandom(text) {
  let s = 2166136261;
  for (const ch of text) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const isNewcomer = (id) => id.startsWith('new:');
// 스타·레전드면 NEWCOMER.STAR 의 값, 아니면 null
const starOf = (id) => (id && isNewcomer(id) && NEWCOMER.STAR[id[5]]) || null;
// id → 선수 정보 (teams.js personOf 와 같은 모양 + ratings 능력치, look 겉모습, nat 나라)
const newcomerCache = {};
function newcomer(id) { return (newcomerCache[id] ||= makeNewcomer(id)); }
function makeNewcomer(id) {
  const [head, no, seed] = id.slice(4).split('-');
  const kind = head[0], backup = head[1] === 'b', N = NEWCOMER;
  const rand = textRandom(id);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const weigh = (o, w) => { const e = Object.entries(o); let r = rand() * e.reduce((s, [, v]) => s + w(v), 0); return e.find(([, v]) => (r -= w(v)) < 0) || e[0]; };
  const bell = () => rand() + rand() + rand() - 1.5; // 0 근처가 많은 랜덤 (-1.5 ~ 1.5, 표준편차 0.5)
  // 이름은 리그마다 섞은 목록에서 차례대로 (지금 리그에 있는 이름은 js/core/foreign.js newImports 가 건너뛰어요)
  const names = newcomerNames(kind, seed), { name, nat } = names[Number(no) % names.length];
  const [, tall, skins, hairs] = N[kind][nat];
  const [pos] = weigh(N.POS[kind], (v) => v);
  const q = bell() * 2 * N.SPREAD + (backup ? N.BACKUP : 0);
  const ratings = {}, star = starOf(id);
  RATING_KEYS.forEach((k, i) => {
    const serve = i < 2, big = N.KEY[pos].includes(i);
    if (star && big) { const [lo, hi] = star.key[kind]; ratings[k] = lo + Math.floor(rand() * (hi - lo + 1)); return; }
    const v = N.RATE[kind][pos][i] + (star ? (serve ? star.serve : star.up) : 0) + (serve ? bell() * 3.5 + q * 0.5 : bell() * 1.44 + q * (big ? 1.36 : 0.4));
    ratings[k] = toAbility(Math.min(star ? star.max : serve ? 15.5 : big ? 14 : 12, v)); // 보통 선수는 여기까지
  });
  const hair = kind === 'F' && skins.includes('deep') && rand() < 0.4 ? 'puff' : pick(['low_pony', 'low_pony-sweep', 'low_pony-curtain', 'pony_st', 'pony_st-sweep', 'pony_wavy', 'bun_lo', 'bun_hi', 'bob_side', 'halfup-see']);
  const look = [hair, hair === 'puff' ? 'K' : pick([...hairs]), pick(['round', 'almond', 'cat', 'calm', 'droop']), pick(['arch', 'curve', 'straight_thin', 'curve_thin', 'bold']), pick(skins)].join(' ').trim();
  return { num: 1 + Math.floor(rand() * 25), name, captain: null, injured: false, id, from: 'new', pos, nat, look, ratings,
    height: Math.round(N.HEIGHT[kind][pos] + tall / 2 + bell() * 9) };
}
// 이름 목록 섞기: 나라 비율을 살려서, 리그 글자(seed)마다 다른 순서로
const nameCache = {};
function newcomerNames(kind, seed) {
  return (nameCache[kind + seed] ||= (() => {
    const rand = textRandom('names' + kind + seed), list = [];
    for (const [nat, [w, , , , names]] of Object.entries(NEWCOMER[kind])) {
      for (const name of names) list.push({ name, nat, key: rand() ** (names.length / w) }); // 비율이 큰 나라가 앞에 더 많이 와요
    }
    return list.sort((a, b) => b.key - a.key);
  })());
}
