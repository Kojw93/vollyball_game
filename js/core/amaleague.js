// =====================================================================
//  고교 · 대학 · 실업 리그 파일 (명단과 성적을 숫자로만 계산해요. 화면은 js/view/draft.js)
//  - 경기를 랠리로 돌리지 않고, 팀 전력으로 세트마다 누가 이길지 정해서 순위표와 선수 기록을 한 번에 만들어요.
//    같은 리그, 같은 해면 늘 같은 결과가 나와서 성적은 저장하지 않아요.
//  - 저장하는 것 (장부 book.ama): { year, clubs: { 대학·실업 팀: [{ id, y: 들어온 해 }] }, drafted: { 이번 해에 뽑힌 선수: { team, round, no } },
//      wait: 프로를 떠난 선수들, champs: [{ year, H, U, C 1위 팀, mvp: { H, U, C } }] }. 고교 명단은 해마다 정해진 대로 만들어져서 저장하지 않아요.
//  - 해가 바뀌면: 드래프트에서 안 뽑힌 고3은 대학·실업으로 가고(일부는 그만둬요), 대학 4학년은 졸업하고, 프로를 떠난 선수는 실업팀에 들어가요.
//  - 실제 고교 배구는 여러 대회(토너먼트)지만, 게임에서는 한눈에 보기 쉽게 리그로 해요. 경기 수와 기록 숫자는 임시값이에요.
// =====================================================================

const AMA_RULES = {
  ROUNDS: { H: 1, U: 2, C: 4 },   // 모든 팀과 몇 번씩 만나는지 (고교 15경기, 대학 10경기, 실업 12경기)
  SIZE: { U: 13, C: 12 },         // 대학·실업 팀 선수 수
  EDGE: 1.1,                      // 전력 차이가 세트 승률에 주는 힘
  GRADE: 0.35,                    // 고교는 한 학년 어릴 때마다 실력이 이만큼 덜 나와요
  LINEUP: { S: 1, OH: 2, OP: 1, MB: 2, L: 1 },
};
const amaClubs = (lv) => AMATEUR.CLUBS.filter((c) => c.lv === lv);

// ---------- 명단 ----------
// 그해에 고등학교에 들어온 선수들 { 학교: [id] } (학교마다 2~5명)
const cohortCache = {};
function highCohort(year, seed) {
  return (cohortCache[year + seed] ||= (() => {
    const rand = textRandom(`cohort${year}${seed}`), out = {};
    let no = 200 + (year - FIRST_AMA_YEAR + 2) * 80;
    for (const c of amaClubs('H')) out[c.id] = Array.from({ length: 2 + Math.floor(rand() * 3 + rand() * 0.8) }, () => `am:${c.id}.${year % 100}.${no++}.${seed}`);
    return out;
  })());
}
// 장부에 아마추어 명단이 없으면 만들기 (새 리그, 또는 드래프트가 생기기 전에 저장한 리그)
function ensureAma() {
  if (book.ama) return book.ama;
  book.seed ||= Math.random().toString(36).slice(2, 6);
  const rand = textRandom('ama' + book.seed), clubs = {};
  let no = 0;
  for (const c of [...amaClubs('U'), ...amaClubs('C')]) {
    const span = c.lv === 'U' ? 4 : 7;
    clubs[c.id] = Array.from({ length: AMA_RULES.SIZE[c.lv] }, (_, i) => { const y = book.year - (c.lv === 'U' ? i % span : Math.floor(rand() * span)); return { id: `am:${c.id}.${y % 100}.${no++}.${book.seed}`, y }; });
  }
  book.ama = { year: book.year, clubs, drafted: {}, wait: [], champs: [] };
  return book.ama;
}
// 팀 명단 [{ id, y 들어온 해, grade 학년 또는 연차 }]
function amaSquad(clubId) {
  const a = ensureAma(), c = clubInfo(clubId);
  const list = c.lv === 'H' ? [0, 1, 2].flatMap((k) => highCohort(a.year - k, book.seed)[clubId].map((id) => ({ id, y: a.year - k }))) : a.clubs[clubId];
  return list.map((x) => ({ ...x, grade: a.year - x.y + 1 }));
}
const gradeText = (lv, grade) => (lv === 'C' ? `${grade}년차` : `${grade}학년`);

