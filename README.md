# Oblune

The website of Oblune, a one-person design and development studio in New Delhi: [oblunestudio.com](https://oblunestudio.com)

There is a person on the other side of the glass. They wipe the headline clear, hold up the projects, point at what you are reading and knock back when you knock. It is all drawn live in WebGL2, with no framework and no bundler.

## Run it

Node is all you need.

```sh
node tools/dev.mjs      # http://127.0.0.1:5292
node tools/build.mjs    # writes the pages and the sitemap again
```

The HTML pages are generated, so change the templates in `tools/site/` and build, not `site/index.html`.

## What is where

| Folder | What it holds |
| --- | --- |
| `site/` | The site as it is published |
| `site/js/glass/` | The glass, the person and the scenes |
| `site/js/glass/work.js` | The list of projects |
| `site/api/contact.js` | The function that emails a project brief |
| `tools/site/` | Page templates, the words, and titles and descriptions for search |
| `tools/person/` | How the person is made, in Blender |

When the look changes, take the share pictures again: `npm --prefix tools install`, then `node tools/site/og.mjs` with the local server running.

## Publish

The site is on Vercel and is published from `site/`:

```sh
cd site && npx vercel deploy --prod
```

A push to GitHub does not publish anything. The contact form needs two settings in Vercel, `RESEND_API_KEY` and `CONTACT_TO`. `CONTACT_FROM` is optional.

## Thanks to

- [Human Base Meshes](https://download.blender.org/demo/asset-bundles/human-base-meshes/) by the Blender community and Blender Studio (CC0), the base of the person
- [Lenis](https://github.com/darkroomengineering/lenis) for smooth scrolling
