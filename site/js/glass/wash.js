/* Words come out of the mist: a soft edge passes along every line, one line after the other. Nothing moves and nothing is ever cut:
   each line's share of the mask ends under the tails of its own letters, and the box is made that much deeper without moving anything below it. The caller moves --p from 0 to 1 and takes the mask off at the end. */
/* how far under the baseline a line may reach before it meets the tall letters of the next one, in ems */
export const tail = pitch => Math.max(.2, Math.min(.27, (.21 + pitch - .74) / 2));
let drop = 0; const under = () => { if (!drop) { const x = document.createElement('canvas').getContext('2d'); x.font = '500 100px Switzer, sans-serif'; drop = x.measureText('Hg').fontBoundingBoxDescent / 100; } return drop; };
export function wash(el) {
  const s = el.style; s.paddingBottom = s.marginBottom = ''; const c = getComputedStyle(el), fs = parseFloat(c.fontSize), more = Math.ceil(fs * .32); s.marginBottom = parseFloat(c.marginBottom) - more + 'px'; s.paddingBottom = parseFloat(c.paddingBottom) + more + 'px';
  const b = el.getBoundingClientRect(), g = document.createRange(), rows = []; g.selectNodeContents(el);
  for (const r of g.getClientRects()) { if (r.width < 1) continue; const l = rows[rows.length - 1]; if (l && r.top < l.b - (l.b - l.t) * .45) { l.b = Math.max(l.b, r.bottom); l.t = Math.min(l.t, r.top); } else rows.push({ t: r.top, b: r.bottom }); }
  const cut = i => rows[i].b - b.top - under() * fs + tail((rows[i + 1].t - rows[i].t) / fs) * fs, n = Math.max(1, rows.length), lag = Math.min(.42, 1.5 / n), span = 1 + (n - 1) * lag, im = [], po = [], sz = [];
  for (let i = 0; i < n; i++) { const y0 = i ? cut(i - 1) : -fs * .35, y1 = i < n - 1 ? cut(i) : b.height, q = `(var(--p)*${span.toFixed(3)} - ${(i * lag).toFixed(3)})*134%`; im.push(`linear-gradient(98deg,#000 calc(${q} - 34%),rgb(0 0 0/0) calc(${q}))`); po.push(`-.15em ${y0.toFixed(1)}px`); sz.push(`calc(100% + .3em) ${(y1 - y0).toFixed(1)}px`); }
  for (const k of ['mask', 'webkitMask']) { s[k + 'Position'] = po.join(); s[k + 'Size'] = sz.join(); s[k + 'Repeat'] = 'no-repeat'; } s.maskClip = 'no-clip';
  return im.join();
}
