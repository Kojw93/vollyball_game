// =====================================================================
//  입체 도트 시점 파일 (옥토패스식 2.5D, Three.js = 그래픽카드로 그려요) — 그림만, 게임 상태는 읽기만 해요
//  - 진짜 입체 공간에 도트 경기장을 세우고, 도트 선수 그림을 종이 인형처럼 세워요. 12/23 1단계 시험판
//    2단계: 조명과 그림자 ("조명과 그림자" 부분, display.light 로 끄고 켜요)
//    3단계: 앞뒤 흐림과 빛 번짐 ("화면 효과" 부분, display.blur · display.bloom)
//    4단계: 공 빛줄기 ("공 빛줄기" 부분). 슬로모션·확대와 빛줄기 계산은 js/view/drama.js
//  - 이 시점을 처음 고를 때 불러와요 (js/view/camera.js loadGl).
//  - 배경은 홈 경기장 그림이에요 ("그림 경기장" 부분, js/view/homes.js). 중계 시점의 배경도 여기서 그려요 (renderBack).
//  - 소품 그림은 js/view/arena.js 것을, 선수 그림은 js/view/sprites.js spritePick 을 같이 써요.
//  - 바닥에 그리는 원·선은 draw.js 가 바닥 펜(js/view/floorpen.js)으로 적어 주고, 여기서 작은 그림으로 그려 바닥에 붙여요. 글자는 맨 위 2D 캔버스에 그려요.
//  - 카메라는 camera.js 의 원근 계산(tiltRaw)과 똑같이 맞춰서, 위에 그린 글자와 딱 겹쳐요.
//  - 좌표: X = 화면 오른쪽(9 - 코트 y), Y = 높이(× VZ), Z = 카메라 쪽(+). 가까운 사이드라인이 Z = 0, 먼 쪽이 -9
//    경기장(벽·관중석·소품)은 코트를 뒤집어 봐도 그대로예요.
// =====================================================================

