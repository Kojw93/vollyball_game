// =====================================================================
//  3D 시점 파일 (Three.js, js/lib/three.min.js) — 그림만, 게임 상태는 읽기만 해요
//  - 3D 시점을 처음 고를 때 불러와요 (js/view/draw.js load3d).
//  - 코트·네트·공·선수를 3D 로 그려요. 원·글자·화살표는 그 위의 2D 캔버스(js/view/draw.js)가 그려요.
//  - 카메라는 draw.js 의 원근 계산(tiltRaw)과 똑같이 맞춰서, 2D 로 그린 원·글자가 3D 와 딱 겹쳐요.
//  - 선수 모델은 그림 파일 없이 코드로 만든 단순한 모양(원기둥·공 모양)이에요.
//    도트 그림과 같은 뼈대·동작(js/view/sprites.js SKEL, spriteFrame)을 써서 같은 동작을 해요.
//    나중에 진짜 3D 모델(파일)로 바꿀 때는 makeRig / poseRig 만 바꾸면 돼요.
//  - 좌표: Three.js 의 x = 코트 x, y = 높이(× VZ), z = 코트 y (화면 아래쪽이 +)
// =====================================================================

const view3d = (() => {
  const T = window.THREE;
  let renderer = null, scene = null, camera = null, sun = null;
  let court = null, net = null, ball = null;
  const rigs = new Map(); // 'our:3' → 선수 모델
  const VZ = () => CAMS['3d'].VZ;
  const api = { ready: false };

  // ---------- 준비 ----------
  api.init = function () {
    try {
      const cv = document.createElement('canvas');
      cv.id = 'court3d';
      document.getElementById('courtWrap').insertBefore(cv, document.getElementById('court'));
      renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
    } catch (e) {
      api.ready = false;
      return false; // WebGL 이 안 되는 기기: 비스듬한 그림으로 보여요
    }
    scene = new T.Scene();
    scene.background = new T.Color('#1f5f8b');
    camera = new T.PerspectiveCamera(40, 1, 0.5, 200);
    scene.add(new T.HemisphereLight(0xdfe9ff, 0x7a5236, 1.6));
    sun = new T.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-6, 22, 4);
    sun.target.position.set(4.5, 0, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 16, bottom: -16, near: 1, far: 60 });
    sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target);
    buildCourt();
    buildNet();
    buildBall();
    api.ready = true;
    return true;
  };

  // 2D 캔버스와 같은 크기·위치, 카메라도 draw.js 의 원근 계산과 똑같이
  api.resize = function (cw, ch, dpr, on) {
    const cv = renderer.domElement;
    cv.style.display = on ? 'block' : 'none';
    if (!on) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(cw, ch, false);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    const C = CAMS['3d'];
    const phi = camPitch(C);
    const c = Math.cos(phi), s = Math.sin(phi);
    camera.position.set(4.5, C.HEIGHT, 18 + C.DIST);
    camera.up.set(0, c, -s);
    camera.lookAt(4.5, C.HEIGHT - s, 18 + C.DIST - c);
    camera.updateMatrixWorld(true);
    // 화면 맞추기 값(F, ox, oy)으로 투영 행렬을 직접 만들어요: X = ox + F·x/d, Y = oy − F·y/d
    const F = tilt.F, n = 0.5, f = 200;
    const m = new T.Matrix4();
    m.set(
      2 * F / cw, 0, 1 - 2 * tilt.ox / cw, 0,
      0, 2 * F / ch, -(1 - 2 * tilt.oy / ch), 0,
      0, 0, -(f + n) / (f - n), -2 * f * n / (f - n),
      0, 0, -1, 0,
    );
    camera.projectionMatrix.copy(m);
    camera.projectionMatrixInverse.copy(m).invert();
  };

  // ---------- 코트 (바닥 그림 한 장) ----------
  function buildCourt() {
    const PX = 48; // 1m 당 픽셀
    const W = (VIEW.x1 - VIEW.x0) * PX, H = (VIEW.y1 - VIEW.y0) * PX;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const X = (x) => (x - VIEW.x0) * PX, Y = (y) => (y - VIEW.y0) * PX;
    g.fillStyle = '#1f5f8b'; g.fillRect(0, 0, W, H);
    // 바닥 나무 결
    g.fillStyle = '#e0894a'; g.fillRect(X(0), Y(0), 9 * PX, 18 * PX);
    g.globalAlpha = 0.06; g.fillStyle = '#000';
    for (let x = 0; x < 9; x += 0.45) if ((x / 0.45) % 2 < 1) g.fillRect(X(x), Y(0), 0.45 * PX, 18 * PX);
    g.globalAlpha = 1;
    g.strokeStyle = '#fff'; g.lineWidth = 0.05 * PX;
    g.strokeRect(X(0), Y(0), 9 * PX, 18 * PX);
    for (const y of [6, 9, 12]) { g.beginPath(); g.moveTo(X(0), Y(y)); g.lineTo(X(9), Y(y)); g.stroke(); }
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const geo = new T.PlaneGeometry(VIEW.x1 - VIEW.x0, VIEW.y1 - VIEW.y0);
    court = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex }));
    court.rotation.x = -Math.PI / 2;
    court.position.set((VIEW.x0 + VIEW.x1) / 2, 0, (VIEW.y0 + VIEW.y1) / 2);
    court.receiveShadow = true;
    scene.add(court);
    // 바깥 바닥 (화면 끝까지)
    const out = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshLambertMaterial({ color: '#1b5480' }));
    out.rotation.x = -Math.PI / 2; out.position.set(4.5, -0.01, 9);
    out.receiveShadow = true;
    scene.add(out);
  }

  // ---------- 네트 ----------
  function buildNet() {
    net = new T.Group();
    const v = VZ(), TOP = 2.24 * v, BOT = 1.24 * v, NY = RULES.NET_Y;
    // 그물 (격자 그림, 비쳐 보임)
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 64;
    const g = cv.getContext('2d');
    g.strokeStyle = 'rgba(20,20,24,0.9)'; g.lineWidth = 1.5;
    for (let x = 0; x <= 512; x += 512 / 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
    for (let y = 0; y <= 64; y += 64 / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    const tex = new T.CanvasTexture(cv);
    const mesh = new T.Mesh(new T.PlaneGeometry(10, TOP - BOT),
      new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false }));
    mesh.position.set(4.5, (TOP + BOT) / 2, NY);
    net.add(mesh);
    const white = new T.MeshLambertMaterial({ color: '#ffffff' });
    const band = new T.Mesh(new T.BoxGeometry(10, 0.07 * v, 0.03), white);
    band.position.set(4.5, TOP - 0.035 * v, NY);
    net.add(band);
    const band2 = new T.Mesh(new T.BoxGeometry(10, 0.03 * v, 0.02), white);
    band2.position.set(4.5, BOT, NY);
    net.add(band2);
    // 기둥
    const postM = new T.MeshLambertMaterial({ color: '#d9dde3' });
    for (const px of [-0.9, 9.9]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 2.55 * v, 12), postM);
      post.position.set(px, 1.275 * v, NY);
      post.castShadow = true;
      net.add(post);
    }
    // 안테나 (빨강·흰색)
    for (const ax of [0, 9]) for (let k = 0; k < 9; k++) {
      const seg = new T.Mesh(new T.CylinderGeometry(0.012 * v + 0.01, 0.012 * v + 0.01, 0.1 * v, 6),
        new T.MeshLambertMaterial({ color: k % 2 ? '#ffffff' : '#e8413c' }));
      seg.position.set(ax, TOP - 0.2 * v + (k + 0.5) * 0.1 * v, NY);
      net.add(seg);
    }
    scene.add(net);
  }

  // ---------- 공 ----------
  function buildBall() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    const g = cv.getContext('2d');
    // 배구공 무늬: 노랑·파랑 줄
    g.fillStyle = '#fff6c7'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#2459c4';
    for (let k = 0; k < 3; k++) g.fillRect(k * 43, 0, 14, 64);
    g.fillStyle = '#ffd23f';
    for (let k = 0; k < 3; k++) g.fillRect(k * 43 + 20, 0, 12, 64);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    ball = new T.Mesh(new T.SphereGeometry(0.17, 20, 14), new T.MeshLambertMaterial({ map: tex }));
    ball.castShadow = true;
    scene.add(ball);
  }

  // ---------- 선수 모델 ----------
  const UP = new T.Vector3(0, 1, 0);
  const mat = (c) => new T.MeshLambertMaterial({ color: c });
  // 두 점을 잇는 원기둥 (팔·다리). 한 번 만들고 매번 위치만 옮겨요
  function limb(group, r, material, r2 = r) {
    const m = new T.Mesh(new T.CylinderGeometry(r2, r, 1, 10), material);
    m.castShadow = true;
    group.add(m);
    return m;
  }
  function ballMesh(group, r, material) {
    const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), material);
    m.castShadow = true;
    group.add(m);
    return m;
  }
  const tmpA = new T.Vector3(), tmpB = new T.Vector3(), tmpD = new T.Vector3();
  function place(m, a, b) {
    tmpD.subVectors(b, a);
    const len = tmpD.length() || 1e-4;
    m.position.copy(a).addScaledVector(tmpD, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(UP, tmpD.multiplyScalar(1 / len));
  }
  // 등번호 그림 (팀 색 바탕)
  function numberTex(num, fill, ink) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = fill; g.fillRect(0, 0, 64, 64);
    g.fillStyle = ink; g.font = '800 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(num), 32, 35);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function makeRig(p, kit) {
    const look = lookOf(baseOf(p));
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    const skin = mat(SPR.SKIN[look.skin] || SPR.SKIN[1]);
    const hairM = mat(SPR.HAIR[look.hairColor] || SPR.HAIR[0]);
    const jersey = mat(kit.fill);
    const shortsM = mat('#' + shade(hexRgb(kit.fill), 0.5).map((v) => v.toString(16).padStart(2, '0')).join(''));
    const padM = mat(SPR.PAD), sockM = mat(SPR.SOCK), shoeM = mat(SPR.SHOE), eyeM = mat(SPR.EYE);
    // 도트 그림과 같은 귀여운 비율 (sprites.js CHIBI): 머리가 크고 팔다리는 짧고 통통하게. 크기는 키(h) 비율
    const h = heightM(p), R = CHIBI.HEAD_R * h * 0.95;
    const r = {
      root, body, h, R, key: [look.skin, look.hair, look.hairColor, look.band, kit.fill, kit.text, p.num, p.height].join('|'),
      torso: limb(body, 0.085 * h, jersey, 0.1 * h), shorts: limb(body, 0.092 * h, shortsM, 0.085 * h),
      neck: limb(body, 0.035 * h, skin),
      head: ballMesh(body, R, skin),
      hair: ballMesh(body, R * 1.07, hairM),
      eyes: [0, 1].map(() => ({ ball: ballMesh(body, R * 0.17, eyeM), shine: ballMesh(body, R * 0.06, new T.MeshBasicMaterial({ color: '#ffffff' })),
        blush: ballMesh(body, R * 0.12, new T.MeshBasicMaterial({ color: SPR.BLUSH })) })),
      mouth: ballMesh(body, R * 0.07, mat(SPR.MOUTH)),
      arms: {}, legs: {}, extra: [],
    };
    for (const e of r.eyes) { e.ball.scale.set(0.8, 1.25, 0.45); e.blush.scale.set(1.3, 0.7, 0.35); e.ball.castShadow = e.shine.castShadow = e.blush.castShadow = false; }
    r.mouth.scale.set(1.4, 0.7, 0.5); r.mouth.castShadow = false;
    r.hair.castShadow = true;
    // 등번호 (등·가슴)
    const tex = numberTex(p.num, kit.fill, kit.text);
    r.back = new T.Mesh(new T.PlaneGeometry(0.13 * h, 0.13 * h), new T.MeshLambertMaterial({ map: tex }));
    r.front = new T.Mesh(new T.PlaneGeometry(0.08 * h, 0.08 * h), new T.MeshLambertMaterial({ map: tex }));
    body.add(r.back, r.front);
    for (const sd of ['R', 'L']) {
      r.arms[sd] = { sleeve: limb(body, 0.042 * h, jersey), upper: limb(body, 0.035 * h, skin, 0.032 * h), fore: limb(body, 0.032 * h, skin, 0.03 * h),
        elbow: ballMesh(body, 0.032 * h, skin), hand: ballMesh(body, 0.042 * h, skin) };
      r.legs[sd] = { thigh: limb(body, 0.055 * h, skin, 0.047 * h), shin: limb(body, 0.045 * h, skin, 0.038 * h), knee: ballMesh(body, 0.05 * h, padM),
        sock: limb(body, 0.041 * h, sockM), shoe: new T.Mesh(new T.BoxGeometry(0.07 * h, 0.045 * h, 0.13 * h), shoeM) };
      r.legs[sd].shoe.castShadow = true;
      body.add(r.legs[sd].shoe);
    }
    // 머리 모양 (js/core/looks.js: 0 높은 포니테일, 1 낮은 포니테일, 2 똥머리, 3 단발, 4 숏컷, 5 땋은 머리)
    const st = look.hair;
    r.style = st;
    if (st === 0 || st === 1 || st === 5) r.tail = limb(body, R * 0.22, hairM, R * 0.36);
    if (st === 2) r.bun = ballMesh(body, R * 0.45, hairM);
    if (st === 3) r.bob = limb(body, R * 1.0, hairM, R * 1.05);
    if (look.band) {
      const bc = SPR.BAND[look.band] === 'kit' ? kit.text : SPR.BAND[look.band];
      r.band = limb(body, R * 1.08, mat(bc));
    }
    scene.add(root);
    return r;
  }

  // 뼈대 점 [s, y, f] (키 비율) → 선수 모델 안 좌표 (x = 선수 왼쪽, y = 위, z = 앞)
  const J = (v, h, out = new T.Vector3()) => out.set(-v[0] * h, -v[1] * h, v[2] * h);
  const vA = new T.Vector3(), vB = new T.Vector3(), vC = new T.Vector3(), vS = new T.Vector3();

  function poseRig(r, e, flip) {
    const h = heightM(e.p);
    const fr = e.fr;
    // 보는 방향 (코트 좌표 → 3D, 코트가 바뀌어 있으면 돌려요)
    const fx0 = e.look.x - e.pos.x, fy0 = e.look.y - e.pos.y;
    const fx = flip ? -fx0 : fx0, fz = flip ? -fy0 : fy0;
    const yaw = Math.atan2(fx, fz);
    // 공이 선수의 오른쪽인지 (오른쪽 = (-fz, fx) 방향)
    const sx = flip ? -e.sideX : e.sideX;
    const rightDot = sx * -fz >= 0 ? 1 : -1;
    const mirror = !!(fr.reach && rightDot > 0); // 옆 리시브 그림은 왼쪽으로 뻗어요 → 오른쪽이면 뒤집기
    const k = frameSkel(fr, mirror);
    const x = flip ? 9 - e.pos.x : e.pos.x, z = flip ? 18 - e.pos.y : e.pos.y;
    r.root.position.set(x, e.lift * VZ(), z);
    r.root.rotation.set(0, yaw, 0);
    const sy = fr.sy || 1; // 점프·착지 때 말랑하게 늘었다 줄었다
    r.root.scale.set(VZ() / Math.sqrt(sy), VZ() * sy, VZ() / Math.sqrt(sy));
    r.body.rotation.set(0, 0, (fr.rot || 0) * rightDot); // 몸 던지기·넘어짐: 공 쪽으로 눕기 (발이 기준)
    // 몸통
    J(k.N, h, vA); J(k.P, h, vB);
    place(r.torso, vB, vA);
    vC.copy(vB); vC.y -= 0.065 * h;
    place(r.shorts, vC, vB.clone().setY(vB.y + 0.05));
    J(k.H, h, vC);
    place(r.neck, vA, vC);
    r.head.position.copy(vC);
    // 얼굴이 보는 쪽: 목 → 머리 방향을 위로 보고, 앞(z)은 몸 앞
    const R = r.R;
    // 머리카락: 얼굴보다 조금 크고 뒤·위로 → 앞쪽 아래에 얼굴이 보여요 (앞머리 느낌)
    r.hair.position.set(vC.x, vC.y + R * 0.16, vC.z - R * 0.2);
    // 큰 눈 (흰 반짝임) · 볼 · 입
    const ey = vC.y - R * 0.12, ez = vC.z + R * 0.9;
    r.eyes.forEach((o, i) => {
      const sx2 = (i ? -1 : 1) * R * 0.36;
      o.ball.position.set(vC.x + sx2, ey, ez);
      o.shine.position.set(vC.x + sx2 + R * 0.05, ey + R * 0.07, ez + R * 0.07);
      o.blush.position.set(vC.x + sx2 * 1.5, vC.y - R * 0.38, vC.z + R * 0.78);
    });
    r.mouth.position.set(vC.x, vC.y - R * 0.45, vC.z + R * 0.88);
    if (r.band) { vS.copy(vC); vS.y += R * 0.4; place(r.band, vS.clone().setY(vS.y - R * 0.07), vS.clone().setY(vS.y + R * 0.07)); }
    if (r.bun) r.bun.position.set(vC.x, vC.y + R * 1.05, vC.z - R * 0.45);
    if (r.bob) place(r.bob, new T.Vector3(vC.x, vC.y - R * 0.85, vC.z - R * 0.42), new T.Vector3(vC.x, vC.y + R * 0.2, vC.z - R * 0.42));
    if (r.tail) {
      const st = r.style;
      const top = st === 0 ? new T.Vector3(vC.x, vC.y + R * 0.6, vC.z - R * 0.95) : new T.Vector3(vC.x, vC.y - R * 0.1, vC.z - R * 0.95);
      const len = (st === 5 ? 1.9 : st === 0 ? 1.3 : 1.1) * R;
      place(r.tail, new T.Vector3(top.x, top.y - len, top.z - R * 0.35 + (fr.a === 'run0' || fr.a === 'run2' ? 0 : -R * 0.2)), top);
    }
    // 등번호: 몸통 가운데 앞·뒤
    vS.copy(vA).lerp(vB, 0.35);
    const tz = 0.1 * h + 0.004;
    r.back.position.set(vS.x, vS.y, vS.z - tz); r.back.rotation.set(0, Math.PI, 0);
    r.front.position.set(vS.x, vS.y + 0.01 * h, vS.z + tz); r.front.rotation.set(0, 0, 0);
    // 팔
    for (const sd of ['R', 'L']) {
      const sg = sd === 'R' ? 1 : -1;
      const sh = J([k.N[0] + sg * CHIBI.SHOULDER, k.N[1] + 0.03, k.N[2]], h, new T.Vector3());
      const el = J(k['E' + sd], h, new T.Vector3()), wr = J(k['W' + sd], h, new T.Vector3());
      const a = r.arms[sd];
      place(a.upper, sh, el);
      place(a.sleeve, sh, sh.clone().lerp(el, 0.45));
      place(a.fore, el, wr);
      a.elbow.position.copy(el); a.hand.position.copy(wr);
    }
    // 다리
    for (const sd of ['R', 'L']) {
      const sg = sd === 'R' ? 1 : -1;
      const hip = J([k.P[0] + sg * 0.06, k.P[1] + 0.02, k.P[2]], h, new T.Vector3());
      const kn = J(k['K' + sd], h, new T.Vector3()), ft = J(k['F' + sd], h, new T.Vector3());
      const L = r.legs[sd];
      place(L.thigh, hip, kn);
      place(L.shin, kn, ft);
      place(L.sock, kn.clone().lerp(ft, 0.6), ft);
      L.knee.position.copy(kn).lerp(ft, 0.12); L.knee.scale.set(1, 0.7, 1);
      L.shoe.position.set(ft.x, ft.y + 0.0225 * h, ft.z + 0.025 * h);
    }
  }

  // ---------- 매 화면 ----------
  api.render = function (people, balls, flip) {
    const seen = new Set();
    for (const e of people) {
      const id = e.team + ':' + e.i;
      seen.add(id);
      let r = rigs.get(id);
      const want = [lookOf(baseOf(e.p)).skin, lookOf(baseOf(e.p)).hair, lookOf(baseOf(e.p)).hairColor, lookOf(baseOf(e.p)).band,
        e.kit.fill, e.kit.text, e.p.num, e.p.height].join('|');
      if (r && r.key !== want) { scene.remove(r.root); r = null; } // 선수가 바뀌면 새로 만들기 (교체·팀 변경)
      if (!r) { r = makeRig(e.p, e.kit); rigs.set(id, r); }
      r.root.visible = true;
      poseRig(r, e, flip);
    }
    for (const [id, r] of rigs) if (!seen.has(id)) r.root.visible = false;
    const b = balls[balls.length - 1];
    ball.visible = !!b;
    if (b) {
      ball.position.set(flip ? 9 - b.x : b.x, Math.max(0.17, b.h * VZ()), flip ? 18 - b.y : b.y);
      if (b.rot != null) ball.rotation.set(0, 0, b.rot);
    }
    renderer.render(scene, camera);
  };

  return api;
})();
