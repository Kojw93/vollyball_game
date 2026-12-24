// =====================================================================
//  바닥 펜 파일 — 입체 도트 시점에서 바닥에 붙는 원·선을 "삼각형 목록"으로 적어요
//  - 예전에는 캔버스에 그린 그림(74만 칸)을 매 화면 통째로 그래픽카드에 보내서 느렸어요.
//    이제는 점의 자리와 색만 적어 보내고, 그림은 그래픽카드가 그려요 (js/view/hd2d.js drawFloor).
//  - 캔버스 ctx 와 이름이 같은 함수만 있어서, 그리는 쪽(js/view/draw.js 의 circle·line·rectM …)은 그대로 써요.
//    글자는 못 그려요 (label 은 따로 모아 둬요). 칠하기는 볼록한 모양만 (원·네모) 돼요.
// =====================================================================

class FloorPen {
  static COLORS = new Map(); // 색 글자 → [r, g, b, a] (0~1)
  static SIZE = 6;           // 점 하나 = x, y, 빨강, 초록, 파랑, 진하기

  constructor() {
    this.data = new Float32Array(FloorPen.SIZE * 6000);
    this.clear();
  }
  clear() {
    this.n = 0; // 적은 점의 수
    this.paths = [];
    this.kept = [];
    Object.assign(this, { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, dash: [] });
  }
  save() { const { fillStyle, strokeStyle, lineWidth, globalAlpha, dash } = this; this.kept.push({ fillStyle, strokeStyle, lineWidth, globalAlpha, dash }); }
  restore() { Object.assign(this, this.kept.pop()); }
  setLineDash(d) { this.dash = d; }

  // ---------- 길 ----------
  beginPath() { this.paths = []; }
  moveTo(x, y) { this.paths.push({ pts: [[x, y]], closed: false }); }
  lineTo(x, y) { if (this.paths.length) this.paths[this.paths.length - 1].pts.push([x, y]); else this.moveTo(x, y); }
  closePath() { if (this.paths.length) this.paths[this.paths.length - 1].closed = true; }
  arc(x, y, r, from, to) {
    const n = Math.max(12, Math.min(64, Math.round(r * 1.2))), whole = Math.abs(to - from) >= Math.PI * 2 - 1e-6;
    const pts = Array.from({ length: whole ? n : n + 1 }, (_, k) => { const a = from + ((to - from) * k) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
    this.paths.push({ pts, closed: whole });
  }
  fillRect(x, y, w, h) { this.fan([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], this.color(this.fillStyle)); }
  strokeRect(x, y, w, h) { this.trace([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true); }
  fill() { const c = this.color(this.fillStyle); for (const p of this.paths) this.fan(p.pts, c); }
  stroke() { for (const p of this.paths) this.trace(p.pts, p.closed); }

  // ---------- 삼각형 적기 ----------
  color(css) {
    let c = FloorPen.COLORS.get(css);
    if (!c) {
      const hex = /^#([0-9a-f]{3,8})$/i.exec(css), rgb = /^rgba?\(([^)]+)\)$/i.exec(css);
      if (hex) {
        const h = hex[1].length < 6 ? [...hex[1]].map((v) => v + v).join('') : hex[1];
        c = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) / 255 : 1));
      } else if (rgb) {
        const v = rgb[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        c = [v[0] / 255, v[1] / 255, v[2] / 255, v[3] ?? 1];
      } else { console.warn('바닥 펜이 모르는 색:', css); c = [1, 1, 1, 1]; }
      FloorPen.COLORS.set(css, c);
    }
    return [c[0], c[1], c[2], c[3] * this.globalAlpha];
  }
  point(x, y, c) {
    const S = FloorPen.SIZE, at = this.n * S;
    if (at + S > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; }
    const d = this.data;
    d[at] = x; d[at + 1] = y; d[at + 2] = c[0]; d[at + 3] = c[1]; d[at + 4] = c[2]; d[at + 5] = c[3];
    this.n++;
  }
  fan(p, c) {
    for (let i = 1; i + 1 < p.length; i++) { this.point(p[0][0], p[0][1], c); this.point(p[i][0], p[i][1], c); this.point(p[i + 1][0], p[i + 1][1], c); }
  }
  // 선 긋기. 점선이면 토막으로 나눠서
  trace(pts, closed) {
    const c = this.color(this.strokeStyle), half = this.lineWidth / 2;
    if (!this.dash.length) { this.strip(pts, closed, half, c); return; }
    const all = closed ? [...pts, pts[0]] : pts, dash = this.dash;
    let k = 0, left = dash[0], part = [all[0]];
    for (let i = 0; i + 1 < all.length; i++) {
      const [x0, y0] = all[i], [x1, y1] = all[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
      let d = 0;
      while (L - d > left) {
        d += left;
        const q = [x0 + ((x1 - x0) * d) / L, y0 + ((y1 - y0) * d) / L];
        if (k % 2 === 0) { part.push(q); this.strip(part, false, half, c); }
        part = [q];
        k++; left = dash[k % dash.length];
      }
      left -= L - d;
      if (k % 2 === 0) part.push([x1, y1]);
    }
    if (k % 2 === 0) this.strip(part, false, half, c);
  }
  // 굵기가 있는 선. 꺾이는 곳은 두 토막이 딱 맞닿게 비스듬히 잘라요 (겹치면 비치는 색이 두 번 칠해져요)
  strip(pts, closed, half, c) {
    const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 1e-4), n = p.length;
    if (n < 2) return;
    const side = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; };
    const edge = p.map((q, i) => {
      const before = i || closed ? side(p[(i + n - 1) % n], q) : null, after = i + 1 < n || closed ? side(q, p[(i + 1) % n]) : null;
      const a = before || after, b = after || before, k = half / Math.max(0.5, (1 + a[0] * b[0] + a[1] * b[1])); // 아주 뾰족한 곳은 너무 길어지지 않게
      return [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
    });
    for (let i = 0; i + 1 < n || (closed && i < n); i++) {
      const j = (i + 1) % n, [ax, ay] = p[i], [bx, by] = p[j], [ex, ey] = edge[i], [fx, fy] = edge[j];
      this.point(ax + ex, ay + ey, c); this.point(ax - ex, ay - ey, c); this.point(bx + fx, by + fy, c);
      this.point(bx + fx, by + fy, c); this.point(ax - ex, ay - ey, c); this.point(bx - fx, by - fy, c);
    }
  }
}
