/* The live AI Presence Check. Talks to /api/check.php, one step at a time, so
   each part of the result appears as soon as it is ready. */

const API = '/api/check.php';
const QUESTIONS = ['best', 'about'];

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/* A preview has no server behind it, so it shows an example, marked as one. */
const isPreview = () => window.artisanPreview === true || ['localhost', '127.0.0.1'].includes(location.hostname);

async function call(data) {
  const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out) throw new Error(out?.error || 'The check could not be reached. Please try again in a few minutes.');
  return out;
}

export function initCheck(root) {
  const form = root.querySelector('[data-check-form]');
  const result = root.querySelector('[data-check-result]');
  const button = form.querySelector('[type="submit"]');
  const label = button.querySelector('.btn__label');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const who = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));

    button.disabled = true;
    label.textContent = 'Checking';
    result.replaceChildren(el('p', 'check__wait', who.website ? 'Opening your website' : 'Getting the questions ready'));
    result.setAttribute('aria-busy', 'true');
    result.hidden = false;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start' });

    try {
      const preview = isPreview();
      const { sample } = preview ? await import('./check-sample.js') : {};
      await show(result, preview ? sample.who : who, preview ? sample.call : call, preview);
    } catch (err) {
      result.replaceChildren(el('p', 'check__fail', err.message));
    } finally {
      result.removeAttribute('aria-busy');
      button.disabled = false;
      label.textContent = 'Run it again';
    }
  });
}

async function show(host, who, ask, preview) {
  const first = await ask({ step: 'site', ...who });
  host.replaceChildren();

  if (preview) {
    host.append(el('p', 'check__sample', 'This is an example with a made-up business. The real check runs once the website is on its server.'));
  }
  host.append(el('h2', 'check__name', who.business));

  const site = el('section', 'check__site');
  host.append(site);
  renderSite(site, first.site);

  const said = el('section', 'check__said');
  host.append(said);
  said.append(el('h3', '', 'What the assistants say'));
  if (!first.engines.length) {
    said.append(el('p', 'check__note', first.why === 'limit'
      ? 'Today\u2019s free questions to the assistants are used up. Come back tomorrow, or ask us for a detailed check below.'
      : 'The questions to the assistants are not switched on at the moment. Ask us for a detailed check below and we will put them by hand.'));
  } else {
    const jobs = [];
    for (const engine of first.engines) {
      const box = el('div', 'check__engine');
      box.append(el('h4', '', engine.name));
      said.append(box);
      for (const question of QUESTIONS) {
        const card = el('article', 'check__answer');
        card.append(el('p', 'check__wait', question === 'best' ? 'Asking who it recommends' : 'Asking what it knows about you'));
        box.append(card);
        jobs.push(ask({ step: 'ask', id: first.id, engine: engine.key, question, business: who.business, trade: who.trade, city: who.city })
          .then((reply) => renderAnswer(card, reply, question, who, engine))
          .catch(() => card.replaceChildren(el('p', 'check__note', `${engine.name} did not answer this time. That says nothing about your business.`))));
      }
    }
    await Promise.all(jobs);
    said.append(el('p', 'check__note', 'These answers were written by the assistants just now. They can be wrong, and they change from one day and one person to the next.'));
  }

  const next = el('p', 'check__next');
  const link = el('a', 'btn btn--ghost', 'Book a free check by a person');
  link.href = '#request';
  link.addEventListener('click', () => {
    // Carry over what has already been typed.
    for (const [to, from] of [['business', 'business'], ['sector', 'trade'], ['website', 'website']]) {
      const field = document.querySelector(`#request [name="${to}"]`);
      if (field && !field.value && !preview) field.value = to === 'website' && who[from] && !/^https?:/i.test(who[from]) ? `https://${who[from]}` : who[from];
    }
  });
  next.append(link);
  host.append(next);
}

function renderSite(host, site) {
  host.append(el('h3', '', 'What a machine finds on your website'));
  if (!site) {
    host.append(el('p', 'check__note', 'You did not give a website, so there was nothing to read. Assistants can still learn about you from Google and from directories, but a page of your own is the one place you control.'));
    return;
  }
  if (site.error) {
    host.append(el('p', 'check__fail', site.error));
    return;
  }
  const score = el('p', 'check__score');
  score.append(el('strong', '', String(site.score)), el('span', '', ` out of 100 for ${site.host}`));
  host.append(score, el('p', 'check__note', 'Our own score for how easily a machine can read your front page. It does not predict whether an assistant will name you.'));
  const list = (items, title, cls) => {
    if (!items.length) return;
    const box = el('div', cls);
    box.append(el('h4', '', title));
    const ul = el('ul');
    items.forEach((c) => ul.append(el('li', '', c.text)));
    box.append(ul);
    cols.append(box);
  };
  const cols = el('div', 'check__cols');
  const bad = site.checks.filter((c) => !c.ok).sort((a, b) => b.points - a.points);
  list(bad, 'Worth fixing, most useful first', 'check__bad');
  list(site.checks.filter((c) => c.ok), 'Already right', 'check__good');
  host.append(cols);
}

function renderAnswer(card, reply, question, who, engine) {
  card.replaceChildren();
  if (question === 'best' && typeof reply.named === 'boolean') {
    card.append(el('p', `check__verdict ${reply.named ? 'is-named' : ''}`, reply.named
      ? `${engine.name} named ${who.business} in this answer.`
      : `${engine.name} did not name ${who.business} in this answer.`));
  }
  const asked = el('p', 'check__asked');
  asked.append(el('span', '', 'We asked: '), reply.prompt);
  card.append(asked, prose(reply.text));

  if (reply.links.length) {
    const more = el('p', 'check__links');
    more.append(el('span', '', 'Sources: '));
    reply.links.forEach((l, i) => { if (i) more.append(', '); more.append(anchor(l.url, l.title)); });
    card.append(more);
  }
  if (reply.suggest) {
    // Google's own search suggestions, shown as Google supplies them. The
    // frame keeps their styles and markup away from this page.
    const f = el('iframe', 'check__suggest');
    f.title = 'Google search suggestions';
    f.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    f.srcdoc = `<base target="_blank"><style>body{margin:0}</style>${reply.suggest}`;
    card.append(f);
  }
}

function anchor(url, text) {
  const a = el('a', '', text);
  if (/^https?:\/\//i.test(url)) a.href = url;
  a.target = '_blank';
  a.rel = 'noopener nofollow';
  return a;
}

/* Assistants answer in light Markdown. Everything becomes text nodes, bold and
   links; nothing they write is ever treated as HTML. */
function prose(text) {
  const box = el('div', 'check__prose');
  let list = null;
  for (const raw of text.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const item = line.match(/^(?:[-*\u2022]|(\d+)[.)])\s+(.*)$/);
    if (item) {
      const kind = item[1] ? 'OL' : 'UL';
      if (list?.tagName !== kind) { list = el(kind.toLowerCase()); if (item[1]) list.start = Number(item[1]); box.append(list); }
      inline(list.appendChild(el('li')), item[2]);
    } else {
      list = null;
      inline(box.appendChild(el('p')), line.replace(/^#+\s*/, ''));
    }
  }
  return box;
}

function inline(host, text) {
  const mark = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let at = 0;
  for (const m of text.matchAll(mark)) {
    host.append(text.slice(at, m.index));
    if (m[1]) inline(host.appendChild(el('strong')), m[1]);
    else host.append(anchor(m[3], m[2]));
    at = m.index + m[0].length;
  }
  host.append(text.slice(at));
}
