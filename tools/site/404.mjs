/* The page for an address that does not exist. No scripts and no graphics card: the same room with nobody in it, a sentence and the way back. */
import { existsSync } from 'node:fs';
import { head, LOGO, HOME, SITE } from './shell.mjs';
const own = existsSync(new URL('css/base.css', SITE)); // the site's own type and colours, once they live in their own file
export const missing = () => `<!doctype html>
<html lang="en">
<head>
${head({ title: 'Page not found | Oblune', desc: 'There is no page at this address.', path: '/404', css: own ? '/css/base.css' : [], index: false })}
<style>
${own ? '' : '@font-face{font-family:Switzer;font-weight:500;font-display:swap;src:url(/assets/fonts/switzer-500.woff2) format("woff2")}\n'}html,body{height:100%;margin:0}
.lost{position:relative;box-sizing:border-box;min-height:100svh;padding:clamp(22px,3vw,40px) clamp(20px,4vw,64px) clamp(28px,6vh,72px);display:flex;flex-direction:column;justify-content:space-between;gap:48px;overflow:hidden;background:#d3eafb;color:#0f1b26;font:500 1.0625rem/1.5 Switzer,system-ui,sans-serif}
.lost::before{content:"";position:absolute;inset:0;background:radial-gradient(60% 46% at 4% 88%,rgba(255,236,190,.95),rgba(255,226,190,.45) 45%,transparent 75%),linear-gradient(90deg,transparent 55%,rgba(150,180,205,.34) 60%,transparent 65%,transparent 87%,rgba(150,180,205,.30) 92%,transparent 97%),linear-gradient(transparent 56%,rgba(150,180,205,.26) 61%,transparent 66%),linear-gradient(115deg,#c9e2f8,#e6f3fb 46%,#cfdfea)}
.lost>*{position:relative;z-index:1}
.lost .logo{display:block;width:136px}.lost .logo img{display:block;width:136px;height:32px}.lost .logo .lt{display:none}
.lost h1{margin:0 0 .5em;max-width:11em;font:500 clamp(2.5rem,6.4vw,5.75rem)/1.02 Switzer,system-ui,sans-serif;letter-spacing:-.035em;text-wrap:balance}
.lost p{margin:0 0 1.75em;max-width:30em}
.lost p:last-child{margin:0}
.lost a:focus-visible{outline:2px solid #0f1b26;outline-offset:4px}
</style>
</head>
<body>
<main class="lost">${LOGO.replace(/<img class="lt"[^>]*>/, '').replace(' data-go="top"', '')}
<div><h1>There is nobody behind this one.</h1><p>The address may be old, or have a typo in it.</p><p><a class="btn" href="${HOME}">Go to the home page</a></p></div></main>
</body>
</html>
`;
