// =====================================================================
//  서버 적응도 파일: 리시버가 그 선수의 그 서브에 얼마나 익숙한지 (12/30 사용자 설계)
//  - 리그 경기에서만 따져요. 연습 경기·시나리오·고교·대학·실업 리그는 모두 아는 서브로 봐요.
//  1) 같은 시즌에 V-리그에서 함께 뛴 적이 있으면 이미 아는 서브예요 (선수 경력으로 계산해서 따로 저장하지 않아요).
//     둘 다 프로에서 뛴 적 없는 국내 선수끼리도 고교·대학·실업에서 만났다고 보고 아는 서브로 쳐요.
//     그 시즌 뒤에 새로 배운 서브(skills 의 y)는 몰라요.
//  2) 모르는 서브는 보통(!) 이상으로 NEED 번 받으면 익숙해져요. 리시버 × 서버 × 서브 종류마다 따로 세요.
//     이번 시즌 것만 시즌에 저장해요 (season.seen). 시즌이 끝나면 1)로 아는 서브가 되니까요.
//  - 익숙해져도 보통으로 돌아올 뿐, 보통보다 더 잘 받지는 않아요. 모르는 서브의 불리함은 js/core/rules.js SERVE_READ.NEW
// =====================================================================
const ADAPT = { GOOD: ['#', '+', '!'], NEED: 3 };

let adaptGiven; // 리그 경기 계산기(js/sim-worker.js)가 받은 { career, seen } (없으면 null). 화면 쪽에서는 undefined
const adaptKey = (rid, sid, serve) => `${rid}|${sid}|${serve}`;

// 선수마다 V-리그에서 뛴 시즌들 { 선수 id: [연도…] }. [] = 국내 선수인데 아직 프로 시즌이 없음, 표에 없음 = 처음 온 외국인 등
let careerMemo = null;
function careerYears() {
  const key = `${bigId()}:${leagueHistory.length}`;
  if (careerMemo && careerMemo.key === key) return careerMemo.out;
  const out = {}, add = (id, y) => { const a = (out[id] ||= []); if (!a.includes(y)) a.push(y); };
  const first = originalSquads();
  for (const list of Object.values(first)) {
    for (const c of list) {
      if (isRookie26(c.id)) out[c.id] = [];
      else if (c.k === 'D' || c.id in OFF26.IMPORT_FROM) add(c.id, FIRST_SEASON - 1);
    }
  }
  for (const s of leagueHistory) for (const list of Object.values(s.squads || first)) for (const c of list) add(c.id, seasonYear(s));
  careerMemo = { key, out };
  return out;
}
// 지금 경기에서 쓸 자료 (리그 경기가 아니면 null)
const leagueAdapt = () => ({ career: careerYears(), seen: season.seen || {} });
function adaptNow() {
  if (adaptGiven !== undefined) return adaptGiven;
  return typeof bigId === 'function' && inLeagueCtx() && leaguePending() ? leagueAdapt() : null;
}

// 리시버 r 이 서버 s 의 서브 id 에 얼마나 익숙한지 0(처음 봄) ~ 1(보통)
function serveKnow(r, s, id, now = adaptNow()) {
  if (!now || !r.id || !s.id) return 1;
  const R = now.career[r.id], S = now.career[s.id], since = (s.skills[id] && s.skills[id].y) || 0;
  if (R && S && R.some((y) => y >= since && S.includes(y))) return 1;
  const local = (years, pid) => (years ? !years.length : pid.startsWith('am:'));
  if (!since && local(R, r.id) && local(S, s.id)) return 1;
  const k = adaptKey(r.id, s.id, id);
  return Math.min(1, ((now.seen[k] || 0) + ((match.seen || {})[k] || 0)) / ADAPT.NEED);
}
// 서브를 받은 뒤 (js/core/stats.js recordRally)
function adaptSaw(r, s, id, grade) {
  const now = ADAPT.GOOD.includes(grade) && adaptNow();
  if (!now || serveKnow(r, s, id, now) >= 1) return;
  const k = adaptKey(r.id, s.id, id), m = (match.seen ||= {});
  m[k] = (m[k] || 0) + 1;
}
// 끝난 경기에서 본 서브를 시즌에 더하기
function mergeSeen(s, seen) {
  if (!seen || !Object.keys(seen).length) return;
  s.seen ||= {};
  for (const [k, n] of Object.entries(seen)) s.seen[k] = Math.min(ADAPT.NEED, (s.seen[k] || 0) + n);
}
// 결과 화면에 적을 글 (익숙하면 null)
const adaptText = (r, know) => (know < 1 ? `${r.name} 선수는 이 서브가 아직 낯설어요 (익숙함 ${Math.round(know * ADAPT.NEED)}/${ADAPT.NEED})` : null);
