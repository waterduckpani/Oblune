// Local dev server: serves site/ the way Vercel does (addresses without .html, the 404 page) and runs its functions
// (site/api/*.js), so the brief can be tried on this machine. It reads no keys: without RESEND_API_KEY and CONTACT_TO in
// the environment the form answers that it could not send, which is the case to test here.
//   node tools/dev.mjs [port]      (default 5292)
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../', import.meta.url).pathname, SITE = join(ROOT, 'site');
const PORT = +(process.argv[2] || 5292);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const api = {};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname);
  const fn = path.match(/^\/api\/(\w+)$/);
  if (fn) { // a Vercel-style function: req.body parsed, res.status().json()
    try {
      api[fn[1]] = api[fn[1]] || (await import(join(SITE, 'api', fn[1] + '.js'))).default;
      let body = ''; for await (const c of req) body += c;
      req.body = body ? (() => { try { return JSON.parse(body); } catch { return body; } })() : undefined;
      const out = { status(c) { res.statusCode = c; return out; }, json(j) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(j)); return out; }, setHeader: (k, v) => res.setHeader(k, v) };
      return await api[fn[1]](req, out);
    } catch (e) { console.error('api', fn[1], e.message); res.statusCode = 404; return res.end(); }
  }
  let f = normalize(join(SITE, path));
  if (!f.startsWith(SITE)) { res.statusCode = 403; return res.end(); }
  const is = p => { try { return statSync(p); } catch { return null; } };
  let s = is(f), code = 200; if (s && s.isDirectory()) { f = join(f, 'index.html'); s = is(f); } else if (!s && is(f + '.html')) s = is(f += '.html');
  if (!s) { code = 404; f = join(SITE, '404.html'); if (extname(path) || !is(f)) { res.statusCode = 404; return res.end(); } }
  res.writeHead(code, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  const file = createReadStream(f); res.on('close', () => file.destroy()); file.pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Oblune dev: http://127.0.0.1:${PORT}/`));
