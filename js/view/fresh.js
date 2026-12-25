// 업데이트 뒤에 예전 파일과 새 파일이 섞이지 않게, 늘 최신 파일인지 확인하고 열어요 (sw.js). 파일을 바로 열었을 때(file://)는 안 써요
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
