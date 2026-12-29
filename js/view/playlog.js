// =====================================================================
//  플레이 기록 보내기 화면 (☰ 메뉴 → 📤). 기록을 모으는 곳은 js/core/playlog.js
//  - 메뉴를 열면 파일을 미리 만들어 둬요: 공유 창은 버튼을 누른 바로 그때 열어야 폰에서도 돼요.
//  - 폰은 공유 창(파일에 저장, 다른 앱으로 보내기)도 쓸 수 있고, 어디서나 파일로 저장할 수 있어요.
// =====================================================================

const sendBody = document.getElementById('sendBody');
let sendFile = null;

function sendLine(x) {
  const { hist, over } = playLogResult(x), n = x.rows.filter((r) => r.sc).length;
  return `${fmtSavedAt(x.head.at)} · ${playLogTitle(x)} · ${hist.length ? '세트 ' + hist.map((h) => h.join(':')).join(', ') : '첫 세트 도중'}${over ? '' : ' (안 끝남)'} · 랠리 ${n}번`;
}
// 파일 내용: 사람도 읽을 수 있는 경기 목록 + 자세한 기록 (tools/review-playlog.js 로 읽어요)
function sendText(data, code) {
  return ['🏐 배구 게임 플레이 기록', `만든 때: ${fmtSavedAt(data.at)} · 직접 한 경기 ${data.matches.length}개 · 이적시장 기록 ${data.market.length}개`,
    '', '[직접 한 경기]', ...data.matches.map((x) => '- ' + sendLine(x)),
    '', '[자세한 기록] Claude 는 node tools/review-playlog.js 파일 로 읽어요', code, ''].join('\n');
}
async function renderSend() {
  sendFile = null;
  sendBody.innerHTML = '<p>파일을 준비하고 있어요…</p>';
  try {
    const data = await playLogData();
    const recent = data.matches.slice(-5).reverse().map((x) => `<li>${escapeHtml(sendLine(x))}</li>`).join('');
    const fail = playLogFail ? '<p class="note bad">⚠ 마지막 기록을 저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.</p>' : '';
    if (!data.matches.length && !data.market.length) {
      sendBody.innerHTML = `${fail}<p>아직 모인 기록이 없어요. 경기에서 랠리를 하나 끝내면 여기에 쌓여요.</p>`;
      return;
    }
    const d = new Date(data.at), p = (v) => String(v).padStart(2, '0');
    const name = `volley_log_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.txt`; // 한글 이름은 'download' 로 바뀌는 브라우저가 있어서 영어로
    const file = new File([sendText(data, await playLogCode(data))], name, { type: 'text/plain' });
    const share = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    sendFile = file;
    sendBody.innerHTML = `${fail}<p>모인 기록: <b>경기 ${data.matches.length}개</b> · 랠리 ${data.matches.reduce((s, x) => s + x.rows.filter((r) => r.sc).length, 0)}번 · 파일 크기 ${file.size < 1e5 ? Math.ceil(file.size / 1e3) + 'KB' : (file.size / 1e6).toFixed(1) + 'MB'}</p>
      <div class="gate-btns"><button class="small go" data-send="save">💾 파일로 저장</button>${share ? '<button class="small" data-send="share">📤 공유하기</button>' : ''}</div>
      <p id="sendMsg" class="note"></p>${recent ? `<h3>최근 경기</h3><ul class="note">${recent}</ul>` : ''}`;
  } catch (e) {
    console.warn('플레이 기록 파일을 만들지 못했어요', e);
    sendBody.innerHTML = '<p class="note bad">⚠ 파일을 만들지 못했어요. 페이지를 새로 고친 뒤 다시 열어 주세요.</p>';
  }
}
sendBody.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-send]');
  if (!b || !sendFile) return;
  b.blur();
  const say = (t) => { document.getElementById('sendMsg').textContent = t; };
  if (b.dataset.send === 'share') {
    navigator.share({ files: [sendFile] }).then(() => say('✅ 보냈어요!'), (e) => { if (e.name !== 'AbortError') say('⚠ 공유가 안 돼요. 💾 파일로 저장해 주세요.'); });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(sendFile);
  a.download = sendFile.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  say(`✅ ${sendFile.name} 파일로 저장했어요! Claude 와의 채팅에 올려 주세요.`);
});
