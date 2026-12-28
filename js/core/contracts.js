// =====================================================================
//  연봉 · 계약 파일 (리그 규칙과 계산만 해요. 화면은 js/view/market.js, 이적시장은 js/core/market.js)
//  - 실제 V-리그 여자부 2026-27 시즌 국내 선수 연봉·옵션 (단위: 만원)
//    출처: 사용자가 준 "구단별 연봉과 샐러리캡" 캡처(2026-12-28). 그 뒤 팀을 옮긴 선수는 지금 팀에 넣었어요.
//    ~ 가 붙은 금액은 자료가 없어서 능력치를 보고 정한 임시값이에요 (팀 샐러리캡을 안 넘게).
//  - 외국인(F)·아시아쿼터(A)는 달러(만 달러)이고 샐러리캡에 안 들어가요. 출처: 스타뉴스 2026-05-10, 나무위키 각 구단 2026-27 시즌 문서
//  - 숫자 뒤의 /n = FA 까지 남은 시즌 수 (이번 시즌 포함), * = 2026년 봄에 FA 계약을 한 선수
//    출처: KOVO 공식 홈페이지 선수 이력(드래프트 해, FA 계약 해)과 시즌별 출전 경기 수 (2026-12-28 확인).
//    첫 FA 는 6시즌, 그다음부터는 3시즌이고 경기의 40% 이상 나온 시즌만 세어서 계산했어요.
//  - 슬롯의 리그마다 "장부"(book)에 지금 누가 어느 팀인지와 계약을 적어 둬요. 팀 만들기(teams.js buildTeam)가 이걸 봐요.
// =====================================================================

