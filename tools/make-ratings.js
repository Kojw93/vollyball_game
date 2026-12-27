// =====================================================================
//  실제 V-리그 기록 → 선수 능력치 표(js/core/ratings.js) 만들기
//  - KOVO 공식 기록(정규리그 세 시즌)을 받아서, 같은 포지션 선수끼리 비교한 점수로 바꿔요.
//  - 최근 시즌일수록 크게 봐요 (WEIGHT). 기록이 적은 선수는 "그 포지션 후보 수준"에 가깝게 잡아요 (K).
//  - 자주 뛰는 선수들의 평균이 예전 임시값(js/core/players.js POS_BASE)이 되게 해서, 리그 전체 수준은 거의 그대로예요.
//  사용법:  node tools/make-ratings.js          → 표를 새로 받아서 js/core/ratings.js 를 고쳐 써요
//           node tools/make-ratings.js --show   → 고치지 않고 표만 보여줘요
// =====================================================================
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const CORE = path.join(__dirname, '..', 'js', 'core');
const API = 'https://user-api.kovo.co.kr';
const WEIGHT = { '021': 0.5, '022': 1, '023': 1.5 }; // 시즌 코드(023 = 2026-27) → 얼마나 크게 볼지
const TEAM_CODE = { hk: 2004, gs: 2005, ex: 2002, hd: 2001, ibk: 2006, kgc: 2003, soop: 2008 };

const box = { module: { exports: {} }, console };
vm.createContext(box);
for (const f of ['players', 'teams']) vm.runInContext(fs.readFileSync(path.join(CORE, f + '.js'), 'utf8'), box);
const { TEAM_DATA, POS_BASE, parsePlayer, TEAM_POS_ORDER } = vm.runInContext('({ TEAM_DATA, POS_BASE, parsePlayer, TEAM_POS_ORDER })', box);

const get = (url) => JSON.parse(execFileSync('curl', ['-sSf', '-H', 'Accept-Language: ko', API + url], { maxBuffer: 1e8 })).payload;

// ---------- 1. 기록 받기: 선수마다 세 시즌을 가중치로 더하기 ----------
const KEYS = ['s_count', 'att', 'ats', 'atf', 'ate', 'st', 'ss', 'sf', 'bs', 'blkvb', 'dt', 'ds', 'sett', 'sets', 'rt', 'rs', 'rf'];
const sum = {};
for (const [season, w] of Object.entries(WEIGHT)) {
  for (const r of get(`/stat/player-records?seasonCode=${season}&leagueCode=201&gender=2&size=500`).content) {
    const o = sum[r.pcode] = sum[r.pcode] || Object.fromEntries(KEYS.map((k) => [k, 0]));
    for (const k of KEYS) o[k] += r[k] * w;
  }
}
const players = [];
for (const t of TEAM_DATA) {
  const list = get(`/teams/${TEAM_CODE[t.id]}/players`);
  for (const pos of TEAM_POS_ORDER) for (const txt of t[pos].split(',')) {
    const p = parsePlayer(txt);
    const q = list.find((x) => x.name === p.name);
    if (!q) console.warn('KOVO 명단에 없어요 (기본값으로):', t.id, p.name);
    players.push({ team: t.id, pos, name: p.name, s: (q && sum[q.playerCode]) || Object.fromEntries(KEYS.map((k) => [k, 0])) });
  }
}

