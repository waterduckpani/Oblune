/* =========================================================
   POST /api/contact — the brief form lands here and is mailed
   to the studio inbox through Resend. The inbox address lives
   only in the CONTACT_TO environment variable, never in the page.

   Vercel env vars:
     RESEND_API_KEY  required  (resend.com → API Keys)
     CONTACT_TO      required  the inbox that receives briefs
     CONTACT_FROM    optional  defaults to Resend's test sender, which
                               can only deliver to the Resend account's
                               own address; set it once a domain is verified
   ========================================================= */

const LIMITS = { name: 120, email: 200, company: 160, when: 60, message: 5000, need: 60 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method' });
  }

  const key = process.env.RESEND_API_KEY, to = process.env.CONTACT_TO;
  if (!key || !to) {
    console.error('contact: RESEND_API_KEY or CONTACT_TO is not set');
    return res.status(500).json({ ok: false, error: 'config' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, error: 'body' });

  // honeypot: people never see this field, bots fill it. Pretend it worked.
  if (body.website) return res.status(200).json({ ok: true });

  const d = {
    name: clip(body.name, LIMITS.name),
    email: clip(body.email, LIMITS.email),
    company: clip(body.company, LIMITS.company),
    when: clip(body.when, LIMITS.when),
    message: clip(body.message, LIMITS.message),
    needs: Array.isArray(body.needs) ? body.needs.slice(0, 8).map(n => clip(n, LIMITS.need)).filter(Boolean) : [],
  };
  if (!d.name || !EMAIL.test(d.email) || d.message.length < 10) {
    return res.status(422).json({ ok: false, error: 'fields' });
  }

  const rows = [
    ['Name', d.name], ['Email', d.email], ['Company', d.company],
    ['Needs', d.needs.join(', ')], ['When', d.when],
  ].filter(([, v]) => v);
  const text = [...rows.map(([k, v]) => `${k}: ${v}`), '', d.message].join('\n');
  const html = `<table style="font:14px/1.5 -apple-system,Segoe UI,sans-serif;border-collapse:collapse">${
    rows.map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#667">${k}</td><td>${esc(v)}</td></tr>`).join('')
  }</table><p style="font:15px/1.6 -apple-system,Segoe UI,sans-serif;white-space:pre-wrap;margin-top:16px">${esc(d.message)}</p>`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'Oblune site <onboarding@resend.dev>',
        to: [to],
        reply_to: d.email,
        subject: `Project brief: ${d.company || d.name}`,
        text,
        html,
      }),
    });
    if (!r.ok) {
      console.error('contact: resend', r.status, await r.text());
      return res.status(502).json({ ok: false, error: 'send' });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('contact: fetch failed', err);
    return res.status(502).json({ ok: false, error: 'send' });
  }
}