const CONTRACT_RULES = {
  // 시즌마다 바뀌는 돈 규칙 (만원). 없는 해는 그 전 해와 같아요
  //  base 팀 샐러리캡(연봉 합), opt 팀 옵션캡, pBase·pOpt 선수 한 명의 연봉·옵션 상한, roster 국내 선수 정원, asia 아시아쿼터 보유 수 (외국인은 1명)
  //  출처: KOVO 이사회 2025-12-10 (2026-27), 2026-12-14 (2027-28 · 2028-29). 2029년부터는 아직 몰라서 2028-29 와 같게 둬요
  CAPS: {
    2026: { base: 210000, opt: 60000, pBase: 42000, pOpt: 12000, roster: 20, asia: 1 },
    2027: { base: 180000, opt: 60000, pBase: 36000, pOpt: 12000, roster: 21, asia: 2 },
  },
  FA_FIRST: 6, FA_AGAIN: 3,   // 처음 FA 가 되기까지 / FA 계약 뒤 다시 FA 가 되기까지 채워야 하는 시즌 수
  FA_SETS: 0.4,               // 팀 전체 세트의 40% 이상 뛰어야 그 시즌을 채운 거예요 (2026-12-14 이사회)
  MIN_PAY: 3000,              // 새로 계약할 때 가장 적은 금액 (임시: 연봉표에서 가장 적은 금액)
  MIN_TEAM: 14,               // 팀에 꼭 있어야 하는 선수 수, 외국인 포함 (임시)
  MIN_POS: { S: 1, OH: 2, OP: 1, MB: 2, L: 1 }, // 포지션마다 꼭 있어야 하는 수 (선발을 채울 수 있게)
  // FA 등급: 직전 시즌 연봉으로 나눠요 (만원). cash = 보상금이 연봉의 몇 배인지, player = 보상선수를 데려올 때의 보상금
  GRADES: [
    { id: 'A', over: 10000, cash: 3, player: 2 }, // 1억 초과: 연봉 200% + 보상선수 1명, 또는 300% (원래 팀이 골라요)
    { id: 'B', over: 4999, cash: 3 },             // 5천만~1억: 300%
    { id: 'C', over: -1, cash: 1.5 },             // 5천만 미만: 150%
  ],
  PROTECT: 6, // 보상선수로 못 데려가게 묶는 선수 수 (새로 온 FA 선수도 여기에 넣어야 해요)
};
const CONTRACT_DATA = {
  hk: `4 서채현 4500+500/5, 6 이고은 36000+2000/3, 13 박혜진 6000+1000/4, 33 이나연 6000+3500/1, 1 김다은 7000+2000/2, 7 최은지 8000+1000/1,
    14 정윤주 7000+1900/2, 15 박민지 6000+1000/3*, 18 이신영 3500+300/6, 19 표승주 16000+4000/3*, 22 노윤아 ~2900+0/6, 71 문지윤 7000+1000/2,
    11 김수지 12000+8000/3*, 9 변지수 6300+500/4, 17 정호영 42000+12000/3*, 21 임혜림 5000+1200/3, 3 신연경 20000+10000/2, 5 홍수화 ~2900+0/6,
    16 고민지 ~2900+0/1, 20 박수연 6000+1000/2, 24 강민주 ~2900+0/6,
    2 자스티스 A17, 23 킨델란 F25`,
  gs: `3 이윤신 5000+500/4, 6 최윤영 5000+0/6, 14 김지원 20000+0/1, 15 박사랑 7000+1000/2, 19 유서연 35000+5000/2, 11 김주향 15000+10000/3,
    12 이주아 5500+0/5, 13 박은빈 ~3600+0/6, 16 오해솔 ~3600+0/6, 17 김미연 11000+2000/1, 18 권민지 21000+4000/2, 1 최가은 8000+2000/2,
    4 서채원 6500+1000/4, 10 최유림 6000+1000/5, 54 오세연 10000+5000/2, 2 김효임 4800+0/5, 47 한수진 15000+10000/3*,
    26 타나차 A17, 5 실바 F30`,
  ex: `3 김다은 6500+1000/4, 6 이윤정 12000+1000/1, 7 손혜진 3000+500/6, 19 이수연 4500+500/5, 1 박윤서 3000+500/6, 9 박정아 15000+3000/3*,
    18 김세인 10000+500/1, 97 강소휘 50000+30000/1, 11 김세빈 13000+1500/3, 13 이지윤 7000+1000/5, 15 김현아 ~3000+0/6, 16 오은채 ~3000+0/6,
    17 김현지 4500+500/6, 20 유다은 ~3900+0/6, 12 문정원 35000+5000/3*, 21 나민지 ~3400+0/6,
    10 마미 A~15, 99 모마 F30`,
  hd: `3 김다인 42000+12000/3*, 6 김사랑 4500+500/5, 23 김윤우 ~3000+0/5, 99 구솔 4000+0/5, 1 이예림 12000+2000/1, 2 이채영 4200+500/6,
    13 정지윤 35000+20000/1, 19 정가영 ~4000+0/6, 20 이민영 3000+0/6, 28 이한비 10000+0/3*, 9 나현수 10000+2000/1, 10 배유나 20000+5000/3*,
    11 강서우 4300+500/6, 15 김희진 9000+2000/1, 17 김수현 3000+500/6, 5 이영주 10000+0/1, 8 김연견 24000+8000/3*, 18 한미르 8000+1000/3*,
    21 조던 F25, 88 메가 A17`,
  ibk: `3 박은서 8000+2000/4, 10 오드리박 ~5700+0/6, 5 김하경 13500+2210/1, 17 최연진 4500+500/6, 11 육서영 25000+5000/2, 1 이소영 10000+5000/2,
    15 황민경 7000+3000/3*, 16 전수민 5000+500/6, 13 최정민 23000+2000/1, 2 이주아 33000+7210/1, 6 곽도연 ~3900+0/6, 12 김채연 10000+3000/2,
    21 하예지 4800+0/6, 8 임명옥 15000+5000/2, 14 김채원 12000+3000/3*, 20 정솔민 4000+500/6, 25 남은서 4000+0/6,
    7 미와 A15, 19 빅토리아 F30`,
  kgc: `3 염혜선 18000+2000/3*, 11 김다솔 ~3000+0/2, 19 최서현 7000+1000/5, 1 오세인 ~4800+0/6, 4 전다빈 5300+700/6, 10 박혜민 16000+4000/1,
    12 김지윤 4200+200/6, 23 박여름 6000+1000/5, 24 곽선옥 5500+500/5, 16 신은지 5800+700/4, 6 박은진 33000+10000/1, 15 이선우 23000+2000/3*,
    18 이지수 6000+500/4, 2 김아중 ~3000+0/6, 5 노란 17000+3000/1, 8 도수빈 10000+4000/3*, 20 최효서 5300+700/3,
    17 종휘 A15, 13 부키리치 F30`,
  soop: `6 김미주 ~3100+0/6, 7 김주솔 ~3100+0/6, 15 박수빈 4000+1000/4, 23 이원정 12000+0/1, 3 이혜수 ~3000+0/6, 10 고의정 7500+1000/1,
    11 전새얀 5000+500/3*, 12 송은채 3500+500/6, 13 박은서 12000+0/1, 17 고예림 30000+7000/2, 22 서지혜 4000+500/4, 8 박연화 3500+1000/3,
    5 임주은 4000+500/6, 18 김서영 3500+1000/6, 77 하혜진 14000+4000/2, 4 한다혜 27000+3000/1, 20 전하리 3500+1000/3, 21 유가람 6000+500/4,
    2 오드리아나 F25, 16 이즈쉬에 A15`,
};

const capOf = (year) => CONTRACT_RULES.CAPS[Math.max(...Object.keys(CONTRACT_RULES.CAPS).map(Number).filter((y) => y <= year))];
const gradeOf = (pay) => CONTRACT_RULES.GRADES.find((g) => pay > g.over);

