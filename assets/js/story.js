/* ==========================================================================
   Artisan Kode — The opening story
   A silent loop above the home headline. Someone asks an AI for a local
   business and one is left out. We see why, its facts are put right, the star lights.

   It is drawn here and not in the HTML, so that no crawler or screen reader
   takes the invented businesses for real ones. It never shows the business being
   named by the AI, because nobody can promise that.
   ========================================================================== */

/* One of these plays each time round. The names are invented. */
const STORIES = [
  {
    question: 'Best interior designer in Gurgaon?',
    named: ['Teak & Linen Studio', 'Plumbline Rooms', 'Quiet Corner Interiors'],
    facts: [
      ['Two old phone numbers online', 'One phone number everywhere'],
      ['Prices inside a picture', 'Room design from \u20B945,000'],
      ['Reviews without a reply', 'Every review answered'],
    ],
  },
  {
    question: 'Good family restaurant in Noida?',
    named: ['Copper Ladle Kitchen', 'Table Nineteen', 'Saffron Step'],
    facts: [
      ['Three different opening hours', 'Open till 11 pm, every day'],
      ['Menu inside a picture', 'Family thali from \u20B9350'],
      ['Reviews without a reply', 'Every review answered'],
    ],
  },
  {
    question: 'Who supplies packaging boxes in NCR?',
    named: ['Brown Kite Boxes', 'Tall Crate Packaging', 'Fold & Tuck Cartons'],
    facts: [
      ['Old address on two listings', 'One address everywhere'],
      ['Price list inside a PDF', 'Printed boxes from \u20B918'],
      ['No word on delivery areas', 'Delivers across Delhi NCR'],
    ],
  },
  {
    question: 'Best dentist near Golf Course Road?',
    named: ['Pearl & Pine Dental', 'Molar House', 'Little Fern Dentistry'],
    facts: [
      ['Three different opening hours', 'Open till 8 pm, Monday to Saturday'],
      ['Prices inside a picture', 'Root canal from \u20B96,000'],
      ['Reviews without a reply', 'Every review answered'],
    ],
  },
];

/* Seconds at which each part begins. */
const BEATS = [[0, 'ask'], [1.8, 'answer'], [3.4, 'missing'], [5.0, 'why'], [7.0, 'fix'], [12.0, 'rest']];
const LENGTH = 12.8;
const TYPED = [0.3, 1.5];
const LIT = [7.0, 12.0];
const SHINE = 10; // On a phone the card steps aside here, so the star is seen whole.

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

function draw() {
  const stage = el('div', 'story');
  const show = el('div', 'story__show');
  show.setAttribute('aria-hidden', 'true');

  const top = el('div', 'story__top');
  const ask = el('p', 'story__ask');
  const typed = el('span');
  ask.append(typed);
  top.append(ask, el('p', 'story__now', 'Same business. Now AI can read it.'));

  const card = el('div', 'story__card');
  const list = el('ol', 'story__named');
  const you = el('p', 'story__you');
  const state = el('span', 'story__state');
  state.append(el('i', '', 'Not mentioned'), el('i', '', 'Clear to read'));
  you.append(el('b', '', 'Your business'), state);
  const facts = el('ul', 'story__facts');
  card.append(list, you, facts);
  show.append(top, card);

  const foot = el('div', 'story__foot');
  const button = el('button', 'story__pause');
  button.type = 'button';
  foot.append(button, el('p', '', 'An illustration. The names are invented.'));
  stage.append(show, foot);

  function tell({ named, facts: pairs }) {
    list.replaceChildren(...named.map((n) => el('li', '', n)));
    facts.replaceChildren(...pairs.map(([bad, good]) => {
      const li = el('li');
      li.append(el('span', '', bad), el('span', '', good));
      return li;
    }));
  }
  return { stage, typed, button, tell };
}

export function mountStory(scene, { moving = true } = {}) {
  const { stage, typed, button, tell } = draw();
  scene.querySelector('.arrive__pin').prepend(stage);
  scene.classList.add('has-story');
  const panel = stage.querySelector('.story__show');

  let t = 0, last = 0, raf = 0, paused = false, inView = true, fits = true, beat = '', part = 0;
  tell(STORIES[part]);

  function show() {
    // On a very short screen the panel has no room (see the CSS): just the lit star.
    const now = fits ? BEATS.findLast(([from]) => t >= from)[1] : 'fix';
    if (now !== beat) { beat = now; scene.dataset.beat = beat; }
    scene.classList.toggle('is-shining', t >= SHINE && t < LIT[1]);
    const { question } = STORIES[part];
    const done = Math.min(Math.max((t - TYPED[0]) / (TYPED[1] - TYPED[0]), 0), 1);
    const text = question.slice(0, Math.round(question.length * done));
    if (typed.textContent !== text) typed.textContent = text;
    window.artisanWorld?.ignite(!fits || (t >= LIT[0] && t < LIT[1]) ? 1 : 0);
  }

  new ResizeObserver(() => { fits = panel.clientHeight > 0; show(); }).observe(stage);

  if (!moving) {
    // Reduced motion: hold on the picture that asks the headline's question.
    t = 4; show(); button.remove();
    return;
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    t += last ? Math.min((now - last) / 1000, 0.1) : 0;
    if (t >= LENGTH) { t = 0; part = (part + 1) % STORIES.length; tell(STORIES[part]); }
    last = now;
    show();
  }
  function sync() {
    cancelAnimationFrame(raf);
    last = 0;
    if (!paused && inView && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function label() {
    button.setAttribute('aria-label', paused ? 'Play the opening animation' : 'Pause the opening animation');
    button.classList.toggle('is-paused', paused);
  }

  button.addEventListener('click', () => { paused = !paused; label(); sync(); });
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  label(); show(); sync();

  // For checking one exact moment.
  window.artisanStory = { still(s, n = 0) { paused = true; label(); sync(); part = n; tell(STORIES[n]); t = s; show(); } };
}