// ---------- 2. 기록 → 점수 ----------
//  num/den = 비율, K = 이만큼 뛴 것처럼 후보 수준을 섞기, min = 이만큼 뛰어야 "자주 뛰는 선수",
//  low = 기록이 하나도 없을 때의 점수(z), span = 점수 1(표준편차)마다 능력치 몇
const RATE = {
  attack: { num: (s) => s.ats - 0.5 * (s.atf + s.ate), den: (s) => s.att, K: 120, min: 250, low: -1.2 }, // 성공률과 효율의 중간
  attackVol: { num: (s) => s.att, den: (s) => s.s_count, K: 25, min: 60, low: -1.2 },                    // 세트당 공격 수 (맡은 몫)
  block: { num: (s) => s.bs + 0.15 * s.blkvb, den: (s) => s.s_count, K: 30, min: 60, low: -1 },          // 득점 + 유효 블록 조금
  ace: { num: (s) => s.ss, den: (s) => s.st, K: 120, min: 150, low: -0.6 },
  serveIn: { num: (s) => s.st - s.sf, den: (s) => s.st, K: 120, min: 150, low: -0.6 },
  receive: { num: (s) => s.rs - s.rf, den: (s) => s.rt, K: 120, min: 250, low: -0.8 },                   // KOVO 리시브 효율
  dig: { num: (s) => s.ds, den: (s) => s.dt, K: 100, min: 150, low: -1 },                                // 디그 성공률
  digVol: { num: (s) => s.ds, den: (s) => s.s_count, K: 30, min: 60, low: -1 },                          // 세트당 디그
  set: { num: (s) => s.sets, den: (s) => s.sett, K: 400, min: 800, low: -1 },                            // 세트 성공률
  setVol: { num: (s) => s.sett, den: (s) => s.s_count, K: 30, min: 40, low: -1 },                        // 세트당 토스 수 (주전일수록 많음)
};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// 포지션마다 모든 선수의 z 점수 (자주 뛰는 선수 평균 = 0, 표준편차 = 1)
function zScores(key, group) {
  const R = RATE[key];
  const reg = group.filter((p) => R.den(p.s) >= R.min).map((p) => R.num(p.s) / R.den(p.s));
  if (reg.length < 4) return null; // 비교할 사람이 너무 적으면 안 써요 (예: 미들 블로커 리시브)
  const m = mean(reg), sd = Math.sqrt(mean(reg.map((v) => (v - m) ** 2)));
  return new Map(group.map((p) => {
    const v = (R.num(p.s) + R.K * (m + R.low * sd)) / (R.den(p.s) + R.K);
    return [p, Math.max(-2.5, Math.min(2.5, (v - m) / sd))];
  }));
}
for (const pos of TEAM_POS_ORDER) {
  const group = players.filter((p) => p.pos === pos);
  const b = POS_BASE[pos];
  const [skill, step, reflex, agility, predict] = b.r;
  const z = Object.fromEntries(Object.keys(RATE).map((k) => [k, zScores(k, group)]));
  const mix = (p, parts) => parts.reduce((x, [k, w]) => x + (z[k] ? z[k].get(p) * w : 0), 0);
  const ten = (v) => Math.max(1, Math.min(10, Math.round(v)));
  const hits = pos !== 'S' && pos !== 'L';
  for (const p of group) {
    const cut = (v) => Math.max(5, Math.min(98, Math.round(v)));
    p.r = [
      cut(b.acc + 9 * mix(p, [['serveIn', 1]])),
      cut(b.pow + 11 * mix(p, [['ace', 1]])),
      ten(skill + 1 * mix(p, [['receive', 1]])),
      ten(step + 1 * mix(p, [['digVol', 1]])),
      ten(reflex + 1 * mix(p, [['dig', 1]])),
      ten(agility + 1 * mix(p, [['dig', 0.5], ['digVol', 0.5]])),
      ten(predict + 1 * mix(p, [['digVol', 0.6], ['receive', 0.4]])),
      ten(b.toss + (pos === 'S' ? 1.5 * mix(p, [['set', 0.5], ['setVol', 0.6]]) : 0)),
      ten(b.spike + (hits ? 1.6 * mix(p, [['attack', 0.7], ['attackVol', 0.5]]) : 0)),
      ten(b.block + (pos !== 'L' ? 1.4 * mix(p, [['block', 1]]) : 0)),
    ];
  }
}

// ---------- 3. 파일로 쓰기 ----------
const w = Math.max(...players.map((p) => p.name.length));
const pad = (s) => s + '  '.repeat(w - s.length);
const rows = TEAM_DATA.map((t) => `  ${t.id}: { // ${t.name}\n` + players.filter((p) => p.team === t.id)
  .map((p) => `    '${p.name}':${pad(p.name).slice(p.name.length)} [${p.r.map((v) => String(v).padStart(2)).join(', ')}], // ${p.pos}`).join('\n') + '\n  },').join('\n');
if (process.argv.includes('--show')) { console.log(rows); process.exit(); }
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(CORE, 'ratings.js'), `// =====================================================================
//  실제 기록으로 정한 선수 능력치 표 (자동으로 만든 파일: tools/make-ratings.js)
//  - 출처: KOVO 공식 기록, 정규리그 2024-25 · 2025-26 · 2026-27 시즌 (${today}에 받음. 최근 시즌일수록 크게 봐요)
//  - 순서: 서브 정확도, 서브 파워 (0~100), 리시브 기술, 스텝, 반사신경, 민첩성, 궤적 예측, 토스, 공격, 블로킹 (1~10)
//  - 여기 없는 능력치(팀워크, 점프력, 체력)는 기록으로 알 수 없어서 포지션별 기본값 그대로예요.
// =====================================================================
const RATING_KEYS = ['acc', 'pow', 'skill', 'step', 'reflex', 'agility', 'predict', 'toss', 'spike', 'block'];
const RATINGS = {
${rows}
};
// 팀 id 와 이름으로 능력치 찾기 → { acc, pow, … } (표에 없는 선수는 {})
function ratingOf(teamId, name) {
  const r = RATINGS[teamId] && RATINGS[teamId][name];
  return r ? Object.fromEntries(RATING_KEYS.map((k, i) => [k, r[i]])) : {};
}
`);
console.log('js/core/ratings.js 를 새로 썼어요. 선수', players.length, '명');
