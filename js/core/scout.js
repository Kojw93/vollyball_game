// =====================================================================
//  팀 분석 (계산만 해요. 화면은 js/view/roster.js)
//  - 리그 팀 고르기에서 보여주는 장점 · 단점 · 키플레이어를 정해요.
//  - 글을 적어 둔 게 아니라 선수 능력치에서 바로 계산해요. 선발이나 능력치가 바뀌면 저절로 바뀌어요.
//  - 능력치는 원래 명단(js/core/teams.js buildTeam)을 써요. 게임에서 직접 고친 능력치는 안 들어가요 (전력 예측과 같아요).
//  - 항목과 기준 숫자는 임시값이에요 (2026-12-27)
// =====================================================================

const SCOUT_RULES = {
  // 항목: [이름, 어느 포지션 선발을 볼지, 선수 한 명의 점수]. 선발의 평균을 7개 팀끼리 비교해요
  ITEMS: {
    left: ['레프트 공격', ['OH'], (p) => ATK_SKILL.level(p)],
    right: ['라이트 공격', ['OP'], (p) => ATK_SKILL.level(p)],
    middle: ['가운데 공격', ['MB'], (p) => ATK_SKILL.level(p)],
    receive: ['서브 리시브', ['L', 'OH'], (p) => (p.skill * 2 + p.step + p.predict) / 4],
    dig: ['디그 수비', ['L', 'OH', 'S'], (p) => (p.reflex + p.agility) / 2],
    block: ['블로킹', ['MB', 'OP', 'OH', 'S'], (p) => p.block],
    height: ['높이(키)', ['MB', 'OP', 'OH', 'S'], (p) => p.height],
    serve: ['서브', ['S', 'OH', 'OP', 'MB'], (p) => serveScore(p)],
    toss: ['세터 토스', ['S'], (p) => TOSS_RULES.avgLevel(p)],
  },
  BENCH: '후보 선수층', // 포지션마다 선발 다음으로 좋은 한 명이 얼마나 좋은지
  GAP: 0.7,    // 리그 평균에서 이만큼(표준편차) 넘게 벗어나면 장점·단점으로 적어요
  MAX: 3,      // 장점·단점을 몇 개까지
  STARS: 3,    // 키플레이어 몇 명 (첫 번째는 늘 공격이 가장 좋은 선발 = 주포)
  // 포지션마다 키플레이어의 이유로 볼 능력치: [이름, 값]
  STAR_STATS: {
    S: [['토스', (p) => Math.round(TOSS_RULES.avgLevel(p))], ['블로킹', (p) => p.block], ['서브', (p) => Math.round(serveScore(p))]],
    OH: [['공격', (p) => Math.round(ATK_SKILL.level(p))], ['리시브', (p) => p.skill], ['블로킹', (p) => p.block], ['서브', (p) => Math.round(serveScore(p))]],
    OP: [['공격', (p) => Math.round(ATK_SKILL.level(p))], ['블로킹', (p) => p.block], ['서브', (p) => Math.round(serveScore(p))]],
    MB: [['블로킹', (p) => p.block], ['공격', (p) => Math.round(ATK_SKILL.level(p))], ['서브', (p) => Math.round(serveScore(p))]],
    L: [['리시브', (p) => p.skill], ['스텝', (p) => p.step], ['반사신경', (p) => p.reflex], ['민첩성', (p) => p.agility]],
  },
};

const avgOf = (a) => a.reduce((s, v) => s + v, 0) / a.length;
// 여러 값 중에서 v 가 평균보다 얼마나 위인지 (표준편차 단위, 다 같으면 0)
function zOf(v, all) {
  const m = avgOf(all), sd = Math.sqrt(avgOf(all.map((x) => (x - m) ** 2)));
  return sd ? (v - m) / sd : 0;
}
const rankOf = (v, all) => 1 + all.filter((x) => x > v + 1e-9).length; // 큰 값이 1위
const tiedIn = (v, all) => all.filter((x) => Math.abs(x - v) < 1e-9).length > 1;

// 모든 팀의 분석 { 팀 id: { good, bad, stars } }
//  good · bad = [{ name, rank, tie }] (rank = 팀들 중 몇 위), stars = [{ p, ace: 주포인지, why: [{ name, v, rank, tie }] }] (rank = 같은 포지션 중 몇 위)
function scoutTeams(ids) {
  const teams = ids.map((id) => {
    const t = buildTeam(id);
    const starters = startersOf(t); // js/core/preview.js
    return { id, roster: t.roster, starters };
  });
  const everyone = teams.flatMap((t) => t.roster);
  const starterZ = (p) => zOf(starterScore(p), teams.flatMap((t) => t.starters).filter((q) => q.pos === p.pos).map(starterScore));

  // 항목마다 모든 팀의 점수
  const items = Object.values(SCOUT_RULES.ITEMS).map(([name, pos, val]) => ({
    name, v: teams.map((t) => avgOf(t.starters.filter((p) => pos.includes(p.pos)).map(val))),
  }));
  items.push({ name: SCOUT_RULES.BENCH, v: teams.map((t) => avgOf(TEAM_POS_ORDER.map((pos) => {
    const next = t.roster.filter((p) => p.pos === pos && !p.injured && !t.starters.includes(p)).map(starterZ);
    return next.length ? Math.max(...next) : -3; // 후보가 없는 포지션은 아주 약하게 봐요
  }))) });

  const out = {};
  teams.forEach((t, k) => {
    const list = items.map((it) => ({ name: it.name, z: zOf(it.v[k], it.v), rank: rankOf(it.v[k], it.v), tie: tiedIn(it.v[k], it.v) }))
      .sort((a, b) => b.z - a.z);
    // 기준을 넘는 게 없어도 하나는 보여줘요
    const pick = (l, ok) => { const a = l.filter(ok); return (a.length ? a : l.slice(0, 1)).slice(0, SCOUT_RULES.MAX); };
    // 키플레이어: 주포 한 명 + 같은 포지션 선발들보다 많이 앞서는 순서
    const byZ = t.starters.filter((p) => !p.empty).sort((a, b) => starterZ(b) - starterZ(a));
    const ace = [...byZ].sort((a, b) => ATK_SKILL.level(b) - ATK_SKILL.level(a))[0];
    const stars = [ace, ...byZ.filter((p) => p !== ace)].slice(0, SCOUT_RULES.STARS).map((p) => {
      const same = everyone.filter((q) => q.pos === p.pos);
      const why = SCOUT_RULES.STAR_STATS[p.pos].map(([name, val]) => {
        const all = same.map(val), v = val(p);
        return { name, v, rank: rankOf(v, all), tie: tiedIn(v, all) };
      }).sort((a, b) => (p === ace ? (b.name === '공격') - (a.name === '공격') : 0) || a.rank - b.rank).slice(0, 2); // 주포는 공격을 맨 앞에
      return { p, ace: p === ace, why };
    });
    out[t.id] = { good: pick(list, (x) => x.z >= SCOUT_RULES.GAP), bad: pick([...list].reverse(), (x) => x.z <= -SCOUT_RULES.GAP), stars };
  });
  return out;
}
if (typeof module !== 'undefined') module.exports = { SCOUT_RULES, scoutTeams };
