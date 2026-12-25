/* The brief: the one way to reach the studio. Same fields and the same words as before; api/contact.js mails it on. */
import { S, $, $$, root } from './stage.js';
const okMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
async function post(d) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
  try { const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ name: d.name, email: d.email, company: '', when: d.when, message: d.message, needs: [d.kind].filter(Boolean), website: d.website || '' }) }), j = await r.json().catch(() => ({})); return !!(r.ok && j.ok); }
  catch { return false; } finally { clearTimeout(t); }
}
const bar = () => parseFloat(getComputedStyle(root).getPropertyValue('--bar')) || 88;
export function wireBrief(home) {
  const f = $('.brief form'), say = $('.bf-s', f), btn = $('button', f), done = $('.brief-done'); if (!f) return;
  const area = f.elements.message, fit = () => { area.style.height = 'auto'; area.style.height = Math.min(area.scrollHeight, S.H * .30) + 'px'; }; area.addEventListener('input', fit);
  f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid')) clear(); });
  // they are listening: a nod for every answer
  f.addEventListener('change', e => { const v = e.target.value.trim(); if (home && v && (e.target.name !== 'email' || okMail(v))) home.start.nod(e.target.name === 'email' ? 2 : 1); });
  const why = Object.assign(document.createElement('span'), { className: 'why', id: 'why' }); why.setAttribute('role', 'alert'); const clear = () => { why.remove(); $$('[aria-invalid]', f).forEach(i => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); };
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (btn.disabled) return; const d = Object.fromEntries(new FormData(f));
    const bad = d.message.trim().length < 10 ? ['message', 'A line or two about it, please.'] : !d.name.trim() ? ['name', 'I need a name to write back to.'] : !okMail(d.email) ? ['email', 'That email doesn’t look right.'] : null;
    clear(); if (bad) { const i = f.elements[bad[0]], l = i.closest('.fld'); say.textContent = ''; why.textContent = bad[1]; l.append(why); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'why'); i.focus({ preventScroll: true });
      const b = l.getBoundingClientRect(), to = scrollY + b.top - bar() - S.H * .12; if (b.top < bar() + 12 || b.bottom > innerHeight - 24) home ? home.go(to) : scrollTo({ top: to, behavior: S.calm ? 'instant' : 'smooth' }); home && home.start.point(i); return; }
    btn.disabled = true; f.classList.add('busy'); say.textContent = 'Sending…'; const ok = await post(d); btn.disabled = false; f.classList.remove('busy');
    if (!ok) { say.textContent = 'That didn’t send. Nothing is lost: try again in a moment.'; return; }
    say.textContent = ''; const row = $('.start'); row.style.minHeight = row.offsetHeight + 'px'; $('b', done).textContent = d.email.trim(); if (home) await home.start.sent(); row.classList.add('sent'); done.classList.add('in'); if (home) home.go(home.section('start')); done.focus({ preventScroll: true });
  });
}