// ---------- 한 해 성적 ----------
//  돌려주는 값 { table: [{ id, w, l, pts, sw, sl, rank }], players: [{ id, club, grade, sets, kill, atk, blk, ace, set, dig, rec, recOk }] }
const amaCache = {};
function amaSeason(lv) {
  const key = `${lv}${ensureAma().year}${book.seed}`;
  return (amaCache[key] ||= makeAmaSeason(lv, textRandom('season' + key)));
}
function makeAmaSeason(lv, rand) {
  const teams = amaClubs(lv).map((c) => {
    const men = amaSquad(c.id).map((x) => ({ ...x, pos: personOf(x.id).pos, z: skillZ(x.id) + (lv === 'H' ? (x.grade - 3) * AMA_RULES.GRADE : 0) })).sort((a, b) => b.z - a.z);
    // 선발: 포지션마다 잘하는 순서. 그 포지션이 모자라면 남은 선수가 대신 서요
    const line = [];
    for (const [pos, n] of Object.entries(AMA_RULES.LINEUP)) line.push(...men.filter((x) => x.pos === pos).slice(0, n));
    for (const x of men) if (line.length < 7 && !line.includes(x)) line.push(x);
    return { id: c.id, men, line, z: line.reduce((s, x) => s + x.z, 0) / line.length, w: 0, l: 0, pts: 0, sw: 0, sl: 0 };
  });
  for (let r = 0; r < AMA_RULES.ROUNDS[lv]; r++) {
    teams.forEach((a, i) => teams.slice(i + 1).forEach((b) => {
      const p = 1 / (1 + Math.exp(-(a.z - b.z) * AMA_RULES.EDGE - gauss(rand) * 0.35)); // 그날의 컨디션도 조금
      let x = 0, y = 0;
      while (x < 3 && y < 3) if (rand() < p) x++; else y++;
      const [win, lose] = x > y ? [a, b] : [b, a], full = x + y === 5;
      win.w++; lose.l++; win.pts += full ? 2 : 3; lose.pts += full ? 1 : 0;
      a.sw += x; a.sl += y; b.sw += y; b.sl += x;
    }));
  }
  const table = teams.sort((a, b) => b.w - a.w || b.pts - a.pts || b.sw / (b.sl || 0.5) - a.sw / (a.sl || 0.5));
  const players = table.flatMap((t) => amaStats(t, rand));
  const strong = teams.map((t) => t).sort((a, b) => b.z - a.z); // 전력 순위 (감독상에 써요)
  return { table: table.map((t, i) => ({ id: t.id, w: t.w, l: t.l, pts: t.pts, sw: t.sw, sl: t.sl, rank: i + 1, pred: strong.indexOf(t) + 1 })), players };
}
// 팀 한 해 세트 수를 보고 선수마다 기록 나누기 (세트당 평균 × 실력 × 조금의 랜덤)
function amaStats(t, rand) {
  const all = t.sw + t.sl, out = [];
  const share = { OH: 1, OP: 1.1, MB: 0.55, S: 0.08, L: 0 };
  const shake = (v) => v * (1 + gauss(rand) * 0.1);
  for (const x of t.men) {
    const main = t.line.includes(x);
    x.sets = Math.max(main ? 1 : 0, Math.min(all, Math.round(all * (main ? 0.86 + rand() * 0.14 : rand() * 0.35))));
    x.load = x.sets * share[x.pos] * Math.exp((x.z - t.z) * 0.35) * (0.85 + rand() * 0.3);
  }
  const load = t.men.reduce((s, x) => s + x.load, 0) || 1, kills = all * (11.5 + t.z * 0.5);
  for (const x of t.men) {
    const up = Math.exp((x.z + 1.6) * 0.18), n = (perSet) => Math.max(0, Math.round(shake(perSet * x.sets * up)));
    const kill = Math.round((kills * x.load) / load), rate = Math.max(0.2, Math.min(0.55, 0.37 + (x.pos === 'MB' ? 0.05 : 0) + (x.z + 1.6) * 0.035 + gauss(rand) * 0.02));
    const rec = Math.round(x.sets * ({ L: 5.5, OH: 5 }[x.pos] || 0.2)), good = Math.max(0.1, Math.min(0.65, ({ L: 0.38, OH: 0.31 }[x.pos] || 0.2) + (x.z + 1.6) * 0.04 + gauss(rand) * 0.03));
    out.push({ id: x.id, club: t.id, grade: x.grade, sets: x.sets, kill, atk: Math.round(kill / rate),
      blk: x.pos === 'L' ? 0 : n({ MB: 0.45, OP: 0.22, OH: 0.17, S: 0.14 }[x.pos]), ace: x.pos === 'L' ? 0 : n(0.16),
      set: n({ S: 9.2, L: 0.3 }[x.pos] || 0.1), dig: n({ L: 4.3, OH: 2.4, S: 2.2, OP: 1.8, MB: 0.8 }[x.pos]), rec, recOk: Math.round(rec * good) });
  }
  return out;
}
// 선수 랭킹 항목: [이름, 값, 글자, 순위에 들어갈 기준]
const AMA_RANKS = [
  ['득점', (L) => L.kill + L.blk + L.ace, (v) => `${v}점`],
  ['공격 성공률', (L) => (L.atk ? (L.kill / L.atk) * 100 : 0), (v) => `${v.toFixed(1)}%`, (L, sets) => L.atk >= sets * 4],
  ['블로킹 (세트당)', (L) => L.blk / L.sets, (v) => v.toFixed(2), (L, sets) => L.sets >= sets * 0.5],
  ['서브 (세트당)', (L) => L.ace / L.sets, (v) => v.toFixed(2), (L, sets) => L.sets >= sets * 0.5],
  ['세트 (세트당)', (L) => L.set / L.sets, (v) => v.toFixed(2), (L, sets) => L.sets >= sets * 0.5],
  ['디그 (세트당)', (L) => L.dig / L.sets, (v) => v.toFixed(2), (L, sets) => L.sets >= sets * 0.5],
  ['리시브 정확', (L) => (L.rec ? (L.recOk / L.rec) * 100 : 0), (v) => `${v.toFixed(1)}%`, (L, sets) => L.rec >= sets * 2.5],
];

