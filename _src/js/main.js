/* ==========================================================================
   Artisan Kode — Behaviour
   Smooth scroll, reveals, navigation, accordion, forms.

   No animation library: IntersectionObserver plus CSS transitions cover every
   motion outside the 3D. Lenis is loaded dynamically for inertial
   scroll and the site is fully correct without it.
   ========================================================================== */

const LENIS_URL = '/assets/vendor/lenis.mjs';
// This file's own ?v= mark, passed on to the files it loads (see build.ps1).
const V = new URL(import.meta.url).search;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const canHover = window.matchMedia('(hover: hover)');

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* --- Smooth scroll -------------------------------------------------------- */

let lenis = null;

async function initSmoothScroll() {
  if (reduced.matches) return;

  try {
    const { default: Lenis } = await import(/* @vite-ignore */ LENIS_URL);
    lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,          // native momentum on touch feels better
      touchMultiplier: 1.6,
      wheelMultiplier: 0.95,
    });

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  } catch {
    /* Native scrolling. Nothing to do. */
  }
}

function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { offset: -90, duration: 1.2 });
  else target.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
}

function initAnchors() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (!id || id === '#') return;
    const target = document.getElementById(id.slice(1));
    if (!target) return;
    e.preventDefault();
    closeDrawer();
    scrollToTarget(target);
    history.pushState(null, '', id);
  });
}

/* --- Reveal on scroll ----------------------------------------------------- */

function initReveals() {
  const items = $$('[data-reveal], .line-mask');
  if (!items.length) return;

  if (reduced.matches || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }

  // Stagger siblings inside a shared parent so groups cascade.
  const groups = new Map();
  items.forEach((el) => {
    if (el.dataset.revealDelay) {
      el.style.setProperty('--reveal-delay', `${el.dataset.revealDelay}ms`);
      return;
    }
    const parent = el.parentElement;
    const idx = groups.get(parent) ?? 0;
    groups.set(parent, idx + 1);
    if (idx > 0) el.style.setProperty('--reveal-delay', `${Math.min(idx * 70, 420)}ms`);
  });

  // Flipped by the first callback of any kind: proof the observer is alive.
  let observerAlive = false;

  const io = new IntersectionObserver(
    (entries) => {
      observerAlive = true;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }
  );

  items.forEach((el) => io.observe(el));

  /* Safety net.
     IntersectionObserver callbacks are throttled, and sometimes never
     delivered at all, in background tabs, occluded windows, prerendered
     pages and some embedded webviews. Text animated from opacity:0 that
     never gets its callback is text nobody can read, which is a far worse
     failure than a missed animation. So anything already within the viewport
     is revealed directly if the observer has not got to it. */
  function sweep() {
    let remaining = 0;
    for (const el of items) {
      if (el.classList.contains('is-in')) continue;
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) {
        el.classList.add('is-in');
        io.unobserve(el);
      } else {
        remaining++;
      }
    }
    return remaining;
  }

  /* The timer alone only rescues what happens to be on screen at 1.4s - if
     the observer is dead, everything further down the page stays invisible
     no matter how far the reader scrolls. So the sweep is also driven by
     scroll and resize, throttled to one animation frame. Once every item has
     been revealed the listeners take themselves off, so in the normal case
     where the observer works this costs a handful of frames at most. */
  let queued = false;

  function onScroll() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      if (sweep() === 0) stopWatching();
    });
  }

  function stopWatching() {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    document.removeEventListener('scroll', onScroll, { capture: true });
  }

  // Both: with a smooth-scroll library the scroller can be an element rather
  // than the window, and scroll events from an element do not bubble up to
  // it - but they are still seen on the way down, in the capture phase.
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });

  window.setTimeout(() => {
    if (sweep() === 0) stopWatching();
  }, 1400);

  /* Last resort. If the observer has not delivered a single callback by now,
     it is not going to - occluded windows, prerender, some webviews and
     embedded browsers simply never run it. Scroll events can be throttled in
     the same situations, so the sweep above may never be reached either.
     Rather than leave the rest of the page as unreadable transparent text,
     drop the animation and show everything. A missed animation is a far
     smaller failure than a page the reader cannot read. */
  window.setTimeout(() => {
    if (observerAlive) return;
    items.forEach((el) => el.classList.add('is-in'));
    stopWatching();
  }, 3000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) window.setTimeout(onScroll, 180);
  });

  // Printing a page of invisible text would be worse still.
  window.addEventListener('beforeprint', () => {
    items.forEach((el) => el.classList.add('is-in'));
    stopWatching();
  });
}

