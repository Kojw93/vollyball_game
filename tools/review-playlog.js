// =====================================================================
//  플레이 기록 읽기 (게임의 ☰ 메뉴 → 📤 플레이 기록 보내기 로 만든 파일)
//  사용법:  node tools/review-playlog.js 파일 [--match=번호] [--team=our|opp] [--mine] [--json=저장할 파일]
//    안 붙이면 모든 경기를 더해서 요약해요. --match=2 는 두 번째 경기만, --mine 은 자동 진행 없이 직접 한 랠리만
//    --team=our 면 우리 공격(상대 수비)만, opp 면 상대 공격(우리 수비)만 자세히
//    --json 은 압축을 푼 데이터를 그대로 저장해요 (더 자세히 볼 때. 줄임말 뜻은 js/core/playlog.js 맨 위)
//  서로 다른 때 만든 파일에는 같은 경기가 또 들어 있어요. 가장 나중 파일 하나만 읽으면 돼요
// =====================================================================
const fs = require('fs');
const zlib = require('zlib');

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
const opt = (n) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
if (!file) { console.log('사용법: node tools/review-playlog.js 파일 [--match=번호] [--team=our|opp] [--mine] [--json=저장할 파일]'); process.exit(1); }
const code = /VBP1(z?):([A-Za-z0-9+/=]+)/.exec(fs.readFileSync(file, 'utf8'));
if (!code) { console.error('이 파일에는 플레이 기록이 없어요'); process.exit(1); }
const raw = Buffer.from(code[2], 'base64');
const data = JSON.parse((code[1] ? zlib.inflateRawSync(raw) : raw).toString('utf8'));
if (opt('json')) { fs.writeFileSync(opt('json'), JSON.stringify(data)); console.log('저장했어요:', opt('json')); process.exit(0); }

const pc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const day = (t) => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
const SHOT = { cross: '크로스', straight: '스트레이트', shortCross: '숏크로스', tip: '팁', roll: '연타' };
// 다시 시작한 세트(again)는 앞의 것을 버려요
function clean(rows) {
  let out = [];
  for (const r of rows) { if (r.again) out = out.filter((x) => x.set !== r.again); else out.push(r); }
  return out;
}
const only = opt('match'), mine = process.argv.includes('--mine');
const matches = data.matches.map((m, i) => ({ ...m, no: i + 1, rows: clean(m.rows) })).filter((m) => !only || m.no === Number(only));

console.log(`만든 때 ${day(data.at)} (UTC) · 경기 ${data.matches.length}개 · 이적시장 기록 ${data.market.length}개\n`);
for (const { no, head: h, rows } of matches) {
  const ra = rows.filter((r) => r.sc), sets = rows.filter((r) => r.over).map((r) => r.end.join(':')), end = rows.find((r) => r.mo);
  const au = [0, 1, 2].map((k) => ra.filter((r) => r.au === k).length);
  console.log(`${no}. ${day(h.at)} ${h.our.name} vs ${h.opp.name} [${h.league ? h.league.year + ' ' + h.league.name : h.type}${h.format === 'speed' ? ', 스피드' : ''}] 세트 ${sets.join(', ') || '-'} ${end ? (end.mo === 'our' ? '승' : '패') : '(안 끝남)'}`
    + ` · 랠리 ${ra.length} (직접 ${au[0]}, 자동 관전 ${au[1]}, 결과만 ${au[2]})`);
  for (const t of [h.our, h.opp]) {
    if (!t.en) continue; // 엔트리가 생기기 전에 한 경기
    const nm = (i) => t.players[i][2], out = t.players.map((_, i) => i).filter((i) => !t.en.list.includes(i));
    console.log(`   ${t.name} 엔트리 ${t.en.list.length}명 · 리베로 ${t.en.lib.map((i) => nm(i) + (t.players[i][3] === 'L' ? '' : `(원래 ${t.players[i][3]})`)).join(', ') || '없음'}${out.length ? ` · 빠진 선수 ${out.map(nm).join(', ')}` : ''}`);
  }
}

// ---------- 모든 랠리를 한 줄로: 선수 번호를 이름으로 ----------
const rallies = matches.flatMap(({ head, rows }) => rows.filter((r) => r.sc && (!mine || !r.au)).map((r) => ({ ...r, head })));
// 포지션은 그 경기에서 맡은 것으로: 리베로로 나온 다른 포지션 선수, 일반 선수로 나온 리베로를 구별해요
const posOf = (t, p) => { const pos = t.players[p][3], lib = t.en && t.en.lib.includes(p); return !t.en || lib === (pos === 'L') ? pos : lib ? `${pos}→리베로` : 'L→일반'; };
const man = (r, t, p) => { const q = r.head[t].players[p]; return q ? { name: q[2], pos: posOf(r.head[t], p), team: r.head[t].name } : { name: '?', pos: '?', team: '' }; };
const count = (map, key, add) => { const o = (map[key] ||= {}); for (const [k, v] of Object.entries(add)) o[k] = (o[k] || 0) + Number(v || 0); };
const show = (title, map, line, min = 1) => {
  const L = Object.entries(map).filter(([, o]) => o.n >= min).sort((a, b) => b[1].n - a[1].n);
  if (!L.length) return;
  console.log(`\n[${title}]`);
  for (const [k, o] of L) console.log(`  ${k}: ${line(o)}`);
};

