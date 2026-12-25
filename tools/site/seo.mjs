/* What a search result and a shared link say about each page, and what the page tells a search engine about itself (schema.org).
   Titles stay under 60 characters and descriptions under 160, or Google cuts them. Only facts that are on the page itself. */
import { WORK, ORDER } from '../../site/js/glass/work.js';
import { ORIGIN } from './shell.mjs';
export const SEO = {
  home: { title: 'Oblune: UX, web design and development studio, New Delhi', desc: 'Oblune is a one-person studio in New Delhi for UX, web design and development: websites, Shopify stores, booking systems, apps and AI that feel easy to use.' },
  forbaxy: { title: 'Forbaxy: hospital website and booking system | Oblune', desc: 'A Jaipur hospital’s new website and first online booking system, designed and built in four weeks: doctor matching, live slots and a staff dashboard.' },
  osse: { title: 'OSSE: Shopify store for a skincare brand | Oblune', desc: 'How a skincare brand for city air got its Shopify store: market research, photo shoot, custom theme sections, bundles, payments and shipping.' },
  'viraj-mahajan': { title: 'Viraj Mahajan: custom Shopify menswear store | Oblune', desc: 'A premium menswear brand’s first online store, on a custom Shopify Horizon theme, with photos for each colour and product pages about 75% lighter.' },
  mahatta: { title: 'Mahatta Homestay: website redesign, Srinagar | Oblune', desc: 'A heritage homestay in Srinagar, redesigned and rebuilt in Framer: 16 rooms across two villas, a dates-and-guests booking bar and a letter to the host.' },
  mull: { title: 'Mull: bill-splitting app for India with UPI | Oblune', desc: 'A free bill-splitting app for India, designed and built solo in Flutter: one balance per person, settled through Google Pay, PhonePe, Paytm or any UPI app.' },
  haqdar: { title: 'Haqdar: AI voice agent for welfare schemes | Oblune', desc: 'A Telegram voice agent for field workers in India: one voice note in any Indian language, and it returns the welfare schemes a family qualifies for.' },
  alfard: { title: 'Alfard: open-source AI agent runtime | Oblune', desc: 'An open-source AI agent runtime in Python, built to ask before anything irreversible, with sandboxed tools, lasting memory and 1,300+ downloads.' },
  article: { title: 'Article: automated AI news website | Oblune', desc: 'A fully automated AI news site for readers new to AI: feeds pulled, scored and rewritten in plain English, with 500+ stories live.' },
  'power-policy': { title: 'Power & Policy: geopolitics news on a globe | Oblune', desc: 'A geopolitics site for IB Economics and History students: pick a country on a 3D globe, read its news and see which syllabus idea it belongs to.' },
};
const at = p => ORIGIN + p, STUDIO = at('/#studio'), SITE_ID = at('/#website'), ME = at('/#founder');
const studio = { '@type': 'Organization', '@id': STUDIO, name: 'Oblune', alternateName: 'Oblune Studio', url: at('/'), logo: { '@type': 'ImageObject', url: at('/assets/logo/icon-512.png'), width: 512, height: 512 } };
const website = { '@type': 'WebSite', '@id': SITE_ID, name: 'Oblune', alternateName: 'Oblune Studio', url: at('/'), inLanguage: 'en', publisher: { '@id': STUDIO } };
const me = { '@type': 'Person', '@id': ME, name: 'Bharat Khanna', jobTitle: 'Designer and developer', url: at('/#studio'), worksFor: { '@id': STUDIO } };
/* services: [name, what it covers] */
export const homeData = services => ({ '@context': 'https://schema.org', '@graph': [website,
  { ...studio, description: SEO.home.desc, image: at('/assets/og/home.jpg'), founder: { '@id': ME }, address: { '@type': 'PostalAddress', addressLocality: 'New Delhi', addressCountry: 'IN' }, knowsAbout: ['UX design', 'Web design', 'Web development', 'Shopify', 'Booking systems', 'App development', 'AI agents'],
    makesOffer: services.map(([name, description]) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name, description, provider: { '@id': STUDIO } } })) },
  me, { '@type': 'WebPage', '@id': at('/#page'), url: at('/'), name: SEO.home.title, description: SEO.home.desc, isPartOf: { '@id': SITE_ID }, about: { '@id': STUDIO }, primaryImageOfPage: at('/assets/og/home.jpg'), inLanguage: 'en',
    mainEntity: { '@type': 'ItemList', name: 'Projects by Oblune', numberOfItems: ORDER.length, itemListElement: ORDER.map((id, i) => ({ '@type': 'ListItem', position: i + 1, name: WORK[id].name, url: at(`/work/${id}`) })) } }] });
/* since: the day the page first went live. links: where the project itself can be seen */
export const caseData = (id, { name, cover, links = [], since }) => { const url = at(`/work/${id}`), s = SEO[id]; return { '@context': 'https://schema.org', '@graph': [
  { '@type': 'Article', '@id': url + '#case', headline: s.title.replace(' | Oblune', ''), description: s.desc, url, mainEntityOfPage: url, image: [at(`/assets/og/${id}.jpg`), at('/' + cover)], datePublished: since, inLanguage: 'en', articleSection: 'Work', author: me, publisher: studio, isPartOf: { '@id': SITE_ID, '@type': 'WebSite', name: 'Oblune', url: at('/') },
    about: { '@type': 'CreativeWork', name, ...(links.length ? { url: links[0] } : {}), ...(links.length > 1 ? { sameAs: links.slice(1) } : {}) } },
  { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Oblune', item: at('/') }, { '@type': 'ListItem', position: 2, name, item: url }] }] }; };
