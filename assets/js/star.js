/* ==========================================================================
   Artisan Kode — The star over the "i"

   The large wordmark in the footer is a picture. This lays a cut-gem copy of
   its star exactly over the flat one: same points, same place, now with depth.
   It leans toward the mouse, turns when dragged and spins when tapped, then
   settles facing forward so the logo always reads as drawn.

   A small 2D canvas and 32 triangles. It draws only while it can be seen.
   ========================================================================== */

/* Measurements are in the wordmark's own units (viewBox 472 x 90). */
const MARK = 472;
const HEART = [123, 17];
const REACH = 30;           // half the canvas: room for the glow and sparks
const DEPTH = 4.4;          // how far the heart stands out, front and back

/* The outline: each point of the star, then the notch after it, clockwise.
   One quarter is enough, the rest is its mirror image. */
const QUARTER = [[0, -12.8], [0.72, -3.4], [8.85, -5.1], [2.5, -0.62], [5.75, 0]];
const RIM = [
  ...QUARTER,
  ...QUARTER.slice(0, 4).reverse().map(([x, y]) => [x, -y]),
  ...QUARTER.slice(1).map(([x, y]) => [-x, -y]),
  ...QUARTER.slice(1, 4).reverse().map(([x, y]) => [-x, y]),
];

const FACETS = RIM.flatMap((a, i) => {
  const b = RIM[(i + 1) % RIM.length];
  return [
    [[0, 0, DEPTH], [...a, 0], [...b, 0]],
    [[0, 0, -DEPTH], [...b, 0], [...a, 0]],
  ];
});

const LIGHT = [-0.42, -0.62, 0.66];
const TONES = [[122, 44, 104], [226, 98, 150], [248, 206, 170], [243, 238, 230], [255, 255, 255]];

function tone(v) {
  const at = Math.min(0.9999, Math.max(0, v)) * (TONES.length - 1);
  const i = Math.floor(at);
  return `rgb(${TONES[i].map((c, k) => Math.round(c + (TONES[i + 1][k] - c) * (at - i))).join()})`;
}

