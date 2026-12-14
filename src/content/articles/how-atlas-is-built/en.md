---
title: "How Atlas is built: a static Astro site with no server"
description: "One route list feeds meta tags, the sitemap, OG images and llms.txt; a strict CSP runs on SHA-256 hashes. How the bilingual Atlas catalog is built on Astro 7."
type: howto
primaryKeyword: "static site with astro"
secondaryKeywords: ["astro seo", "csp sha-256 hashes", "satori og images", "llms.txt"]
tools: ["github", "vercel", "mdn"]
categories: ["development"]
published: 2026-12-15T20:30:00+05:00
updated: 2026-12-15
trendSource: "Adapted from the author's article on Habr (30 November 2026)"
sources: ["https://habr.com/ru/articles/1114240/", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/script-src", "https://github.com/vercel/satori", "https://atlas.ehroz.pro/llms.txt"]
cover: "./cover.jpg"
coverAlt: "A risograph-style collage: a fan of paper pages, a padlock with a hash, a sitemap diagram, a gear and a rocket on black with green accents"
---

At one point Atlas had one title in its `<head>` and a different, older one in the Telegram link preview. The sitemap gave every page the date of the last build, as if everything had changed that day. I updated `llms.txt` by hand and kept forgetting. And any tiny script in `<head>` broke the strict security policy, which made adding `'unsafe-inline'` very tempting.

The site was small then. Now it has over 700 HTML pages in two languages, and keeping things in sync by hand simply doesn't work. Here is how it's solved. There's no server and no paid services: everything is built once and served as static files.

A detailed technical version with code is [on Habr](https://habr.com/ru/articles/1114240/) (in Russian). This one is shorter, with takeaways for anyone building their own site.

## One list of pages for everything

The key decision is a single file, `src/lib/routes.ts`. It holds every canonical page of the site: a path without the language prefix, the date the text last changed, and a title, description and text in both languages.

Four things are built from that one list:

1. **Page meta tags**: the canonical URL, links between language versions (`hreflang`), a title up to 60 characters and a description up to 160, cut at a word boundary.
2. **The sitemap**. Dates are honest: a site's card gets the day its description changed, a category gets the newest date among its sites. If a card hasn't been touched for six months, search engines see exactly that.
3. **Social preview images**, 1200×630 for every page in every language.
4. **`llms.txt` and `llms-full.txt`**: a table of contents and the full text of the site for language models.

Add a site to the catalog and it shows up in the sitemap and `llms.txt`, gets a preview image and appears under "similar" on its neighbours' pages. There's nothing left to forget to update.

The same file guards against thin pages. An "Alternatives to X" page is created only if a site has at least two real alternatives. A single card on a whole page looks like spam to readers and search engines alike.

## Preview images without a browser

The usual way to make social images is to open a page in a headless browser and take a screenshot. It's slow and heavy for a build. Atlas draws them differently: [satori](https://github.com/vercel/satori) turns markup into SVG and `@resvg/resvg-js` turns SVG into PNG. Hundreds of images are ready in seconds.

The catch showed up in Cyrillic. Satori can't read `.woff2` fonts or variable font axes, so the build failed or Russian letters turned into boxes. Plain static `.ttf` files for two weights, Regular and SemiBold, fixed it. They live separately and are only used during the build; they never reach the browser.

## A strict CSP without 'unsafe-inline'

A Content Security Policy tells the browser which scripts a page may run. The strictest and most useful version bans inline scripts. But Atlas needs a couple of small scripts inline in `<head>`: theme, language, the loading skeleton. Move them to a separate file and the page flashes the wrong theme first.

A nonce, a one-time key per request, doesn't work on a static site: there's no server to hand it out. So Atlas uses hashes. After the build, a separate step walks through the finished HTML files, finds the inline scripts, computes a SHA-256 hash of each and writes them into the policy. The browser runs a script only if its hash matches an allowed one. [MDN](/tool/mdn/) explains how hashes in `script-src` work.

Two things worth knowing:

- the tag's content is hashed byte for byte, spaces and line breaks included. One extra space and the script won't run;
- handlers like `onclick="…"` in HTML don't work under such a policy; every event is attached with `addEventListener`.

![MDN: web platform documentation, CSP included](shot:mdn)

## Checks before anything goes live

Every build runs two automatic checks, and if either fails, the site isn't updated.

**`check:seo`** reads the finished pages and checks that each has exactly one `<h1>`, that titles and descriptions fit their limits, that the canonical URL is right, that language versions link to each other, and that live pages carry no `noindex`. Copies of the site on preview addresses get `noindex` automatically so they stay out of search.

**`check:a11y`** opens key pages in a browser via Playwright at 1280 and 375 pixels wide and runs axe-core. It has caught real problems: low contrast on the "Free" badges on the dark background, and horizontal scrolling in the header on phones when the Russian labels turned out longer than the English ones.

The code and builds live on [GitHub](/tool/github/), the checks run in GitHub Actions, and [Vercel](/tool/vercel/) serves the site.

![GitHub: repositories, issues and Actions for the checks](shot:github)

## What to take for your own site

If your site has more than a couple of dozen pages, keep one source of truth about them: path, title, description, date changed. Let everything that describes those pages to the outside world (meta tags, sitemap, previews, feeds) be built from it rather than written by hand.

The catalog now has 137 sites. A new one is a single entry in JSON, and a couple of minutes after the build it has its own page, preview image, sitemap entry and line in [llms.txt](https://atlas.ehroz.pro/llms.txt).

More developer tools are in the [Development](/category/development/) category.
