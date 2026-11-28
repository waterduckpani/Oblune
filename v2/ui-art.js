/* =========================================================
   UI ART: what is printed on the page as it is built.
   Every part of the wireframe gets its real content (type,
   buttons, the assistant's bar) and every product tile gets
   a line drawing of the product's own screen. Drawn on 2D
   canvases in the site's drafting style: ink lines on paper,
   one accent, no photos.
   ========================================================= */

const SANS = 'Archivo, system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

const mix = (a, b, t) => {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};

function font(g, size, { w = 400, mono = false, wide = false } = {}) {
  g.font = `${w} ${size}px ${mono ? MONO : SANS}`;
  try { g.fontStretch = wide ? 'expanded' : 'normal'; } catch (e) { /* older engines */ }
  if (mono) { try { g.letterSpacing = `${(size * .08).toFixed(1)}px`; } catch (e) {} }
  else { try { g.letterSpacing = wide ? `${(-size * .03).toFixed(1)}px` : '0px'; } catch (e) {} }
}
function text(g, s, x, y, size, color, opt = {}) {
  font(g, size, opt);
  g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = opt.align || 'left';
  g.fillText(opt.upper ? s.toUpperCase() : s, x, y);
}
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const line = (g, pts, color, lw) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = color; g.lineWidth = lw; g.stroke(); };
function mark(g, cx, cy, r, color) {
  // the Oblune disc with its crescent cut, 24° tilt
  const K = r / 35, A = -24 * Math.PI / 180;
  const rot = (x, y) => [cx + (x * Math.cos(A) - y * Math.sin(A)) * K, cy - (x * Math.sin(A) + y * Math.cos(A)) * K];
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
  const a0 = Math.atan2(22.752, -7.638), a1 = 2 * Math.PI - a0, N = 40;
  for (let i = 0; i <= N; i++) { const t = a0 + (a1 - a0) * i / N; const p = rot(24 * Math.cos(t), 24 * Math.sin(t)); i ? g.lineTo(...p) : g.moveTo(...p); }
  const t1 = Math.atan2(22.752 / 29.5, -7.638 / 12), t0 = 2 * Math.PI - t1;
  for (let i = 1; i < N; i++) { const t = t0 + (t1 - t0) * i / N; g.lineTo(...rot(12 * Math.cos(t), 29.5 * Math.sin(t))); }
  g.closePath(); g.fillStyle = color; g.fill('evenodd');
}
const lines = (g, x, y, w, n, gap, color, lw, ragged = [1, .92, .97, .7]) => {
  for (let i = 0; i < n; i++) line(g, [[x, y + i * gap], [x + w * ragged[i % ragged.length], y + i * gap]], color, lw);
};

