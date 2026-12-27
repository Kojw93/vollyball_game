// 홈 화면 아이콘(배구공) 그리기: node tools/app-icon.js  → img/icon/*.png
// 색이나 모양을 바꾸고 싶으면 아래 SVG 를 고치고 다시 돌리면 돼요. (playwright 필요)
const { chromium } = require('playwright');
const path = require('path');

// 공 무늬: 가운데에서 휘어 나가는 줄 3개로 세 칸을 나누고, 칸마다 나란한 줄 2개. 한 칸을 그려 120도씩 돌려요
const curve = 'C6-52 52-92 112-78'; // 가운데(0,0)에서 바깥으로 휘는 줄
const third = `
  <g clip-path="url(#third)">
    <rect x="-150" y="-150" width="300" height="300" fill="COLOR" stroke="none"/>
    <path transform="translate(29 34.6)" d="M0 0${curve}"/><path transform="translate(38 70)" d="M0 0${curve}"/>
  </g>`;
const ball = `
  <clipPath id="c"><circle r="100"/></clipPath>
  <clipPath id="third"><path d="M0 0${curve}L220-60 220 160 11.5 136C53.7 91 42 31.2 0 0Z"/></clipPath>
  <circle cx="4" cy="9" r="103" fill="#0b1626" opacity=".35"/>
  <circle r="100" fill="#fff"/>
  <g clip-path="url(#c)" fill="none" stroke="#1d3557" stroke-width="6" stroke-linecap="round">
    ${['#ffd23f', '#ffffff', '#3f8fe0'].map((c, i) => `<g transform="rotate(${i * 120})">${third.replace('COLOR', c)}</g>`).join('')}
    ${[0, 120, 240].map((r) => `<path transform="rotate(${r})" d="M0 0${curve}"/>`).join('')}
  </g>
  <circle r="100" fill="url(#shade)"/>
  <circle r="100" fill="none" stroke="#1d3557" stroke-width="7"/>`;

// scale: 공 크기. round: 모서리를 둥글게 (maskable 은 폰이 알아서 잘라서 꽉 채워 둬요)
const svg = (size, scale, round) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-160 -160 320 320" style="display:block">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a4d"/><stop offset="1" stop-color="#e8622c"/></linearGradient>
    <radialGradient id="shade" cx=".35" cy=".3" r=".8"><stop offset=".55" stop-color="#0b1626" stop-opacity="0"/><stop offset="1" stop-color="#0b1626" stop-opacity=".3"/></radialGradient>
  </defs>
  <rect x="-160" y="-160" width="320" height="320" rx="${round}" fill="url(#bg)"/>
  <g transform="scale(${scale}) rotate(-12)">${ball}</g></svg>`;

const files = [
  ['icon-192.png', 192, 1.25, 64],
  ['icon-512.png', 512, 1.25, 64],
  ['maskable-512.png', 512, 1.05, 0],
  ['apple-touch-icon.png', 180, 1.2, 0],
];
(async () => {
  const b = await chromium.launch();
  for (const [name, size, scale, round] of files) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<body style="margin:0">${svg(size, scale, round)}`);
    await p.screenshot({ path: path.join(__dirname, '../img/icon', name), omitBackground: true });
  }
  await b.close();
})();