/* --- Navigation ----------------------------------------------------------- */

function initNav() {
  const nav = $('.nav');
  if (!nav) return;

  const footer = $('.footer');
  let last = window.scrollY;
  let ticking = false;

  function update() {
    const y = window.scrollY;
    nav.classList.toggle('is-stuck', y > 24);

    const drawerOpen = $('.drawer')?.classList.contains('is-open');
    if (!drawerOpen) {
      // Hide going down past the fold, reveal on any upward move.
      const goingDown = y > last && y > 320;
      // On a phone the footer fills the screen and has every link, so the bar
      // stays away there, even when the page bounces at the end.
      const atFooter = window.innerWidth <= 600 && footer
        && footer.getBoundingClientRect().top < window.innerHeight * 0.4;
      nav.classList.toggle('is-hidden', goingDown || atFooter);
    }

    last = y;
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });

  update();
}

/* --- Mobile drawer -------------------------------------------------------- */

let lastFocused = null;

function openDrawer() {
  const drawer = $('.drawer');
  const toggle = $('.nav__toggle');
  if (!drawer || !toggle) return;

  lastFocused = document.activeElement;
  drawer.classList.add('is-open');
  drawer.removeAttribute('inert');
  toggle.setAttribute('aria-expanded', 'true');
  document.body.classList.add('is-locked');
  lenis?.stop();

  // Cascade the links in
  $$('.drawer__list a', drawer).forEach((a, i) => {
    a.style.transitionDelay = `${80 + i * 45}ms`;
  });

  $('.drawer__list a', drawer)?.focus({ preventScroll: true });
}

function closeDrawer() {
  const drawer = $('.drawer');
  const toggle = $('.nav__toggle');
  if (!drawer || !drawer.classList.contains('is-open')) return;

  drawer.classList.remove('is-open');
  toggle?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('is-locked');
  lenis?.start();

  $$('.drawer__list a', drawer).forEach((a) => { a.style.transitionDelay = ''; });

  window.setTimeout(() => {
    if (!drawer.classList.contains('is-open')) drawer.setAttribute('inert', '');
  }, 420);

  if (lastFocused instanceof HTMLElement) lastFocused.focus({ preventScroll: true });
}

/* A pop-up with the full text behind a short line. The text itself waits in the
   page, folded away beside its link (.pop-text), because some readers skip a
   closed <dialog>. Opening moves it into the pop-up and closing puts it back,
   so there is only ever one copy. Without this script it is simply shown. */
function initPops() {
  if (!('HTMLDialogElement' in window)) return;
  $$('[data-dialog]').forEach((link) => {
    const text = document.getElementById(link.dataset.dialog);
    if (!text) return;
    link.setAttribute('role', 'button');
    link.setAttribute('aria-haspopup', 'dialog');
    // Folded away, its links must not catch the Tab key.
    const fold = (on) => {
      text.classList.toggle('is-folded', on);
      $$('a', text).forEach((a) => { if (on) a.tabIndex = -1; else a.removeAttribute('tabindex'); });
    };
    fold(true);

    let pop, back;
    const build = () => {
      const id = `${text.id}-h`;
      pop = document.createElement('dialog');
      pop.className = 'pop';
      pop.setAttribute('aria-labelledby', id);
      pop.innerHTML = `<div class="pop__in" data-lenis-prevent><h3 id="${id}" tabindex="-1" autofocus></h3></div><button class="pop__close" type="button" aria-label="Close"></button>`;
      $('h3', pop).textContent = $('h2, h3', link.parentElement).textContent;
      // The dialog's own box is covered by its content, so a click on it is a click outside.
      pop.addEventListener('click', (e) => { if (e.target === pop || e.target.closest('.pop__close')) pop.close(); });
      pop.addEventListener('close', () => {
        document.body.classList.remove('is-locked');
        lenis?.start();
        link.focus({ preventScroll: true });
        back = setTimeout(() => { fold(true); link.before(text); }, 500); // once it has faded out
      });
      document.body.append(pop);
    };
    const open = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (!pop) build();
      clearTimeout(back);
      fold(false);
      const box = $('.pop__in', pop);
      box.append(text);
      pop.showModal();
      box.scrollTop = 0;
      document.body.classList.add('is-locked');
      lenis?.stop();
    };
    link.addEventListener('click', open);
    link.addEventListener('keydown', (e) => { if (e.key === ' ') open(e); });
  });
}

