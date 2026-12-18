// =====================================================================
//  서브 리시브 대형 표 검사 (js/core/formation.js)
//  - 6개 로테이션 자리 표가 오버랩 규칙(앞뒤·좌우 순서)을 지키는지 확인해요.
//  사용법: node tools/check-formation.js
// =====================================================================
const { receiveFormation, overlapProblem } = require('../js/core/formation.js');

let bad = 0;
const rot = [0, 1, 2, 3, 4, 5]; // slot k 가 (k+1)번 자리
for (const zone of [1, 6, 5, 4, 3, 2]) {
  const players = rot.map((k) => ({ pos: k === zone - 1 ? 'S' : 'OH' }));
  const f = receiveFormation('5-1', players, rot);
  const err = overlapProblem(rot.map((s) => f.recv[s]));
  if (err) bad++;
  console.log(`로테이션 ${f.rotNo} (세터 ${zone}번 자리): ${err || '오버랩 규칙 OK'}`);
}
process.exit(bad ? 1 : 0);
