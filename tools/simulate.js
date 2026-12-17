// =====================================================================
//  화면 없이 경기 돌려보기 (계산 코드 js/core/ 만 사용)
//  - 그리기·버튼 코드 없이도 게임이 끝까지 돌아가는지 확인하고,
//    나중에 밸런스(숫자)를 바꿨을 때 결과가 어떻게 달라지는지 빠르게 볼 수 있어요.
//  - 경기는 5세트 3선승이라, 세트 수를 넉넉히 주면 경기가 끝나고 새 경기가 이어서 시작돼요.
//  - 우리 서브는 감독 모드 "선수 자율", 상대 서브는 원래대로 상대가 알아서.
//  사용법:  node tools/simulate.js [세트 수] [시드] [--news]   (한 세트에 10초쯤 걸려요)
//    --news 를 붙이면 교체·리베로·작전타임 소식을 하나하나 보여줘요
//    예)    node tools/simulate.js 5        → 5세트
//           node tools/simulate.js 5 42     → 시드 42 (같은 시드면 결과가 매번 똑같아요)
// =====================================================================
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SETS = Number(process.argv[2]) || 1;
const SEED = process.argv[3] != null ? Number(process.argv[3]) : null;

// index.html 과 같은 순서로 계산 파일만 불러와요
const CORE = ['storage', 'rules', 'serves', 'tosses', 'attacks', 'rally', 'match', 'coach', 'players', 'squad', 'scene', 'game'];
const sandbox = { console, performance: { now: () => 0 }, Math: Object.create(Math) };
if (SEED != null) {
  let s = SEED; // 시드가 있으면 매번 같은 난수
  sandbox.Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
vm.createContext(sandbox);
for (const f of CORE) {
  const file = path.join(__dirname, '..', 'js', 'core', f + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
}
const run = (code) => vm.runInContext(code, sandbox);

// 시계를 우리가 직접 넘겨요 (기다리지 않고 바로 계산)
// 우리 팀 교체·작전타임·리베로도 CPU 규칙으로 (js/core/squad.js)
run('var __t = 0; clock.now = () => __t; game.play = "coach"; game.autoNext = false; game.squadOpt = { autoLibero: true, autoAll: true }; nextServe();');
const DT = 0.05;
const step = run(`() => { __t += ${DT}; update(); return game.phase; }`);
const autoServe = run('() => coachAction("auto")');
const next = run('() => goNext()');
// 방금 끝난 랠리: 누가 왜 점수를 땄는지
const lastRally = run(`() => {
  const s = game.shot, tl = s.tl;
  let team, why;
  if (tl) { team = tl.win ? tl.win.team : null; why = tl.win ? tl.win.reason : '랠리 중단'; }
  else if (s.outcome) { team = 'opp'; why = '우리 팀 서브 범실 (' + (s.outcome === 'out' ? '아웃' : '네트') + ')'; }
  else { team = 'our'; why = '우리 팀 서브 에이스'; }
  return { team, why, attacks: tl ? tl.attacks : 0, over: match.over, matchOver: match.matchOver, setNo: match.setNo,
    score: { ...match.score }, sets: { ...match.sets } };
}`);

const reasons = {};
const squadNews = { our: 0, opp: 0 };  // 이번 세트 리베로 교대 횟수
const showNews = process.argv.includes('--news'); // 교체·작전타임 소식을 하나하나 보기
let rallies = 0, attacks = 0, setsDone = 0, steps = 0;
let phase = run('game.phase');
while (setsDone < SETS) {
  if (++steps > 5e6) throw new Error('게임이 멈췄어요: ' + phase);
  if (phase === 'aim') { autoServe(); phase = run('game.phase'); continue; }
  if (phase === 'lineup') { run('confirmLineup()'); phase = run('game.phase'); continue; }
  if (phase === 'result') {
    const r = lastRally();
    rallies++; attacks += r.attacks;
    const key = (r.team === 'our' ? '🔵 우리 득점 · ' : r.team === 'opp' ? '🔴 상대 득점 · ' : '') + r.why;
    reasons[key] = (reasons[key] || 0) + 1;
    if (r.over) {
      setsDone++;
      console.log(`${r.setNo}세트: 우리 ${r.score.our} : ${r.score.opp} 상대  (세트 ${r.sets.our}:${r.sets.opp})`);
      const sq = run('({ s: { our: match.subs.our.count, opp: match.subs.opp.count }, t: { ...match.timeouts }, ' +
        'st: ["our","opp"].map((t) => match.lineup[t].map((ri) => Math.floor(game.roster[t][ri].stamina)).join("/")) })');
      console.log(`   교체 우리 ${sq.s.our}·상대 ${sq.s.opp} · 작전타임 우리 ${sq.t.our}·상대 ${sq.t.opp} · 리베로 교대 우리 ${squadNews.our}·상대 ${squadNews.opp}` +
        ` · 세트 끝 체력 우리 ${sq.st[0]} / 상대 ${sq.st[1]}`);
      squadNews.our = 0; squadNews.opp = 0;
      if (r.matchOver) console.log(`  → 경기 끝! ${r.matchOver === 'our' ? '우리 팀' : '상대 팀'} 승리 (${r.sets.our}:${r.sets.opp})\n`);
    }
    next();
    for (const n of run('match.news || []')) {
      if (n.text.includes('리베로')) squadNews[n.team]++;
      if (showNews) console.log(`   ${n.team === 'our' ? '🔵' : '🔴'} ${n.text}`);
    }
    phase = run('game.phase');
    continue;
  }
  phase = step();
}

console.log(`\n랠리 ${rallies}번 · 랠리당 공격 평균 ${(attacks / rallies).toFixed(2)}번`);
console.log('점수가 난 이유:');
Object.entries(reasons).sort((a, b) => b[1] - a[1])
  .forEach(([k, n]) => console.log(`  ${String(n).padStart(4)}  (${String(Math.round((n / rallies) * 100)).padStart(2)}%)  ${k}`));