// 원래 명단의 계약: { 팀 id: [선수 계약] }
//  선수 계약 = { id: 선수 고유 이름('hk:4' = 원래 팀:등번호), num: 지금 등번호, k: 'D' 국내 | 'F' 외국인 | 'A' 아시아쿼터,
//    pay 연봉, opt 옵션 (만원, 외국인은 usd 만 달러, yr 한국 몇 번째 시즌인지: 상한보다 많이 받으면 2년차부터로 봐요), need: FA 까지 남은 시즌, est: 금액이 임시값인지, fa26: 2026 봄에 FA 계약,
//    gone: 시즌 중에 떠난 선수 (이번 시즌 기록에 이름을 보여주려고 남겨 둬요), cut: 그중에서 방출된 선수 }
function originalSquads() {
  const out = {};
  for (const [team, txt] of Object.entries(CONTRACT_DATA)) {
    out[team] = txt.split(',').map((s) => {
      const [num, name, money] = s.trim().split(/\s+/);
      const id = `${team}:${num}`;
      if (!personOf(id) || personOf(id).name !== name) throw new Error('계약표와 명단이 달라요: ' + s);
      const est = money.includes('~') ? { est: true } : {};
      const m = money.replace('~', '');
      if (/^[FA]/.test(m)) return { id, num: +num, k: m[0], usd: +m.slice(1), yr: +m.slice(1) > (m[0] === 'F' ? 25 : 15) ? 2 : 1, ...est };
      const [, pay, opt, need, fa] = m.match(/^(\d+)\+(\d+)\/(\d)(\*?)$/);
      return { id, num: +num, k: 'D', pay: +pay, opt: +opt, need: +need, ...est, ...(fa ? { fa26: true } : {}) };
    });
  }
  return out;
}

// ---------- 장부 (리그 슬롯마다 하나) ----------
//  { year: 어느 시즌 계약인지, squads, start: 2026-27 오프시즌부터('first') 시작했는지 바로 1라운드부터('second') 시작했는지,
//    out: 이번 시즌에 계약을 못 한 선수들, cash: { 팀: FA 보상금 받은 것 - 준 것 }, log: [소식],
//    market: 열려 있는 이적시장 (js/core/market.js), undo: 이적시장을 열기 전 모습 (시즌을 다시 시작하면 되돌려요),
//    pool: 외국인 교체 후보, swaps: { 팀: { F, A } } 이번 시즌에 쓴 교체 횟수, swapRound: CPU 교체를 확인한 라운드, made: 지어낸 선수 수, seed: 리그마다 다른 글자 }
const FIRST_BOOK_YEAR = 2026;
let book = null;
function newBook(year = FIRST_BOOK_YEAR, start = 'second') {
  return { year, start, squads: originalSquads(), out: [], cash: {}, log: [], market: null, undo: null,
    pool: null, swaps: {}, swapRound: 1, made: { F: 0, A: 0 }, seed: Math.random().toString(36).slice(2, 6) };
}
// 장부를 바꾼 뒤에는 꼭 불러요: 저장하고, 팀 만들기가 새 명단을 보게 해요
function saveBook() {
  save('vb_book_v1', book);
  leagueSquads = book && book.squads;
}
if (slotType(activeSlot) === 'league') {
  book = load('vb_book_v1', null);
  leagueSquads = book && book.squads; // 장부가 없는 예전 리그 저장은 원래 명단 그대로예요
}

// 팀의 지금 계약 목록 (떠난 선수는 빼요)
const squadNow = (team, squads = book.squads) => squads[team].filter((c) => !c.gone);
const domestic = (team, squads) => squadNow(team, squads).filter((c) => c.k === 'D');
// 팀 돈 계산 { pay 연봉 합, opt 옵션 합, n 국내 선수 수, all 전체 선수 수 }
function payroll(team, squads = book.squads) {
  const d = domestic(team, squads);
  return { pay: d.reduce((s, c) => s + c.pay, 0), opt: d.reduce((s, c) => s + c.opt, 0), n: d.length, all: squadNow(team, squads).length };
}
// 명단에 있는 선수 한 명 { ...선수 정보, 능력치 } (능력치는 원래 표의 값)
const playerCache = {};
const playerOf = (id) => (playerCache[id] ||= makePlayer(personOf(id)));

// 능력치로 본 몸값 (연봉, 만원). 실제 연봉표의 국내 선수로 맞춘 식이에요: 같은 포지션 평균보다 좋을수록 몇 배씩 비싸져요
//  (연봉과의 상관 0.75). 샐러리캡이 줄면 같은 비율로 싸져요
const PRICE = { MID: 8300, STEP: 0.526 };
let priceStat = null;
function skillZ(id) {
  if (!priceStat) {
    priceStat = {};
    for (const pos of TEAM_POS_ORDER) {
      const v = Object.values(originalSquads()).flat().filter((c) => c.k === 'D').map((c) => playerOf(c.id)).filter((p) => p.pos === pos).map(starterScore);
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      priceStat[pos] = { m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) };
    }
  }
  const p = playerOf(id), s = priceStat[p.pos];
  return (starterScore(p) - s.m) / s.sd;
}
const to100 = (v) => Math.round(v / 100) * 100;
const capScale = (year) => capOf(year).base / capOf(FIRST_BOOK_YEAR).base;
const priceOf = (id, year = book.year) => Math.max(CONTRACT_RULES.MIN_PAY, to100(PRICE.MID * Math.exp(PRICE.STEP * skillZ(id)) * capScale(year)));

if (typeof module !== 'undefined') module.exports = { CONTRACT_RULES, CONTRACT_DATA };