/* ---------- parts of the page ---------- */
export const DECALS = {
  address(g, W, H, P) {
    const c = H / 2, ink = P.ink, k = H / 26;
    // lock
    rr(g, W / 2 - 74 * k, c - 4 * k, 9 * k, 8 * k, 1.5 * k); g.fillStyle = ink; g.fill();
    g.beginPath(); g.arc(W / 2 - 69.5 * k, c - 4 * k, 3 * k, Math.PI, 0); g.strokeStyle = ink; g.lineWidth = 1.4 * k; g.stroke();
    text(g, 'oblune.studio', W / 2 - 60 * k, c + .5 * k, 12 * k, ink, { mono: true, w: 500 });
    text(g, '/', W / 2 + 50 * k, c + .5 * k, 12 * k, mix(P.paper, ink, .45), { mono: true });
  },
  nav: (label) => (g, W, H, P) => text(g, label, W / 2, H / 2 + H * .04, H * .62, P.ink, { mono: true, w: 500, align: 'center', upper: true }),
  head: (label) => (g, W, H, P) => text(g, label, H * .02, H * .56, H * .9, P.ink, { w: 300, wide: true, upper: true }),
  para: (label) => (g, W, H, P) => text(g, label, 0, H * .55, H * .9, mix(P.paper, P.ink, .7)),
  btn2(g, W, H, P) { text(g, 'How I work', W / 2, H / 2 + H * .03, H * .3, P.ink, { mono: true, w: 500, align: 'center', upper: true }); },
  sechead(g, W, H, P) { text(g, 'Selected work', 0, H / 2 + H * .03, H * .66, P.ink, { mono: true, w: 500, upper: true }); },
  caption: (no, name) => (g, W, H, P) => {
    text(g, no, H * .1, H / 2 + H * .04, H * .62, P.accent, { mono: true, w: 500 });
    text(g, name, H * 1.7, H / 2 + H * .04, H * .62, P.ink, { mono: true, w: 500, upper: true });
  },
  more(g, W, H, P) { text(g, 'View →', W, H / 2 + H * .04, H * .62, mix(P.paper, P.ink, .6), { mono: true, w: 500, align: 'right', upper: true }); },
  logo(g, W, H, P) {
    mark(g, H * .62, H / 2, H * .3, P.ink);
    text(g, 'blune', H * .98, H / 2 + H * .02, H * .46, P.ink, { w: 500 });
  },
  navcta(g, W, H, P) {
    rr(g, H * .14, H * .2, W - H * .28, H * .6, H * .3); g.fillStyle = P.ink; g.fill();
    text(g, 'Start a project', W / 2, H / 2 + H * .02, H * .2, P.paper, { mono: true, w: 500, align: 'center', upper: true });
  },
  herocta(g, W, H, P) {
    rr(g, H * .1, H * .16, W - H * .2, H * .68, H * .34); g.fillStyle = P.accent; g.fill();
    text(g, 'See the work  →', W / 2, H / 2 + H * .02, H * .24, '#fff', { mono: true, w: 500, align: 'center', upper: true });
  },
  aibar(g, W, H, P) {
    rr(g, H * .08, H * .14, W - H * .16, H * .72, H * .36);
    g.strokeStyle = P.accent; g.lineWidth = H * .045; g.stroke();
    // a four-point spark, then the prompt, then send
    const sx = H * .62, sy = H / 2, s = H * .2;
    g.beginPath(); g.moveTo(sx, sy - s); g.quadraticCurveTo(sx, sy, sx + s, sy); g.quadraticCurveTo(sx, sy, sx, sy + s); g.quadraticCurveTo(sx, sy, sx - s, sy); g.quadraticCurveTo(sx, sy, sx, sy - s); g.fillStyle = P.accent; g.fill();
    text(g, 'Ask anything about my work…', H * 1.05, H / 2 + H * .02, H * .27, mix(P.paper, P.ink, .62));
    g.beginPath(); g.arc(W - H * .56, H / 2, H * .24, 0, Math.PI * 2); g.fillStyle = P.accent; g.fill();
    line(g, [[W - H * .66, H / 2], [W - H * .46, H / 2]], '#fff', H * .05);
    line(g, [[W - H * .54, H / 2 - H * .08], [W - H * .46, H / 2], [W - H * .54, H / 2 + H * .08]], '#fff', H * .05);
  },
};

/* ---------- screens that light up when the page goes live ---------- */
const frame = (g, W, H, P) => {
  g.fillStyle = mix(P.paper, '#ffffff', .55); g.fillRect(0, 0, W, H);
  // a faint pixel grid, as a screen under a loupe
  g.strokeStyle = mix(P.paper, P.ink, .06); g.lineWidth = 1;
  for (let x = 0; x < W; x += H / 8) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
  for (let y = 0; y < H; y += H / 8) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
};

