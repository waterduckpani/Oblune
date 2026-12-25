/* The projects, in the order they are handed to you. `line` is the short version said beside the board (the whole story is on its own
   page, in Bharat's words). `light` is the room taking on the project's colours: deep, middle, glow. */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const W = {
  forbaxy: { name: 'Forbaxy', kicker: 'Hospital and trauma centre, Jaipur', url: 'https://forbaxy.com', line: 'A new patient website and the hospital’s first online booking system, designed and shipped in four weeks. Live and taking real appointments.', light: ['#00142f', '#0c4672', '#5aa9cb'] },
  osse: { name: 'OSSE', kicker: 'Skincare brand', url: 'https://osseskin.com', line: 'Skincare built for city air. Everything from before launch: market research, the photo shoot, then the whole Shopify store.', light: ['#141a2b', '#4b5266', '#d9cdbb'] },
  'viraj-mahajan': { name: 'Viraj Mahajan', kicker: 'Premium menswear', url: 'https://virajmahajan.co', line: 'The brand’s first online store, built on a custom Shopify Horizon theme. Page weight cut by about 75% after launch.', light: ['#120d08', '#4a3a22', '#c9a87a'] },
  mahatta: { name: 'Mahatta', kicker: 'Heritage homestay, Srinagar', url: 'https://mahattahomestay.com', line: 'A family homestay in Srinagar, redesigned and rebuilt from scratch, with the family’s century as Kashmir’s photographers told as a timeline.', light: ['#0b1f14', '#2b5b3a', '#bcd29a'] },
  mull: { name: 'Mull', kicker: 'Bill splitting for India', url: 'https://mullapp.in', line: 'A free, clean app that only splits bills and settles them. Built solo, from the first interviews to the App Store.', light: ['#120b07', '#54301b', '#dc9a5c'] },
  haqdar: { name: 'Haqdar', kicker: 'Welfare schemes by voice', url: 'https://github.com/waterduckpani/haqdar', line: 'A worker sends one voice note in any Indian language, and Haqdar returns the welfare schemes that family qualifies for.', light: ['#04191e', '#0f464f', '#7cc4c0'] },
  alfard: { name: 'Alfard', kicker: 'Open-source AI agent runtime', url: 'https://pypi.org/project/alfard/', line: 'An AI agent runtime where nothing irreversible happens silently. Open source, with 1,300+ downloads.', light: ['#0a0a0c', '#2e2c33', '#b9a06a'] },
  article: { name: 'Article', kicker: 'Automated publications', url: 'https://www.articlenews.co', line: 'A fully automated AI news publication for readers new to AI, live with 500+ stories.', light: ['#0d1b26', '#7a5a20', '#f0cf87'] },
  'power-policy': { name: 'Power & Policy', kicker: 'Automated publications', url: 'https://powerpolicy.in', line: 'A daily geopolitics briefing for IB Economics and History students, co-founded with Krishiv.', light: ['#0f231a', '#3c6650', '#cfe3cf'] },
};
export const ORDER = Object.keys(W);
const COVER = new Set(['osse', 'alfard', 'article', 'power-policy']); // these have a newer picture, shared with their own page
export const WORK = Object.fromEntries(ORDER.map((id, i) => [id, { id, i, ...W[id], lit: W[id].light.map(hex), shot: COVER.has(id) ? `/assets/case/${id}/cover.webp` : `/assets/glass/${id}.webp`, small: `/assets/case/${id}/cover-s.webp`, page: `/work/${id}`, next: ORDER[(i + 1) % ORDER.length] }]));
export const FILE = Object.fromEntries(ORDER.map(id => [WORK[id].shot, WORK[id].small])); // the same picture at 1000 px, for small screens
// the light for the rest of the page
export const LIGHT = { blue: ['#071d52', '#1f58c8', '#9cc6ff'].map(hex), night: ['#071026', '#1a345f', '#4570b2'].map(hex), dusk: ['#17173a', '#553f68', '#9a5236'].map(hex), dawn: ['#1e2a50', '#56547f', '#925a3f'].map(hex) };
export const HOME = '/';
