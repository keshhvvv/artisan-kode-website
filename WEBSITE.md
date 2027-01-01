# Artisan Kode — website

Static site for Artisan Kode, a consultancy that helps businesses build their
presence in the AI era. Based in Gurugram, India, working worldwide. The offer has three parts: Consult (Lens), Build (Launch) and
Platform (Orbit). The four older service pages sit under Build.

No domain has been bought. The site is prepared for a free
temporary Hostinger address. See [Before it goes live](#before-it-goes-live).

---

## Run it

```powershell
.\serve.ps1
```

Then open <http://localhost:8080>.

`serve.ps1` builds the site first, then serves it. Options:

```powershell
.\serve.ps1 -Port 3000    # different port
.\serve.ps1 -NoBuild      # skip the build, just serve
.\serve.ps1 -Quiet        # no per-request logging
```

Press <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop it.

To build without serving:

```powershell
.\build.ps1
```

There is no Node, npm or Python involved — everything runs on the PowerShell
that ships with Windows. A real server is needed rather than double-clicking
the HTML: the site uses ES modules, which browsers refuse to load over
`file://`.

---

## What to upload to the host

Only the public files: every `.html` in this folder, `assets/`,
`.htaccess`, `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `favicon.ico` and
`site.webmanifest`. Leave out `_src/`, `tools/`, the `.ps1` scripts and this file.

---

## How it is put together

```
_src/
  shell.html        the one page template everything is wrapped in
  pages/*.html      page content + front matter (title, description, ...)
  schema/*.json     extra schema.org nodes, spliced into that page's @graph
  llms.txt          plain-language summary for AI tools
  js/               main.js (behaviour), world.js (the 3D world), star.js (footer star),
                    story.js (the short story above the home headline)
assets/
  css/              base, layout, components and world .css, joined by the build
                    into site.css and written into every page
  js/               generated from _src/js, made smaller
  fonts/            Jost and Inter, each with a small file for the rupee sign
  vendor/           three.js (only the parts used) and Lenis
  img/              the brand mark, wordmark, icons and share image
build.ps1           the static site builder
serve.ps1           local preview server
```

`build.ps1` reads each fragment in `_src/pages/`, wraps it in `_src/shell.html`,
and writes a standalone `.html` file to the project root — plus `sitemap.xml`,
`robots.txt`, `llms.txt`, `llms-full.txt` (every page as plain text) and
`assets/css/site.css`. **The `.html` files in the root are generated.
Edit `_src/`, not them.**

Every change to a script (`_src/js/`) or a stylesheet (`assets/css/`) needs a
rebuild. With Node installed, run `npm install` once in `tools/` and the build
also makes the scripts smaller; without it they are copied as they are.

### Why static HTML and not React

Every word on this site is real text in the HTML source, with no hydration
step. That is the whole point: the site's job is partly to be read by Google
and by AI assistants, and the surest way to be read is to already be there.
The 3D is the only JavaScript-dependent thing on any page, and it is purely
decorative.

Three deliberate consequences:

- Reveal animations are scoped under a `.js` class, so with JavaScript off
  every element is simply visible. Crawlers see the full page.
- `main.js` carries a `sweep()` safety net that force-reveals anything still
  hidden after 1.4s, and again when the tab becomes visible or is printed.
  Content must never be left invisible because an observer did not fire.
- The 3D is fetched only after the page has been painted.

### The 3D world

One canvas sits fixed behind the page and `world.js` flies a camera through it
as the page scrolls. The page tells it what to show:

- `data-stop="star|words|sheets|beacon|lattice|links|price|vow|end"` on the
  homepage sections, and `data-stop="end"` on the closing section elsewhere.
- `data-hero="star|spark|sheets|beacon|lattice|links|words"` on the first
  section of an inner page. With `words`, `data-words="Line one|Line two"` is
  what the light spells.

A small script in the page head picks one of three levels: `full`, `lite`
(phones and weaker machines) and `none`. With `none`, and on machines without a
graphics chip, the `still-*.webp` pictures show instead; they are frames of the
same world. Reduced motion and data saver both mean `none`. Add `?world=full`,
`?world=lite` or `?world=none` to any address to see each one. If frames are
slow, the world lowers its own quality.

### Adding an article

Save the text as `_src/articles/the-address-you-want.md` (small letters and
hyphens only) and run `build.ps1`. The page, its row on `/articles.html`, the
sitemap, `llms.txt` and the Markdown copy follow by themselves. Start the file
with this block, then an empty line and the text:

```
---
title: The headline, as people read it
description: One or two sentences for Google and the Articles page.
date: 2026-12-24
---
```

Optional lines: `browser_title` (a shorter title for the tab and Google),
`crumb` (a short name for the trail at the top), `updated` (a later date) and
`author` (a person; without it the author is Artisan Kode).

In the text, leave an empty line between blocks. `## ` starts a heading, `- ` a
list, `1. ` a numbered list, `> ` a quote; `**bold**`, `*italic*` and
`[words](https://address)` work inside a line.

### What search engines and AI crawlers get

- Questions and answers in the structured data are read from the page by the
  build, so the two cannot disagree.
- Each service page ends with a few "Quick answers": the customer's question as
  the heading (`<div class="answer">`) and the answer in its first two lines.
  They feed the FAQ structured data like any other question.
- The five layers of search (SEO, AEO, GEO, AIO, SXO) are explained once, on
  `ai-search-optimisation.html#five-layers`, and in `llms.txt`.
- Each inner page's headline starts with a small line of the plain words people
  search for (`.vast__kicker`), so the H1 carries them; the big line stays the slogan. Services, prices and packages are in
  `_src/schema/`.
- `robots.txt` names each AI crawler; the list is in `build.ps1`
  (`Write-Robots`). It was checked against Cloudflare's bot reference in
  December 2026 and is worth checking again every few months.

Fonts, three.js and Lenis are all served from this folder. The site makes no
third-party requests.

---

## Before it goes live

Some things are deliberately unset. Each is marked in the code.

### 1. Phone and email

Both are real and set as `Phone` and `Email` at the top of `build.ps1`. The
mailbox is at Hostinger. Setting `EmailIsPlaceholder` to `$true` takes the
address off the site. Passages between `<!-- email -->` or `<!-- no-email -->` marks follow that switch.

### Going live

The site is live at https://artisankode.com. Hostinger follows the
`hostinger` branch: **every push to it is public within seconds**. Push work in
progress to `main` only.

### For AI agents

`build.ps1` writes these from the pages and the price table; do not edit them
by hand: `md/` (every page as Markdown, also sent when an agent asks for
`Accept: text/markdown`), `agents/facts.json`, `.well-known/`.

- `mcp.php` is a small read-only MCP server at `/mcp`. It stores nothing and
  holds no keys. It needs PHP, which Hostinger has; the local preview does not
  run it.
- `_src/js/agent-tools.js` offers the same facts to an agent in the visitor's
  browser (WebMCP).

### 2. The domain

`build.ps1` has:

```powershell
$BASE = 'https://artisankode.com'
```

This feeds canonical URLs, the sitemap, `llms.txt` and the Open Graph image
URL.

### 3. The enquiry forms

The forms on `contact.html` and `ai-presence-check.html` send to `/enquiry`
(`enquiry.php`), which checks each enquiry and saves it. The private page
`/enquiries` (`enquiries.php`) shows them, behind a password. `inc/inbox.php`
holds what the two share.

- The database is one SQLite file, `enquiries-private/enquiries.sqlite`, in the
  folder next to `public_html`. No web address leads to it, a deploy does not
  touch it, and there is no database password to keep. Hostinger's account
  backups include it.
- Enquiries older than a year are deleted unless marked as Client, as the
  privacy notice says.
- Each new enquiry sends a short note to `INBOX` in `inc/inbox.php`, with the name
  and business only. The web server sends it, so no mailbox password is needed.
- Forgotten password: make a long random code, put its SHA-256 in `SETUP` and a
  near date in `SETUP_UNTIL` in `enquiries.php`, and deploy. Then
  `/enquiries#setup=THE-CODE` works once. Never write the code itself in here.
- To take the forms off the site, set `FormsOn` to `$false` in `build.ps1`; the
  phone number takes their place.
- `serve.ps1` runs no PHP, so locally a form says that it could not send.

### Speed

The styles are written into each page, so nothing holds up the first paint.
Phones get the smaller `still-*-m.webp` pictures (1200 px wide); make a new one
when a still changes. The scripts carry a `?v=` mark that `build.ps1` makes
from their content, so browsers can keep them for a year. **Rebuild after any
change to a script or stylesheet**, or visitors keep the old one. Pages stay
out of shared caches, because the same address can answer as Markdown.

### Telling Bing about changes (IndexNow)

`cf5268595813736a5f5d35faf310eead.txt` in the root proves the site is ours. After changing
a page, open `https://www.bing.com/indexnow?url=<page address>&key=cf5268595813736a5f5d35faf310eead`
in a browser, for changed pages only. 200 or 202 means received. Google does not use it.
The dates in `sitemap.xml` move only when a page's own words change; they are
remembered in `_src/lastmod.json`.

From a shell, the same works with
`curl "https://api.indexnow.org/indexnow?url=<page address>&key=<the key above>"`.
200 or 202 means it was taken.

### 4. Facts to confirm

These were written as drafts and need a yes from the business: 7-10 working
days per build, and no-notice cancellation of the monthly plans. Replies and the
free check are promised within 24 hours, every day (agreed 2026-12-23).

### 5. Legal pages

`privacy.html` and `terms.html` are written in plain language and both carry a
notice saying they are not legal advice. Have them reviewed properly before
launch.

---

## Images

Everything in `assets/img/` is copied from the `brand` folder beside this one, so replace the
file there if the brand changes:

| Site file | Comes from |
|---|---|
| `wordmark.svg` | `../brand/logo/artisan-kode-wordmark-ivory.svg` |
| `mark-small.webp` | `../brand/logo/artisan-kode-mark-small-sizes.svg`, without its background |
| `still-*.webp` | frames of the 3D world itself |
| `favicon.svg`, `apple-touch-icon.png` (also at `/apple-touch-icon.png`), `icon-*.png`, `/favicon.ico` (16 to 192 px; the only `rel="icon"`, since Google does not list SVG; no `?v=` on it) | `../brand/icons/` |
| `og-consultancy.png` | `../brand/web/og-share-image-1200x630.png`, with a new line of text. `og.png` is the older one, kept for links already shared |

---

## What the site will not say

This matters more than any of the above, and is worth keeping that way.

The site **never promises that an AI will name, recommend or mention a
client.** The pages lead with what a client gets.
The limit is said once, calmly, in the FAQ ("Will ChatGPT or Gemini recommend my
business?") and in section 8 of the terms, and nowhere else (agreed 2026-12-24).
Never imply a guarantee. The pitch is that your business
is accurate, consistent and machine-readable everywhere it appears — so that
when an assistant does build an answer, yours is among the information it can
actually use.

There are also no invented clients, logos, testimonials or results anywhere.
`about.html` says outright that the studio is new and that testimonials will
not be made up. The figures on the web development page are commitments the studio sets
itself, never claimed outcomes. The businesses in the homepage's opening
story and the business spelled out in dust are labelled as illustrations.

If you add content later, keep both of these true.

---

## Prices and plan names

**All of them live in one place: `$LINES`, `$PLANS`, `$CREDIT` and `$CREDIT_DAYS` near the
top of `build.ps1`.** Change a name or an amount there, run `build.ps1`, and
every page and the contact form follow.

Each plan has two prices, set separately: `Amount` in rupees for businesses in
India and `Usd` in dollars for everyone else. A visitor sees the one for their
region, judged by their device's time zone, or dollars when that is unknown. Add
`?currency=inr` or `?currency=usd` to an address to see either.

Keshav wants Google and AI answers to lead with what we build, how it works and
why it matters, not with prices. So amounts are for visitors: on Pricing and on
plan cards, always marked `data-nosnippet` (Google keeps marked text out of its
snippets and AI answers). They stay out of sentences, buttons, descriptions,
structured data, `llms.txt`, `facts.json` and every text copy except
`md/pricing.md`. The build stops if one slips into a text copy.

In `_src/` the pages say `{{name:lens-audit}}`, `{{price:lens-audit}}`,
`{{per:orbit-watch}}` or `{{line:build}}` instead of the words. The build stops
if a page asks for a plan that does not exist.

| Key | Now |
|---|---|
| `snapshot` | Lens Snapshot, free |
| `lens-audit` | Lens Audit, ₹14,999 or $499. ₹7,500 or the full $499 (`{{credit}}`) comes off Launch Setup or Launch Plus started within 30 days |
| `launch-basics` / `launch-setup` / `launch-plus` | ₹11,999 / ₹24,999 / ₹44,999, or $349 / $899 / $1,799 |
| `orbit-watch` / `orbit-partner` / `orbit-growth` | ₹2,499 / ₹7,999 / ₹17,999, or $99 / $349 / $699, a month |
| `custom` | Custom work, no published price (Keshav, 1 January 2027): we talk, then quote |

What each plan includes is written on `pricing.html`, and again in short in
`_src/schema/` and `_src/llms.txt`.

Terms: 50% advance, 50% on handover. Monthly plans stop any month. Before tax (GST in India).

### Keshav's photo

Put the picture in `assets/img/` (about 1200 px wide, plus a 640 px wide copy whose name
ends in `-m.webp`), under the same file name each time so Google keeps
the picture (the build adds a mark that makes browsers fetch the new one), and set `FounderPhoto` and `FounderPhotoSize` at the top of
`build.ps1`. The profile page, its structured data and the sitemap pick it up.
The picture shown when that page is shared is separate:
`assets/img/keshav-tyagi-artisan-kode.jpg`, 1200 by 630. When the page changes,
also change `updated` at the top of `_src/pages/keshav-tyagi.html`. An article
with `author: Keshav Tyagi` links to that page by itself.

### What the site says is tracked

Monthly tracking and the free check: ChatGPT and Gemini. The paid audit: those
two, Google and Perplexity, done by a person. The site says plainly that there
is no dashboard. Change `platform.html`, `faq.html` and `llms.txt` when that
changes, and not before. The report on `platform.html` is a made-up example and
is labelled as one.

---

## Design

| | |
|---|---|
| Space | `#06050B` background |
| Surface | `#120E1C` panels |
| Ivory | `#F3EEE6` headings and logo |
| Mist | `#D9D0E6` body text |
| Pink | `#E26296` links and small highlights |
| Peach, magenta, purple, violet | `#F8CEAA` `#BE3C8C` `#802E84` `#4A1E64` glass and glows |

Jost for headlines, Inter for body. Sentence case everywhere. The name in the
header and footer always comes from the logo file.

The first six questions, "About Artisan Kode", are block pictures (`data-art`, drawn in
`_src/js/art.js`) whose answers open in a pop-up. The build reads them into the
FAQ structured data and the text copies. Pop-up text (here, on the home page and on
About) stays in the page in `<div class="pop-text">` next to its link, and `initPops`
moves it into the pop-up: some AI readers skip text that sits in a closed `<dialog>`.

The questions on `faq.html` also appear on the home, pricing, web development
and AI search pages. Change an answer everywhere it appears.

Keshav's section is `#keshav` in `_src/pages/about.html`, with a shorter one on
the home page. No role is stated until it is confirmed: set `ContactRole` at the
top of `build.ps1` (`'Founder'` also adds it to the structured data).

The opening story above the home headline is `_src/js/story.js`. Its words are
at the top of that file, its timing just below (`BEATS`, about 13 seconds a
loop; four kinds of business take turns, listed in `STORIES`) and its look at the end of `assets/css/world.css`. It is drawn by script
on purpose, so the invented businesses never reach the HTML that crawlers read, and
it never shows an AI naming the client. It pauses off screen, has a pause
button, and stands still for people who ask for less motion. To take it out,
remove the `initOpening()` call in `main.js`.

The star over the "i" in the large footer wordmark is `_src/js/star.js`: a small
2D canvas laid over the picture, no WebGL. If `wordmark.svg` ever changes, update
`HEART` and the star's outline there, and `.footer__star` in `layout.css`.

Snow, a snowman and light snowfall show in the footer until the date in
`$SnowUntil` near the top of `build.ps1` (the last day they show, in the visitor's
own time; set to 4 January 2027, so gone from the 5th). For next winter, set a new
date and rebuild. The snowman's eyes follow the mouse or a
finger, and moving it makes the snow heavier. The drawing is `_src/js/snow.js`; the snowman's shape is in
`_src/js/art.js`, with the five commitments of the About page (`data-art`).

The 3D world is `_src/js/world.js`. It starts lighter on graphics chips built
into the processor, and gives up detail a step at a time if a device still
cannot keep up. Add `?world=full`, `?world=lite` or `?world=none` to any address
to see each version.
