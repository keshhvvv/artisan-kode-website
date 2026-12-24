/* ==========================================================================
   Artisan Kode — Winter in the footer
   A bank of snow under the wordmark, a small snowman between its two words and
   a light snowfall behind the links, all in the site's printed blocks. main.js
   loads this only until the date in `data-snow-until` (build.ps1, $SnowUntil).

   He watches the mouse, or a finger. The more it moves, the harder it snows, and
   the snow piles up on the drifts at the sides; left alone it eases off again.

   The bank is drawn once. Everything else moves only while the footer is on
   screen, and with reduced motion not at all.
   ========================================================================== */

const BASELINE = 0.76;       // where the wordmark's letters stand, down its height
const GAP = [0.523, 0.611];  // the space between its two words, across its width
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
  let W = 0, H = 0, ground = 0, flakes = [], light = 0, words = [], drifts = [], block = 0, eyes = [0, 0];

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
    let room = m.width * (GAP[1] - GAP[0]) * 1.12, left = mid - room * 0.52, foot = base + 2 + room * 0.192;
    if (small) {
      const line = footer.querySelector('.footer__reach').getBoundingClientRect(), v = 6, wide = line.width;
      room = Math.min(108, wide * (wide < 300 ? 0.2 : 0.28), (line.bottom - footer.querySelector('.footer__line').getBoundingClientRect().bottom) / 1.2); left = line.right - f.left - room; foot = line.bottom - f.top + 12;
      ledge.style.cssText = `left:${line.left - f.left}px;width:${wide}px;top:${foot - 11 - v * 2}px;height:${v * 4}px`;
      ledge.width = Math.round(wide * ratio); ledge.height = Math.round(v * 4 * ratio);
      g = shelf; g.setTransform(ratio, 0, 0, ratio, 0, 0);
      for (let i = 0; i * v < wide - 1; i++) {
        const x = i * v, near = Math.max(0, 1 - Math.abs(x - (left + room / 2 - line.left + f.left)) / (room * 0.75));
        const up = Math.round((Math.sin(i * 0.23) * 0.3 + 0.35 + near * 0.9) * 2) / 2 * Math.min(1, i / 9), y = v * 2 - up * v;
        cell(x, y, v, v * 0.5, mix(TOP, DOWN[0], rnd() * 0.4), 2);
        for (let j = 0; y + v * (j + 0.5) < v * 2.4; j++) cell(x, y + v * (j + 0.5), v, v, mix(DOWN[0], DOWN[1], Math.min(1, rnd() * 0.5 + j * 0.4)), 2);
      }
    }
    const high = room * 1.28;
    doll.style.cssText = `left:${left}px;top:${foot - high}px;width:${room}px;height:${high}px`;
    man.fit();

    sky.width = Math.round(W); sky.height = Math.round(H);
    ground = base + u * 0.5;
    eyes = [left + room / 2, foot - high * 0.62];
    // The first `light` flakes always fall; the rest join in as it snows harder.
    light = Math.round(Math.min(64, 16 + W / 34));
    flakes = Array.from({ length: light + Math.round(Math.min(760, 90 + W / 3)) }, (_, i) => ({ x: rnd() * W, y: rnd() * ground, s: 1.5 + rnd() * rnd() * (i < light ? 3 : 5), v: 14 + rnd() * 22, w: rnd() * 6.3, a: (i < light ? 0.25 : 0.4) + rnd() * 0.45, on: i < light ? 1 : 0 }));
    // Behind the words the flakes are fainter, so that heavy snow never hides them.
    words = [...footer.querySelectorAll('.footer__reach > *, .footer__col')].map((e) => {
      const q = document.createRange(); q.selectNodeContents(e);
      const b = q.getBoundingClientRect();
      return [b.left - f.left - 6, b.top - f.top - 4, b.right - f.left + 6, b.bottom - f.top + 4];
    });
    // The drifts beside the wordmark, one entry a column: where it is, its top, and what has piled up.
    block = u;
    drifts = Array.from({ length: cols }, (_, i) => {
      const x = i * u, free = x + u < from + m.width * 0.02 || x > from + m.width * 0.98;
      return { x, y: base - Math.round(shape(x + u / 2, 0) * 2) / 2 * u, free, up: 0, tone: mix(TOP, DOWN[0], rnd() * 0.4) };
    });
    fall(0, 0, 0);
  }

  function pile(x) {
    const i = Math.floor(x / block), d = drifts[i];
    if (!d?.free || d.up >= 2.4) return;
    const top = (n) => n && n.y - n.up * block;
    // Snow rolls to the lower neighbour, so the pile stays a mound.
    const low = [drifts[i - 1], drifts[i + 1]].filter((n) => n?.free && top(n) > top(d) + block * 0.4).sort((p, q) => top(q) - top(p))[0];
    (low || d).up += 0.12;
  }

  function fall(dt, stir, wind) {
    air.clearRect(0, 0, W, H);
    const many = light + stir * (flakes.length - light);
    air.fillStyle = '#EFE6FF';
    flakes.forEach((f, i) => {
      f.on = Math.max(0, Math.min(1, f.on + (i < many ? 2.5 : -0.9) * dt));
      if (!f.on) return;
      f.y += f.v * dt * (1 + stir * 1.9); f.x += wind * dt * (0.5 + f.s * 0.25); f.w += dt * 0.7;
      if (f.x < -12) f.x += W + 24; else if (f.x > W + 12) f.x -= W + 24;
      const x = f.x + Math.sin(f.w) * 9;
      const d = drifts[Math.floor(x / block)], floor = d?.free ? d.y - d.up * block + 2 : ground;
      if (f.y > floor) { if (stir > 0.12) pile(x); f.y = 0; f.x = Math.random() * W; return; }
      const near = words.some((b) => x > b[0] && x < b[2] && f.y > b[1] && f.y < b[3]);
      air.globalAlpha = f.a * f.on * Math.min(1, f.y / 90) * (near ? 0.4 : 1);
      air.fillRect(x, f.y, f.s, f.s);
    });
    air.globalAlpha = 1;
    for (const d of drifts) if (d.up) {
      air.fillStyle = `rgb(${d.tone.join()})`;
      air.fillRect(d.x + 0.5, d.y - d.up * block, block - 1, d.up * block + 2);
    }
  }

  lay();
  let width = innerWidth;
  // The letters load late and the text can wrap, so the bank follows the footer's size.
  new ResizeObserver(() => {
    if (footer.offsetHeight === Math.round(H) && innerWidth === width) return;
    width = innerWidth; lay(); if (built) pose();
  }).observe(footer);

  let built = !moving, seen = false, t0 = 0, before = 0, running = false;
  let stir = 0, wind = 0, aim = [0, 0], turn = [0, 0], shut = 0, blink = 0;
  function pose() { man.draw(1, turn[0] * 0.24, turn[1] * -0.1, { x: turn[0], y: turn[1], open: 1 - shut }); }
  if (!moving) { pose(); return; }

  function frame(now) {
    if (!seen) { running = false; return; }
    requestAnimationFrame(frame);
    const gone = now - before;
    if (gone < (stir > 0.03 ? 14 : 32) && built && Math.hypot(aim[0] - turn[0], aim[1] - turn[1]) < 0.01) return;
    const dt = Math.min(0.1, gone / 1000); before = now;
    stir *= Math.exp(-dt / 1.9); wind *= Math.exp(-dt / 0.9);
    if (stir < 0.004) stir = 0;
    fall(dt, stir, wind);
    if (!built) {
      if (t0) { const t = Math.min(1, (now - t0) / 2200); man.draw(t); built = t >= 1; blink = now + 2500; }
      return;
    }
    const k = 1 - Math.exp(-dt * 11), was = turn[0] + turn[1] * 3 + shut * 7;
    turn = turn.map((v, i) => v + (aim[i] - v) * k);
    if (now > blink + 170) blink = now + 2600 + Math.random() * 3200;
    shut = now > blink ? Math.sin((now - blink) / 170 * Math.PI) : 0;
    if (Math.abs(turn[0] + turn[1] * 3 + shut * 7 - was) > 0.002) pose();
  }

  // Where the pointer is: his eyes go there, and its movement stirs the snow.
  let at = null, rest = 0;
  function follow(x, y, mouse) {
    if (!seen) return;
    const f = footer.getBoundingClientRect(), dx = x - f.left - eyes[0], dy = f.top + eyes[1] - y, far = Math.hypot(dx, dy) || 1;
    const much = Math.min(1, far / 110);
    aim = [dx / far * much, dy / far * much];
    if (at && y > f.top) {
      stir = Math.min(1, stir + Math.min(160, Math.hypot(x - at[0], y - at[1])) / 1500);
      wind = Math.max(-170, Math.min(170, wind + (x - at[0]) * 0.7));
    }
    at = [x, y];
    clearTimeout(rest);
    if (!mouse) rest = setTimeout(() => { aim = [0, 0]; at = null; }, 1800); // no finger to watch: he looks ahead again
  }
  const quiet = { passive: true };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') follow(e.clientX, e.clientY, true); }, quiet);
  document.documentElement.addEventListener('pointerleave', () => { aim = [0, 0]; at = null; });
  addEventListener('touchstart', (e) => { at = null; follow(e.touches[0].clientX, e.touches[0].clientY); if (seen) stir = Math.min(1, stir + 0.3); }, quiet);
  addEventListener('touchmove', (e) => follow(e.touches[0].clientX, e.touches[0].clientY), quiet);
  let down = scrollY;
  addEventListener('scroll', () => { if (seen) stir = Math.min(0.8, stir + Math.min(80, Math.abs(scrollY - down)) / 2200); down = scrollY; }, quiet);

  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !running) { running = true; before = performance.now(); requestAnimationFrame(frame); }
  }).observe(footer);
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { t0 = performance.now(); me.disconnect(); } }, { threshold: 0.6 }).observe(doll);
}
