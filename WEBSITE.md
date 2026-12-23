# Artisan Kode — website

Static site for Artisan Kode: web development, AI presence, AI search
optimisation and AI automations for businesses in Gurgaon and Noida.

No domain has been bought. The site is prepared for a free
temporary Hostinger address. See [Before it goes live](#before-it-goes-live).

**Direction in progress:** Artisan Kode is becoming a consulting-led AI
presence platform. See `BRAND-DIRECTION.md` before changing copy or prices.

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

Only these: the 16 generated site pages (`index.html`, `services.html`,
`plans.html`, `faq.html`, `ai-presence-check.html`, `about.html`,
`contact.html`, `web-development.html`, `ai-presence.html`,
`ai-search-optimisation.html`, `ai-automations.html`, `gurugram.html`,
`noida.html`, `privacy.html`, `terms.html`, `404.html`), the `assets/` folder,
`favicon.ico`, `site.webmanifest`, `.htaccess`, `robots.txt`, `sitemap.xml`
and `llms.txt`.

Leave out everything else: `_src/`, the `.ps1` scripts, this file,
`BRAND-DIRECTION.md`, and the
brand kit sitting in the root (`README.md`, `artisan-kode-tokens.css`,
`animated/`, `card/`, `icons/`, `logo/`, `print/`, `social/`, `web/`, the
`star-network-anatomy*` files and the `.py` scripts). Do **not** upload "every
`.html` in the folder": `star-network-anatomy-animated.html` belongs to the
brand kit, not the site.

---

## How it is put together

```
_src/
  shell.html        the one page template everything is wrapped in
  pages/*.html      page content + front matter (title, description, ...)
  partials/*.html   blocks shared by several pages; {{> name}} in a page
                    pulls in partials/name.html (report.html is the sample
                    AI Presence Check write-up on the home and check pages)
  schema/*.json     extra schema.org nodes, spliced into that page's @graph
  llms.txt          plain-language summary for AI tools
assets/
  css/              artisan-kode-tokens.css (the brand kit's, unedited),
                    base.css (type, motion), layout.css, components.css
  js/               main.js (behaviour), glass.js (the five 3D models)
  fonts/            Jost and Inter, plus Jost's latin-ext file for the ₹ sign
  vendor/           three.js (only the parts used) and Lenis
  img/              favicon.svg, apple touch icon, OG card
  img/brand/        the kit files the site serves: star, wordmark, animated
                    logo, 192/512 app icons
build.ps1           the static site builder
serve.ps1           local preview server
favicon.ico         from the kit's icons/
site.webmanifest    the kit's manifest, with icon paths pointed at assets/
```

`build.ps1` reads each fragment in `_src/pages/`, wraps it in `_src/shell.html`,
and writes a standalone `.html` file to the project root — plus `sitemap.xml`,
`robots.txt` and `llms.txt`. **The `.html` files in the root are generated.
Edit `_src/`, not them.**

CSS and JS are served straight from `assets/` and are not templated, so
changing them needs no rebuild — just reload the page.

### Why static HTML and not React

Every word on this site is real text in the HTML source, with no hydration
step. That is the whole point: the site's job is partly to be read by Google
and by AI assistants, and the surest way to be read is to already be there.
The 3D hero is the only JavaScript-dependent thing on any page, and it is
purely decorative.

Three deliberate consequences:

- Reveal animations are scoped under a `.js` class, so with JavaScript off
  every element is simply visible. Crawlers see the full page.
- `main.js` carries a `sweep()` safety net that force-reveals anything still
  hidden after 1.4s, and again when the tab becomes visible or is printed.
  Content must never be left invisible because an observer did not fire.
- `three.js` is loaded after the page is usable, only where a glass model is
  about to come on screen. Phones and weaker machines get a lighter glass, and
  the site lowers the quality by itself if frames are slow.

Fonts, three.js and Lenis are all served from this folder. The site makes no
third-party requests.

---

## Before it goes live

Some things are deliberately unset. Each is marked in the code.

### 1. Phone and email

Both are placeholders and are shown on the site as obvious placeholders
("Business number to come"), not as invented values. They are also **left out
of the schema.org output entirely** — Google is never fed a fake number.

Set them at the top of `build.ps1`:

```powershell
$SITE = @{
    Phone              = '+91 00000 00000'   # <- real number
    Email              = 'hello@artisankode.com'  # <- real inbox
    PhoneIsPlaceholder = $true               # <- set to $false
    EmailIsPlaceholder = $true               # <- set to $false
    ...
}
```

Flip both flags to `$false` and rebuild. The placeholder styling disappears and
`telephone` / `email` start appearing in the structured data.

### 2. The domain

`build.ps1` has:

```powershell
$BASE = 'https://curious-blueviolet-kudu-12.hostingersite.com'   # free temporary address
```

This feeds canonical URLs, the sitemap, `llms.txt` and the Open Graph image
URL. Set it to the real domain before launch and rebuild.

### 3. The enquiry form

The form currently **transmits nothing**. On submit it validates, then shows
the enquiry composed as a plain-text brief with a "Copy brief" button and a
mailto link — because there is no inbox to send to yet.

To wire a real endpoint, add `data-endpoint` to the form in
`_src/pages/contact.html`:

```html
<form class="form" data-endpoint="https://your-endpoint.example/submit">
```

`main.js` then POSTs the fields as JSON instead. There is a `TO GO LIVE:`
comment next to the handler with the details. A honeypot field
(`company_website`) is already in place and checked.

`privacy.html` currently states plainly that the form sends nothing —
**update that page when the inbox goes live.**

### 4. Facts to confirm

These were written as drafts and need a yes from the business: 7-10 working
days per build, replies within one working day, hours of Monday to Saturday
10:00-19:00, no-notice cancellation of Monthly AI Care, and the PIN code
(`Postcode` in `build.ps1`, blank and hidden until filled in).

### 5. Legal pages

`privacy.html` and `terms.html` are written in plain language and both carry a
notice saying they are not legal advice. Have them reviewed properly before
launch.

---

## Images

Every image the site serves is an unedited copy of a brand kit file:

| Site file | From the kit |
|---|---|
| `assets/img/brand/star.svg` | `logo/star/star-glow.svg` |
| `assets/img/brand/wordmark.svg` | `logo/artisan-kode-wordmark-ivory.svg` |
| `assets/img/brand/logo-animated.svg` | `animated/artisan-kode-logo-animated-transparent.svg` |
| `assets/img/brand/icon-192.png`, `icon-512.png` | `icons/app-icon-192.png`, `app-icon-512.png` |
| `assets/img/favicon.svg`, `favicon.ico` | `icons/favicon.svg`, `icons/favicon.ico` |
| `assets/img/apple-touch-icon.png` | `icons/app-icon-180.png` |
| `assets/img/og.png` | `web/og-share-image-1200x630.png` |

If the kit is ever revised, copy the new files over these names. The old
`tools\make-images.ps1` has been removed: it drew a pre-brand OG card and touch
icon and would have overwritten the kit's.

---

## What the site will not say

This matters more than any of the above, and is worth keeping that way.

The site **never promises that an AI will name, recommend or mention a
client.** No one can promise that, and the homepage, the AI Presence page, the
FAQ and the terms all say so in as many words. The pitch is that your business
is accurate, consistent and machine-readable everywhere it appears — so that
when an assistant does build an answer, yours is among the information it can
actually use.

There are also no invented clients, logos, testimonials or results anywhere.
`about.html` says outright that the studio is new and that testimonials will
not be made up. The figures on the web development page are commitments the studio sets
itself, never claimed outcomes. The clinic on the homepage is labelled as an
illustration.

If you add content later, keep both of these true.

---

## Prices

Set in `_src/pages/plans.html`, `index.html` and `faq.html`, and mirrored in
the structured data in `_src/schema/index.json`, `_src/schema/plans.json` and
in `_src/llms.txt`. **Change all of them together** or the page and the schema
will disagree. (The page was called Pricing; `.htaccess` sends the old
`/pricing.html` address to `/plans.html` with a permanent redirect.)

`_src/schema/faq.json` is generated from the questions on `faq.html`. If you
edit the FAQ page, regenerate it or edit both by hand so they stay identical.

| | |
|---|---|
| AI Presence Check | Free |
| Google Basics | ₹7,999 |
| AI Presence Setup | ₹14,999 — the lead offer |
| AI Presence Plus | ₹24,999 |
| Monthly AI Care | ₹4,999 / month |

Terms: 50% advance, 50% on handover.

---

## Design

Everything follows the final star-network brand kit (its `README.md` is in
the root of this folder). Colours come from `assets/css/artisan-kode-tokens.css`,
an unedited copy of the kit's token sheet; `base.css` only adds short aliases
on top (`--pink` for `--ak-pink` and so on).

| | | Used for |
|---|---|---|
| Space | `#06050B` | page background |
| Surface | `#120E1C` | cards and panels |
| Ivory | `#F3EEE6` | headings, the logo name |
| Mist | `#D9D0E6` | body text |
| Circuit | `#EFE6FF` | thin rules, icons |
| Peach → Pink → Purple | `#F8CEAA` `#E26296` `#802E84` | the burst: glows, the lead plan, hairlines |

**Type.** Jost for headings, Inter for body, both as the kit specifies. They are
served from `assets/fonts/` rather than Google Fonts as the kit's head snippet
does, so the site still makes no third-party request. Sentence case
everywhere; the name in the logo is always lowercase.

**Logo.** The header and footer use the kit's own files, never retyped text:
the brand star plus the ivory wordmark. The kit's rule is to use the star
alone below 48px, and the header mark is about 25px, so the full burst mark
would be wrong there. The wordmark's alt text, `artisan kode`, is what
screen readers and crawlers get.

**The big bang.** The homepage hero plays the kit's animated logo
(`logo-animated.svg`): a point of light, the burst, the circuits, then the
name rising. It is served as an `<img>`, which keeps its internal stylesheet
sealed off from the page. The file carries its own `prefers-reduced-motion`
rule, so visitors who ask for less motion get the finished logo as a still.

The glass models (`assets/js/glass.js`), chosen with `data-glass` in the HTML,
are tinted with the same palette:

| Name | Used for | Idea |
|---|---|---|
| `skyline` | Services, About, area pages | Golf Course Road as a glass maquette |
| `sheets` | Web development | The layers of a web page |
| `beacon` | AI presence, free check, FAQ | A lit core that can be seen from outside |
| `lattice` | AI search | One lit answer among many blocks |
| `links` | AI automations | Connected steps that run on their own |

Add `?glass=full`, `?glass=lite` or `?glass=none` to any address to preview
each quality level.

### Page pieces worth knowing

- **Sample report** (`_src/partials/report.html`, `.report` in components.css):
  the free check's write-up as a sheet of the brand's paper, for a made-up
  clinic. It must keep its caption, "An illustration of the write-up, not a
  real client."
- **Hero rail** (`.hero__rail`): the four services along the foot of the home
  hero, from tablet width up.
- **First step** (`.first-step`): the free check, set apart above the paid
  packages on the plans page.
- **Tables that restack on phones**: give the table `class="table table--stack"`
  and `style="--cols:N"`, and give every data cell a `data-label` naming its
  column. Under 640px each row becomes a small labelled card.
- **Phone menu**: the five main pages large, then the service pages and the
  two cities in two small groups. Both lists are set in `build.ps1`
  (`$NAV`, `$DRAWER_GROUPS`).
- **Narrow columns** (`.shell--narrow`, `.shell--tight`) keep the page's left
  edge; text blocks inside them keep their own reading width.