// ---------- 우리 지시 ----------
const od = {};
for (const r of rallies) {
  const o = r.od, won = r.win === 'our', c = (k) => count(od, k, { n: 1, won });
  c(`시스템 ${o.sys}`); c(`수비 대형 ${o.def}`);
  if (r.sv === 'our') c(`서브 지시 ${{ spot: '지정', auto: '자율', hand: '선수 모드' }[o.sv] || o.sv}`);
  c(`공격 지시 ${o.a1 ? `1순위 ${o.a1}${o.a2 ? `, 2순위 ${o.a2}` : ''}` : '없음'}`);
  c(`상대 공격 예측 ${o.g || '없음'}`);
}
show('우리 지시마다 랠리를 이긴 비율', od, (o) => `${o.n}번, ${pc(o.won, o.n)}`);

// ---------- 팀마다 ----------
for (const T of ['our', 'opp']) {
  if (opt('team') && opt('team') !== T) continue;
  const D = T === 'our' ? 'opp' : 'our', N = T === 'our' ? '우리' : '상대';
  const srv = {}, rec = {}, atk = {}, route = {}, hitter = {}, how = {}, digger = {}, by = {}, guess = {};
  for (const r of rallies) {
    if (r.sv === T) count(srv, `${r.srv.id} ${r.srv.mode}`, { n: 1, ace: r.srv.res === 'ace', err: ['err', 'net', 'out'].includes(r.srv.res) });
    r.ev.forEach((e, k) => {
      if (e.k === 'rec' && e.t === T) { const p = man(r, T, e.p); count(rec, `${p.name}(${p.pos})`, { n: 1, ok: e.g === '#', bad: e.g === '=' }); }
      if (e.k !== 'atk' || e.t !== T) return;
      const a = { n: 1, kill: e.res === 'kill', err: e.res === 'err', blk: e.res === 'blocked' };
      const p = man(r, T, e.p), side = !e.from ? '' : e.from[0] > 6 ? '레프트' : e.from[0] < 3 ? '라이트' : '가운데', path = `${side} ${SHOT[e.sh] || e.nm}`;
      count(atk, e.nm, a); count(route, path, a); count(hitter, `${p.name}(${p.pos})`, a); count(guess, e.pr ? (e.pk > 0 ? '예측 맞음' : '예측 틀림') : '예측 없음', a);
      const set = r.ev.slice(0, k).reverse().find((x) => x.k === 'set');
      if (set && set.t === T && set.how) count(how, set.how, a);
      // 누가 받았는지 (블록에 맞고 온 공은 빼요): 다음 수비, 또는 아무도 못 받았으면 가장 가까웠던 선수
      const next = r.ev.slice(k + 1).find((x) => !['blkA', 'foul'].includes(x.k));
      const dig = next && next.k === 'dig' && next.t === D && next.kd !== 'soft' ? next : null;
      const who = dig ? man(r, D, dig.p) : e.near != null ? man(r, D, e.near) : null;
      if (!who) return;
      const up = !!(dig && dig.ok);
      count(digger, `${who.name}(${who.pos})`, { n: 1, up });
      count((by[path] ||= {}), `${who.name}(${who.pos})`, { n: 1, up });
    });
  }
  const A = (o) => `${o.n}번, 성공 ${pc(o.kill, o.n)}, 범실 ${pc(o.err, o.n)}, 차단 ${pc(o.blk, o.n)}`;
  console.log(`\n===== ${N} 팀 =====`);
  show('서브', srv, (o) => `${o.n}번, 에이스 ${pc(o.ace, o.n)}, 범실 ${pc(o.err, o.n)}`);
  show('리시브', rec, (o) => `${o.n}번, 정확 ${pc(o.ok, o.n)}, 실패 ${pc(o.bad, o.n)}`);
  show('공격 유형', atk, A);
  show('공격 코스', route, A);
  show('때린 선수', hitter, A);
  show('토스를 누가 정했는지', how, A);
  show('받는 팀의 예측', guess, A);
  show('받는 팀에서 받은 선수', digger, (o) => `${o.n}번, 살림 ${pc(o.up, o.n)}`);
  console.log('\n[코스마다 받은 선수]');
  for (const [path, m] of Object.entries(by)) {
    const all = Object.values(m).reduce((s, o) => s + o.n, 0);
    console.log(`  ${path} ${all}번: ` + Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, o]) => `${k} ${pc(o.n, all)} (살림 ${pc(o.up, o.n)})`).join(', '));
  }
}

// ---------- 이적시장 ----------
if (data.market.length && !only) {
  console.log('\n[이적시장: 우리 팀이 낀 소식과 부른 금액]');
  const nm = (x, id) => (x.nm && x.nm[id]) || id;
  for (const x of data.market) {
    if (x.type !== 'offer' && x.type !== 'undo' && x.from !== x.my && x.to !== x.my) continue;
    const what = x.type === 'offer' ? `제안 ${nm(x, x.id)} ${x.round}차: ${x.total != null ? `${x.total}만원` : `${x.usd}만달러`} (원하는 금액 ${x.ask})`
      : x.type === 'undo' ? '시즌을 처음부터 다시 (앞의 이번 시즌 이적은 없던 일)'
        : x.type === 'trade' ? `trade ${x.from} ${x.give.map((i) => nm(x, i)).join(', ')} ↔ ${x.to} ${x.get.map((i) => nm(x, i)).join(', ')}`
          : `${x.type} ${nm(x, x.id)} ${x.from || ''} → ${x.to || ''}${x.total ? ` ${x.total}만원` : ''}`;
    console.log(`  ${x.year} ${what}`);
  }
}
