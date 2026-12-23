# The live check, set aside

Taken off the site on 23 December 2026 at Shubham's request. Nothing here is
public or loaded by the site. To bring it back: `check.php` goes to `api/`,
`check.js` and `check-sample.js` to `assets/js/`, `check.css` into
`assets/css/components.css`, `section.html` into
`_src/pages/ai-presence-check.html`, `privacy.html` into `_src/pages/privacy.html`,
and this at the end of `init()` in `main.js`:

```js
const check = $('[data-check]');
if (check) import('./check.js').then((m) => m.initCheck(check));
```

What it was, as `WEBSITE.md` described it (paths as they were then):

`/ai-presence-check.html` runs a real check for a visitor. The page part is
`assets/js/check.js`; the server part is `api/check.php`, which needs PHP (any
Hostinger plan has it). It reads the visitor's website, then puts two questions
each to ChatGPT and Gemini and shows the answers.

- **Keys.** Copy `tools/check-config.sample.php` to the server as
  `artisan-check/config.php`, in the folder *above* `public_html`, and paste the
  keys there. Never put a key in this folder or in git. With no key, the website
  reading still works and the page says the assistants are switched off.
- **Limits.** The same file sets checks per visitor (2 a day) and for everybody
  (40 a day). Set a monthly budget with OpenAI and Google as well.
- **Gemini's answers carry no verdict of ours** and are shown with Google's
  search suggestions, because Google's terms ask for that.
- **In a preview** (`localhost`) there is no PHP, so the page shows a made-up
  example from `assets/js/check-sample.js`, and says so.
