/* Behind the glass, the home: wires the stage, the scenes, the bar, the links and the brief together. */
import { S, $, $$, root, makeStage, wait } from './stage.js';
import { makeHome } from './home.js';
import { wireNav } from './nav.js';
import { wireBrief } from './brief.js';
import { WORK } from './work.js';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const lenis = !S.calm && !S.touch && window.Lenis ? new Lenis({ lerp: .12, wheelMultiplier: 1, smoothWheel: true, autoRaf: false }) : null;
const St = makeStage($('#glass')), home = makeHome(St, lenis), KEY = 'oblune-at'; home.lenis = lenis; window.__g = { St, home, S };
St.hooks.push((dt, ts) => { if (lenis) lenis.raf(ts); home.tick(dt); }); St.sized.push(() => home.layout());

const nav = wireNav({ onGo: id => { const y = id === 'top' ? 0 : home.section(id); home.go(y); history.replaceState(history.state, '', id === 'top' ? location.pathname : '#' + id); }, onMenu: v => { home.setMenu(v); lenis && (v ? lenis.stop() : lenis.start()); } });
home.onscene = id => { nav.mark(id); document.body.toggleAttribute('data-under', /line|services|studio|how|start/.test(id)); }; wireBrief(home);

/* a project named anywhere: point at it and they lift it into view. press it and its picture carries you to its page */
$$('[data-show]').forEach(el => { const id = el.dataset.show; let on = false; const look = e => { if (e.pointerType === 'mouse' && !on && St.R.ptr.still < .12) { on = true; home.peek(id); } }; el.addEventListener('pointermove', look); el.addEventListener('pointerleave', () => { on = false; home.unpeek(); }); // your hand has to come to the name: a name that only scrolls past under it does nothing
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) home.peek(id); }); el.addEventListener('blur', () => home.unpeek()); });
$$('.names [data-at]').forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); home.go(home.work.y(home.index(a.dataset.at))); }));
const melt = i => { i.style.transition = 'opacity .32s'; i.style.opacity = 0; setTimeout(() => i.remove(), 340); };
const shot = (id, rest) => { const b = home.board(rest); if (!b) return null; const i = new Image(); i.className = 'board-shot'; i.alt = ''; i.src = WORK[id].shot; Object.assign(i.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' }); return i; };
document.addEventListener('click', e => { if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; const a = e.target.closest('a[href^="/work/"]'); if (!a) return; const id = a.getAttribute('href').split('/').pop(); clearTimeout(told.t); const bd = home.board(true), at = bd && home.now === home.work && home.current() === id; sessionStorage.setItem(KEY, JSON.stringify({ y: at ? home.work.y(WORK[id].i) : scrollY, id, w: innerWidth, src: WORK[id].shot, r: at ? [bd.left, bd.top, bd.width, bd.height] : null })); const held = home.hold.own === 'peek' ? home.hold.have === id && home.hold.want : home.now === home.work && home.current() === id;
  if (!held || !document.startViewTransition) return; const i = shot(id); if (!i) return; e.preventDefault(); $$('.board-shot').forEach(x => x.remove()); (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => { document.body.append(i); requestAnimationFrame(() => { location.href = a.href; }); }); });
// and back again: the picture returns to their hands
addEventListener('pagereveal', async e => { if (!home.now) return; $$('.board-shot').forEach(x => x.remove()); if (!e.viewTransition) return; const id = home.current(), i = home.now === home.work && shot(id, true); if (i) { const y = home.work.y(WORK[id].i); lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo({ top: y, behavior: 'instant' }); document.body.append(i); try { await e.viewTransition.finished; } catch {} setTimeout(() => melt(i), 120); } });
addEventListener('pageshow', e => { if (e.persisted) { St.wake(); setTimeout(() => $$('.board-shot').forEach(x => x.remove()), 2000); } });

const clock = $('.delhi'), told = () => { clock.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date()); }; told(); setInterval(told, 15000);
St.onback = () => { if (home.now && home.now.id === 'hello' && !S.calm && S.live && St.R.mode === 'follow') St.R.wave(S.tall ? .3 : St.R.stand + .5, S.tall ? 0 : .12, 1.8); };
if (S.calm) addEventListener('scroll', () => St.wake(), { passive: true });

await document.fonts.ready; await St.open();
const h = location.hash.slice(1), hp = h.replace(/^p-/, ''), nt = performance.getEntriesByType('navigation')[0], saved = nt && nt.type !== 'navigate' ? JSON.parse(sessionStorage.getItem(KEY) || 'null') : null; const at = saved && saved.w === innerWidth ? saved.y : saved && WORK[saved.id] ? home.work.y(WORK[saved.id].i) : WORK[hp] ? home.work.y(WORK[hp].i) : home.by[h] ? home.section(h) : 0;
if (at) await home.go(at, true); St.L.wave[2] = 9; home.tick(.016); if (St.G) { for (const c of ['sky', 'key', 'deep', 'tint']) St.L[c] = St.L.aim[c].slice(); St.L.dark = St.L.to; St.G.jump(); } St.tone(); if (at || S.calm) { if (S.live) St.R.snap(); } else St.R.enter(); home.begin(!at); home.tick(0); root.classList.add('ready'); St.wake();
addEventListener('scroll', () => { clearTimeout(told.t); told.t = setTimeout(() => sessionStorage.setItem(KEY, JSON.stringify({ y: scrollY, w: innerWidth, id: home.now === home.work ? home.current() : null })), 200); }, { passive: true });
// if the page gets longer or shorter for any reason, everything is measured again
let long = 0; new ResizeObserver(() => { const n = $('main').offsetHeight; if (!n || Math.abs(n - long) < 2) return; long = n; home.layout(); }).observe($('main'));
addEventListener('hashchange', () => { const k = location.hash.slice(1).replace(/^p-/, ''); if (WORK[k]) home.go(home.work.y(WORK[k].i)); else if (home.by[k]) home.go(home.section(k)); });
if (St.G) (window.requestIdleCallback || setTimeout)(() => St.need(WORK.forbaxy.shot).then(() => St.need(WORK.osse.shot)));