const amaRank = (name) => AMA_RANKS.find(([n]) => n.startsWith(name));

// ---------- 시상식 ----------
//  V-리그 시상식(js/core/awards.js)과 같은 방식: 기자단 투표로 MVP·신인상·감독상, 베스트7 은 기록 60점 + 투표 40점.
//  챔피언결정전이 없어서 챔프전 MVP 는 없고, 신인상은 올해 들어온 선수(고1·대학 1학년·실업 1년차, 프로 출신 빼고)가 받아요.
//  감독상 = 승점 비율 + 전력 순위보다 올린 순위. 감독 이름은 없어서 팀만 적어요
//  돌려주는 값 { mvp, young: [{ id, club, votes }], coach: [{ club, rank, pred, votes }], best7: [{ id, club, pos, votes, total }] }
const AMA_BEST7 = { S: ['세트'], OH: ['득점', '공격', '리시브'], MB: ['블로킹', '공격', '득점'], OP: ['득점', '공격', '서브'], L: ['리시브', '디그'] };
const amaAwardCache = {};
function amaAwards(lv) {
  const key = `${lv}${ensureAma().year}${book.seed}`;
  return (amaAwardCache[key] ||= makeAmaAwards(amaSeason(lv), textRandom('awards' + key)));
}
function makeAmaAwards(S, rand) {
  const R = AWARD_RULES, last = S.table.length - 1, row = Object.fromEntries(S.table.map((r) => [r.id, r]));
  const mul = (club) => 1.2 - (0.35 * (row[club].rank - 1)) / last; // 1위 팀 1.2 ~ 꼴찌 0.85 (V-리그와 같아요)
  const who = (L) => ({ id: L.id, club: L.club });
  const vote = (list, n = 3) => pressVote(list, 1, rand).filter((c) => c.votes).slice(0, n).map((c) => ({ ...c.who, votes: c.votes }));
  const main = S.players.filter((L) => L.sets >= (row[L.club].sw + row[L.club].sl) * 0.5);
  const best7 = Object.entries(AMA_BEST7).flatMap(([pos, cats]) => {
    const men = main.filter((L) => personOf(L.id).pos === pos), rec = new Map(men.map((L) => [L, 0]));
    for (const cat of cats) {
      const val = amaRank(cat)[1], sorted = [...men].sort((a, b) => val(b) - val(a));
      sorted.forEach((L, i) => rec.set(L, rec.get(L) + (R.BEST7_REC / cats.length) * best7Step(i + 1)));
    }
    return voteBest(men.map((L) => ({ who: { ...who(L), pos }, rec: rec.get(L), score: rec.get(L) * mul(L.club) })), AMA_RULES.LINEUP[pos], rand);
  });
  return {
    mvp: vote(main.map((L) => ({ who: who(L), score: playerValue(L) * mul(L.club) }))),
    young: vote(S.players.filter((L) => L.grade === 1 && L.sets && isAmateur(L.id)).map((L) => ({ who: who(L), score: playerValue(L) }))),
    coach: vote(S.table.map((r) => ({ who: { club: r.id, rank: r.rank, pred: r.pred }, score: (r.pts / ((r.w + r.l) * 3)) * 100 + ((r.pred - r.rank) / last) * 60 }))),
    best7,
  };
}
// 이 선수가 올해 받은 상 이름들
function amaPrizes(id) {
  const { lv } = clubInfo(clubOf(id));
  if (!AMATEUR.LEVELS[lv]) return [];
  const A = amaAwards(lv), first = (list) => list[0] && list[0].id === id;
  return [first(A.mvp) && 'MVP', first(A.young) && '신인상', A.best7.some((x) => x.id === id) && '베스트7'].filter(Boolean);
}