function initDrawer() {
  const drawer = $('.drawer');
  const toggle = $('.nav__toggle');
  if (!drawer || !toggle) return;

  drawer.setAttribute('inert', '');

  toggle.addEventListener('click', () => {
    drawer.classList.contains('is-open') ? closeDrawer() : openDrawer();
  });

  $$('a', drawer).forEach((a) => a.addEventListener('click', closeDrawer));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      e.preventDefault();
      closeDrawer();
    }
    if (e.key !== 'Tab' || !drawer.classList.contains('is-open')) return;

    const focusables = $$('a[href], button:not([disabled])', drawer)
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;

    const first = focusables[0];
    const last  = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  // Leaving the breakpoint while open would strand the lock.
  window.matchMedia('(min-width: 1251px)').addEventListener('change', (e) => {
    if (e.matches) closeDrawer();
  });
}

/* --- Card sheen ----------------------------------------------------------- */

function initSheen() {
  if (!canHover.matches || reduced.matches) return;

  const cards = $$('.card');
  if (!cards.length) return;

  cards.forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
      card.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
    }, { passive: true });
  });
}

/* --- Magnetic buttons ------------------------------------------------------ */

function initMagnetic() {
  if (!canHover.matches || reduced.matches) return;

  const PULL = 0.28;
  const RANGE = 72;

  $$('[data-magnetic]').forEach((el) => {
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;

    function loop() {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      el.style.translate = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
      if (Math.abs(tx - cx) > 0.1 || Math.abs(ty - cy) > 0.1) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = 0;
      }
    }

    function start() { if (!raf) raf = requestAnimationFrame(loop); }

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      if (Math.hypot(dx, dy) > RANGE + Math.max(r.width, r.height) / 2) return;
      tx = dx * PULL;
      ty = dy * PULL;
      start();
    }, { passive: true });

    el.addEventListener('pointerleave', () => { tx = 0; ty = 0; start(); });
  });
}

/* --- FAQ accordion --------------------------------------------------------- */

function initFaq() {
  $$('.faq').forEach((faq) => {
    $$('.faq__q', faq).forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq__item');
        const open = btn.getAttribute('aria-expanded') === 'true';

        // One panel at a time reads calmer than many.
        if (!open) {
          $$('.faq__q[aria-expanded="true"]', faq).forEach((other) => {
            other.setAttribute('aria-expanded', 'false');
            other.closest('.faq__item')?.classList.remove('is-open');
          });
        }

        btn.setAttribute('aria-expanded', String(!open));
        item?.classList.toggle('is-open', !open);
      });
    });
  });
}

/* --- The world behind the pages ----------------------------------------- */

/* Three levels, decided in the page head: full, lite (phones and weaker
   machines) and none, where the page shows still pictures instead.
   ?world=full|lite|none forces one. */
/* Without a graphics chip the processor would draw every pixel and the page
   would crawl, so those machines get the still pictures too. */
