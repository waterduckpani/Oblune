/* What is on each project's page. The sentences are Bharat's own (docs/content/about-2026-12-16.txt): they are kept as written, and
   tools/build.mjs says so if one goes missing. Added here: the facts, the short line under each picture, and what each tool did, only where the
   project's own code or README says it.
     sum    one line about it (when missing: the line in js/glass/work.js)      facts  [name, value]      cover  what the first picture shows
     told   { h, p }                                                            made   the decisions (the ways to lay them out: case.mjs)
     tools  { list: [name, what it did here] }                                  end    { h, figs: [figure, what it counts], p } */
const PH = (file, alt, cap, light = 1) => ({ file, alt, cap, light });
export const CASES = {
  forbaxy: {
    sum: 'A Jaipur hospital’s website and booking system, taking real patient bookings.',
    facts: [['Role', 'UX design and development'], ['What I did', 'Patient journey, website, booking system, staff dashboard'], ['When', 'November 2026 to present'], ['Tools', 'HTML, JavaScript, Node.js, Caddy, Google Analytics 4']],
    cover: 'The first screen of forbaxy.com: seen by a doctor in 30 minutes, with booking open beside it',
    told: [{ h: 'The problem', p: 'The hospital had a template website with outdated information and no way to book an appointment except by phone. It looked cheap before anyone walked through its doors, even though it offers specialist care including the city’s only private trauma centre.' },
      { h: 'What I built', p: ['A new patient website and the hospital’s first online booking system, designed and shipped in four weeks for the trauma centre launch.', 'I worked out the patient journey with the CEO and staff, then built both the front end and the back end, including a dashboard that lets staff manage bookings and edit the site without a developer.'] }],
    made: [
      { as: 'set', h: 'Designed for three jobs', p: 'Visitors come to do one of three things: call reception, reach the emergency line or book an appointment. Each is one tap away on mobile.', pics: [
        PH('first-screen', 'The phone site’s first screen: the emergency number at the top, Book appointment in red', 'The emergency number never leaves the top of the screen.', 0), PH('page-jobs', 'Further down the same page: a call button for emergencies, and at the bottom Book appointment beside a phone', 'Further down, all three are still on the screen.')] },
      { as: 'wide', h: 'Matched patients to doctors by concern', p: 'Booking is three steps: a patient picks their reason for visiting and is matched to the right consultant, with live slots and email confirmation.', pic: PH('by-concern', 'A list headed Where do you need to go? Each row pairs a concern with the doctor who treats it and a Book button', 'You choose what is wrong. The right doctor, the days and the fee are already on the line.') },
      { as: 'trio', items: [
        { pic: PH('step-reason', 'Step one of booking: what do you need help with, with the next free time beside each reason', 'One: what is wrong, with the next free time beside it.') }, { pic: PH('step-time', 'Step two of booking: a day, then a time, for the matched doctor', 'Two: a day and a time that are really free.') }, { pic: PH('step-details', 'Step three of booking: the patient’s name and mobile number', 'Three: a name and a number. The hospital calls to confirm.') }] },
      { as: 'side', phone: 1, h: 'A panel, not another page', p: 'Made the booking panel rise from the bottom of the screen, so the site stays visible behind it and patients never feel they’ve left.', pic: PH('panel-rising', 'The booking panel halfway up the phone, with the page still showing behind it', 'Halfway up: the page is still there behind it.') },
      { as: 'wide', h: 'Kept emergencies out of booking', p: 'Anyone injured or unwell is told to call, never to fill in a form.', pic: PH('emergency', 'The emergency page: Jaipur’s only private trauma centre, the number to call, and what happens when you arrive', 'The emergency page: a number to call, what to say, and what happens when you arrive.') },
      { as: 'list', h: 'Then I kept simplifying it', items: [{ h: 'Fast on any phone', p: 'Cut every intro animation and page transition so the site loads fast on any phone.' }, { h: 'Measured every step', p: 'I set up step-by-step GA4 tracking across the booking flow, and have kept simplifying the flow, page content and layouts wherever the data shows patients struggling.' }] },
      { as: 'list', h: 'Through Norman’s three levels', items: [{ h: 'Visceral', p: 'Viscerally, the first screen now shows what the hospital genuinely offers.' }, { h: 'Behavioural', p: 'Behaviourally, it is built around those three jobs.' }, { h: 'Reflective', p: 'Reflectively, the aim is simple: if booking a visit feels easy, the hospital already does too.' }] },
    ],
    tools: { list: [['HTML and JavaScript', 'The website and the three steps of booking, written by hand.'], ['Node.js', 'The booking system behind it: live availability, slot limits, and doctors’ time off.'], ['Caddy', 'The web server the site runs on.'], ['Google Analytics 4', 'Tracks each step of the booking flow.']] },
    end: { figs: [['4', 'weeks to design and ship the website and the booking system.'], ['3', 'steps to book: what is wrong, a time, and who is coming.']], p: 'The site and booking system are live and taking real appointments, and the reception team calls the system great.' },
  },
  osse: {
    sum: 'Skincare built for city air, from before launch to a live store.',
    facts: [['Role', 'Design and development, with the founder'], ['What I did', 'Market research, photo shoot direction, store design and build'], ['When', 'December 2024 to present'], ['Tools', 'Shopify, Liquid, Razorpay, Shiprocket, Judge.me']],
    cover: 'The OSSE store’s first screen: Skincare for men, made for the city, over a still life of the range',
    told: [{ h: 'The brand', p: 'OSSE makes skincare built on chelation technology, which binds and lifts the pollution that settles on skin in cities.' }, { h: 'My part', p: 'I worked with the founder from before launch: market research, helping direct the photo shoot, then designing and building the whole Shopify store.' }],
    made: [
      { as: 'wide', h: 'A visual language of black on white', p: 'A soot-covered hand on open white space, showing how city pollution settles on skin, so the problem is clear before a word is read.', pics: [PH('soot-hands', 'Two hands black with soot, one on the pump of an OSSE bottle, on an empty page beside the line: Dirt washes off. Metal ions do not.', 'The hands carry the idea. The page around them stays empty.'), PH('prepare-protect-preserve', 'A soot-black hand holds up the face mist, beside three steps that open: Prepare, Protect, Preserve', 'The same hand holds the bottle up in each step of the routine.')] },
      { as: 'wide', h: 'Explaining the science, not just claiming it', p: 'Custom pages such as What is Chelation use animation and diagrams so customers understand why the product works.', pic: PH('chelation-diagram', 'A diagram of an iron ion with four steps round it, a switch between Free ion and Chelated, and three steps below: Bind, Reduce, Remove', 'The switch at the top shows the same metal ion left free, then held.', 0) },
      { as: 'trio', items: [{ pic: PH('skin-1', 'Skin drawn as a line, with grey specks of dirt and gold dots of metal on it', 'City air leaves dirt and metal on skin.') }, { pic: PH('skin-2', 'The same line: the grey specks float away and the gold dots stay', 'A cleanser lifts the dirt. The metal stays.') }, { pic: PH('skin-3', 'The same line: each gold dot now has a ring around it', 'A chelator takes hold of the metal, so it can be rinsed away.') }] },
      { as: 'set', h: 'Cross-selling where it is relevant', p: 'Bundles appear on related product pages, with in-cart recommendations to raise order value.', pics: [PH('complete-the-system', 'A product page on a phone, with the set this product belongs to and its price', 'On the product page: the set it belongs to.'), PH('in-cart', 'The bag on a phone, with one more product from the same set suggested', 'In the bag: the next piece of the same set.')] },
      { as: 'wide', h: 'End to end', p: 'Custom theme sections, payment gateway, backend integrations and shipping, with ongoing support after launch.' },
    ],
    tools: { list: [['Shopify and the Luxe theme', 'The store itself: products, bundles and orders.'], ['Liquid', 'The custom sections of the theme.'], ['Razorpay', 'Payments.'], ['Shiprocket', 'Shipping.'], ['Judge.me', 'Customer reviews.']] },
    end: { h: 'Launch', p: 'The store launched in December 2026.' },
  },
  'viraj-mahajan': {
    sum: 'A premium menswear store, from first plan to launch.',
    facts: [['Role', 'Shopify design and development'], ['What I did', 'Store design, custom theme work, maintenance'], ['When', 'December 2025 to April 2026, maintenance ongoing'], ['Tools', 'Shopify, Liquid, Razorpay, Judge.me']],
    cover: 'The first screen of virajmahajan.co: a green jacket, close, with Crafted for a Well Dressed Life',
    told: [{ h: 'What I built', p: 'The brand’s first online store, built on a custom Shopify Horizon theme.' }],
    made: [
      { as: 'wide', h: 'Photography leads', p: 'Full-bleed imagery and collections presented through the garments, with an interface that stays out of the way.', pic: PH('resort-gallery', 'The Resort Gallery: a patterned linen shirt fills the screen', 'The way into a collection is the cloth itself.', 0) },
      { as: 'duo', h: 'Each colour shows its own photos', p: 'I wrote custom variant image filtering so choosing a colour shows only that colour’s photographs.', items: [{ pic: PH('colour-violet', 'The Chameleon linen shirt with violet chosen, and only violet photographs', 'Violet chosen, violet shown.') }, { pic: PH('colour-emerald', 'The same page with emerald chosen, and only emerald photographs', 'Emerald chosen, emerald shown.') }] },
      { as: 'wide', h: 'Styled, not just listed', p: 'An Instagram reel carousel shows each piece worn.', pic: PH('reels', 'Seen on Instagram: a row of films of the clothes being worn', 'The brand’s own reels, playing on the store.') },
      { as: 'list', h: 'Performance after launch', items: [{ h: 'What was wrong', p: 'Product pages were loading 85 images.' }, { h: 'What I changed', p: 'I rebuilt the product media templates with custom lazy loading, bringing that down to 21 and cutting page weight by about 75%.' }] },
    ],
    tools: { list: [['Shopify and the Horizon theme', 'The store itself, customised for the brand.'], ['Liquid', 'The colour filtering and the rebuilt product pages.'], ['Razorpay', 'Payments.'], ['Judge.me', 'Customer reviews.']] },
    end: { figs: [['21', 'images on a product page, down from 85.'], ['75%', 'off its weight, roughly.']], p: 'The store launched in April 2026, and the brand has kept me on paid maintenance since.' },
  },
  mahatta: {
    sum: 'A garden home in Srinagar, run by the Mahatta family.',
    facts: [['Role', 'Web design and development'], ['What I did', 'Website redesign, from scratch'], ['When', 'October to November 2026'], ['Tools', 'Framer, Djubo']],
    cover: 'The first screen of mahattahomestay.com: the garden, and a bar to choose dates and guests',
    told: [{ p: ['The Mahatta family have been photographers in Kashmir since 1915, and their homestay deserved a site that showed it.', 'I redesigned and rebuilt it from scratch in Framer.'] }],
    made: [
      { as: 'wide', h: 'Convey the stay before arrival', p: 'Garden photography, scroll animations, and the family’s century as Kashmir’s photographers told as a timeline.', pics: [PH('around-the-house', 'Around the house: the white villa and its front garden, a painted bedroom, garden paths', 'The house and its garden, sorted into rooms, house, garden and dining.'), PH('century-timeline', 'A century behind the lens, and a home for our guests: the family’s story from 1915 to today', 'From a studio on a houseboat in 1915 to a home with its doors open.', 0)] },
      { as: 'mix', h: 'House first, then room', p: '16 rooms across two villas, so guests choose the villa first and then the room, with a dates-and-guests booking bar on the first screen.', pics: [PH('two-villas', 'Two villas, one family: Gulposh and Naqash side by side', 'First the house: Gulposh or Naqash.', 0), PH('booking-bar', 'The first screen on a phone: arriving, leaving, guests, then Choose your room', 'Dates and guests, on the first screen.', 0)] },
      { as: 'wide', pic: PH('rooms-by-villa', 'Choose your room: the dates at the top, filters by room and by villa, then the rooms with their prices', 'Then the room, with your dates at the top.') },
      { as: 'side', phone: 1, h: 'A note to your host', p: 'A letter-style enquiry that sends by WhatsApp or email, for guests who would rather talk than book online.', pic: PH('note-to-host', 'The enquiry as a letter: Dear Mrs. Mehta, with gaps for a name, the guests and the dates', 'You fill in the gaps and it reads as a letter.') },
      { as: 'list', h: 'For the family', items: [{ h: 'Kept what already worked', p: 'Booking stays on the family’s existing Djubo system, so nothing changed behind the scenes for them.' }, { h: 'The hosts own their site', p: 'They can update rooms, prices and content themselves.' }] },
    ],
    tools: { list: [['Framer', 'The whole site, with content the family can edit.'], ['Djubo', 'The booking system they already ran, connected to the new site.']] },
  },
  mull: {
    sum: 'Split bills with friends, then settle up through any UPI app.',
    facts: [['Role', 'Founder, designer and developer'], ['What I did', 'User interviews, product design, app development, launch'], ['When', 'October 2026 to present'], ['Tools', 'Flutter, Dart, Supabase, GitHub Actions'], ['Where', 'App Store, with Android in closed testing']],
    cover: 'The Mull website, with the app’s home screen: one figure for everything you owe',
    told: [{ h: 'Why it exists', p: 'When the leading bill-splitting app put core features behind a paywall, people looked for an alternative, and what they found in India competed on cashback offers and cluttered screens. I wanted a free, clean app that only splits and settles. I see it as a stand against monetisation that makes a product worse for the people using it.' }],
    made: [
      { as: 'set', h: 'One number per person', p: ['Balances net off across every group, and Mull works out the fewest payments to settle up.', 'Designed from interviews with people in the target age group, before writing code.'], pics: [
        PH('people', 'The People screen: who you owe and who owes you, one amount each', 'One line per person, whichever groups you share.'), PH('one-number', 'You owe Sahil 4,400 rupees, made up of two groups that cancel each other out, with a Pay Sahil button', 'Owe on the flat, owed on the trip: it nets off.')] },
      { as: 'wide', h: 'Settle through any UPI app', p: 'Tapping Pay opens Google Pay, PhonePe, Paytm or any other UPI app with the amount, UPI ID and a note already filled in. Mull never touches the money.', pic: PH('pay-upi', 'A sheet reads You owe Sahil 4,400 rupees, over a photograph of two friends on some steps looking at a phone', 'The amount is ready. You approve it in your own payment app.', 0) },
      { as: 'side', h: 'Claimed, then confirmed', p: 'A payment only counts once the person receiving it confirms it arrived, so no balance moves on one unverified tap.', pic: PH('claim-confirm', 'Sahil says they paid you 800 rupees. Two buttons: It arrived, It hasn’t', 'Until you say it arrived, they still owe it.') },
      { as: 'side', flip: 1, h: 'Rent and bills that ask first', p: 'Recurring costs appear as a card with the amount ready to edit before anything is added.', pic: PH('bill-asks', 'Rent is due again: 25,000 rupees this time, with an Add button, over a photograph of three flatmates on a sofa', 'Rent goes up and bills move, so the card asks.', 0) },
      { as: 'set', h: 'A colourless design system', p: 'No red or green for owing and being owed: the difference is carried by words and weight, hierarchy by elevation, with one focal element per screen.', pics: [
        PH('no-colour', 'Adding an expense: who paid, who it was for, and one sentence that says who owes what', 'Black is only for what is chosen, and the thing to press next.'), PH('ledger', 'The ledger of a group: what is waiting is bold, what is settled is grey', 'Waiting is set heavier than settled.')] },
      { as: 'wide', h: 'Built to be trusted with money', p: 'Offline-first sync, row-level security on every table, and database rules that lock confirmed payments.' },
    ],
    tools: { list: [['Flutter and Dart', 'One codebase for the iPhone app and the Android version.'], ['Supabase', 'Where edits from different phones meet, and where the rules about money are enforced.'], ['GitHub Actions', 'Tests the app and the database on every change.']] },
    end: { figs: [['170+', 'downloads in its first month on the App Store, with Android in closed testing.']], p: ['Built solo in Flutter and Supabase. It is the first of my own products I have taken all the way to launch, and I’m now marketing it myself.'] },
    strip: { name: 'Pictures from Mull’s App Store page', pics: ['One number per person.', 'Paid means it arrived.', 'Less paying. Zero drama.', 'Split it your way.', 'Monthly bills ask first.'].map((t, i) => PH(`store-${i + 2}`, `App Store picture: ${t}`, '', 0)) },
  },
  haqdar: {
    sum: 'One voice note in. The welfare schemes a family is owed, out.',
    facts: [['Role', 'My own project'], ['What it is', 'A Telegram voice agent'], ['When', 'June 2026'], ['Recognition', 'Finalist, USAII Global AI Hackathon 2026'], ['Tools', 'Python, FastAPI, Whisper, Supabase, OpenRouter, Telegram']],
    links: [['Source on GitHub', 'https://github.com/waterduckpani/haqdar']],
    cover: 'Haqdar’s title picture: from one voice note to the welfare schemes a family is entitled to',
    told: [{ h: 'The problem', p: 'ASHA and NGO field workers have minutes per family, and eligibility rules for welfare schemes are buried in long English PDFs. Families miss out on support they are entitled to.' }, { h: 'What I built', p: 'A Telegram voice agent: a worker sends one voice note in any Indian language, and Haqdar returns the schemes that family qualifies for.' }],
    made: [
      { as: 'set', h: 'The worker stays in the loop', p: 'An LLM turns the transcript into a structured profile and asks follow-up questions for missing details, and the worker checks and corrects that profile before any matching runs.', pics: [PH('set-voice-note', 'The bot lists what one voice note should cover, and the worker sends it', 'The conversation, with a test family: one voice note answers the whole checklist.'), PH('set-verify-profile', 'The family’s profile as a list, with a button to correct each line', 'Every line can be corrected before anything is matched.')] },
      { as: 'set', h: 'Designed to avoid false hope', p: 'Every scheme starts as not eligible, hard exclusions are applied first, and results are split into Likely and Possibly with sources, so a family is never promised something it cannot get.', pics: [PH('set-likely-possibly', 'The results: schemes the family is likely to get, and ones to check', 'Likely and Possibly are never mixed.'), PH('set-why', 'One scheme opened: why it fits, what to confirm, and the official page', 'Each one says why, and what is left to confirm.')] },
      { as: 'wide', h: 'Privacy first', p: 'Speech-to-text runs on-device with Whisper, so a family’s audio never leaves the machine.', pic: PH('set-on-device', 'The path of a voice note: Telegram, the Whisper server on the same machine, the profile, then the schemes', 'A diagram of one voice note’s path. The audio stops at the second box.', 0) },
      { as: 'wide', h: 'Built to survive real conditions', p: 'Intake runs as a state machine saved in Supabase, so a session survives restarts and patchy connections.', pic: PH('set-state-machine', 'The states an intake moves through: from idle, through the recording and the check, to the report', 'The states of an intake, in order. After a restart it carries on from the one it was in.', 0) },
    ],
    tools: { list: [['Telegram', 'The whole intake is one chat with a bot.'], ['Whisper', 'Turns speech in any Indian language into English text, on the machine itself.'], ['Python and FastAPI', 'The bot, and the small server the speech runs on.'], ['Supabase', 'Holds each session, the family’s profile and the schemes.'], ['OpenRouter', 'The language model that reads the transcript and explains each match.']] },
  },
  alfard: {
    sum: 'AI agents on your own machine that ask before they act.',
    facts: [['Role', 'My own project'], ['What it is', 'Open source, on PyPI and npm'], ['When', '2026'], ['Tools', 'Python, SQLite, MCP']],
    links: [['PyPI', 'https://pypi.org/project/alfard/'], ['GitHub', 'https://github.com/waterduckpani/alfard']],
    cover: 'Alfard’s name in terminal letters, beside an agent that has stopped to ask before sending an email',
    told: [{ h: 'Why I built it', p: ['I built Alfard to learn how agentic AI actually works, after seeing agents take actions without asking.', 'It is published on PyPI and npm, with 1,300+ downloads and an outside contributor.'] }],
    made: [
      { as: 'mix', h: 'Nothing irreversible happens silently', p: 'Every tool is classified at startup as reversible or irreversible, and irreversible actions stop at an approval gate that cannot be bypassed.', pics: [PH('set-approval-gate', 'The approval gate in the terminal: the tool, what it is about to do, and Approve? y or n', 'The question in a terminal: the tool, what it is about to do, then y or n.', 0), PH('set-approval-telegram', 'The same approval in Telegram, with the full email and two buttons: Approve and Reject', 'The same question as a conversation in Telegram: two buttons.', 0)] },
      { as: 'wide', h: 'Security as a feature', p: 'Sandboxed tool execution, credentials encrypted in the OS keychain, layered prompt-injection defences and a full audit log.', pic: PH('set-tool-path', 'The path of a tool call: classified, approved if it cannot be undone, run in a sandbox, written to the log', 'A diagram of one tool call. Every call takes this path, whichever channel it came from.', 0) },
      { as: 'wide', h: 'Memory that follows you', p: 'Typed, persistent memory shared across the terminal, Telegram, Discord and Slack, with a reflection cycle that proposes improvements for the user to approve.', pic: PH('set-memory', 'In Discord, someone asks for bullet points; Alfard notes it as a preference', 'A conversation in Discord: said once, kept as a preference.', 0) },
      { as: 'side', flip: 1, h: 'Cheaper by design', p: 'Loading tool definitions only when needed cut token use per call from about 30,000 to about 9,000.', pic: PH('token-notes', 'Release notes headed Token efficiency, 30k to about 9k per call, with the five changes that did it', 'From the v0.1.2 release notes: everything that went into it.', 0) },
      { as: 'wide', h: 'What shipping taught me', p: ['Real installs broke in ways my machine never showed: version pins that were too strict caused dependency conflicts, and the install didn’t always set up the user’s PATH.', 'Fixing those taught me that a product isn’t done when it works for me; it’s done when it installs cleanly for a stranger.'] },
    ],
    tools: { list: [['Python', 'The agents, the approval gate and the command line.'], ['SQLite', 'Each agent’s memory, in a file on your own machine.'], ['MCP', 'Connects Notion and GitHub, loading their tools only when needed.'], ['Telegram, Discord and Slack', 'Where an agent can talk to you, besides the terminal.']] },
    end: { figs: [['1,300+', 'downloads, from PyPI and npm.'], ['9,000', 'tokens per call, roughly, down from about 30,000 before release 0.1.2.']] },
  },
  article: {
    sum: 'AI news that writes itself, in plain English.',
    facts: [['Role', 'Founder, built end to end'], ['What it is', 'A website and an email edition'], ['When', '2026 to present'], ['Tools', 'Next.js, TypeScript, Supabase, GitHub Actions']],
    links: [['Read articlenews.co', 'https://www.articlenews.co'], ['Source on GitHub', 'https://github.com/waterduckpani/Article']],
    cover: 'The front page of Article: What’s actually happening in AI, explained like a smart friend would',
    told: [{ p: 'Article (articlenews.co) is a fully automated AI news publication for readers new to AI, live with 500+ stories.' }],
    made: [
      { as: 'wide', h: 'Written for someone with no background', p: 'Each story is written for someone with no background: a plain title, what is happening, how it works and why it matters, with original sources linked.', pic: PH('story-structure', 'A story about Google Maps, with its parts marked: how it works, then why it matters', 'Every story has the same parts, so you always know where you are.') },
      { as: 'trio', items: [{ pic: PH('today', 'The latest story on a phone: a card with a plain title and a short summary', 'The front page opens on one story.') }, { pic: PH('story-top', 'The top of a story on a phone: Google Maps is starting to act like a personal assistant', 'The top of a story: a plain title, then what is happening.', 0) }, { pic: PH('story-sources', 'The end of the same story, with TechCrunch and The Verge listed as its sources', 'The end of the same story: its original sources.') }] },
      { as: 'wide', h: 'It publishes itself', p: 'Twice a day, scheduled GitHub Actions pull feeds, remove duplicates, score quality, rewrite each story with an LLM and send a daily email edition.', pic: PH('pipeline-runs', 'A list of finished runs of the job called Article Ingestion, each with a green tick and the time it took', 'The real log of its runs, each about two minutes long.') },
      { as: 'side', flip: 1, h: 'A place to start', p: 'Someone who has never read about AI can begin with one page, in plain English, before the news.', pic: PH('primer', 'What even is AI? Three cards: a very good guesser, learned by reading a lot, can be wrong', 'The first page for a new reader.', 0) },
    ],
    tools: { list: [['GitHub Actions', 'Runs the pipeline on a schedule, and starts the email edition.'], ['TypeScript', 'The pipeline, and the site it publishes to.'], ['Next.js, React and Tailwind', 'The reading site.'], ['Supabase', 'Holds the stories and the subscribers.'], ['Resend', 'Sends the email edition.'], ['Vercel', 'Hosts the site.']] },
    end: { h: 'Today', figs: [['500+', 'stories, live on the site.'], ['2', 'scheduled runs a day, with no editor in the loop.']] },
  },
  'power-policy': {
    sum: 'Pick a country on a 3D globe and read what’s happening there.',
    facts: [['Role', 'Co-founder and sole developer'], ['With', 'Krishiv'], ['When', '2026 to present'], ['For', 'IB Economics and History students'], ['Built on', 'The pipeline I wrote for Article'], ['Tools', 'Next.js, Vercel']],
    links: [['Read powerpolicy.in', 'https://powerpolicy.in']],
    cover: 'The front page of Power & Policy: a briefing beside a globe',
    told: [{ p: 'Power &amp; Policy (powerpolicy.in) is a daily geopolitics briefing for IB Economics and History students, which I co-founded with Krishiv and built as the sole developer, adapting the same pipeline.' }],
    made: [
      { as: 'wide', h: 'The news starts on a globe', p: 'Readers select a country on a 3D globe to explore its conflicts, news and related briefings.', pic: PH('globe-pick', 'The globe turned to Asia, with Russia chosen and its story open', 'The dark countries have a story. Choose one and it opens.') },
      { as: 'mix', h: 'Each story ends in the syllabus', p: 'Under the news is why it matters, and the idea from the syllabus that it belongs to.', pics: [PH('story-card', 'A story about interest rates, with its figures, its topics and a box headed Why it matters', 'The news, its figures, then why it matters.'), PH('ib-perspective', 'The same story on a phone, opened at IB perspective', 'Open IB perspective and the same story is explained for the course.')] },
      { as: 'wide', h: 'Long stories are kept as one thread', p: 'A thread keeps every briefing about one event together, in order, and says where things stand.', pic: PH('thread', 'US-China Summit 2026 as a line of dated briefings under the heading Where things stand', 'The US-China summit, briefing by briefing.') },
    ],
  },
};
