// =====================================================================
//  리그 경기 계산기 (Web Worker: 화면과 따로 돌아서, 계산하는 동안 화면이 멈추지 않아요)
//  - 계산 파일(js/core/)만 불러와서 경기 하나를 랠리 시뮬레이션으로 끝까지 돌리고 결과를 돌려줘요.
//  - 여기는 브라우저 저장소가 없어서, 저장은 하지 않아요 (화면 쪽 게임에는 영향이 없어요).
//  - 고교·대학·실업 경기도 이 계산기를 하나 더 띄워서 해요 (js/view/draft.js amaPump).
//  받는 값: { id, home, away, format(경기 방식), squads(팀별 명단), know(서버 적응도) }  돌려주는 값: { id, res } 또는 { id, error }
// =====================================================================
importScripts(...['storage', 'formats', 'rules', 'serves', 'adapt', 'tosses', 'attackskills', 'attacks', 'hitting', 'blocking', 'cast', 'referee', 'rally', 'match', 'formation', 'coach', 'players', 'ratings', 'newcomers', 'teams', 'corps', 'amateur',
  'squad', 'entry', 'stats', 'scene', 'replay', 'game', 'lineup', 'manager', 'autoplay', 'league'].map((f) => `core/${f}.js`));
clock.now = () => 0; // 진짜 시간은 안 섞고 넘긴 시간(clock.skip)만 써요. 기기가 빠르고 느린 것에 결과가 흔들리지 않게 (tools/simulate.js 와 같아요)
replay.off = true; // 여기서는 랠리를 다시 볼 일이 없어요 (js/core/replay.js)

onmessage = (e) => {
  const { id, home, away, format, squads, know } = e.data;
  try {
    setMatchFormat(format);
    leagueSquads = squads; // 리그의 지금 팀별 명단 (없으면 원래 명단)
    adaptGiven = know || null; // 리그 경기면 선수들이 서로의 서브를 아는지 (js/core/adapt.js)
    postMessage({ id, res: simMatchNow(home, away) });
  } catch (err) {
    postMessage({ id, error: String(err && err.message || err) });
  }
};