const hd2d = (() => {
  const T = window.THREE;
  const api = { ready: false };
  const VZ = CAMS.hd.VZ;
  let renderer = null, scene = null, camera = null, stands = null;
  let plain = null, floor = null, plainFor = ''; // 경기장 그림이 없을 때(끔 · 불러오는 중)의 바닥, 그 색의 경기장
  let decal = null, ball = null;
  let cw = 0, ch = 0;
  const actors = new Map(); // 'our:3' → 선수 한 명의 그림판

  // ---------- 그림 → 그래픽카드 텍스처 ----------
  // 크게 볼 때는 도트 칸이 또렷하게, 멀리 작게 볼 때는 자글거리지 않게
  function texture(source, { repeat = false, mip = true, smooth = false } = {}) {
    const t = new T.CanvasTexture(source);
    t.colorSpace = T.SRGBColorSpace;
    t.magFilter = smooth ? 1006 : T.NearestFilter; // 1006 = Linear (글자)
    t.minFilter = mip ? 1008 : 1006; // LinearMipmapLinear : Linear
    t.generateMipmaps = mip;
    if (mip) t.anisotropy = 4;
    if (repeat) t.wrapS = 1000; // 옆으로 되풀이
    return t;
  }
  function pixelsCanvas(level) {
    const c = document.createElement('canvas');
    c.width = level.w; c.height = level.h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(level.data.buffer, 0, level.w * level.h * 4), level.w, level.h), 0, 0);
    return c;
  }

  // ---------- 네모 모으기 (한 텍스처를 쓰는 네모들을 한 덩어리로 → 그리는 횟수가 줄어서 가벼워요) ----------
  function batch() { return { pos: [], uv: [], col: [], idx: [] }; }
  // p = 네 점 [[x,y,z] × 4] (왼아래, 오른아래, 오른위, 왼위), t = 네 점의 그림 자리, f = 밝기
  function quad(b, p, t, f = 1, rgb = null) {
    const n = b.pos.length / 3, c = rgb ? new T.Color(rgb) : null, g = Math.pow(f, 2.2);
    for (let i = 0; i < 4; i++) {
      b.pos.push(p[i][0], p[i][1] * VZ, p[i][2]);
      b.uv.push(t[i][0], t[i][1]);
      b.col.push(c ? c.r * g : g, c ? c.g * g : g, c ? c.b * g : g);
    }
    b.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // 앞뒤 어느 쪽에서 봐도 보이게. forceSinglePass 가 없으면 Three.js 가 비치는 판을 뒷면·앞면 두 번씩 그려서 느려져요
  const BOTH = { side: T.DoubleSide, forceSinglePass: true };
  const UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
  function meshOf(b, opt = {}) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, ...BOTH, ...opt }));
  }

  // 상자 (네트 기둥·띠). 면마다 밝기를 달리해서 입체로 보여요
  function box(b, x0, x1, h0, h1, z0, z1, color) {
    quad(b, [[x0, h0, z1], [x1, h0, z1], [x1, h1, z1], [x0, h1, z1]], UNIT, 1, color);
    quad(b, [[x0, h0, z0], [x0, h0, z1], [x0, h1, z1], [x0, h1, z0]], UNIT, 0.82, color);
    quad(b, [[x1, h0, z1], [x1, h0, z0], [x1, h1, z0], [x1, h1, z1]], UNIT, 0.72, color);
    quad(b, [[x0, h1, z1], [x1, h1, z1], [x1, h1, z0], [x0, h1, z0]], UNIT, 1, color);
  }

  // ---------- 그림 경기장 (js/view/homes.js 의 그림) ----------
  //  경기장 그림은 PAINT 자리에 둔 카메라로 본 모습이에요. 그 카메라를 영사기처럼 써서, 바닥 · 광고판 · 관중석 모양의
  //  간단한 판에 그림을 비춰요. 그래서 카메라가 미끄러지거나 줌을 해도 바닥과 관중석이 진짜 입체처럼 움직여요.
  const PAINT = { W: 1840, H: 1380, F: 1364.9, OX: 920, OY: 1020, DIST: 16, HEIGHT: 10.5 };
  const HALF = 16.5, FAR = 13.4, NEAR = 18; // 광고판까지: 옆으로 16.5m, 앞으로 13.4m. NEAR = 바닥이 카메라 쪽으로 몇 m
  // 광고판에서 뒤로 [몇 m, 높이 m] 를 이은 선: 광고판 → 앞벽 → 1층 → 사이 벽 → 2층 → 뒷벽
  const STAND_SHAPE = [[0, 0], [0, 0.97], [1.8, 1.25], [2.5, 1.25], [9.3, 4.6], [9.8, 7.1], [10.6, 7.1], [16.6, 10.9], [17.5, 10.9], [17.5, 24]];
  const CHEER_HOP = 3; // 환호할 때 관중이 뛰는 높이 (그림 세로 690칸 중 몇 칸)
  const paint = { // 세 재질이 같이 쓰는 값
    base: { value: null }, crowd: { value: null }, size: { value: new T.Vector2(1, 1) }, sharp: { value: 1 },
    crowdOn: { value: 0 }, hop: { value: new T.Vector2() },
    toPaint: { value: new T.Matrix4() },
  };
  let back = null, ads = null, words = null; // 경기장 그림을 비춘 판들, 바닥 광고, 광고판 글자
  function paintMatrix() { // 입체 자리 → 그림 자리 (나누기 전)
    const { W, H, F, OX, OY, DIST, HEIGHT } = PAINT, phi = Math.atan2(HEIGHT, 4.5 + DIST), c = Math.cos(phi), s = Math.sin(phi);
    const d0 = DIST * c + HEIGHT * s, u0 = DIST * s - HEIGHT * c; // 깊이 = d0 - s·Y - c·Z, 위쪽 = u0 + c·Y - s·Z
    paint.toPaint.value.set(
      F / W, (-OX * s) / W, (-OX * c) / W, (OX * d0) / W,
      0, (-OY * s - F * c) / H, (-OY * c + F * s) / H, (OY * d0 - F * u0) / H,
      0, -s, -c, d0,
      0, 0, 0, 1,
    );
  }
  function buildBack() {
    paintMatrix();
    const b = batch(), g = batch(), W = HALF + 18, top = STAND_SHAPE[STAND_SHAPE.length - 1]; // b = 관중석(가까운 것부터: 가린 곳은 안 칠해서 가벼워요), g = 바닥
    quad(g, [[-W, 0, NEAR], [W, 0, NEAR], [W, 0, -FAR], [-W, 0, -FAR]], UNIT);
    for (let i = 0; i + 1 < STAND_SHAPE.length; i++) {
      const [o, h] = STAND_SHAPE[i], [O, H] = STAND_SHAPE[i + 1], x = HALF + o, X = HALF + O, z = -FAR - o, Z = -FAR - O, near = 4;
      quad(b, [[-x, h, z], [x, h, z], [X, H, Z], [-X, H, Z]], UNIT);
      quad(b, [[-x, h, near], [-x, h, z], [-X, H, Z], [-X, H, near]], UNIT);
      quad(b, [[x, h, z], [x, h, near], [X, H, near], [X, H, Z]], UNIT);
    }
    const X = HALF + top[0], Z = -FAR - top[0]; // 천장
    quad(b, [[-X, top[1], Z], [X, top[1], Z], [X, top[1], 0], [-X, top[1], 0]], UNIT);
    const beam = (depthWrite) => new T.ShaderMaterial({
      ...BOTH, depthWrite, uniforms: paint,
      vertexShader: 'uniform mat4 toPaint; varying vec3 q; void main() { q = ( toPaint * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform sampler2D base, crowd; uniform vec2 size, hop; uniform float sharp, crowdOn; varying vec3 q;
        // 도트 칸이 또렷하면서도 카메라가 움직일 때 자글거리지 않게: 칸과 칸 사이 한 픽셀만 섞어요
        vec4 dots( sampler2D im, vec2 p, vec2 dx, vec2 dy ) {
          vec2 e = floor( p + 0.5 ), w = max( abs( dx ) + abs( dy ), 0.0001 );
          vec2 at = mix( p, e + clamp( ( p - e ) / w, -0.5, 0.5 ), sharp * step( max( w.x, w.y ), 1.0 ) ) / size;
          return textureGrad( im, vec2( at.x, 1.0 - at.y ), dx / size, dy / size );
        }
        void main() {
          vec2 p = q.xy / max( q.z, 0.01 ) * size, dx = dFdx( p ), dy = dFdy( p );
          vec3 c = dots( base, p, dx, dy ).rgb;
          if ( crowdOn > 0.5 && p.y < size.y * 0.58 ) { // 관중은 그림 위쪽에만 있어요. 환호: 8칸 너비마다 번갈아 뛰어요. hop = 화면 왼쪽 · 오른쪽 관중 (0 앉음, 1 · 2 번갈아)
            float pose = p.x < size.x * 0.5 ? hop.x : hop.y, n = floor( p.x / size.x * 115.0 ) + 7.0 * floor( p.y / size.y * 46.0 );
            float turn = step( 0.5, fract( sin( n * 12.9898 ) * 43758.5453 ) );
            float up = pose < 0.5 ? 0.0 : ( abs( turn + 1.0 - pose ) < 0.5 ? 1.0 : 0.25 ) * ${CHEER_HOP.toFixed(1)} * size.y / 690.0;
            vec4 who = dots( crowd, p + vec2( 0.0, up ), dx, dy );
            c = mix( c, who.rgb * ( pose < 0.5 ? 1.0 : 1.12 ), who.a );
          }
          gl_FragColor = vec4( c, 1.0 );
          #include <colorspace_fragment>
        }`,
    });
    const tiers = meshOf(b), ground = meshOf(g); // 바닥은 깊이를 안 적어요 (placeFloor 의 바닥과 같은 까닭)
    tiers.material = beam(true); ground.material = beam(false);
    tiers.renderOrder = -9; ground.renderOrder = -8.5;
    tiers.frustumCulled = ground.frustumCulled = false;
    back = new T.Group();
    back.add(tiers, ground);
    // 바닥 광고: 코트 가운데 기준 가로 -14 ~ 14m, 앞뒤 -12.2 ~ 4m 를 위에서 본 투명한 그림
    const f = batch();
    quad(f, [[-14, 0, 4], [14, 0, 4], [14, 0, -12.2], [-14, 0, -12.2]], UNIT);
    ads = meshOf(f, { transparent: true, opacity: 0.92, depthWrite: false });
    ads.renderOrder = -8;
    // 뒤쪽 광고판 글자 (js/view/arena.js BOARD_TEXT): 여섯 판 중 고른 판에만 (js/view/homes.js wordAt)
    const w = batch();
    for (let i = 0; i < 6; i++) quad(w, [[-HALF + i * AD_W, 0.03, 0.02 - FAR], [-HALF + (i + 1) * AD_W, 0.03, 0.02 - FAR], [-HALF + (i + 1) * AD_W, 0.97, 0.02 - FAR], [-HALF + i * AD_W, 0.97, 0.02 - FAR]], UNIT);
    words = meshOf(w, { transparent: true, depthWrite: false });
    words.renderOrder = -7;
    scene.add(back, ads, words);
  }
  // 그림 파일 → 텍스처. 지금 경기장 것만 그래픽카드에 둬요
  const papers = new Map(); // 파일 이름 → 텍스처
  function paper(src) {
    let t = papers.get(src);
    if (t) return t;
    const im = artImage(src);
    if (!im) return null; // 아직 불러오는 중
    t = texture(im, { smooth: true });
    t.anisotropy = 1; // 대부분 크게 늘려 보는 그림이라 필요 없고, 느린 폰에서 가벼워요
    t.wrapS = 1002; // 옆으로 넘어가면 거울처럼 되풀이
    papers.set(src, t);
    return t;
  }
  let paperKey = '', wordsFor = '';
  // 지금 경기장 그림이 준비됐으면 재질에 넣고 true
  function placeBack() {
    const id = courtNow().id, key = id + display.paint, base = paper(courtFile(id, ''));
    const crowd = display.crowd ? paper(courtFile(id, '-crowd')) : null, floorAd = display.ads ? paper(courtFile(id, '-ads')) : null;
    if (key !== paperKey && base) { // 경기장이 바뀌면 전 그림은 지워요
      paperKey = key;
      for (const [src, t] of papers) if (![base, crowd, floorAd].includes(t)) { t.dispose(); papers.delete(src); }
    }
    back.visible = !!base && display.arena;
    ads.visible = back.visible && !!floorAd;
    words.visible = back.visible;
    if (!back.visible) return false;
    if (wordsFor !== id) {
      wordsFor = id;
      if (words.material.map) words.material.map.dispose();
      words.material.map = texture(dotCanvas(AD_W * WALL_PPM, 30, (g) => dotText(g, BOARD_TEXT, (AD_W * WALL_PPM) / 2, 15, 21, courtNow().word)), { smooth: true });
      words.material.needsUpdate = true;
      const on = courtNow().wordAt || [0, 2, 4], at = words.geometry.attributes.uv, U = [0, 1, 1, 0];
      for (let i = 0; i < 24; i++) at.setX(i, on.includes(i >> 2) ? U[i & 3] : 0); // 글자가 없는 판은 그림의 빈 왼쪽 끝만
      at.needsUpdate = true;
    }
    paint.base.value = base;
    paint.size.value.set(base.image.width, base.image.height);
    paint.sharp.value = display.paint ? 0 : 1;
    paint.crowdOn.value = crowd ? 1 : 0;
    paint.crowd.value = crowd || base;
    const pose = crowdPose(), L = flipped ? 'opp' : 'our'; // 왼쪽 관중 = 화면 왼쪽 팀 편
    paint.hop.value.set(pose[L], pose[L === 'our' ? 'opp' : 'our']);
    if (floorAd && ads.material.map !== floorAd) { ads.material.map = floorAd; ads.material.needsUpdate = true; }
    return true;
  }

  // ---------- 주심 (심판대 위, js/view/people.js) ----------
  let referee = null;
  function buildReferee() {
    referee = new T.Mesh(new T.PlaneGeometry(1, 1), lit(new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.08, ...BOTH })));
    referee.layers.set(1);
    referee.renderOrder = 5; // 선수보다 먼저
    scene.add(referee);
  }
  function placeReferee() {
    const pick = display.arena ? refPick() : null, R = REFEREE;
    referee.visible = !!pick;
    if (!pick) return;
    const k = (R.HEIGHT * VZ) / R.TALL;
    if (!referee.material.map) referee.material.needsUpdate = true;
    referee.material.map = skin(pick.canvas);
    referee.position.set(9 - R.Y, R.STAND * VZ + (R.FOOT - R.H / 2) * k, -R.X + 0.15);
    referee.scale.set(R.W * k * (pick.flip ? -1 : 1), R.H * k, 1);
  }

  const props = []; // 세워 둔 소품: { geo, list } (straightProps 가 똑바로 세워요)
  function buildStands() {
    stands = new T.Group();
    // 소품 (심판대 · 벤치 · 기록석 · 카메라): 종이 인형처럼 세워요
    const art = propSet(), group = new Map();
    for (const o of arenaProps()) {
      const im = art[o.art], w = im.width / WALL_PPM / 2, h = im.height / WALL_PPM;
      if (!group.has(o.art)) group.set(o.art, batch());
      const x = 9 - o.y, z = -o.x, l = o.flip ? 1 : 0;
      quad(group.get(o.art), [[x - w, 0, z], [x + w, 0, z], [x + w, h, z], [x - w, h, z]], [[l, 0], [1 - l, 0], [1 - l, 1], [l, 1]]);
    }
    for (const [name, g] of group) {
      const m = meshOf(g, { map: texture(art[name]), alphaTest: 0.5 }), at = arenaProps().filter((o) => o.art === name);
      const mid = (k) => at.reduce((n, o) => n + o[k], 0) / at.length;
      if (name !== 'refStand') props.push({ geo: m.geometry, list: at, base: m.geometry.attributes.position.array.slice() }); // 심판대는 주심과 맞춰야 해서 그대로
      stands.add(m, castShadow(m, 0.28, 9 - mid('y'), -mid('x')));
    }
    scene.add(stands);
  }
  // 소품도 사람처럼 똑바로: 네모마다 위쪽 두 꼭짓점을 옆으로 밀어요. 카메라가 움직였을 때만 다시 계산해요
  let propsKey = '';
  function straightProps() {
    const key = [tilt.F, tilt.ox, tilt.oy, camera.position.x, flipped].join();
    if (key === propsKey) return;
    propsKey = key;
    for (const { geo, list, base } of props) {
      const pos = geo.attributes.position;
      list.forEach((o, i) => {
        const lean = leanOf(arenaP(o.x, o.y, 0), arenaP(o.x, o.y, 1));
        for (const k of [i * 4 + 2, i * 4 + 3]) pos.setX(k, base[k * 3] - lean * base[k * 3 + 1]);
      });
      pos.needsUpdate = true;
    }
  }

  // ---------- 바닥 ----------
  // 코트 좌표 네모 (x0~x1, y0~y1)를 바닥에 눕힌 네모로. 그림의 가로 = 코트 x, 세로 = 코트 y
  function floorQuad(x0, y0, x1, y1, h, far) {
    const b = batch(), z = far ? (x) => -x : (x) => x - 9;
    quad(b, [[9 - y1, h, z(x0)], [9 - y1, h, z(x1)], [9 - y0, h, z(x1)], [9 - y0, h, z(x0)]], UNIT);
    return b;
  }
  // 경기장 그림이 없을 때의 바닥 그림: 색은 지금 경기장과 같아요
  function floorMap() {
    const c = pixelsCanvas(floorTex()[0]), g = c.getContext('2d');
    const { x: X0, y: Y0, ppm } = FLOOR_BOX;
    const r = (x, y, rw, rh) => g.fillRect(Math.round((x - X0) * ppm), Math.round((y - Y0) * ppm), Math.max(1, Math.round(rw * ppm)), Math.max(1, Math.round(rh * ppm)));
    g.fillStyle = '#ffffff';
    const L = 0.05;
    r(0, 0, 9, L); r(0, 18 - L, 9, L); r(0, 0, L, 18); r(9 - L, 0, L, 18); // 바깥 선
    for (const y of [6 - L, 9, 12]) r(0, y, 9, L); // 어택 라인 · 가운데 선
    for (const y of [6 - L, 12]) for (let k = 0; k < 5; k++) { r(-1.75 + k * 0.35, y, 0.15, L); r(9.2 + k * 0.35, y, 0.15, L); } // 코트 밖으로 잇는 점선
    return texture(c);
  }
  function placeFloor(on) {
    floor.visible = plain.visible = on;
    const id = courtNow().id;
    if (!on || id === plainFor) return;
    plainFor = id;
    if (floor.material.map) floor.material.map.dispose();
    floor.material.map = floorMap();
    floor.material.needsUpdate = true;
    plain.material.color.set(floorColor().free[1]);
  }
  function buildFloor() {
    const { x: X0, y: Y0, w, h } = FLOOR_BOX;
    // 바닥은 깊이를 안 적어요: 몸을 던져 누운 선수 그림이 바닥 밑으로 잘리지 않게
    floor = meshOf(floorQuad(X0, Y0, X0 + w, Y0 + h, 0, true), { depthWrite: false });
    floor.renderOrder = -10;
    const b = batch(); // 바깥까지 채우는 바닥
    quad(b, [[-90, 0, 40], [90, 0, 40], [90, 0, -90], [-90, 0, -90]], UNIT);
    plain = meshOf(b, { depthWrite: false });
    plain.renderOrder = -11;
    // 원·선·그림자를 그리는 얇은 판 (camera.js floorPass)
    const F = FLOOR_PASS, wide = (F.x1 - F.x0) * F.PPM, tall = (F.y1 - F.y0) * F.PPM;
    marks.sheet = new T.WebGLRenderTarget(wide, tall, { depthBuffer: false, samples: 4 });
    marks.sheet.texture.magFilter = T.NearestFilter; // 도트처럼
    marks.scene = new T.Scene();
    marks.ink = new T.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 205, ...BOTH, // 1·색 + (1 - 진하기)·바탕
      uniforms: { size: { value: new T.Vector2(wide, tall) } },
      vertexShader: 'attribute vec4 ink; uniform vec2 size; varying vec4 c; void main() { c = vec4( ink.rgb * ink.a, ink.a ); gl_Position = vec4( position.x / size.x * 2.0 - 1.0, 1.0 - position.y / size.y * 2.0, 0.0, 1.0 ); }',
      fragmentShader: 'varying vec4 c; void main() { gl_FragColor = c; }',
    });
    decal = meshOf(floorQuad(F.x0, F.y0, F.x1, F.y1, 0, false));
    decal.material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 205, ...BOTH,
      uniforms: { sheet: { value: marks.sheet.texture } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: 'uniform sampler2D sheet; varying vec2 at; void main() { gl_FragColor = texture2D( sheet, at ); }',
    });
    decal.renderOrder = 0;
    scene.add(plain, floor, decal);
  }
  // 바닥 펜이 적은 삼각형을 그래픽카드가 바닥 그림(sheet)에 그려요. 지난 화면과 똑같으면 아무것도 안 해요
  const marks = { sheet: null, scene: null, ink: null, mesh: null, n: -1, room: 0 };
  function drawFloor() {
    const { pen } = FLOOR_PASS, S = FloorPen.SIZE;
    if (pen.n > marks.room) { // 자리가 모자라면 더 크게 새로
      if (marks.mesh) { marks.scene.remove(marks.mesh); marks.mesh.geometry.dispose(); }
      marks.room = Math.ceil(pen.n * 1.5);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(marks.room * 3), 3));
      geo.setAttribute('ink', new T.Float32BufferAttribute(new Float32Array(marks.room * 4), 4));
      marks.mesh = new T.Mesh(geo, marks.ink);
      marks.mesh.frustumCulled = false;
      marks.scene.add(marks.mesh);
      marks.n = -1;
    }
    if (!marks.mesh) return;
    const { position, ink } = marks.mesh.geometry.attributes, xy = position.array, c = ink.array, d = pen.data;
    let same = marks.n === pen.n;
    for (let i = 0, at = 0; i < pen.n; i++, at += S) {
      if (same && xy[i * 3] === d[at] && xy[i * 3 + 1] === d[at + 1] && c[i * 4] === d[at + 2] && c[i * 4 + 1] === d[at + 3] && c[i * 4 + 2] === d[at + 4] && c[i * 4 + 3] === d[at + 5]) continue;
      same = false;
      xy[i * 3] = d[at]; xy[i * 3 + 1] = d[at + 1];
      c[i * 4] = d[at + 2]; c[i * 4 + 1] = d[at + 3]; c[i * 4 + 2] = d[at + 4]; c[i * 4 + 3] = d[at + 5];
    }
    if (same) return;
    marks.n = pen.n;
    marks.mesh.geometry.setDrawRange(0, pen.n);
    for (const a of [position, ink]) { a.clearUpdateRanges(); a.addUpdateRange(0, pen.n * a.itemSize); a.needsUpdate = true; }
    camera.layers.enableAll();
    renderer.setRenderTarget(marks.sheet);
    renderer.setClearColor('#000000', 0);
    renderer.render(marks.scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(BACK, 1);
  }

  // ---------- 네트 (x = 코트 가로로 -0.5 ~ 9.5) ----------
  function buildNet() {
    const solid = batch(), TOP = NET_TOP, BOT = NET_TOP - 1;
    box(solid, -0.035, 0.035, TOP - 0.08, TOP, -9.5, 0.5, '#ffffff');
    box(solid, -0.025, 0.025, BOT, BOT + 0.05, -9.5, 0.5, '#dfe5ee');
    for (const z of [0.9, -9.9]) { // 기둥: 파란 보호대, 위쪽은 쇠
      box(solid, -0.11, 0.11, 0, 1.9, z - 0.11, z + 0.11, NET_PAD);
      box(solid, -0.06, 0.06, 1.9, 2.5, z - 0.06, z + 0.06, '#b9c2d0');
    }
    for (const z of [0, -9]) for (let i = 0; i < 10; i++) { // 안테나
      box(solid, -0.022, 0.022, BOT + i * 0.18, BOT + (i + 1) * 0.18, z - 0.022, z + 0.022, i % 2 ? '#ffffff' : '#e8413c');
    }
    const cords = dotCanvas(320, 32, (g, r) => {
      for (let x = 0; x < 320; x += 4) r('rgba(20,24,38,0.75)', x, 0, 1, 32);
      for (let y = 0; y < 32; y += 4) r('rgba(20,24,38,0.75)', 0, y, 320, 1);
    });
    const b = batch();
    quad(b, [[0, BOT, 0.5], [0, BOT, -9.5], [0, TOP, -9.5], [0, TOP, 0.5]], UNIT);
    const mesh = meshOf(b, { map: texture(cords), transparent: true, depthWrite: false });
    mesh.renderOrder = 1000; // 선수보다 나중에: 그물 뒤에 선 선수가 비쳐 보여요
    const frame = meshOf(solid);
    frame.layers.set(1); mesh.layers.set(1);
    scene.add(frame, mesh);
    lights.add(castShadow(frame, 0.22), castShadow(mesh, 0.16));
  }

  // ---------- 공 (도트 공 한 장, 회전하면 그림을 돌려요) ----------
  function buildBall() {
    const N = 22, c = dotCanvas(N, N, (g, r) => {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = (x + 0.5) / N * 2 - 1, dy = (y + 0.5) / N * 2 - 1, d = Math.hypot(dx, dy);
        if (d > 1) continue;
        const a = Math.floor(((Math.atan2(dy, dx) + d * 1.3) / Math.PI) * 3 + 6) % 2; // 휘감긴 노랑·파랑 무늬
        r(d > 0.88 ? '#1b2448' : a ? '#ffd84a' : '#2f62c8', x, y, 1, 1);
      }
    });
    ball = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: texture(c), transparent: true, alphaTest: 0.3 }));
    ball.renderOrder = 900;
    ball.layers.set(1);
    ball.under = blobMesh();
    scene.add(ball);
  }

  // ---------- 공 빛줄기: 지나온 길을 따라 카메라를 보는 띠. 공 쪽은 넓고 밝고, 꼬리는 좁고 옅어요 ----------
  const STREAK_N = 28;
  let streak = null;
  function buildStreak() {
    const c = document.createElement('canvas'); // 띠를 가로지르는 빛: 가운데가 밝고 가장자리는 부드럽게
    c.width = 4; c.height = 32;
    const g = c.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 32);
    for (const [at, a] of [[0, 0], [0.25, 0.25], [0.42, 0.9], [0.5, 1], [0.58, 0.9], [0.75, 0.25], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = r; g.fillRect(0, 0, 4, 32);
    const geo = new T.BufferGeometry(), uv = [], idx = [];
    for (let i = 0; i < STREAK_N; i++) {
      uv.push(0.5, 0, 0.5, 1);
      if (i) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(STREAK_N * 6), 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(STREAK_N * 8), 4));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    streak = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texture(c, { mip: false, smooth: true }), vertexColors: true, transparent: true, depthWrite: false, ...BOTH }));
    streak.frustumCulled = false; // 매번 모양이 바뀌어서
    streak.renderOrder = 899;
    streak.layers.set(1);
    scene.add(streak);
  }
  // 화면 끝에 선 것은 원근 때문에 바깥으로 기울어 보여요. 그만큼 되돌려 똑바로 세우는 값:
  //  높이 1m 마다 옆으로 몇 m 밀지. base = 발밑, top = 같은 자리 높이 1m (둘 다 화면 좌표)
  const leanOf = (base, top) => (top.X - base.X) / (base.k * VZ);
  // 그림을 세워요. 통째로 돌리면 그림이 삐뚤어 보여서, 가로줄은 그대로 두고 위로 갈수록 옆으로 밀어요
  const tilt4 = new T.Matrix4();
  function stand(root, x, y, z, view, lean) {
    root.matrix.makeRotationY(-view.yaw).multiply(tilt4.set(view.c, -lean, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); // c: 내려다보면 키가 조금 눌려 보이는 만큼 너비도 맞춰요
    root.matrix.setPosition(x, y, z);
    root.matrixWorldNeedsUpdate = true;
  }
  // 공이 보일 자리 (v 에 담아요). 선수를 화면 끝에서도 똑바로 세우니까(placeActor), 공도 같은 만큼 옮겨야 손에 맞아요
  function ballSpot(v, o) {
    const h = Math.max(0.17, o.h * VZ);
    return v.set(9 - (flipped ? 18 - o.y : o.y) - leanOf(P(o.x, o.y), P(o.x, o.y, 1)) * h, h, (flipped ? 9 - o.x : o.x) - 9);
  }
  const at3 = new T.Vector3(), way = new T.Vector3(), side3 = new T.Vector3();
  function placeStreak(D) { // D = 공 지름
    const list = display.streak ? ballStreak(STREAK_N) : [];
    streak.visible = list.length > 1;
    if (!streak.visible) return;
    const pts = list.map((o) => { ballSpot(at3, o); return { ...o, X: at3.x, Y: at3.y, Z: at3.z }; });
    const pos = streak.geometry.attributes.position, col = streak.geometry.attributes.color;
    for (let i = 0; i < STREAK_N; i++) {
      const k = Math.min(i, pts.length - 1), o = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
      way.set(a.X - b.X, a.Y - b.Y, a.Z - b.Z);
      at3.set(o.X, o.Y, o.Z);
      if (way.lengthSq() > 1e-8) side3.copy(camera.position).sub(at3).cross(way).normalize(); // 멈춘 공이면 앞의 방향 그대로
      const w = D * (0.6 + 0.5 * o.hot) * (1 - (0.75 * i) / STREAK_N);
      pos.setXYZ(i * 2, at3.x + side3.x * w, at3.y + side3.y * w, at3.z + side3.z * w);
      pos.setXYZ(i * 2 + 1, at3.x - side3.x * w, at3.y - side3.y * w, at3.z - side3.z * w);
      // 약한 공은 하얗게, 센 공은 노랗게 달아올라요
      const alpha = i < pts.length ? o.a : 0;
      for (const j of [i * 2, i * 2 + 1]) col.setXYZW(j, 1, 1 - 0.05 * o.hot, 1 - 0.45 * o.hot, alpha);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }

  // ---------- 조명과 그림자 ----------
  //  천장 조명이 카메라 왼쪽 위에서 비춰요. 그림자는 물건을 바닥에 눕혀서 검게 칠한 거라, 높이 뜰수록 몸에서 멀어져요
  const SHADOW = { X: 0.38, Z: -0.42, ALPHA: 0.36 }; // 높이 1m 마다 그림자가 옆·뒤로 몇 m 밀리는지, 진하기
  //  GYM = 실제 체육관처럼 천장에 조명 네 개 (X, Z 자리와 높이 m). 그림자는 조명 반대쪽으로 생기고, 네 개가 옅게 겹쳐요
  const GYM = { H: 14, ALPHA: 0.15, AT: [[-7, 1.5], [7, 1.5], [-7, -10.5], [7, -10.5]] };
  const shearTo = (m, x, z) => m.set(1, x, 0, 0, 0, 0, 0, 0.004, 0, z, 1, 0, 0, 0, 0, 1);
  // 자리 (x, z) 에 선 물건의 그림자들: [{ m 눕히는 행렬, alpha 진하기 }]
  const casts = GYM.AT.map(() => ({ m: new T.Matrix4(), alpha: 0 }));
  function shadowsAt(style, x, z) {
    if (style !== 'gym') { shearTo(casts[0].m, SHADOW.X, SHADOW.Z); casts[0].alpha = 1; return casts.slice(0, 1); }
    GYM.AT.forEach(([lx, lz], i) => { shearTo(casts[i].m, (x - lx) / GYM.H, (z - lz) / GYM.H); casts[i].alpha = GYM.ALPHA / SHADOW.ALPHA; });
    return casts;
  }
  const lights = new T.Group(); // 조명을 켰을 때만 보이는 것들
  const glow = { value: 1 };    // 선수 머리·어깨의 빛 세기 (0 = 끔)
  const noPaint = [];           // 경기장 그림에는 이미 그려져 있어서, 그림이 없을 때만 보이는 빛들
  const tinted = [];            // 조명을 켜면 어두워지는 것들: [재질, 원래 색, 어두운 색]
  // 움직이지 않는 물건의 그림자
  function castShadow(mesh, alpha, x = 0, z = -4.5) {
    const all = new T.Group();
    for (const style of ['one', 'gym']) for (const c of shadowsAt(style, x, z)) all.add(oneShadow(mesh, alpha * c.alpha * (style === 'gym' ? 0.7 : 1), c.m, style)); // 네 개가 겹치니 조금 더 옅게
    return all;
  }
  function oneShadow(mesh, alpha, matrix, style) {
    const m = new T.Mesh(mesh.geometry, new T.MeshBasicMaterial({ map: mesh.material.map, color: '#0a1024', transparent: true, opacity: alpha, depthWrite: false, ...BOTH }));
    m.matrixAutoUpdate = false;
    m.matrix.copy(matrix);
    m.userData.style = style;
    m.renderOrder = 1;
    m.name = 'shadow';
    return m;
  }
  // 선수 그림자 재질: 뜰수록 흐릿하게 (작게 줄인 그림을 골라 써서 흐리게 보여요)
  function shadowMaterial() {
    const mat = new T.MeshBasicMaterial({ color: '#0a1024', transparent: true, depthWrite: false, ...BOTH });
    const soft = { value: 1 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.soft = soft;
      sh.fragmentShader = 'uniform float soft;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor.a *= texture2D( map, vMapUv, soft ).a;');
    };
    return { mat, soft };
  }
  let blank = null;
  function numberSlot() {
    if (!blank) { const c = document.createElement('canvas'); c.width = c.height = 1; blank = texture(c); }
    return { numOn: { value: 0 }, numFlip: { value: 0 }, numIm: { value: blank }, numKit: { value: blank }, numBox: { value: [0, 0, 1, 1] } };
  }
  // 이 선수 그림에 번호를 찍을 자리 정하기 (js/view/art.js numStamp)
  function putNumber(n, e, art, flipX) {
    const mask = art && art.jx != null && e.p.num != null && artKit(art);
    n.numOn.value = mask ? 1 : 0;
    if (!mask) return;
    const st = numStamp(art, e.p.num, e.kit.text);
    n.numIm.value = skin(st.im); n.numKit.value = skin(mask);
    n.numFlip.value = flipX ? 1 : 0;
    n.numBox.value = [st.x, st.y, st.im.width, st.im.height];
  }
  // 선수 그림 재질: 위에서 오는 빛이 머리·어깨 윗부분을 밝히고, 다리 쪽은 살짝 어두워요
  //  번호(num)는 그림에 미리 찍지 않고 여기서 찍어요: 그림을 선수마다·좌우마다 따로 안 만들어도 돼서, 동작이 많아져도 가벼워요
  function lit(mat, num = numberSlot()) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, num, { glow });
      sh.fragmentShader = 'uniform float glow, numOn, numFlip;\nuniform sampler2D numIm, numKit;\nuniform vec4 numBox;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        // 번호: 옷 칸(numKit) 안에만, 옷 주름만큼 어둡게. numBox = 찍을 자리(그림 칸: 왼쪽, 위, 가로, 세로)
        vec2 nq = ( vec2( vMapUv.x, 1.0 - vMapUv.y ) * vec2( textureSize( map, 0 ) ) - numBox.xy ) / numBox.zw;
        vec4 nc = texture2D( numIm, vec2( mix( nq.x, 1.0 - nq.x, numFlip ), 1.0 - nq.y ) ), nk = texture2D( numKit, vMapUv );
        if ( numOn > 0.5 && nq.x > 0.0 && nq.x < 1.0 && nq.y > 0.0 && nq.y < 1.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, nc.rgb * nk.rgb, nc.a * nk.a );
        vec2 cell = 1.0 / vec2( textureSize( map, 0 ) );
        // 맨 바깥 검은 테두리는 그대로 두고, 그 바로 안쪽 칸만 밝혀요
        float open = texture2D( map, vMapUv + vec2( 0.0, 1.5 ) * cell ).a * ( 1.0 - texture2D( map, vMapUv + vec2( 0.0, 4.5 ) * cell ).a );
        diffuseColor.rgb *= mix( 1.0, mix( 0.74, 1.08, smoothstep( 0.0, 0.6, vMapUv.y ) ), glow );
        diffuseColor.rgb += ( diffuseColor.rgb * 0.9 + vec3( 0.13, 0.10, 0.06 ) ) * open * glow;`);
    };
    return mat;
  }
  let blob = null; // 발밑·공 밑의 둥근 그림자
  function blobMesh() {
    if (!blob) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.5, 'rgba(0,0,0,0.6)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      blob = { geo: new T.PlaneGeometry(1, 1), map: texture(c) };
    }
    const m = new T.Mesh(blob.geo, new T.MeshBasicMaterial({ map: blob.map, color: '#0a1024', transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    lights.add(m);
    return m;
  }
  function buildLights() {
    // 코트에서 멀어질수록 어두운 바닥 (도트 점묘로 번져요)
    const F = FLOOR_BOX, S = 10, W = F.w * S, H = F.h * S;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const im = new ImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = F.x + (i + 0.5) / S, y = F.y + (j + 0.5) / S;
      const d = Math.hypot(Math.max(0, -1 - x, x - 10), Math.max(0, -1 - y, y - 19)); // 코트 밖으로 몇 m
      const v = Math.min(1, d / 7) * 6 + (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16 - 0.5;
      im.data.set([8, 12, 34, Math.round((Math.max(0, Math.round(v)) / 6) * 125)], (j * W + i) * 4);
    }
    c.getContext('2d').putImageData(im, 0, 0);
    const dim = meshOf(floorQuad(F.x, F.y, F.x + F.w, F.y + F.h, 0, true), { map: texture(c), transparent: true, depthWrite: false });
    dim.renderOrder = -5;
    noPaint.push(dim);
    lights.add(dim);
    // 천장에서 내려오는 은은한 빛줄기
    const beam = document.createElement('canvas');
    beam.width = 64; beam.height = 64;
    const px = beam.getContext('2d').createImageData(64, 64);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      const half = 8 + j * 0.36, side = Math.max(0, 1 - Math.abs(i - 31.5) / half); // 아래로 갈수록 넓게
      px.data.set([255, 240, 205, Math.round(255 * Math.min(1, side * 1.6) * Math.pow(1 - j / 64, 0.8))], (j * 64 + i) * 4);
    }
    beam.getContext('2d').putImageData(px, 0, 0);
    const b = batch();
    for (const x of [-11, -4, 4, 11]) quad(b, [[x - 4, 0.5, -11.5], [x + 4, 0.5, -11.5], [x + 4, 13, -11.5], [x - 4, 13, -11.5]], UNIT);
    const rays = meshOf(b, { map: texture(beam), transparent: true, opacity: 0.2, depthWrite: false, blending: 2 }); // 2 = 더하기 (빛)
    rays.renderOrder = 2;
    noPaint.push(rays);
    lights.add(rays);
    // 소품은 살짝 어둑하게
    stands.traverse((o) => {
      if (!o.material || o.name === 'shadow') return;
      const base = o.material.color.clone();
      tinted.push([o.material, base, base.clone().multiply(new T.Color('#dfe3f2'))]);
    });
    scene.add(lights);
  }
  let lightOn = null, shadowOn = null;
  function setLight(on) {
    if (on === lightOn && display.shadow === shadowOn) return;
    lightOn = on; shadowOn = display.shadow;
    glow.value = on ? 1 : 0;
    lights.visible = on;
    for (const g of [stands, lights]) g.traverse((o) => { if (o.name === 'shadow') o.visible = on && o.userData.style === shadowOn; });
    for (const [m, day, dark] of tinted) m.color.copy(on ? dark : day);
  }

  // ---------- 화면 효과: 앞뒤 흐림과 빛 번짐 ----------
  //  ① 배경(바닥·관중석·소품·그림자, layer 0)을 그리고 ② 그 화면을 복사해서 흐림·빛 번짐을 입힌 다음
  //  ③ 선수·공·네트·이름(layer 1)을 그 위에 그려요. 그래서 경기에 필요한 것은 늘 또렷해요.
  const BACK = '#10162a'; // 아무것도 없는 곳의 색
  const FX = {
    FAR: [-13.4, 0.97, -30, 9], // 먼 쪽: 광고판 위(Z = -13.4)부터 흐려지기 시작해서, 2층 관중석(Z -30, 높이 9m)에서 가장 흐려요
    NEAR: [1.6, 0, 4.6, 0],  // 가까운 쪽: 사이드라인 1.6m 앞부터 4.6m 앞(벤치)까지
    SIZE: 0.0042,  // 가장 흐린 곳의 번짐 크기 (화면 높이의 비율)
    BRIGHT: 0.62,  // 이보다 밝은 곳(0~1)만 빛이 번져요
    GLOW: 0.75,    // 번지는 빛의 세기
    PAINT: [0.86, 0.5], // 홈 경기장 그림일 때의 BRIGHT · GLOW: 코트가 밝은 크림색인 경기장(흥국생명 · SOOP)이 하얗게 날아가지 않게
  };
  let fx = null;
  function fxMaterial(uniforms, body, opt = {}) {
    for (const k in uniforms) uniforms[k] = { value: uniforms[k] };
    return new T.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false, blending: 0, ...opt, // 0 = 섞지 않고 덮어쓰기
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: 'varying vec2 at; uniform sampler2D src;\n' + body,
    });
  }
  function fxSetup(W, H) {
    if (fx && fx.W === W && fx.H === H) return;
    if (fx) { fx.copy.dispose(); for (const t of fx.targets) t.dispose(); }
    else {
      const soft = `uniform vec2 hop; void main() { // 한 방향으로 9칸 섞기 (가로 한 번, 세로 한 번)
        vec3 c = texture2D( src, at ).rgb * 0.227;
        c += ( texture2D( src, at + hop * 1.385 ).rgb + texture2D( src, at - hop * 1.385 ).rgb ) * 0.316;
        c += ( texture2D( src, at + hop * 3.231 ).rgb + texture2D( src, at - hop * 3.231 ).rgb ) * 0.0703;
        gl_FragColor = vec4( c, 1.0 ); }`;
      const four = `vec3 four( vec2 d ) { return ( texture2D( src, at + d ).rgb + texture2D( src, at - d ).rgb
        + texture2D( src, at + vec2( d.x, -d.y ) ).rgb + texture2D( src, at + vec2( -d.x, d.y ) ).rgb ) * 0.25; }`;
      fx = {
        scene: new T.Scene(), quad: new T.Mesh(new T.PlaneGeometry(2, 2)),
        small: fxMaterial({ src: null, hop: new T.Vector2() }, `uniform vec2 hop; ${four} void main() { gl_FragColor = vec4( four( hop ), 1.0 ); }`),
        bright: fxMaterial({ src: null, hop: new T.Vector2(), from: FX.BRIGHT, line: 1 }, `uniform vec2 hop; uniform float from, line; ${four} void main() {
          vec3 c = four( hop ); float top = max( c.r, max( c.g, c.b ) ), low = min( c.r, min( c.g, c.b ) );
          // 코트에서는 흰 선처럼 하얀 것만, 코트 뒤(line 위쪽)에서는 색이 진한 광고판도 화면처럼 빛나요
          gl_FragColor = vec4( c * smoothstep( from, 1.0, mix( low, top, at.y > line ? 0.85 : 0.2 ) ), 1.0 ); }`),
        soft: fxMaterial({ src: null, hop: new T.Vector2() }, soft),
        // 흐림: 살짝 흐린 곳은 원래 화면의 둘레 네 곳을 섞고, 많이 흐린 곳은 작게 줄여 흐린 그림으로
        blur: fxMaterial({ src: null, wide: null, far: new T.Vector2(), near: new T.Vector2(), hop: new T.Vector2() }, `
          uniform sampler2D wide; uniform vec2 far, near, hop;
          void main() {
            float m = max( smoothstep( far.x, far.y, at.y ), 1.0 - smoothstep( near.y, near.x, at.y ) );
            if ( m < 0.01 ) discard;
            float k = smoothstep( 0.3, 0.9, m );
            vec3 c = texture2D( wide, at ).rgb;
            if ( k < 0.99 ) { // 아주 흐린 곳(관중석 위쪽)은 작은 그림 하나로 충분해요. 나머지만 둘레 네 곳을 섞어요
              vec2 r = hop * min( 1.0, m * 1.6 ), u = vec2( r.x * 0.35, r.y * 0.72 ), v = vec2( r.x * 0.72, -r.y * 0.35 );
              vec3 near4 = ( texture2D( src, at + u ).rgb + texture2D( src, at - u ).rgb + texture2D( src, at + v ).rgb + texture2D( src, at - v ).rgb ) * 0.2 + texture2D( src, at ).rgb * 0.2;
              c = mix( near4, c, k );
            }
            gl_FragColor = vec4( c, 1.0 );
          }`),
        glow: fxMaterial({ src: null, power: FX.GLOW }, 'uniform float power; void main() { gl_FragColor = vec4( texture2D( src, at ).rgb * power, 1.0 ); }', { blending: 2, transparent: true }),
      };
      fx.quad.frustumCulled = false;
      fx.scene.add(fx.quad);
    }
    fx.W = W; fx.H = H;
    fx.copy = new T.FramebufferTexture(W, H);
    fx.copy.magFilter = fx.copy.minFilter = 1006; // Linear
    const target = (n) => new T.WebGLRenderTarget(Math.max(1, Math.ceil(W / n)), Math.max(1, Math.ceil(H / n)), { depthBuffer: false });
    fx.targets = [target(4), target(4), target(8), target(8)];
  }
  function fxPass(name, src, to, sx, sy) {
    const m = fx[name];
    m.uniforms.src.value = src;
    if (m.uniforms.hop) m.uniforms.hop.value.set(sx, sy);
    fx.quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(fx.scene, camera);
  }
  const spot = new T.Vector3();
  const screenV = (z, h) => spot.set(camera.position.x, h * VZ, z).project(camera).y / 2 + 0.5; // 그 자리가 화면 아래에서 몇 % 높이인지
  function renderWithEffects() {
    const { width: W, height: H } = renderer.domElement;
    fxSetup(W, H);
    camera.layers.set(0);
    renderer.render(scene, camera);
    renderer.autoClear = false;
    camera.layers.enableAll();
    renderer.copyFramebufferToTexture(fx.copy);
    const [a, b, c, d] = fx.targets;
    if (display.blur) {
      const r = (H * FX.SIZE) / 4; // 작은 그림(1/4)에서 한 걸음
      fxPass('small', fx.copy, a, 1 / W, 1 / H);
      fxPass('soft', a.texture, b, (r * 4) / W, 0);
      fxPass('soft', b.texture, a, 0, (r * 4) / H);
    }
    if (display.bloom) {
      fx.bright.uniforms.line.value = screenV(-10.5, 0);
      fx.bright.uniforms.from.value = back.visible ? FX.PAINT[0] : FX.BRIGHT;
      fx.glow.uniforms.power.value = back.visible ? FX.PAINT[1] : FX.GLOW;
      fxPass('bright', fx.copy, c, 2 / W, 2 / H);
      for (const wide of [1, 2]) { // 두 번 번지게 해서 부드럽게
        fxPass('soft', c.texture, d, (H * 0.007 * wide) / W, 0);
        fxPass('soft', d.texture, c, 0, 0.007 * wide);
      }
    }
    if (display.blur) {
      const u = fx.blur.uniforms, [z0, h0, z1, h1] = FX.FAR, [n0, , n1] = FX.NEAR;
      u.far.value.set(screenV(z0, h0), screenV(z1, h1));
      u.near.value.set(screenV(n0, 0), screenV(n1, 0));
      u.wide.value = a.texture;
      fxPass('blur', fx.copy, null, (H * FX.SIZE) / W, FX.SIZE);
    }
    if (display.bloom) fxPass('glow', c.texture, null);
    renderer.setRenderTarget(null);
    camera.layers.set(1);
    renderer.render(scene, camera);
    renderer.autoClear = true;
  }

  // ---------- 준비 ----------
  api.init = function () {
    // 내 컴퓨터의 파일로 바로 열면(file://) 브라우저가 선수 그림을 그래픽카드로 못 보내게 막아요
    if (location.protocol === 'file:') return false;
    const cv = document.createElement('canvas');
    try {
      cv.id = 'courtHd'; cv.className = 'gl-court';
      renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
    } catch (e) { return false; }
    document.getElementById('courtWrap').insertBefore(cv, document.getElementById('court'));
    renderer.outputColorSpace = T.SRGBColorSpace;
    scene = new T.Scene();
    renderer.setClearColor(BACK, 1); // scene.background 를 쓰면 두 번에 나눠 그릴 때(화면 효과) 앞 그림이 지워져요
    camera = new T.PerspectiveCamera(40, 1, 0.5, 200);
    buildFloor();
    buildBack();
    buildStands();
    buildNet();
    buildReferee();
    buildBall();
    buildStreak();
    buildLights();
    api.ready = true;
    return true;
  };

  api.resize = function (w, h, dpr, on) {
    const cv = renderer.domElement;
    cv.style.display = on ? 'block' : 'none';
    if (!on) return;
    cw = w; ch = h; backKey = '';
    renderer.setPixelRatio(Math.min(2, dpr)); // 폰은 2배까지만 (더 촘촘해도 차이가 안 보이고 느려져요)
    renderer.setSize(w, h, false);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
  };

  // 카메라: camera.js 의 값(CAMS.hd, tilt)을 그대로 따라가요
  const m4 = new T.Matrix4();
  function aim() {
    const C = CAMS[display.cam], phi = camPitch(C);
    const c = Math.cos(phi), s = Math.sin(phi), cy = Math.cos(C.yaw || 0), sy = Math.sin(C.yaw || 0);
    camera.position.set(C.pan || 0, C.HEIGHT, C.DIST);
    camera.up.set(sy * s, c, -cy * s);
    camera.lookAt((C.pan || 0) + sy * c, C.HEIGHT - s, C.DIST - cy * c);
    camera.updateMatrixWorld(true);
    // 화면 맞추기 값(F, ox, oy)으로 투영 행렬을 직접 만들어요: X = ox + F·x/d, Y = oy − F·y/d
    const n = 0.5, f = 200;
    m4.set(
      (2 * tilt.F) / cw, 0, 1 - (2 * tilt.ox) / cw, 0,
      0, (2 * tilt.F) / ch, -(1 - (2 * tilt.oy) / ch), 0,
      0, 0, -(f + n) / (f - n), (-2 * f * n) / (f - n),
      0, 0, -1, 0,
    );
    camera.projectionMatrix.copy(m4);
    camera.projectionMatrixInverse.copy(m4).invert();
    return { c, yaw: C.yaw || 0 };
  }

  // ---------- 선수 ----------
  // 그림(캔버스)마다 텍스처 하나. 오래 안 쓴 것부터 지워서 그래픽 메모리가 넘치지 않게 해요
  const skins = new Map(), MAX_SKINS = 2800;
  let frameNo = 0, fresh = 0; // fresh = 이번 화면에서 새로 만든 텍스처 수
  function skin(source, opt) {
    let s = skins.get(source);
    if (s) skins.delete(source); // 다시 넣어서 "방금 쓴 것"으로
    else {
      s = { map: texture(source, opt) };
      fresh++;
      if (skins.size >= MAX_SKINS) for (const [k, o] of skins) {
        if (o.at >= frameNo - 1) break; // 지금 화면에 쓰는 건 남겨요
        o.map.dispose(); skins.delete(k);
        if (skins.size < MAX_SKINS - 40) break;
      }
    }
    s.at = frameNo;
    skins.set(source, s);
    return s.map;
  }
  // 앞으로 쓸 선수 그림을 한가할 때 한 장씩 미리 만들어 그래픽카드에 올려 둬요
  //  (처음 하는 동작이 나올 때 한꺼번에 만들면 그 순간 화면이 끊겨요)
  const warmed = new Set(), BENCH_KEYS = ['side_stand', 'side_cheer', 'side_fists', 'side_sad']; // 후보 선수가 쓰는 동작
  let warmKey = '', warmList = [];
  function warmUp(people) {
    const who = (e) => artId(e.p, e.kit) + ' '; // 같은 그림, 같은 옷 색이면 한 번만
    const key = people.map((e) => who(e) + !!e.bench).join('|');
    if (key !== warmKey) { // 선수가 바뀌면(교체 · 새 경기) 새로 온 그림만
      warmKey = key;
      const list = new Map();
      // 옆모습을 가장 많이 쓰니까 먼저
      for (const side of [true, false]) for (const e of people) for (const k of e.bench ? BENCH_KEYS : artKeys(e.p)) {
        const id = who(e) + k;
        if (k.startsWith('side_') === side && !warmed.has(id) && !list.has(id)) list.set(id, { e, k, id });
      }
      warmList = [...list.values()].reverse(); // 뒤에서부터 꺼내 써요
    }
    if (frameNo % 2) return; // 선수마다 그림이 달라 장수가 많아요. 한 화면 걸러 한 장씩만
    // 서브가 날아가는 동안은 쉬어요: 카메라도 움직여서 할 일이 가장 많을 때예요
    if (fresh || !warmList.length || skins.size >= MAX_SKINS - 100 || game.phase === 'toss' || game.phase === 'flight') return;
    const { e, k, id } = warmList[warmList.length - 1];
    const ims = artReady(e.p, e.kit, k);
    if (!ims) return; // 그림 파일을 아직 불러오는 중
    warmList.pop();
    warmed.add(id);
    for (const c of ims) if (!skins.has(c)) renderer.initTexture(skin(c));
  }
  // 이름표 (발밑 글자). 뒤 선수 이름은 앞 선수 몸에 가려요
  const names = new Map();
  function nameTag(text, size) {
    const key = text + size;
    let c = names.get(key);
    if (c) return c;
    if (names.size > 300) names.clear();
    c = document.createElement('canvas');
    const g = c.getContext('2d'), font = `${size}px sans-serif`;
    g.font = font;
    c.width = Math.ceil(g.measureText(text).width) + 8; c.height = Math.ceil(size * 1.4) + 4;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    g.lineWidth = Math.max(3, size * 0.25); g.strokeStyle = 'rgba(10,16,28,0.7)';
    g.strokeText(text, c.width / 2, 2);
    g.fillStyle = '#ffffff'; g.fillText(text, c.width / 2, 2);
    names.set(key, c);
    return c;
  }
  let zooming = false, zoomWas = 0, tagTurns = 1;
  let unit = null; // 왼쪽 아래가 (0,0)인 1×1 네모
  function actor(id) {
    let a = actors.get(id);
    if (a) return a;
    if (!unit) { unit = new T.PlaneGeometry(1, 1); unit.translate(0.5, 0.5, 0); }
    a = { root: new T.Group(), tip: new T.Group(), body: new T.Mesh(unit), name: new T.Mesh(new T.PlaneGeometry(1, 1)) };
    a.dark = shadowMaterial();
    // 재질은 선수마다 하나씩 두고 그림(map)만 갈아 끼워요
    a.num = numberSlot();
    a.body.material = lit(new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.08, ...BOTH }), a.num);
    a.name.material = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false });
    a.shades = GYM.AT.map(() => {
      const m = new T.Mesh(unit, a.dark.mat);
      m.matrixAutoUpdate = false;
      m.renderOrder = 1;
      m.visible = false;
      lights.add(m);
      return m;
    });
    a.under = blobMesh();
    a.root.matrixAutoUpdate = false; // stand() 이 직접 정해요

    a.body.layers.set(1); a.name.layers.set(1);
    a.root.add(a.tip); a.tip.add(a.body);
    scene.add(a.root, a.name);
    actors.set(id, a);
    return a;
  }
  // 조명 그림자: 몸 그림 모양 그대로 바닥에 + 발밑의 둥근 그림자
  function castActor(a, x, z, lift) {
    a.under.visible = true;
    a.root.updateMatrixWorld(true);
    const list = shadowsAt(display.shadow, x, z);
    list.forEach((o, i) => { a.shades[i].visible = true; a.shades[i].matrix.multiplyMatrices(o.m, a.body.matrixWorld); });
    a.dark.mat.map = a.body.material.map;
    a.dark.mat.opacity = SHADOW.ALPHA * list[0].alpha * (1 - Math.min(0.5, lift * 0.55));
    a.dark.soft.value = 1 + Math.min(2.5, lift * 2.6);
    // 발밑 그림자: 땅에 붙어 있을 때 진하고, 뜨면 넓고 옅게
    a.under.position.set(x, 0.003, z);
    a.under.scale.set(0.8 + lift * 0.5, 0.6 + lift * 0.4, 1);
    a.under.material.opacity = 0.55 / (1 + lift * 2.5);
  }
  // 감독 · 코치 (js/view/bench.js). 앉은 코치는 의자와 같은 배경 겹이라 의자 등받이에 가려요
  function placeStaff(o, n, view, order) {
    const pick = benchPick(o);
    if (!pick) return;
    const a = actor('staff' + n), { W, H } = REFEREE, k = pick.k * VZ, seat = o.how === 'seat';
    const x = 9 - o.y, z = -o.x - (seat ? 0.06 : 0);
    a.root.visible = true;
    stand(a.root, x, 0, z, view, leanOf(arenaP(o.x, o.y, 0), arenaP(o.x, o.y, 1)));
    a.body.layers.set(seat ? 0 : 1);
    a.body.position.set(-(W / 2 - 2) * k, (pick.foot - H) * k, 0);
    a.body.scale.set(W * k, H * k, 1);
    a.body.material.map = skin(pick.canvas);
    a.body.renderOrder = order;
    if (display.light && !seat) castActor(a, x, z, 0);
  }
  function placeActor(e, view, order) {
    const a = actor(e.team + ':' + e.i);
    const base = P(e.pos.x, e.pos.y);
    const face = faceSide(e, e.pos, base);
    const pick = spritePick(e.p, e.kit, facingDir(e, e.pos, e.look), e.fr, face, face, true);
    const { s, art, flipX } = pick, fr = e.fr;
    const x = flipped ? 9 - e.pos.x : e.pos.x, y = flipped ? 18 - e.pos.y : e.pos.y;
    a.root.visible = a.under.visible = true;
    a.name.visible = !e.bench; // 후보 선수는 이름표가 없어요
    const lean = leanOf(base, P(e.pos.x, e.pos.y, 1)), up = e.lift * VZ;
    stand(a.root, 9 - y - lean * up, up, x - 9, view, lean);
    // 눕기·통통 튀기는 sprites.js blitSprite 와 같은 방법 (여기는 위쪽이 +)
    const k = (heightM(e.p) * VZ) / s.H, rot = pick.rot * (face < 0 ? 1 : -1);
    const pivot = rot ? s.H * 0.45 * k : 0;
    a.tip.position.y = pivot * (1 - Math.min(1, Math.abs(rot) / 1.5) * 0.75);
    a.tip.rotation.z = rot;
    const sy = fr.sy || 1, kx = ((flipX ? -1 : 1) * k) / Math.sqrt(sy), ky = k * sy;
    const w = s.canvas.width, h = s.canvas.height;
    a.body.position.set(-s.ax * kx, -(h - s.ay) * ky - pivot, 0);
    a.body.scale.set(w * kx, h * ky, 1);
    a.body.material.map = skin(s.canvas);
    putNumber(a.num, e, art, flipX);
    a.body.renderOrder = order;
    if (display.light) castActor(a, 9 - y, x - 9, Math.max(0, e.lift));
    if (e.bench) return;
    // 이름: 카메라를 똑바로 보게, 화면에서 발 바로 아래
    const px = base.k, size = Math.max(9, Math.round(px * 0.26)), R = Math.min(2, dpr);
    // 글자는 크기가 바뀔 때마다 새로 그려야 또렷한데, 줌을 당기는 동안 모두 새로 그리면 화면이 끊겨요.
    // 그래서 줌 중에는 전에 그린 글자를 늘려 쓰고, 멈추면 한 화면에 한 명씩 새로 그려요
    const text = `${e.p.num} ${e.p.name}`, want = Math.round(size * R);
    if (a.tagText !== text || (a.tagSize !== want && !zooming && tagTurns > 0)) {
      if (a.tagText === text) tagTurns--;
      a.tag = nameTag(text, want); a.tagText = text; a.tagSize = want;
    }
    const tag = a.tag, z = want / a.tagSize / R;
    const down = (Math.max(4, px * 0.12) + (tag.height * z) / 2 - 1) / px;
    a.name.material.map = skin(tag, { mip: false, smooth: true });
    a.name.quaternion.copy(camera.quaternion);
    a.name.position.set(9 - y, 0, x - 9).addScaledVector(camera.up, -down);
    a.name.scale.set((tag.width * z) / px, (tag.height * z) / px, 1);
    a.name.renderOrder = order + 0.5;
  }

  // ---------- 매 화면 ----------
  api.render = function (people, balls) {
    frameNo++; fresh = 0; tagTurns = 1; backKey = '';
    zooming = Math.abs(tilt.F - zoomWas) > 0.01; zoomWas = tilt.F;
    const view = aim();
    const painted = placeBack();
    placeFloor(!painted);
    for (const m of noPaint) m.visible = !painted;
    stands.visible = display.arena;
    straightProps();
    placeReferee();
    drawFloor();
    setLight(display.light);
    for (const a of actors.values()) a.root.visible = a.name.visible = a.under.visible = a.shades[0].visible = a.shades[1].visible = a.shades[2].visible = a.shades[3].visible = false;
    // 먼 선수부터 그려요 (이름이 앞 선수에게 가려지게)
    // 선발을 고르는 첫 화면에서는 상대 선수 자리가 아직 없을 수 있어요 (그때는 안 그려요)
    const order = people.filter((e) => Number.isFinite(e.pos.x) && Number.isFinite(e.pos.y)).map((e) => ({ e, Y: P(e.pos.x, e.pos.y).Y })).sort((a, b) => a.Y - b.Y);
    benchStaff().forEach((o, n) => order.push({ staff: o, n, Y: arenaP(o.x, o.y, 0).Y })); // 감독은 카메라 쪽이라 선수보다 나중에
    order.sort((a, b) => a.Y - b.Y);
    order.forEach((o, i) => (o.staff ? placeStaff(o.staff, o.n, view, 10 + i) : placeActor(o.e, view, 10 + i)));
    const b = balls[balls.length - 1];
    ball.visible = ball.under.visible = !!b;
    placeStreak(b ? 2 * Math.max(0.18, 4 / P(b.x, b.y).k) : 0.36);
    if (b) {
      const x = flipped ? 9 - b.x : b.x, y = flipped ? 18 - b.y : b.y;
      ballSpot(ball.position, b);
      ball.position.addScaledVector(at3.copy(camera.position).sub(ball.position).normalize(), 0.25); // 손 그림에 파묻히지 않게 살짝 앞으로
      const D = 2 * Math.max(0.18, 4 / P(b.x, b.y).k);
      ball.scale.set(D, D, 1);
      ball.quaternion.copy(camera.quaternion);
      ball.rotateZ(-(b.rot || 0));
      // 공 그림자는 바로 아래에: 어디쯤 떨어질지 보기 쉽게
      const up = Math.max(0, b.h);
      ball.under.position.set(9 - y, 0.003, x - 9);
      ball.under.scale.setScalar(0.5 + up * 0.09);
      ball.under.material.opacity = 0.8 / (1 + up * 0.22);
    }
    if (display.blur || display.bloom) renderWithEffects();
    else { camera.layers.enableAll(); renderer.render(scene, camera); }
    warmUp(people);
  };
  // 중계 시점(2D)의 배경: 경기장 그림만 그려요. 그림이 아직 없으면 false (그때는 js/view/arena.js 가 그려요)
  let backKey = '';
  api.renderBack = function () {
    if (!placeBack()) return false;
    aim();
    const { base, crowd, hop } = paint;
    const key = [base.value.id, crowd.value.id, hop.value.x, hop.value.y, ads.visible, display.paint, cw, ch, renderer.getPixelRatio(), ...camera.position.toArray(), ...camera.projectionMatrix.elements].join();
    if (key === backKey) return true; // 지난 화면과 똑같으면 그대로
    backKey = key;
    const hide = scene.children.filter((o) => o.visible && o !== back && o !== ads && o !== words);
    for (const o of hide) o.visible = false;
    camera.layers.set(0);
    renderer.render(scene, camera);
    for (const o of hide) o.visible = true;
    return true;
  };
  api.info = () => renderer.info;
  api.skins = () => skins.size;

  return api;
})();