export function mountStar(mark, { moving = true } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const holder = document.createElement('div');
  holder.className = 'footer__name';
  canvas.className = 'footer__star';
  canvas.setAttribute('aria-hidden', 'true');
  mark.before(holder);
  holder.append(mark, canvas);

  // Turn and tip, their speeds, and where the mouse asks them to rest.
  let turn = 0, tip = 0, turnBy = 0, tipBy = 0, restTurn = 0, restTip = 0;
  let warm = 0, held = null, near = false, seen = false, frame = 0, last = 0, clock = 0;
  let sparks = [];
  let unit = 1, box = 0;

  function size() {
    unit = mark.clientWidth / MARK;
    box = REACH * 2 * unit;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = canvas.height = Math.max(1, Math.round(box * dpr));
    draw();
  }

  function draw() {
    const scale = canvas.width / (REACH * 2);
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.clearRect(-REACH, -REACH, REACH * 2, REACH * 2);

    if (warm > 0.01) {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 24);
      glow.addColorStop(0, `rgba(248,206,170,${0.5 * warm})`);
      glow.addColorStop(0.3, `rgba(226,98,150,${0.26 * warm})`);
      glow.addColorStop(1, 'rgba(162,76,168,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-REACH, -REACH, REACH * 2, REACH * 2);
    }

    const ct = Math.cos(turn), st = Math.sin(turn), cp = Math.cos(tip), sp = Math.sin(tip);
    const place = ([x, y, z]) => {
      const X = x * ct + z * st, Z = z * ct - x * st;
      return [X, y * cp - Z * sp, y * sp + Z * cp];
    };

    const facing = [];
    FACETS.forEach((facet) => {
      const [a, b, c] = facet.map(place);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n[2] <= 0) return;
      const lit = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / Math.hypot(...n);
      facing.push({ pts: [a, b, c], z: a[2] + b[2] + c[2], lit });
    });
    facing.sort((p, q) => p.z - q.z);

    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.7 / scale;
    facing.forEach(({ pts, lit }) => {
      ctx.beginPath();
      pts.forEach(([x, y, z], i) => {
        const near = 90 / (90 - z);
        ctx[i ? 'lineTo' : 'moveTo'](x * near, y * near);
      });
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = tone(0.42 + lit * 0.46 + warm * 0.06);
      ctx.fill();
      ctx.stroke();
    });

    sparks.forEach(({ x, y, r, life }) => {
      const s = r * Math.sin(life * Math.PI);
      ctx.globalAlpha = Math.min(1, life * 2);
      ctx.fillStyle = tone(0.35 + life * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const far = i % 2 ? s * 0.2 : s, a = i * Math.PI / 4;
        ctx.lineTo(x + Math.sin(a) * far, y - Math.cos(a) * far);
      }
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function step(now) {
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;

    if (!held) {
      // Front and back are the same star, so it settles at the nearest of the two.
      const sway = near ? 0 : Math.sin(clock * 0.9) * 0.34;
      turnBy += (-Math.sin(2 * (turn - restTurn - sway)) * 16 - turnBy * 2.3) * dt;
      tipBy += (-Math.sin(2 * (tip - restTip)) * 16 - tipBy * 3.4) * dt;
      turn += turnBy * dt;
      tip += tipBy * dt;
    }

    const heat = held ? 1 : Math.min(1, (near ? 0.75 : 0.22) + Math.abs(turnBy) * 0.06);
    warm += (heat - warm) * Math.min(1, dt * 5);
    sparks = sparks.filter((s) => (s.life -= dt / s.span) > 0);
    sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - dt * 2.4; s.vy *= 1 - dt * 2.4; });

    draw();
    frame = seen ? requestAnimationFrame(step) : 0;
  }

  function wake() {
    if (!moving || frame || !seen) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function burst() {
    turnBy += (turnBy < 0 ? -1 : 1) * 17;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3, v = 26 + Math.random() * 22;
      sparks.push({ x: Math.cos(a) * 3, y: Math.sin(a) * 3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1 + Math.random() * 1.3, life: 1, span: 0.8 + Math.random() * 0.5 });
    }
  }

  /* --- Mouse and touch ----------------------------------------------------- */

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    held = { x: e.clientX, y: e.clientY, at: e.timeStamp, far: 0 };
    turnBy = tipBy = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    const dt = Math.max(0.008, (e.timeStamp - held.at) / 1000), pull = 3.2 / Math.max(60, box / 2);
    turn += dx * pull;
    tip -= dy * pull;
    turnBy = Math.max(-22, Math.min(22, (dx * pull) / dt));
    tipBy = Math.max(-12, Math.min(12, (-dy * pull) / dt));
    held = { x: e.clientX, y: e.clientY, at: e.timeStamp, far: held.far + Math.abs(dx) + Math.abs(dy) };
    if (!moving) draw();
  });

  const release = (e) => {
    if (!held) return;
    const tapped = held.far < 6 && e.type === 'pointerup', paused = e.timeStamp - held.at > 90;
    held = null;
    if (!moving) { if (tapped) { turn = tip = 0; draw(); } return; }
    if (paused || tapped) turnBy = tipBy = 0;
    if (tapped) burst();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') near = true; });
  canvas.addEventListener('pointerleave', () => { near = false; });

  if (moving) {
    // Anywhere in the footer, the star leans toward the mouse.
    const ground = mark.closest('footer') || holder;
    ground.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = canvas.getBoundingClientRect();
      restTurn = Math.atan((e.clientX - r.left - r.width / 2) / 260) * 0.45;
      restTip = Math.atan((e.clientY - r.top - r.height / 2) / 260) * -0.4;
    }, { passive: true });
    ground.addEventListener('pointerleave', () => { restTurn = restTip = 0; });
  }

  size();
  holder.classList.add('is-live');
  new ResizeObserver(size).observe(mark);
  new IntersectionObserver(([entry]) => {
    const was = seen;
    seen = entry.isIntersecting;
    if (seen && !was) { if (moving) turnBy = 13; wake(); }
  }, { threshold: 0.6 }).observe(canvas);
}
