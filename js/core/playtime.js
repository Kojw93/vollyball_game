// =====================================================================
//  플레이 타임: 이 기기에서 게임을 켜 두고 본 시간 (화면과 시계는 js/view/playtime.js)
//  - 서버가 없어서 기기마다 따로 쌓아요. 다른 기기 시간은 짧은 코드로 옮겨 와서 더해요.
//  - 코드에는 "그 기기의 번호 + 지금까지 모두 몇 분"이 들어 있어요. 기기마다 가장 긴 시간 하나만 두니까,
//    같은 코드나 새 코드를 여러 번 넣어도 두 번 더해지지 않아요.
//  - 세이브 슬롯과 상관없이 저장해요 (슬롯을 지워도 남아요). 시작 화면은 save 를 꺼 둬서 rawSet 으로 바로 저장해요.
// =====================================================================
const PT_KEY = 'vb_playtime_v1';
const PT_GAP = 60000; // 이보다 오래 비었으면 (컴퓨터가 잠들었을 때 등) 그 사이는 안 세요
const PT_ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // 헷갈리는 I L O U 는 안 써요
const PT_DEV = 2 ** 19;  // 기기 번호 개수
const PT_MIN = 2 ** 20;  // 코드에 담을 수 있는 분 (약 1만 7천 시간)

// { id 기기 번호, phone 폰인지, ms 이 기기 시간, last 마지막으로 센 시각, others: { 번호: { phone, min, at } } }
// 탭을 두 개 열어도 맞게, 늘 저장된 것을 새로 읽고 고쳐서 바로 저장해요
function ptLoad(phone = false) {
  let d = null;
  try { d = JSON.parse(rawGet(PT_KEY)); } catch (e) { /* 새로 시작 */ }
  if (d && Number.isInteger(d.id)) return d;
  d = { id: Math.floor(Math.random() * PT_DEV), phone, ms: 0, last: 0, others: {} };
  ptSave(d);
  return d;
}
function ptSave(d) { rawSet(PT_KEY, JSON.stringify(d)); }

// from ~ now 를 더해요. 다른 탭이 이미 센 시간(last 까지)은 빼요
function ptAdd(from, now) {
  if (now <= from || now - from > PT_GAP) return;
  const d = ptLoad();
  const start = d.last > now ? from : Math.max(from, d.last); // last 가 미래면 기기 시계를 뒤로 돌린 거예요
  d.ms += now - start;
  d.last = now;
  ptSave(d);
}

const ptMinutes = (d) => Math.min(PT_MIN - 1, Math.floor(d.ms / 60000));
const ptTotal = (d) => ptMinutes(d) + Object.values(d.others).reduce((s, o) => s + o.min, 0);
function ptText(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return min < 1 ? '1분 미만' : [h ? `${h}시간` : '', m ? `${m}분` : ''].filter(Boolean).join(' ');
}

// 코드 10글자: 폰/PC·기기 번호 4글자 + 분 4글자 + 잘못 적었는지 확인하는 2글자
function ptDigits(v, n) { let s = ''; for (let i = 0; i < n; i++) { s = PT_ABC[v % 32] + s; v = Math.floor(v / 32); } return s; }
function ptCheck(s) { let c = 7; for (const ch of s) c = (c * 37 + PT_ABC.indexOf(ch)) % 1021; return ptDigits(c, 2); }
function ptCode(d) {
  const s = ptDigits(d.id + (d.phone ? PT_DEV : 0), 4) + ptDigits(ptMinutes(d), 4);
  const all = s + ptCheck(s);
  return `${all.slice(0, 5)}-${all.slice(5)}`;
}
function ptRead(text) {
  const s = String(text).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[\s-]/g, '');
  if (s.length !== 10 || [...s].some((ch) => !PT_ABC.includes(ch)) || ptCheck(s.slice(0, 8)) !== s.slice(8)) return null;
  const num = (t) => [...t].reduce((v, ch) => v * 32 + PT_ABC.indexOf(ch), 0);
  const dev = num(s.slice(0, 4));
  return { id: dev % PT_DEV, phone: dev >= PT_DEV, min: num(s.slice(4, 8)) };
}
// 다른 기기 코드 넣기: 'bad' 틀린 코드 / 'self' 이 기기 코드 / 'old' 이미 넣은 시간 / 'ok'
function ptEnter(text, now) {
  const c = ptRead(text), d = ptLoad();
  if (!c) return 'bad';
  if (c.id === d.id) return 'self';
  const o = d.others[c.id];
  if (o && c.min <= o.min) return 'old';
  d.others[c.id] = { phone: c.phone, min: c.min, at: now };
  ptSave(d);
  return 'ok';
}
function ptRemove(id) { const d = ptLoad(); delete d.others[id]; ptSave(d); }
