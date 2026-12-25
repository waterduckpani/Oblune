/* The bar and the menu, the same on every page.
     const nav = wireNav({ onGo, onMenu, solid })
   onGo(id, link)  a link to a part of this very page was pressed ('top', 'work', 'services', 'studio', 'how', 'start'): scroll there. Return false
                   to let the browser follow it. Without onGo every link is a plain link.
   onMenu(open)    the phone menu opened or closed (stop your own scrolling, mist the glass)
   solid           how far down (px) the bar gets the page's colour behind it, a function of that, or false for never
   nav.mark(id)    the part of the page you are in: its name keeps its line
   nav.close()     close the menu                       nav.show()  bring the bar back
   nav.tint()      ask `solid` again, when something other than the scroll has changed the answer */
export function wireNav({ onGo, onMenu, solid = false } = {}) {
  const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const top = $('.top'), menu = $('.menu'), mb = $('.menu-b'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  if (!top) return null;

  /* it steps aside while you read down and comes back as soon as you look up for it */
  let was = scrollY, acc = 0, hold = 0;
  const tint = () => { if (solid !== false) { const y = Math.max(0, scrollY); top.classList.toggle('solid', typeof solid === 'function' ? solid(y) : y > solid); } };
  const read = () => {
    const y = Math.max(0, scrollY), d = y - was; was = y;
    tint();
    if (y < 60 || performance.now() < hold) { acc = 0; top.classList.toggle('away', false); return; }
    if (Math.abs(d) > innerHeight * .8) { acc = 0; return; }           // a jump is not reading
    acc = Math.sign(d) === Math.sign(acc) ? acc + d : d;
    if (acc < -28) top.classList.remove('away'); else if (acc > 48 && !menu?.classList.contains('in')) top.classList.add('away');
  };
  addEventListener('scroll', read, { passive: true }); read();

  /* the menu */
  let t = 0; const rest = () => $$('body > :not(.top):not(.menu):not(script)');
  const setMenu = v => {
    if (!menu || v === menu.classList.contains('in')) return; clearTimeout(t);
    mb.setAttribute('aria-expanded', v); mb.textContent = v ? 'Close' : 'Menu'; root.classList.toggle('menu-on', v); rest().forEach(e => { e.inert = v; });
    if (v) { menu.hidden = false; menu.offsetWidth; menu.classList.add('in'); } else { menu.classList.remove('in'); t = setTimeout(() => { menu.hidden = true; }, calm.matches ? 0 : 300); }
    onMenu && onMenu(v);
  };
  mb && mb.addEventListener('click', () => { const v = menu.hidden || !menu.classList.contains('in'); setMenu(v); if (v && mb.matches(':focus-visible')) $('a', menu).focus({ preventScroll: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu && menu.classList.contains('in')) { e.stopImmediatePropagation(); setMenu(false); mb.focus(); } });
  matchMedia('(max-width:760px)').addEventListener('change', e => { if (!e.matches) setMenu(false); });

  /* a link to a part of the page you are already on is a scroll, not a new page */
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[data-go]'); if (!a) return; const open = menu && menu.classList.contains('in');
    if (!onGo || new URL(a.href).pathname !== location.pathname) { if (open) setMenu(false); return; }
    if (open) setMenu(false);
    if (onGo(a.dataset.go, a) !== false) { e.preventDefault(); hold = performance.now() + 1400; }
  });
  addEventListener('pageshow', e => { if (e.persisted) { setMenu(false); top.classList.remove('away'); } });   // back out of the browser's memory

  /* one line under the names: it runs to the one you point at, front end first, and back to where you are */
  const bar = $('.nav'), run = bar && bar.appendChild(Object.assign(document.createElement('i'), { className: 'run' })), links = bar ? $$('.ln', bar) : []; let over = null, l0 = 0, r0 = 0;
  const lay = () => { if (!run) return; const a = over || links.find(e => e.hasAttribute('aria-current')); if (!a) { run.style.setProperty('--l', l0 = (l0 + r0) / 2); run.style.setProperty('--r', r0 = l0); return; } const b = bar.getBoundingClientRect(), c = a.getBoundingClientRect(), l = c.left - b.left, r = c.right - b.left; if (r0 - l0 < 1) { run.style.transition = 'none'; run.style.setProperty('--l', (l + r) / 2); run.style.setProperty('--r', (l + r) / 2); run.offsetWidth; run.style.transition = ''; } run.classList.toggle('back', l < l0); run.style.setProperty('--l', l0 = l); run.style.setProperty('--r', r0 = r); };
  links.forEach(a => { a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = a; lay(); } }); a.addEventListener('pointerleave', () => { over = null; lay(); }); }); if (run) { bar.classList.add('has-run'); addEventListener('resize', lay); document.fonts.ready.then(lay); }

  /* a button fills from the spot where you touch it, empties towards the spot where you leave, and leans to your hand a little */
  if (matchMedia('(hover:hover)').matches) $$('.btn').forEach(b => { const at = e => { const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px'); return [(e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5]; };
    b.addEventListener('pointerenter', at); b.addEventListener('pointermove', e => { if (calm.matches) return; const [x, y] = at(e); b.style.translate = `${(x * 9).toFixed(1)}px ${(y * 6).toFixed(1)}px`; }); b.addEventListener('pointerleave', e => { at(e); b.style.translate = ''; }); });

  const names = $$('[data-go]', top).concat(menu ? $$('[data-go]', menu) : []);
  return { mark: id => { names.forEach(a => a.dataset.go === id && !a.classList.contains('btn') ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); lay(); }, close: () => setMenu(false), show: () => top.classList.remove('away'), tint };
}
