// =====================================================================
//  큰 저장소 파일 (IndexedDB: 브라우저 안의 큰 저장소, 보통 수백 MB 이상)
//  - 리그 시즌처럼 큰 것만 여기에 넣어요 (js/core/history.js). 작은 저장은 그대로 js/core/storage.js (localStorage, 약 5MB)
//  - localStorage 와 달리 저장·불러오기가 "잠깐 뒤에" 끝나요. 그래서 결과를 Promise 로 돌려줘요.
//  - 슬롯마다 랜덤 번호(vb_bigid_v1)를 하나 정하고 저장 이름 앞에 붙여요. 슬롯을 지우면 번호가 사라지고,
//    주인 없는 저장은 다음에 게임을 열 때 치워요 (bigClean). 새 게임이 지운 게임 것을 읽는 일이 없어요.
// =====================================================================

const BIG_STORE = 'kv';
let bigError = ''; // 저장소를 못 열었을 때 화면에 보여줄 말
const bigMemory = typeof indexedDB === 'undefined' ? new Map() : null; // 브라우저가 아닌 곳(tools/ 시뮬레이터): 저장하지 않고 기억만 해요
let bigDb = null;
function bigOpen() {
  bigDb ||= new Promise((ok, no) => {
    const r = indexedDB.open('vb_big', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(BIG_STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return bigDb;
}
const bigRange = (prefix) => IDBKeyRange.bound(prefix, prefix + '\uffff');
async function bigRead(ask) {
  const st = (await bigOpen()).transaction(BIG_STORE).objectStore(BIG_STORE);
  const r = ask(st);
  return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
// 하나 읽기 / 이름이 prefix 로 시작하는 것 모두 읽기 (이름 순서대로)
const bigGet = async (key) => (bigMemory ? bigMemory.get(key) : bigRead((st) => st.get(key)));
const bigList = async (prefix) => (bigMemory ? [...bigMemory.keys()].filter((k) => k.startsWith(prefix)).sort().map((k) => bigMemory.get(k))
  : bigRead((st) => st.getAll(bigRange(prefix))));
// 여러 개를 한꺼번에 저장하고 지우기: puts = [[이름, 값]], dels = [이름]
//  전부 되거나 전부 안 돼요. 성공하면 true, 공간이 모자라는 등으로 실패하면 false (먼저 부른 것이 먼저 저장돼요)
async function bigWrite(puts, dels = []) {
  if (bigMemory) { puts.forEach(([k, v]) => bigMemory.set(k, clone(v))); dels.forEach((k) => bigMemory.delete(k)); return true; }
  try {
    const tx = (await bigOpen()).transaction(BIG_STORE, 'readwrite');
    const done = new Promise((ok) => { tx.oncomplete = () => ok(true); tx.onabort = () => ok(false); });
    const st = tx.objectStore(BIG_STORE);
    puts.forEach(([k, v]) => st.put(v, k));
    dels.forEach((k) => st.delete(k));
    if (tx.commit) tx.commit(); // 바로 마무리해서, 곧바로 창을 닫아도 저장되게
    return await done;
  } catch (e) { return false; }
}

// 슬롯의 저장 번호 (없으면 새로 정해요)
function bigId() {
  let id = load('vb_bigid_v1', null);
  if (!id) { id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); save('vb_bigid_v1', id); }
  return id;
}
// 지운 슬롯이 남긴 저장 치우기
async function bigClean() {
  if (bigMemory) return;
  const keys = await bigRead((st) => st.getAllKeys());
  const alive = Array.from({ length: SLOT_COUNT }, (_, i) => slotLoad(i + 1, 'vb_bigid_v1'));
  const dead = keys.filter((k) => !alive.includes(k.split('/')[0]) && !k.startsWith('play/')); // play/ = 플레이 기록 (js/core/playlog.js). 슬롯을 지워도 남겨요
  if (dead.length) await bigWrite([], dead);
}
