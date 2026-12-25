/* The end of a project page. The paper lifts off, and behind the glass the person is already holding up the next project.
   Loaded only when you get near it; the page is complete without it (the picture in the markup stands in). */
import { S, $, root, clamp, ss, makeStage } from './stage.js';
import { WORK } from './work.js';
const BZ = -.070;

export async function mountNext() {
  const sec = $('.next'), pic = $('.n-p', sec), hold = $('.hold', sec), w = WORK[sec.dataset.next], c = document.createElement('canvas');
  c.id = 'glass'; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c);
  const St = makeStage(c), { R, G, L } = St, B = R.board; if (!G) { c.remove(); return null; }
  const put = (s, v) => { s.x = s.t = v; s.v = 0; };
  let on = false, over = 0, lit = null, rest = 0;
  St.tone = () => { sec.dataset.tone = S.live ? 'dark' : 'light'; bar(true); };
  // the bar turns to lettering on the glass once the paper has left it
  const bar = force => { const v = S.live && sec.getBoundingClientRect().top < 4; if (v !== lit || force) { lit = v; root.dataset.tone = v ? 'dark' : 'light'; root.classList.toggle('on-glass', v); } };
  addEventListener('scroll', () => bar(), { passive: true });

  const place = () => { const b = pic.getBoundingClientRect(), s = sec.getBoundingClientRect(); rest = St.world(0, b.top + b.height / 2 - s.top - Math.max(0, s.height - S.H))[1]; };
  St.sized.push(place);
  St.hooks.push(dt => {
    if (!S.live) return; const b = St.rect(pic.getBoundingClientRect()), ex = b.y - rest, t = St.tex(w.shot); over += ((hold.matches(':hover,:focus-visible') && !S.calm && !S.touch ? 1 : 0) - over) * (S.calm ? 1 : 1 - Math.exp(-dt * 7));
    R.mode = 'hold'; R.stand = b.x; R.lift = S.tall ? .40 * R.H : .215; R.guide = null; St.fog(0, 2);
    B.on = true; B.a = B.b = t; B.o.t = t ? 1 : 0; B.w = b.w; B.h = b.h; B.r = .010; B.home = rest; put(B.x, b.x); put(B.y, b.y); put(B.z, BZ - .5 * ss(.35, 1.6, Math.abs(ex))); put(B.k, 1 + over * .016); B.roll.t = over > .1 ? clamp((R.ptr.x - b.x) * -.012, -.010, .010) : 0;
  });
  St.need(w.shot); if (!(await St.open())) { c.remove(); return null; }
  St.light(w.id); for (const k of ['sky', 'key', 'deep', 'tint']) L[k] = L.aim[k].slice(); L.dark = L.to; L.wave[2] = 9; G.jump(); place(); await St.need(w.shot); St.hooks.forEach(h => h(.016, 0)); R.snap();
  root.classList.add('live'); St.tone();
  // nothing is drawn while you read
  new IntersectionObserver(([e]) => { on = e.isIntersecting; St.asleep = !on; on ? St.wake() : St.stop(); }).observe(sec);
  new ResizeObserver(place).observe(sec); window.__n = { St, S };
  return St;
}
