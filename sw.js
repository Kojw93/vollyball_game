// =====================================================================
//  늘 최신 파일로 열기 (Service Worker: 브라우저가 파일을 가져올 때 중간에서 도와줘요)
//  - 브라우저는 게임 파일을 10분쯤 기억해 둬요. 업데이트 직후에는 예전 파일과 새 파일이 섞여서 에러가 날 수 있어요.
//  - 그래서 파일마다 "바뀌었나요?"를 서버에 먼저 물어봐요. 안 바뀐 파일은 다시 내려받지 않고 기억해 둔 것을 써요.
//  - 그림(img/)은 수백 장이라 물어보지 않아요 (여는 게 느려져서). 그림만은 업데이트 뒤 10분쯤 예전 것이 보일 수 있어요.
//  - 리그 경기 계산기(js/sim-worker.js)가 불러오는 파일도 여기를 지나가요.
//  - 시작은 js/view/fresh.js
// =====================================================================
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || /\.(png|jpg|webp)$/.test(url.pathname)) return;
  e.respondWith(latest(e.request).catch(() => fetch(e.request))); // 인터넷이 끊겼으면 기억해 둔 파일로
});
async function latest(req) {
  const r = await fetch(req, { cache: 'no-cache' });
  if (r.type !== 'basic' || r.status !== 200) return r;
  const headers = new Headers(r.headers);
  headers.set('cache-control', 'no-cache'); // 열려 있는 탭도 다음에 열 때 다시 물어보게
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers });
}
