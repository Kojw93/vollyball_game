// =====================================================================
//  주심 판정 파일 (오심 · 감독 항의, 계산만 해요. 주심 그림과 신호는 js/view/people.js)
//  - 오심은 "아슬아슬한 공"에서만 나와요. 나머지 판정은 늘 정확해요.
//      선: 인과 아웃이 갈리는 곳에서 CLOSE(10cm) 안쪽이나 바깥쪽에 떨어진 공
//      터치: 블로커 손에 맞고 아무도 못 받은 채 밖으로 나간 공 (못 보면 터치아웃이 아니라 그냥 아웃)
//  - 틀릴 확률은 심판 능력(1~10)으로만 정해요. 성격은 없어요.
//  - 점수와 선수 기록은 주심이 부른 판정대로 들어가요 (실제 배구처럼).
//  - 감독 항의: 아슬아슬한 판정으로 우리가 점수를 잃었을 때만 할 수 있어요. 판정은 절대 안 바뀌어요.
//      판정마다 처음 항의 = 설명, 계속 항의 = 옐로카드(경기에 한 번, 벌점 없음), 옐로카드를 받은 뒤에 또 계속 항의 = 레드카드(상대 1점)
//      판정을 뒤집는 건 나중에 비디오 판독이 맡아요.
//  - 숫자는 전부 "임시값"이에요.
// =====================================================================

const REF_RULES = {
  CLOSE: 0.1,           // 인과 아웃이 갈리는 곳에서 이만큼(m) 안이면 아슬아슬한 공
  MISS: [0.2, 0.03],    // 아슬아슬한 공을 틀릴 확률: 능력 1 일 때, 능력 10 일 때 (사이는 고르게)
  // 심판 8명의 능력 (1~10, 임시). 순서는 js/view/people.js REFEREE.PEOPLE 과 같아요
  ABILITY: [8, 9, 5, 10, 7, 4, 6, 3],
};
const CALL_NAME = { in: '인', out: '아웃', touch: '터치아웃' };

// 이 경기의 주심 번호: 경기하는 두 팀에 따라 정해져요
function refereeNo() {
  const id = game.teams.our + '/' + game.teams.opp;
  let n = 2166136261; // 글자를 골고루 섞은 숫자로 (FNV 해시)
  for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619);
  return ((n ^ (n >>> 15)) >>> 0) % REF_RULES.ABILITY.length;
}
// 아슬아슬한 공을 틀릴 확률 (0~1)
function refMissChance(ability = REF_RULES.ABILITY[refereeNo()]) {
  const [worst, best] = REF_RULES.MISS;
  return worst + ((best - worst) * (ability - 1)) / 9;
}

// 판정 하나: truth = 실제, wrongCall = 틀리면 부르는 판정, gap = 선에서 벗어난 거리(m, 안쪽이면 음수)
//  돌려주는 값 { truth, call 주심이 부른 판정, wrong 오심인지, gap }
function refCall(truth, wrongCall, gap, rand) {
  const wrong = rand() < refMissChance();
  return { truth, call: wrong ? wrongCall : truth, wrong, gap };
}
// 선 판정. gap <= 0 이면 인. 아슬아슬하지 않으면 null (늘 정확)
function refLineCall(gap, rand = Math.random) {
  if (Math.abs(gap) > REF_RULES.CLOSE) return null;
  return gap <= 0 ? refCall('in', 'out', gap, rand) : refCall('out', 'in', gap, rand);
}
// 블로커 손에 맞고 나간 공: 틀리면 손에 맞은 걸 못 봐요
const refTouchCall = (rand = Math.random) => refCall('touch', 'out', null, rand);

// ---------- 감독 항의 (우리 팀) ----------
const newCards = () => ({ yellow: 0, red: 0 });
// 이번 랠리의 아슬아슬한 판정 (없으면 null)
const closeCall = (shot = game.shot) => (shot && (shot.tl ? shot.tl.call : shot.call)) || null;

// 지금 항의하면 나올 반응: 'explain' | 'yellow' | 'red', 항의할 수 없으면 null
function protestNext() {
  const shot = game.shot;
  if (game.phase !== 'result' || game.autoPlay || !closeCall(shot)) return null;
  if (!shot.point || shot.point.winner !== 'opp') return null; // 우리가 점수를 잃은 판정만
  if (!shot.protest) return 'explain';
  if (shot.protest.act === 'red' || match.over) return null; // 레드카드를 받았거나 세트가 끝났으면 여기까지
  return match.cards.yellow ? 'red' : 'yellow';
}
function protest() {
  if (clock.paused) return;
  const act = protestNext();
  if (!act) return;
  const shot = game.shot;
  shot.protest = { act, at: now() }; // at = 주심이 반응하기 시작한 때 (신호 그림, 자동 진행 기다리기)
  const note = () => { if (typeof playLogAdd === 'function') playLogAdd({ protest: act, set: match.setNo, ...playLogOver() }); }; // 플레이 기록 (js/core/playlog.js)
  if (act === 'explain') { note(); ui.result(); return; }
  match.cards[act]++;
  if (act === 'yellow') { saveMatch(); note(); ui.result(); return; }
  // 레드카드: 상대가 1점을 얻고 서브해요 (방금 점수를 낸 팀이라 이미 상대 서브권이고, 로테이션은 없어요)
  const { over, matchOver, tech } = applyPoint('opp');
  Object.assign(shot.point, { over, matchOver, tech: tech || shot.point.tech });
  note();
  pointDone();
}