export const SCREENS = [
  // 01 Mull: a dinner split four ways, settled over UPI
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100, soft = mix(P.paper, ink, .35);
    rr(g, 26 * u, 10 * u, 130 * u, 80 * u, 6 * u); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.6 * u; g.stroke();
    text(g, 'Dinner at Bombay Canteen', 36 * u, 24 * u, 8 * u, soft);
    text(g, '₹ 2,400', 36 * u, 42 * u, 17 * u, ink, { w: 500, wide: true });
    [0, 1, 2, 3].forEach(i => { g.beginPath(); g.arc((42 + i * 13) * u, 66 * u, 5.5 * u, 0, Math.PI * 2); g.fillStyle = i ? mix(P.paper, ink, .15 + i * .08) : P.accent; g.fill(); });
    text(g, '÷ 4', 100 * u, 66 * u, 9 * u, ink, { mono: true });
    rr(g, 172 * u, 14 * u, 120 * u, 22 * u, 11 * u); g.fillStyle = P.accent; g.fill();
    text(g, 'SETTLE VIA UPI', 232 * u, 25.5 * u, 7.5 * u, '#fff', { mono: true, w: 500, align: 'center' });
    ['Aarav', 'Diya', 'Kabir'].forEach((n, i) => {
      const y = (52 + i * 15) * u;
      text(g, n, 174 * u, y, 8 * u, ink);
      text(g, '₹ 600', 290 * u, y, 8 * u, ink, { mono: true, align: 'right' });
      line(g, [[174 * u, y + 7 * u], [292 * u, y + 7 * u]], mix(P.paper, ink, .18), 1 * u);
    });
  },
  // 02 Article: AI news in plain English
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100, soft = mix(P.paper, ink, .3);
    text(g, 'Article', 20 * u, 15 * u, 13 * u, ink, { w: 500, wide: true });
    text(g, 'TODAY IN AI · 5 MIN', 300 * u, 15 * u, 6.5 * u, soft, { mono: true, align: 'right' });
    line(g, [[20 * u, 26 * u], [300 * u, 26 * u]], ink, 1.4 * u);
    text(g, 'What the new model', 20 * u, 40 * u, 11 * u, ink, { w: 500 });
    text(g, 'means for your job', 20 * u, 54 * u, 11 * u, ink, { w: 500 });
    lines(g, 20 * u, 68 * u, 120 * u, 3, 8 * u, soft, 2 * u);
    rr(g, 160 * u, 34 * u, 70 * u, 52 * u, 3 * u); g.strokeStyle = ink; g.lineWidth = 1.4 * u; g.stroke();
    g.save(); g.clip(); for (let x = 150; x < 240; x += 6) line(g, [[x * u, 90 * u], [(x + 40) * u, 30 * u]], mix(P.paper, ink, .25), 1 * u); g.restore();
    lines(g, 240 * u, 38 * u, 60 * u, 6, 8.5 * u, soft, 2 * u);
  },
  // 03 Alfard: an agent proposes, you approve
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100;
    rr(g, 16 * u, 10 * u, 170 * u, 80 * u, 5 * u); g.fillStyle = ink; g.fill();
    ['> plan: reconcile 42 invoices', '  ✓ read ledger.csv', '  ✓ matched 39', '  ? 3 need you'].forEach((s, i) =>
      text(g, s, 26 * u, (26 + i * 14) * u, 7.5 * u, i === 3 ? P.accent : mix(P.ink, P.paper, .85), { mono: true }));
    rr(g, 198 * u, 18 * u, 106 * u, 64 * u, 5 * u); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.5 * u; g.stroke();
    text(g, 'Pay 3 vendors?', 208 * u, 34 * u, 9 * u, ink, { w: 500 });
    text(g, '₹ 1,84,000 total', 208 * u, 47 * u, 7 * u, mix(P.paper, ink, .5), { mono: true });
    rr(g, 208 * u, 58 * u, 44 * u, 16 * u, 8 * u); g.fillStyle = P.accent; g.fill();
    text(g, 'APPROVE', 230 * u, 66.5 * u, 6 * u, '#fff', { mono: true, w: 500, align: 'center' });
    rr(g, 257 * u, 58 * u, 38 * u, 16 * u, 8 * u); g.strokeStyle = ink; g.lineWidth = 1.2 * u; g.stroke();
    text(g, 'DENY', 276 * u, 66.5 * u, 6 * u, ink, { mono: true, w: 500, align: 'center' });
  },
  // 04 Haqdar: welfare schemes from a voice note
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100;
    g.beginPath(); g.arc(52 * u, 50 * u, 28 * u, 0, Math.PI * 2); g.fillStyle = P.accent; g.fill();
    rr(g, 46 * u, 34 * u, 12 * u, 22 * u, 6 * u); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(52 * u, 52 * u, 10 * u, 0, Math.PI); g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.stroke();
    line(g, [[52 * u, 62 * u], [52 * u, 67 * u]], '#fff', 2 * u);
    [6, 14, 22, 12, 26, 18, 8, 20, 10, 16, 6].forEach((h, i) => line(g, [[(94 + i * 6) * u, (50 - h / 2) * u], [(94 + i * 6) * u, (50 + h / 2) * u]], ink, 2.4 * u));
    ['PM Kisan · ₹6,000/yr', 'Ayushman Bharat'].forEach((s, i) => {
      const y = (18 + i * 38) * u;
      rr(g, 172 * u, y, 132 * u, 30 * u, 4 * u); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.3 * u; g.stroke();
      text(g, s, 182 * u, y + 11 * u, 7.5 * u, ink, { w: 500 });
      text(g, 'YOU QUALIFY ✓', 182 * u, y + 22 * u, 6 * u, P.accent, { mono: true, w: 500 });
    });
  },
  // 05 Power & Policy: the world economy, before breakfast
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100, soft = mix(P.paper, ink, .2);
    line(g, [[20 * u, 12 * u], [20 * u, 86 * u], [210 * u, 86 * u]], ink, 1.3 * u);
    [30, 50, 70].forEach(y => line(g, [[20 * u, y * u], [210 * u, y * u]], soft, 1 * u));
    const pts = [[20, 70], [42, 62], [60, 66], [80, 48], [102, 54], [124, 36], [146, 42], [170, 26], [190, 30], [210, 18]].map(([x, y]) => [x * u, y * u]);
    line(g, pts, P.accent, 2.6 * u);
    text(g, 'CPI 4.1%', 214 * u, 18 * u, 6.5 * u, P.accent, { mono: true, w: 500 });
    const cx = 268 * u, cy = 52 * u, r = 30 * u;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.strokeStyle = ink; g.lineWidth = 1.4 * u; g.stroke();
    [.35, .7].forEach(k => { g.beginPath(); g.ellipse(cx, cy, r * k, r, 0, 0, Math.PI * 2); g.strokeStyle = soft; g.lineWidth = 1 * u; g.stroke(); });
    [-.5, 0, .5].forEach(k => line(g, [[cx - r * Math.sqrt(1 - k * k), cy + r * k], [cx + r * Math.sqrt(1 - k * k), cy + r * k]], soft, 1 * u));
  },
  // 06 Bite: a news feed that learns you
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100;
    [[-8, .3], [-3, .6], [3, 1]].forEach(([a, k], i) => {
      g.save(); g.translate(120 * u, 52 * u); g.rotate(a * Math.PI / 180);
      rr(g, -46 * u, -38 * u, 92 * u, 76 * u, 6 * u); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = mix(P.paper, ink, k); g.lineWidth = 1.4 * u; g.stroke();
      if (i === 2) {
        rr(g, -38 * u, -30 * u, 76 * u, 34 * u, 3 * u); g.fillStyle = mix(P.paper, P.accent, .35); g.fill();
        lines(g, -38 * u, 14 * u, 70 * u, 3, 7 * u, mix(P.paper, ink, .4), 2 * u);
      }
      g.restore();
    });
    [[214, '×', ink, false], [262, '♥', P.accent, true]].forEach(([x, s, c, fill]) => {
      g.beginPath(); g.arc(x * u, 52 * u, 16 * u, 0, Math.PI * 2);
      if (fill) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.lineWidth = 1.5 * u; g.stroke(); }
      text(g, s, x * u, 53 * u, 14 * u, fill ? '#fff' : c, { align: 'center' });
    });
  },
  // 07 Stocky: learn investing on a live stock
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100;
    // ten sessions of a rising stock: [open, close, high, low]
    const C = [[10, 18, 20, 8], [18, 14, 21, 12], [14, 22, 24, 13], [22, 28, 30, 20], [28, 25, 31, 23], [25, 33, 35, 24], [33, 30, 36, 28], [30, 40, 42, 29], [40, 37, 43, 35], [37, 48, 50, 36]];
    const Y = v => (88 - v * 1.45) * u;
    line(g, [[16 * u, 88 * u], [190 * u, 88 * u]], mix(P.paper, ink, .25), 1 * u);
    C.forEach(([o, c, h, l], i) => {
      const x = (26 + i * 16.5) * u, up = c > o, bw = 9 * u;
      line(g, [[x, Y(h)], [x, Y(l)]], up ? P.accent : ink, 1.2 * u);
      const yt = Y(Math.max(o, c)), hh = Math.max(1.5 * u, Y(Math.min(o, c)) - yt);
      if (up) { g.fillStyle = P.accent; g.fillRect(x - bw / 2, yt, bw, hh); }
      else { g.fillStyle = '#fff'; g.fillRect(x - bw / 2, yt, bw, hh); g.strokeStyle = ink; g.lineWidth = 1.2 * u; g.strokeRect(x - bw / 2, yt, bw, hh); }
    });
    rr(g, 200 * u, 18 * u, 104 * u, 64 * u, 6 * u); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.4 * u; g.stroke();
    text(g, 'Earnings beat.', 210 * u, 34 * u, 8 * u, ink, { w: 500 });
    text(g, 'Buy, hold or sell?', 210 * u, 46 * u, 7.5 * u, mix(P.paper, ink, .55));
    ['BUY', 'HOLD', 'SELL'].forEach((s, i) => {
      rr(g, (210 + i * 31) * u, 58 * u, 27 * u, 14 * u, 7 * u);
      if (i === 1) { g.fillStyle = P.accent; g.fill(); } else { g.strokeStyle = ink; g.lineWidth = 1.1 * u; g.stroke(); }
      text(g, s, (223.5 + i * 31) * u, 65.5 * u, 5.5 * u, i === 1 ? '#fff' : ink, { mono: true, w: 500, align: 'center' });
    });
  },
  // 08 yours next: an empty frame
  (g, W, H, P) => {
    frame(g, W, H, P); const ink = P.ink, u = H / 100;
    g.setLineDash([6 * u, 5 * u]); rr(g, 14 * u, 10 * u, W - 28 * u, 80 * u, 5 * u); g.strokeStyle = P.accent; g.lineWidth = 1.6 * u; g.stroke(); g.setLineDash([]);
    line(g, [[W / 2, 36 * u], [W / 2, 56 * u]], P.accent, 2 * u); line(g, [[W / 2 - 10 * u, 46 * u], [W / 2 + 10 * u, 46 * u]], P.accent, 2 * u);
    text(g, 'YOUR PROJECT', W / 2, 72 * u, 7 * u, ink, { mono: true, w: 500, align: 'center' });
  },
];

/* the hero image of the page: the mark on a field of rings, as a drawn plate */
export function heroScreen(g, W, H, P) {
  g.fillStyle = mix(P.paper, P.accent, .1); g.fillRect(0, 0, W, H);
  const u = H / 100, cx = W * .5, cy = H * .5;
  g.strokeStyle = mix(P.paper, P.accent, .35); g.lineWidth = .9 * u;
  for (let r = 44; r < 200; r += 9) { g.beginPath(); g.arc(cx, cy, r * u, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = mix(P.paper, P.accent, .5); g.lineWidth = .8 * u;
  line(g, [[0, cy], [W, cy]], g.strokeStyle, .8 * u); line(g, [[cx, 0], [cx, H]], g.strokeStyle, .8 * u);
  text(g, 'FIG. 01 · THE MARK', 6 * u, H - 8 * u, 4.6 * u, mix(P.paper, P.ink, .6), { mono: true, w: 500 });
  text(g, 'R 35 · 24°', W - 6 * u, H - 8 * u, 4.6 * u, P.accent, { mono: true, w: 500, align: 'right' });
}
