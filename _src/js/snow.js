/* ==========================================================================
   Artisan Kode — Winter in the footer
   A bank of snow under the wordmark, a small snowman between its two words and
   a light snowfall behind the links, all in the site's printed blocks. main.js
   loads this only until the date in `data-snow-until` (build.ps1, $SnowUntil).

   The bank is drawn once. Only the flakes move, thirty times a second, and only
   while the footer is on screen. With reduced motion nothing moves.
   ========================================================================== */

const BASELINE = 0.76;       // where the wordmark's letters stand, down its height
const GAP = [0.522, 0.594];  // the space between its two words, across its width
const ROWS = 4;              // how deep the bank is, in blocks
const TOP = [250, 246, 255];
const DOWN = [[222, 210, 240], [176, 148, 208], [112, 66, 146], [58, 26, 88], [26, 12, 42]];

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function chance(a) {
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function layer(name, host) {
  const c = document.createElement('canvas');
  c.className = name;
  c.setAttribute('aria-hidden', 'true');
  host.append(c);
  return [c, c.getContext('2d')];
}

export function mountSnow(footer, mark, { sculpture, moving = true }) {
  footer.classList.add('has-snow');
  const [sky, air] = layer('snow snow--fall', footer);
  const [doll] = layer('snow snow--man', footer);
  const [ledge, shelf] = layer('snow snow--bank', footer);
  const [bank, ground2d] = layer('snow snow--bank', footer);
  const man = sculpture(doll, 'snowman');
  let W = 0, H = 0, ground = 0, flakes = [];

  function lay() {
    const f = footer.getBoundingClientRect(), m = mark.getBoundingClientRect(), row = footer.querySelector('.footer__bottom').getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    W = f.width; H = f.height;
    const base = m.top - f.top + m.height * BASELINE, u = Math.max(7, Math.min(18, W / 105)), step = u * 0.44;
    const rise = u * 5, small = W < 700, tall = row.top - f.top - base + rise + (small ? 2 : 12);
    bank.style.cssText = `top:${base - rise}px;height:${tall}px`;
    bank.style.maskImage = 'linear-gradient(#000 78%, transparent)';
    bank.width = Math.round(W * ratio); bank.height = Math.round(tall * ratio);
    let g = ground2d;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    ledge.style.display = 'none';

    const rnd = chance(77), cols = Math.ceil(W / u) + 1, from = m.left - f.left, mid = from + m.width * (GAP[0] + GAP[1]) / 2;
    const shape = (x, k) => {
      const out = Math.max(from + m.width * 0.025 - x, x - from - m.width * 0.975, 0) / u;      // drifts beside the wordmark
      const by = Math.abs(x - mid) / (m.width * (GAP[1] - GAP[0]) / 2);                    // a small mound for the snowman
      const roll = Math.sin(x / u * 0.19 + k * 0.5) * 0.6 + Math.sin(x / u * 0.077 + 2 + k * 0.3) * 0.7 - 0.35;
      return Math.min(3.6, out * 0.34) + (by < 1 && !small ? 0.5 : 0) + Math.min(k * 0.42, k ? roll * (0.5 + k * 0.32) : 0);
    };
    const cell = (x, y, w, h, tone, n) => {
      g.fillStyle = `rgb(${mix(tone, [20, 8, 34], 0.42).join()})`;
      g.fillRect(x, y, w + 0.4, h + 0.4);
      const p = w / n, q = Math.max(1, Math.round(h / p)), r = h / q, gap = Math.max(0.5, u * 0.045);
      g.fillStyle = `rgb(${tone.join()})`;
      for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) g.fillRect(x + i * p + gap / 2, y + j * r + gap / 2, p - gap, r - gap);
    };
    const n = u > 12 ? 3 : 2;
    for (let k = 0; k < ROWS; k++) for (let i = 0; i < cols; i++) {
      const x = i * u, up = Math.round(shape(x + u / 2, k) * 2) / 2, y = rise + k * step - up * u;
      cell(x, y, u, step, mix(TOP, DOWN[0], rnd() * 0.35 + (ROWS - 1 - k) * 0.05), n);
      const last = k === ROWS - 1, deep = Math.ceil((tall - y - step) / u);
      for (let j = 0; j < (last ? deep : 3); j++) {
        const t = Math.min(0.999, (j + rnd() * 0.7) / Math.max(4, deep)) * (DOWN.length - 1), a = Math.floor(t);
        if (last && j > 1 && (rnd() < (j / deep - 0.4) * 1.5)) continue; // it dissolves into the dark
        cell(x, y + step + j * u, u, u, mix(DOWN[a], DOWN[a + 1], t - a), n);
      }
    }

    // The snowman stands in the space between the two words, a little in the snow.
    // That space is too narrow on a phone: there he stands beside the phone
    // number, on a ledge of snow along the line under it.
    let room = m.width * (GAP[1] - GAP[0]) * 1.42, left = mid - room / 2, foot = base + u * 0.9;
    if (small) {
      const line = footer.querySelector('.footer__reach').getBoundingClientRect(), v = 6, wide = line.width;
      room = Math.min(88, wide * (wide < 300 ? 0.18 : 0.23), (line.bottom - footer.querySelector('.footer__line').getBoundingClientRect().bottom) / 1.2); left = line.right - f.left - room - 6; foot = line.bottom - f.top + 5;
      ledge.style.cssText = `left:${line.left - f.left}px;width:${wide}px;top:${foot - 4 - v * 2}px;height:${v * 4}px`;
      ledge.width = Math.round(wide * ratio); ledge.height = Math.round(v * 4 * ratio);
      g = shelf; g.setTransform(ratio, 0, 0, ratio, 0, 0);
      for (let i = 0; i * v < wide - 1; i++) {
        const x = i * v, near = Math.max(0, 1 - Math.abs(x - (left + room / 2 - line.left + f.left)) / (room * 0.75));
        const up = Math.round((Math.sin(i * 0.23) * 0.3 + 0.35 + near * 0.9) * 2) / 2 * Math.min(1, i / 9), y = v * 2 - up * v;
        cell(x, y, v, v * 0.5, mix(TOP, DOWN[0], rnd() * 0.4), 2);
        for (let j = 0; y + v * (j + 0.5) < v * 2.4; j++) cell(x, y + v * (j + 0.5), v, v, mix(DOWN[0], DOWN[1], Math.min(1, rnd() * 0.5 + j * 0.4)), 2);
      }
    }
    const high = room * 1.2;
    doll.style.cssText = `left:${left}px;top:${foot - high}px;width:${room}px;height:${high}px`;
    man.fit();

    sky.width = Math.round(W); sky.height = Math.round(H);
    ground = base + u * 0.5;
    const many = Math.round(Math.min(64, 16 + W / 34));
    flakes = Array.from({ length: many }, () => ({ x: rnd() * W, y: rnd() * ground, s: 1.5 + rnd() * rnd() * 3, v: 14 + rnd() * 22, w: rnd() * 6.3, a: 0.25 + rnd() * 0.5 }));
    fall(0);
  }

  function fall(dt) {
    air.clearRect(0, 0, W, H);
    air.fillStyle = '#EFE6FF';
    for (const f of flakes) {
      f.y += f.v * dt; f.w += dt * 0.7;
      if (f.y > ground) { f.y = 0; f.x = Math.random() * W; }
      air.globalAlpha = f.a * Math.min(1, f.y / 90);
      air.fillRect(f.x + Math.sin(f.w) * 9, f.y, f.s, f.s);
    }
  }

  lay();
  let width = innerWidth;
  // The letters load late and the text can wrap, so the bank follows the footer's size.
  new ResizeObserver(() => {
    if (footer.offsetHeight === Math.round(H) && innerWidth === width) return;
    width = innerWidth; lay(); if (built) man.draw(1);
  }).observe(footer);

  let built = !moving, seen = false, t0 = 0, before = 0, running = false;
  if (!moving) { man.draw(1); return; }
  function frame(now) {
    if (!seen) { running = false; return; }
    requestAnimationFrame(frame);
    if (now - before < 32) return;
    fall(Math.min(0.1, (now - before) / 1000)); before = now;
    if (!built && t0) { const t = Math.min(1, (now - t0) / 2200); man.draw(t); built = t >= 1; }
  }
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !running) { running = true; before = performance.now(); requestAnimationFrame(frame); }
  }).observe(footer);
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { t0 = performance.now(); me.disconnect(); } }, { threshold: 0.6 }).observe(doll);
}