function drawsInHardware() {
  if (/[?&]world=/.test(location.search)) return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

async function initWorld() {
  const canvas = $('.world canvas');
  if (!canvas || !$('[data-hero], [data-stop]')) return;
  const html = document.documentElement;
  const tier = html.dataset.world;
  if (tier === 'none') return;
  if (!drawsInHardware()) { html.classList.remove('wants-world'); return; }
  initStory();
  try {
    // Words first: nothing 3D is fetched until the page has been painted.
    await new Promise((go) => { requestAnimationFrame(() => setTimeout(go, 0)); });
    // The dust spells words in the brand typeface, so that has to be ready.
    const [{ mountWorld }] = await Promise.all([import(`./world.js${V}`), document.fonts.load('500 160px Jost', 'A\u20B9')]);
    const world = mountWorld(canvas, { tier });
    if (!world) throw new Error('no webgl');
    window.artisanWorld = world;
    html.classList.add('has-world');
  } catch {
    html.classList.remove('wants-world', 'has-world');
  }
}

/* The short story above the home headline. It comes after the first paint, and
   the page is laid out with its place already kept, so nothing moves. */
async function initOpening() {
  const scene = $('.arrive');
  if (!scene) return;
  await new Promise((go) => { requestAnimationFrame(() => setTimeout(go, 0)); });
  try {
    const { mountStory } = await import(`./story.js${V}`);
    mountStory(scene, { moving: !reduced.matches });
  } catch { /* The headline stands on its own. */ }
}

/* Words that change while a scene is pinned. */
function initStory() {
  const read = $('[data-read]');
  const says = $$('.read__say');
  const vow = $('[data-vow]');
  const words = vow ? $$('h2 span', vow) : [];
  const through = (el) => {
    const r = el.getBoundingClientRect();
    return -r.top / Math.max(r.height - window.innerHeight, 1);
  };
  // How it works: one step at a time, in order, while the stairs rise beside it.
  const climb = $('[data-climb]');
  const steps = climb ? $$('li', climb) : [];
  const rail = climb ? $$('.path__rail span', climb) : [];
  steps.forEach((li, i) => li.addEventListener('focusin', () => {
    if (li.classList.contains('is-on') || getComputedStyle(li).position !== 'relative') return;
    const r = climb.getBoundingClientRect();
    window.scrollTo({ top: r.top + window.scrollY + (r.height - window.innerHeight) * (i * 0.25 + 0.14) });
  }));
  let queued = false;
  const update = () => {
    queued = false;
    if (climb) {
      const now = Math.min(Math.max(Math.floor((through(climb) - 0.025) * 4), 0), 3);
      steps.forEach((li, i) => { li.classList.toggle('is-on', i === now); li.classList.toggle('is-past', i < now); });
      rail.forEach((s, i) => s.classList.toggle('is-on', i <= now));
    }
    if (read) { const second = through(read) > 0.5; says.forEach((s, i) => s.classList.toggle('is-on', (i === 1) === second)); }
    if (vow) { const p = through(vow) * 1.5 + 0.12; words.forEach((w, i) => w.classList.toggle('is-lit', p > i / words.length)); }
  };
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/* --- Forms ----------------------------------------------------------------- */

/* A form posts to its data-endpoint (enquiry.php, which saves it). If that
   fails, the visitor is told so and gets their own words back to copy. */

function serialiseBrief(form) {
  const fd = new FormData(form);
  const lines = [];

  for (const [key, value] of fd.entries()) {
    if (key === 'company_website' || key === 'consent' || key === 'form' || !String(value).trim()) continue; // honeypot
    const field = form.querySelector(`[name="${CSS.escape(key)}"]`);
    const label = field?.closest('.field')?.querySelector('.field__label')?.textContent
      ?.replace(/\s*\*\s*$/, '').trim() || key;
    lines.push(`${label}: ${value}`);
  }

  return lines.join('\n');
}

function initForms() {
  // "Enquire" links on the price list carry the package along.
  const wanted = new URLSearchParams(location.search).get('package');
  const choice = $('select[name="package"]');
  if (wanted && choice && [...choice.options].some((o) => o.value === wanted)) choice.value = wanted;

  $$('form[data-brief]').forEach((form) => {
    const status = form.querySelector('[data-form-status]');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Honeypot: a filled hidden field means a bot.
      if (form.querySelector('[name="company_website"]')?.value) return;

      if (!form.reportValidity()) return;

      const submit = form.querySelector('[type="submit"]');
      submit?.setAttribute('disabled', '');
      let error = 'We could not reach the website.';
      try {
        const res = await fetch(form.dataset.endpoint, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });
        const answer = await res.json().catch(() => ({}));
        error = answer.ok ? '' : answer.error || 'We could not save that.';
      } catch { /* no connection: the message above stands */ }
      submit?.removeAttribute('disabled');
      renderStatus(status, form, error);
      if (!error) form.reset();
    });
  });
}

