// =====================================================================
//  연출 파일 (입체 도트 시점, 4단계): 퍼펙트 스파이크 슬로모션·확대, 공 빛줄기에 쓰는 계산
//  - 퍼펙트 스파이크(아래 dramaHits)에서만, 때리는 순간 잠깐 느려지고 살짝 커져요. (멀미가 나지 않게 카메라를 옮기지 않고,
//    때리는 자리를 제자리에 둔 채 조금만 키워요)
//  - 랠리 결과는 이미 정해진 다음이라, 시계가 느려져도 경기 결과는 바뀌지 않아요.
//  - 끄고 켜기: "코트에 보일 것" (display.slowmo · display.streak)
// =====================================================================

const DRAMA = {
  SLOW: 0.3,           // 가장 느릴 때 속도 (1 = 보통)
  ZOOM: 1.16,          // 가장 클 때 크기 (1 = 보통)
  IN: 0.16, HOLD: 0.14, OUT: 0.3, // 때리기 전부터 느려지는 시간 · 때린 뒤 유지 · 돌아오는 시간 (게임 초)
  // 공 빛줄기: 공 빠르기(m/초)가 SOFT 이하면 짧고 옅게, HARD 이상이면 길고 밝게
  SOFT: 6, HARD: 18, TIME: [0.22, 0.45], ALPHA: [0.4, 1],
};

// 이 랠리의 "퍼펙트 스파이크"들 [{ t, x, y, h }]: 토스가 정확하고(토스 등급 "정확") 노린 곳으로 제대로 때린 공격
//  상대가 막거나 받아 낼 수도 있어서, 느려져도 득점인지는 미리 알 수 없어요 (12/23 사용자: 득점 스파이크만 느려지면 결과를 알게 됨)
let dramaMemo = { tl: null, hits: [] };
function dramaHits() {
  const tl = game.shot && game.shot.tl;
  if (!tl) return [];
  if (dramaMemo.tl !== tl) {
    const best = (tl.poses || []).filter((q) => q.kind === 'spike' && q.clean && q.tossErr <= TOSS_RULES.GRADES[0].max);
    dramaMemo = { tl, hits: best.map((q) => ({ t: q.t, ...rallyBallPos(q.t) })) };
  }
  return dramaMemo.hits;
}
// 지금 연출할 순간 (느려지기 시작할 때부터 다 돌아올 때까지), 없으면 undefined
const dramaHit = () => dramaHits().find((o) => rallyT() > o.t - DRAMA.IN && rallyT() < o.t + DRAMA.HOLD + DRAMA.OUT);
// 연출이 얼마나 켜져 있는지 0~1 (때리기 직전에 올라가서, 때린 뒤 내려와요)
function dramaLevel() {
  if (!display.slowmo || display.cam !== 'hd' || !glView() || game.phase !== 'rally' || (game.autoPlay && game.autoPlay.fast)) return 0;
  const hit = dramaHit();
  if (!hit) return 0;
  const t = rallyT() - hit.t, D = DRAMA;
  const v = t < 0 ? 1 + t / D.IN : t < D.HOLD ? 1 : 1 - (t - D.HOLD) / D.OUT;
  const c = Math.max(0, Math.min(1, v));
  return c * c * (3 - 2 * c);
}
// 매 프레임 그리기 전에 (draw.js draw): 게임 시계를 느리게
function dramaClock() {
  clock.slow = 1 - (1 - DRAMA.SLOW) * dramaLevel();
}
// 카메라 값 c 를 때리는 자리 중심으로 살짝 키운 값 (js/view/tvcam.js)
function dramaZoom(c) {
  const v = dramaLevel();
  if (!v) return c; // 0 이 아니면 dramaHit() 이 꼭 있어요
  const z = 1 + (DRAMA.ZOOM - 1) * v, at = tvProject(c, tvTurned(dramaHit()));
  return { ...c, k: c.k * z, ox: at.X + (c.ox - at.X) * z, oy: at.Y + (c.oy - at.Y) * z };
}

// 공 빛줄기: 지금 공에서 지나온 쪽으로 n 점 [{ x, y, h, a 진하기 0~1, hot 세기 0~1 }]. 그릴 게 없으면 []
function ballStreak(n) {
  const T = DRAMA, s = game.shot;
  let at, now0; // at(t) = 그때 공 자리와 그 공의 빠르기
  if (game.phase === 'flight' && s) {
    now0 = Math.min(s.flight * s.flightEnd, now() - game.phaseStart);
    const v = dist(s.from, s.landing) / s.flight;
    at = (t) => ({ ...flightBallPos(s, t / s.flight), v });
  } else if (game.phase === 'rally') {
    now0 = rallyT();
    const balls = s.tl.balls;
    at = (t) => {
      let b = balls[0];
      for (const o of balls) if (o.t0 <= t) b = o;
      return { ...rallyBallPos(t), v: Math.hypot(dist(b.from, b.to), b.from.h - b.to.h) / b.dur };
    };
  } else return [];
  const hotOf = (v) => Math.max(0, Math.min(1, (v - T.SOFT) / (T.HARD - T.SOFT)));
  const between = ([a, b], k) => a + (b - a) * k;
  // 방금 맞고 방향이 바뀐 공도 지나온 길이 뚝 끊기지 않게, 가장 긴 시간만큼 거슬러 보면서 그 점의 세기로 흐려요
  const out = [];
  for (let i = 0; i < n; i++) {
    const ago = (T.TIME[1] * i) / (n - 1), t = now0 - ago;
    if (t < 0) break;
    const b = at(t), hot = hotOf(b.v);
    out.push({ x: b.x, y: b.y, h: b.h, hot, a: between(T.ALPHA, hot) * Math.max(0, 1 - ago / between(T.TIME, hot)) });
  }
  return out;
}
