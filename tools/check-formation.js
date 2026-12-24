// =====================================================================
//  서브 때 자리 검사 (js/core/formation.js "서브 때 자리 규칙")
//  - 받는 팀: 6개 로테이션 자리 표가 오버랩 규칙(앞뒤·좌우 순서)을 지키는지
//  - 서브 팀: 앞줄 선수가 같은 줄 뒷줄 선수보다 네트에 가까운지 (좌우 순서는 자유)
//  사용법: node tools/check-formation.js
// =====================================================================
const { receiveFormation, overlapProblem, defBase } = require('../js/core/formation.js');

let bad = 0;
const rot = [0, 1, 2, 3, 4, 5]; // slot k 가 (k+1)번 자리
for (const zone of [1, 6, 5, 4, 3, 2]) {
  const players = rot.map((k) => ({ pos: k === zone - 1 ? 'S' : 'OH' }));
  const f = receiveFormation('5-1', players, rot);
  const err = overlapProblem(rot.map((s) => f.recv[s]));
  const base = defBase(f.roles, [1, 2, 3]); // 2·3·4번 자리가 앞줄
  const back = [[4, 5], [3, 6], [2, 1]].filter(([a, b]) => !(base[a - 1].y > base[b - 1].y));
  if (err || back.length) bad++;
  console.log(`로테이션 ${f.rotNo} (세터 ${zone}번 자리): 받는 팀 ${err || 'OK'} / 서브 팀 ${back.length ? '앞뒤 순서 틀림 ' + back.join(' ') : 'OK'}`);
}
process.exit(bad ? 1 : 0);