function renderStatus(host, form, error) {
  if (!host) return;
  const box = document.createElement('div');
  box.className = 'notice';
  box.setAttribute('role', error ? 'alert' : 'status');
  box.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${error ? 'M9 4v6M9 13.6v.1' : 'M3 9.5 7 13.5 15 5'}"/></svg><div><p><strong></strong> <span></span></p></div>`;
  const [title, text] = [box.querySelector('strong'), box.querySelector('span')];

  if (!error) {
    title.textContent = 'Received.';
    text.textContent = form.elements.form?.value === 'check'
      ? 'We will send you your AI presence check within 24 hours.'
      : 'We will reply within 24 hours.';
  } else {
    title.textContent = 'That did not send.';
    text.textContent = `${error} Nothing you typed is lost. You can try again, or call us on `;
    const call = $('.contact-row a[href^="tel:"], .form__note a[href^="tel:"], .footer a[href^="tel:"]');
    if (call) { text.append(call.cloneNode(true), '.'); } else text.textContent = `${error} Nothing you typed is lost. Please try again.`;

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn btn--ghost btn--sm';
    copy.innerHTML = '<span class="btn__label">Copy what I wrote</span>';
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(serialiseBrief(form)); copy.firstElementChild.textContent = 'Copied'; }
      catch { copy.firstElementChild.textContent = 'Please copy it from the form'; }
    });
    const row = document.createElement('p');
    row.className = 'brief-actions';
    row.append(copy);
    box.lastElementChild.append(row);
  }

  host.replaceChildren(box);
  host.hidden = false;
  host.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
}

/* --- Rupees or dollars --------------------------------------------------------- */

/* The page head has already chosen one and CSS hides the other. Only the plan
   list in the contact form needs a hand, because an option cannot hold markup. */
function initCurrency() {
  const money = document.documentElement.dataset.currency;
  $$('option[data-inr]').forEach((o) => { o.textContent = o.dataset[money] || o.textContent; });
}

/* --- The star in the footer's wordmark --------------------------------------- */

function initStar() {
  const mark = $('.footer__mark');
  if (!mark || !('IntersectionObserver' in window)) return;
  const watch = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    try {
      const { mountStar } = await import(`./star.js${V}`);
      if (!mark.complete) await mark.decode();
      mountStar(mark, { moving: !reduced.matches });
    } catch (_) { /* the flat star in the picture stays */ }
  }, { rootMargin: '500px' });
  watch.observe(mark);
}

/* --- Snow in the footer, until the date the page gives ------------------------ */

function initSnow() {
  const footer = $('.footer[data-snow-until]');
  const mark = $('.footer__mark');
  if (!footer || !mark || !('ResizeObserver' in window)) return;
  const now = new Date(), two = (n) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`; // the visitor's own day
  if (today > footer.dataset.snowUntil) return;
  const watch = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    try {
      const [{ mountSnow }, { sculpture }] = await Promise.all([import(`./snow.js${V}`), import(`./art.js${V}`)]);
      if (!mark.complete) await mark.decode();
      mountSnow(footer, mark, { sculpture, moving: !reduced.matches });
    } catch (_) { /* a footer without snow */ }
  }, { rootMargin: '600px' });
  watch.observe(footer);
}

/* --- The commitments, as pieces made of blocks -------------------------------- */

function initArt() {
  const pieces = $$('canvas[data-art]');
  if (!pieces.length || !('IntersectionObserver' in window)) return;
  const watch = new IntersectionObserver(async (seen) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    watch.disconnect();
    try {
      const { mountArt } = await import(`./art.js${V}`);
      window.artisanArt = mountArt(pieces, { still: reduced.matches });
    } catch (_) { /* the words say it without the pictures */ }
  }, { rootMargin: '700px' });
  watch.observe(pieces[0]);
}

/* --- Footer year ------------------------------------------------------------ */

function initYear() {
  const y = String(new Date().getFullYear());
  $$('[data-year]').forEach((el) => { el.textContent = y; });
}

/* --- Boot -------------------------------------------------------------------- */

function boot() {
  initSmoothScroll();
  initAnchors();
  initNav();
  initDrawer();
  initPops();
  initReveals();
  initSheen();
  initMagnetic();
  initFaq();
  initOpening();
  initWorld();
  initForms();
  initCurrency();
  initStar();
  initArt();
  initSnow();
  initYear();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
