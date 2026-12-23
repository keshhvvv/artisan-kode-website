/* ==========================================================================
   Artisan Kode — The opening story
   A silent loop above the home headline. Someone asks an AI for a dentist and
   one clinic is left out. We see why, its facts are put right, the star lights.

   It is drawn here and not in the HTML, so that no crawler or screen reader
   takes the invented clinics for real ones. It never shows the clinic being
   named by the AI, because nobody can promise that.
   ========================================================================== */

const QUESTION = 'Best dentist near Golf Course Road?';
const NAMED = ['Pearl & Pine Dental', 'Molar House', 'Little Fern Dentistry'];
const FACTS = [
  ['Three different opening hours', 'Open till 8 pm, Monday to Saturday'],
  ['Prices inside a picture', 'Root canal from \u20B96,000'],
  ['Reviews without a reply', 'Every review answered'],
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
  const typed = el('span', '', QUESTION);
  ask.append(typed);
  top.append(ask, el('p', 'story__now', 'Same clinic. Now AI can read it.'));

  const card = el('div', 'story__card');
  const list = el('ol', 'story__named');
  NAMED.forEach((n) => list.append(el('li', '', n)));
  const you = el('p', 'story__you');
  const state = el('span', 'story__state');
  state.append(el('i', '', 'Not mentioned'), el('i', '', 'Clear to read'));
  you.append(el('b', '', 'Your clinic'), state);
  const facts = el('ul', 'story__facts');
  FACTS.forEach(([bad, good]) => {
    const li = el('li');
    li.append(el('span', '', bad), el('span', '', good));
    facts.append(li);
  });
  card.append(list, you, facts);
  show.append(top, card);

  const foot = el('div', 'story__foot');
  const button = el('button', 'story__pause');
  button.type = 'button';
  foot.append(button, el('p', '', 'An illustration. The clinics are invented.'));
  stage.append(show, foot);
  return { stage, typed, button };
}

export function mountStory(scene, { moving = true } = {}) {
  const { stage, typed, button } = draw();
  scene.querySelector('.arrive__pin').prepend(stage);
  scene.classList.add('has-story');
  const panel = stage.querySelector('.story__show');

  let t = 0, last = 0, raf = 0, paused = false, inView = true, fits = true, beat = '';

  function show() {
    // On a very short screen the panel has no room (see the CSS): just the lit star.
    const now = fits ? BEATS.findLast(([from]) => t >= from)[1] : 'fix';
    if (now !== beat) { beat = now; scene.dataset.beat = beat; }
    scene.classList.toggle('is-shining', t >= SHINE && t < LIT[1]);
    const part = Math.min(Math.max((t - TYPED[0]) / (TYPED[1] - TYPED[0]), 0), 1);
    const text = QUESTION.slice(0, Math.round(QUESTION.length * part));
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
    t = (t + (last ? Math.min((now - last) / 1000, 0.1) : 0)) % LENGTH;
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
  window.artisanStory = { still(s) { paused = true; label(); sync(); t = s; show(); } };
}