// ---------- 해가 바뀔 때 (js/core/market.js rollBook 이 불러요) ----------
function rollAma() {
  const a = ensureAma(), year = a.year, rand = textRandom(`roll${year}${book.seed}`);
  a.champs = [...a.champs, { year, ...Object.fromEntries(['H', 'U', 'C'].map((lv) => [lv, amaSeason(lv).table[0].id])),
    mvp: Object.fromEntries(['H', 'U', 'C'].map((lv) => [lv, amaAwards(lv).mvp[0].id])) }];
  const free = (list) => list.filter((x) => !a.drafted[x.id]);
  const best = (list) => list.sort((x, y) => scoutOf(y.id) - scoutOf(x.id));
  const clubs = {}, grads = [];
  for (const c of amaClubs('U')) {
    const list = free(a.clubs[c.id]);
    clubs[c.id] = list.filter((x) => year - x.y < 3);
    grads.push(...list.filter((x) => year - x.y >= 3));
  }
  for (const c of amaClubs('C')) clubs[c.id] = free(a.clubs[c.id]).filter((x) => rand() > (year - x.y >= 6 ? 0.45 : 0.15)); // 은퇴하거나 그만둬요
  const seniors = best(free(Object.values(highCohort(year - 2, book.seed)).flat().map((id) => ({ id }))));
  // 빈자리가 가장 많은 팀부터 한 명씩
  const enter = (lv, x) => {
    const c = amaClubs(lv).filter((k) => clubs[k.id].length < AMA_RULES.SIZE[lv]).sort((p, q) => clubs[p.id].length - clubs[q.id].length)[0];
    if (c) clubs[c.id].push({ id: x.id, y: year + 1 });
    return !!c;
  };
  for (const x of best(a.wait.map((id) => ({ id })))) enter('C', x);   // 프로를 떠난 선수가 먼저
  const rest = seniors.filter((x, i) => !(i < 8 && rand() < 0.35 && enter('C', x))); // 고3 몇 명은 바로 실업팀으로
  for (const x of best(grads)) enter('C', x);
  for (const x of rest) enter('U', x);
  book.ama = { year: year + 1, clubs, drafted: {}, wait: [], champs: a.champs };
}
