/* The pictures shown when a page is shared: site/assets/og/home.jpg and <id>.jpg, 1200 by 630, taken from the live pages.
     node tools/dev.mjs 5292          (in another window)
     node tools/site/og.mjs [port]    then every page is written again, so it points at its picture
   Run it when the look of the site has changed. */
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { ORDER } from '../../site/js/glass/work.js';
import { SITE } from './shell.mjs';
const { chromium } = createRequire(new URL('../../tests/home/', import.meta.url))('playwright'), at = `http://127.0.0.1:${process.argv[2] || 5292}`, out = new URL('assets/og/', SITE).pathname;
const kit = homedir() + '/Library/Caches/ms-playwright/', own = existsSync(kit) ? readdirSync(kit).filter(d => /^chromium-\d+$/.test(d)).sort().map(d => `${kit}${d}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`).filter(existsSync).pop() : undefined;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: own, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
// taken at 1200 wide and twice the detail, then saved at the size every network asks for
async function take(path, name) { const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 }); await p.goto(at + path, { waitUntil: 'load' }); await p.waitForTimeout(path === '/' ? 8000 : 3500); const big = (await p.screenshot({ type: 'png' })).toString('base64');
  await p.setContent('<body>'); const d = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 1200, 630); return c.toDataURL('image/jpeg', .86).split(',')[1]; }, 'data:image/png;base64,' + big);
  const { writeFileSync } = await import('node:fs'); writeFileSync(`${out}${name}.jpg`, Buffer.from(d, 'base64')); await p.close(); console.log(`og/${name}.jpg`, Math.round(d.length * .75 / 1024) + ' KB'); }
const jobs = [['/', 'home'], ...ORDER.map(id => [`/work/${id}`, id])]; await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await take(...jobs.shift()); }));
await b.close(); await import('../build.mjs');
