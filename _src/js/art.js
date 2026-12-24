/* ==========================================================================
   Artisan Kode — Pictures made of blocks
   Small sculptures drawn on a flat canvas, in the same printed blocks as the
   3D world: a lock, a key, an answer, a pile of things not needed, a proof.
   Each one builds itself once, when it is first seen, then rests. With
   reduced motion it is simply drawn finished.
   ========================================================================== */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const out = (t) => 1 - Math.pow(1 - t, 4);

function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* --- The printed faces --------------------------------------------------- */

const TONES = {
  night: [38, 18, 74], violet: [74, 30, 118], purple: [128, 42, 134], magenta: [196, 50, 142],
  rose: [226, 98, 150], peach: [248, 206, 170], ivory: [255, 246, 232],
  snow: [240, 234, 250], frost: [214, 202, 234],
};
const SHADE = { front: 1, top: 1.22, side: 0.46 };
const CELL = 48; // one face in the sheet, in pixels
const sheets = new Map();

function face(tone, side, n) {
  const key = tone + side + n;
  if (sheets.has(key)) return sheets.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = CELL;
  const g = c.getContext('2d'), rgb = (m) => `rgb(${TONES[tone].map((v) => Math.round(Math.min(255, v * m))).join()})`;
  const s = SHADE[side], rnd = seeded(tone.length * 97 + side.length), step = CELL / n, gap = n > 1 ? 12 / n : 5, line = tone === 'snow' || tone === 'frost' ? 0.72 : 0.3; // snow has soft joints
  g.fillStyle = rgb(s * line);
  g.fillRect(0, 0, CELL, CELL);
  for (let i = 0; i < n * n; i++) {
    g.fillStyle = rgb(s * (0.86 + rnd() * 0.24));
    g.fillRect((i % n) * step + gap / 2, Math.floor(i / n) * step + gap / 2, step - gap, step - gap);
  }
  sheets.set(key, c);
  return c;
}

/* --- The sculptures ------------------------------------------------------- */

/* A block: x to the right, y up, z towards the viewer; d is its depth. `at` is
   when it arrives (0 to 1), `move(t)` shifts it, `tone(t)` can change its colour. */
const BODY = ['violet', 'violet', 'purple', 'purple', 'magenta', 'magenta', 'magenta', 'rose'];

function shapes(rnd) {
  const pick = (lift = 0) => BODY[Math.floor(clamp(rnd() * 0.42 + lift * 0.62, 0, 0.999) * BODY.length)];
  // Reads a drawing made of characters, top row first.
  const read = (rows, fn) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') fn(i, rows.length - 1 - j, ch); }));
  const RUPEE = ['########', '....##..', '.....##.', '########', '.....##.', '....##..', '.####...', '..##....', '...##...', '....##..'];
  const DOLLAR = ['...##...', '.#######', '##.##...', '##.##...', '.######.', '...##.##', '...##.##', '#######.', '...##...'];

  return {
    /* The price, locked. The shackle drops shut and nothing moves again. */
    lock(sign) {
      const list = [], mark = new Set();
      read(sign === 'usd' ? DOLLAR : RUPEE, (i, j) => mark.add(`${i + 3},${j + 2}`));
      for (let x = 0; x < 14; x++) for (let y = 0; y < 13; y++) {
        if ((x === 0 || x === 13) && (y === 0 || y === 12)) continue;
        const lit = mark.has(`${x},${y}`);
        list.push({ x, y, z: 0, d: lit ? 3.7 : 2.3 + rnd() * 0.75, tone: lit ? 'ivory' : pick((x + y) / 26), at: rnd() * 0.45 });
      }
      const drop = (t) => ({ y: 3.6 * (1 - out(clamp((t - 0.66) / 0.16))) });
      read(['..######..', '.########.', '###....###', '##......##', '##......##', '##......##', '##......##'], (i, j) => list.push({ x: i + 2, y: j + 13, z: 0.5, d: 1.5 + rnd() * 0.5, tone: rnd() > 0.35 ? 'peach' : 'rose', at: rnd() * 0.45, move: drop }));
      return { list, yaw: -0.52, pitch: 0.34, fill: 0.8, low: 0.07 };
    },

    /* The key to your own things, sliding over to your side. */
    key() {
      const list = [];
      const slide = (t) => ({ x: -4 * (1 - out(clamp((t - 0.45) / 0.5))) });
      read([
        '..#####.................',
        '.#######................',
        '###...###...............',
        '##.....##...............',
        '##.....#################',
        '##.....#################',
        '###...###.......##..###.',
        '.#######........##..###.',
        '..#####.............###.',
      ], (i, j) => {
        const lift = i / 24;
        list.push({ x: i, y: j, z: 0, d: 1.9 + rnd() * 1.1, tone: rnd() < lift * 0.95 ? (rnd() > 0.3 ? 'peach' : 'rose') : pick(lift), at: rnd() * 0.4, move: slide });
      });
      return { list, yaw: -0.4, pitch: 0.42, roll: -0.52, fill: 0.92 };
    },

    /* A question comes in as three dots and leaves as an answer inside a day. */
    answer() {
      const list = [], dots = new Set(), day = new Set();
      read(['.####..##..##', '##..##.##..##', '....##.##..##', '...##..######', '..##.......##', '.##........##', '######.....##'], (i, j) => day.add(`${i + 4},${j + 4}`));
      for (const cx of [5, 10, 15]) for (const i of [0, 1]) for (const j of [0, 1]) dots.add(`${cx + i},${j + 7}`);
      const put = (x, y) => {
        const k = `${x},${y}`, d = 1.6 + rnd() * 0.6, base = pick((x + y) / 34), order = x / 21 * 0.14;
        list.push({ x, y, z: 0, d, tone: base, at: rnd() * 0.4 });
        if (day.has(k)) list.push({ x, y, z: d, d: 1.3, tone: 'ivory', at: 0, grow: (t) => out(clamp((t - 0.72 - order) / 0.14)) });
        if (dots.has(k)) list.push({ x, y, z: d, d: 1, tone: 'peach', at: 0, grow: (t) => ease(clamp((t - 0.42 - order) / 0.06)) * (1 - ease(clamp((t - 0.68) / 0.05))) });
      };
      for (let x = 0; x < 21; x++) for (let y = 1; y < 14; y++) {
        const cx = Math.min(x, 20 - x), cy = Math.min(y - 1, 13 - y);
        if (cx + cy >= 2) put(x, y);
      }
      [[3, 0], [4, 0], [5, 0], [6, 0], [3, -1], [4, -1], [5, -1], [3, -2], [4, -2], [3, -3]].forEach(([x, y]) => put(x, y));
      return { list, yaw: -0.44, pitch: 0.32, fill: 0.9 };
    },

    /* A pile of six. Five go back to being an outline; the one you need stays. */
    fewer() {
      const list = [], rows = [[0, 0], [6, 0], [12, 0], [3, 6], [9, 6], [6, 12]];
      rows.forEach(([bx, by], n) => {
        const kept = n === 1, when = 0.5 + (5 - n) * 0.055;
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 5; z++) {
          const edge = (x % 4 === 0) + (y % 4 === 0) + (z % 4 === 0);
          if (edge === 0 || (edge === 1 && x < 4 && y < 4 && z < 4)) continue; // only what can be seen
          const lift = (t) => ({ y: ease(clamp((t - when) / 0.3)) * (by / 6 * 1.1 + 0.4), x: ease(clamp((t - when) / 0.3)) * (bx - 6) * 0.14 });
          list.push({ x: bx + x, y: by + y, z, d: 1, tone: kept ? (rnd() > 0.45 ? 'peach' : rnd() > 0.5 ? 'ivory' : 'rose') : pick((by + y + x) / 24), at: rnd() * 0.35, move: kept ? null : lift, fade: kept ? null : { when: when + rnd() * 0.12, keep: edge > 1 } });
        }
      });
      return { list, yaw: -0.66, pitch: 0.46, fill: 0.92 };
    },

    /* A page in its window. The lines of text light up as they are read. */
    site() {
      const list = [], text = new Map();
      const line = (y, a, b, n, tone) => { for (let x = a; x <= b; x++) text.set(`${x},${y}`, [n, tone]); };
      line(11, 2, 11, 0, 'ivory'); line(10, 2, 11, 0, 'ivory'); line(7, 2, 9, 1, 'peach'); line(5, 2, 10, 2, 'peach'); line(3, 2, 6, 3, 'peach');
      for (let x = 13; x <= 17; x++) for (let y = 3; y <= 7; y++) text.set(`${x},${y}`, [4, 'rose']);
      for (let x = 0; x < 20; x++) for (let y = 0; y < 16; y++) {
        if ((x === 0 || x === 19) && (y === 0 || y === 15)) continue;
        const bar = y > 12, rim = x === 0 || x === 19 || y === 0, light = y === 14 && (x === 2 || x === 4 || x === 6), at = rnd() * 0.45, lit = text.get(`${x},${y}`);
        const d = bar || rim ? 2.4 + rnd() * 0.4 : 1.3 + rnd() * 0.35;
        list.push({ x, y, z: 0, d: light ? 3.1 : d, tone: light ? 'ivory' : bar ? (rnd() > 0.4 ? 'magenta' : 'rose') : rim ? pick((x + y) / 34) : (rnd() > 0.35 ? 'night' : 'violet'), at });
        if (lit) list.push({ x, y, z: d, d: 1.2, tone: lit[1], at: 0, grow: (t) => out(clamp((t - 0.5 - lit[0] * 0.07 - x / 20 * 0.07) / 0.1)) });
      }
      return { list, yaw: -0.46, pitch: 0.3, fill: 0.88 };
    },

    /* The pin on the map, with a star at its heart. It drops into place. */
    pin() {
      const list = [], star = new Set();
      read(['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'], (i, j) => star.add(`${i + 5},${j + 10}`));
      const drop = (t) => ({ y: 5 * (1 - out(clamp((t - 0.5) / 0.22))) });
      for (let x = 0; x <= 16; x++) for (let y = 1; y <= 21; y++) {
        const r = Math.hypot(x - 8, y - 13), inside = y >= 11 ? r <= 7.6 : Math.abs(x - 8) <= (y - 0.4) * 0.68;
        if (!inside) continue;
        const lit = star.has(`${x},${y}`);
        list.push({ x, y, z: 0, d: lit ? 3.9 : 2.6 + rnd() * 0.6, tone: lit ? 'ivory' : pick(y / 21), at: rnd() * 0.4, move: drop });
      }
      // The ground it stands on: a small square of streets.
      for (let x = -3; x <= 19; x++) for (let z = -6; z <= 8; z++) {
        const road = x === 3 || x === 13 || z === 5 || z === -3;
        list.push({ x, y: -1, z, d: 1, tone: road ? 'peach' : (rnd() > 0.45 ? 'night' : 'violet'), at: rnd() * 0.3 });
      }
      return { list, yaw: -0.5, pitch: 0.42, fill: 0.92 };
    },

    /* A customer's question, and the page's answer coming out beside it. */
    ask() {
      const list = [], mark = new Set(), lines = new Set();
      read(['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..'], (i, j) => mark.add(`${i + 3},${j + 13}`));
      for (let x = 11; x <= 20; x++) lines.add(`${x},7`);
      for (let x = 11; x <= 18; x++) lines.add(`${x},5`);
      for (let x = 11; x <= 15; x++) lines.add(`${x},3`);
      const bubble = (x0, y0, w, h, z, tail, body, on, tone, begin) => {
        const put = (x, y) => {
          const d = 1.7 + rnd() * 0.5, come = begin === 0 ? null : ((t) => { const k = 1 - out(clamp((t - begin) / 0.22)); return { x: 7 * k, y: -3 * k }; });
          list.push({ x, y, z, d, tone: body(x, y), at: rnd() * 0.35, move: come });
          if (on.has(`${x},${y}`)) list.push({ x, y, z: z + d, d: 1.2, tone, at: 0, move: come, grow: (t) => out(clamp((t - (begin ? begin + 0.2 + (7 - y) * 0.035 : 0.36) - (x - x0) / w * 0.06) / 0.1)) });
        };
        for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) if (Math.min(x - x0, x0 + w - 1 - x) + Math.min(y - y0, y0 + h - 1 - y) >= 1) put(x, y);
        tail.forEach(([x, y]) => put(x, y));
      };
      bubble(0, 11, 12, 11, 0, [[2, 10], [3, 10], [4, 10], [2, 9], [3, 9], [2, 8]], (x, y) => pick((x + y) / 34), mark, 'ivory', 0);
      bubble(8, 1, 15, 9, 3, [[20, 0], [19, 0], [18, 0], [20, -1], [19, -1], [20, -2]], () => (rnd() > 0.4 ? 'rose' : 'magenta'), lines, 'ivory', 0.5);
      return { list, yaw: -0.42, pitch: 0.3, fill: 0.92 };
    },

    /* Kode, with a K. */
    letter() {
      const list = [];
      read(['####.....####', '####....####.', '####...####..', '####..####...', '####.####....', '########.....', '#######......', '#######......', '########.....', '####.####....', '####..####...', '####...####..', '####....####.', '####.....####'], (i, j) => {
        const arm = i > 3;
        for (let z = 0; z < 4; z++) list.push({ x: i, y: j, z, d: 1, tone: arm ? (rnd() > 0.5 ? 'peach' : rnd() > 0.45 ? 'ivory' : 'rose') : pick((i + j) / 26), at: rnd() * 0.45, move: arm ? (t) => ({ x: 5 * (1 - out(clamp((t - 0.5) / 0.3))) }) : null });
      });
      return { list, yaw: -0.5, pitch: 0.34, fill: 0.84 };
    },

    /* A pen, and the name it has just signed. */
    pen() {
      const list = [], wave = [2, 5, 7, 5, 2, 0, 2, 5, 4, 1, 0, 2, 3, 1, 0, 0];
      const lean = (t) => { const k = 1 - ease(clamp((t - 0.42) / 0.46)); return { x: -14 * k, y: Math.abs(Math.sin(k * 9)) * 2.4 * Math.min(1, k * 4) }; };
      wave.forEach((y, x) => {
        const from = Math.min(y, wave[x - 1] ?? y), to = Math.max(y, wave[x - 1] ?? y);
        for (let v = from; v <= to; v++) list.push({ x, y: v, z: 0, d: 1.4, tone: rnd() > 0.3 ? 'ivory' : 'peach', at: 0, grow: (t) => out(clamp((t - 0.42 - x / 16 * 0.42) / 0.08)) });
      });
      for (let x = 13; x < 32; x++) for (let y = 0; y < 22; y++) {
        const u = x - 15.5, v = y - 0.5, a = u * 0.55 + v * 0.835, b = Math.abs(u * 0.835 - v * 0.55);
        if (a < -0.4 || a > 22 || b > Math.min(2.7, 0.75 + a * 0.42, 1 + (22 - a) * 0.9)) continue;
        const tone = a < 4.2 ? (rnd() > 0.4 ? 'ivory' : 'peach') : a > 5.4 && a < 7 ? 'peach' : pick(a / 21);
        list.push({ x, y, z: -0.8, d: 2.6 + rnd() * 0.5, tone, at: rnd() * 0.3, move: lean });
      }
      return { list, yaw: -0.34, pitch: 0.32, fill: 0.92 };
    },

    /* Four pieces cut for each other: they meet once, and make one thing. */
    made() {
      const list = [], coats = [() => pick(0.1), () => (rnd() > 0.4 ? 'rose' : 'magenta'), () => (rnd() > 0.4 ? 'magenta' : 'purple'), () => (rnd() > 0.45 ? 'peach' : 'ivory')];
      for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) {
        // The seams have a tongue in each side, like a joint in wood.
        const right = x >= 6 + (y % 6 > 1 && y % 6 < 4 ? (y < 6 ? 2 : -2) : 0), top = y >= 6 + (x % 6 > 1 && x % 6 < 4 ? (x < 6 ? 2 : -2) : 0);
        const n = (right ? 1 : 0) + (top ? 2 : 0), sx = right ? 1 : -1, sy = top ? 1 : -1;
        const join = (t) => { const k = 0.05 + 0.95 * (1 - out(clamp((t - 0.45 - n * 0.06) / 0.34))); return { x: sx * 3.4 * k, y: sy * 3 * k }; };
        for (let z = 0; z < 6; z++) list.push({ x, y, z, d: 1, tone: coats[n](), at: rnd() * 0.35, move: join });
      }
      return { list, yaw: -0.56, pitch: 0.42, fill: 0.76 };
    },

    /* A shop on its corner. The lights come on. */
    shop() {
      const list = [], W = 18, H = 14, D = 9;
      const put = (x, y, z, tone, more) => list.push({ x, y, z, d: 1, tone, at: 0.05 + rnd() * 0.4, ...more });
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
        const glass = x > 1 && x < 10 && y > 1 && y < 8, door = x > 11 && x < 16 && y < 8;
        put(x, y, D - 1, glass || door ? 'night' : pick((x + y) / 34));
        if (glass || (door && y > 3 && x > 12 && x < 15)) list.push({ x, y, z: D, d: 0.35, tone: glass && y < 4 ? 'peach' : 'ivory', at: 0, grow: (t) => out(clamp((t - 0.72 - (door ? 0.1 : 0) - x / W * 0.06) / 0.08)) });
      }
      for (let z = 0; z < D - 1; z++) { for (let y = 0; y < H; y++) put(W - 1, y, z, pick((W + y) / 40)); for (let x = 0; x < W - 1; x++) put(x, H - 1, z, rnd() > 0.5 ? 'violet' : 'night'); }
      for (let x = -1; x <= W; x++) for (let n = 0; n < 4; n++) put(x, 11 - n, D + n, Math.floor((x + 1) / 2) % 2 ? 'ivory' : 'magenta', { move: (t) => ({ y: 5 * (1 - out(clamp((t - 0.42) / 0.24))) }) });
      for (let x = -2; x <= W + 1; x++) for (let z = -1; z < D + 5; z++) put(x, -1, z, rnd() > 0.5 ? 'night' : 'violet');
      return { list, yaw: -0.52, pitch: 0.36, fill: 0.9 };
    },

    /* A few names come back. One of them is lit. */
    names() {
      const list = [];
      [0, 6, 12].forEach((y0, n) => {
        const lit = n === 1, late = 0.34 + (2 - n) * 0.1;
        const slide = (t) => { const k = 1 - out(clamp((t - (lit ? 0.6 : late)) / 0.24)); return { x: (lit ? 3 : 0) + 9 * k }; };
        for (let x = 0; x < 20; x++) for (let y = 0; y < 5; y++) {
          if ((x === 0 || x === 19) && (y === 0 || y === 4)) continue;
          const dot = x > 1 && x < 5 && y > 0 && y < 4, word = y === 2 && x > 6 && x < (lit ? 17 : 13 + n);
          const d = (lit ? 4 : 2) + rnd() * 0.4;
          list.push({ x, y: y0 + y, z: 0, d, tone: lit ? (rnd() > 0.4 ? 'peach' : 'rose') : pick(n * 0.12), at: rnd() * 0.3, move: slide });
          if (dot || word) list.push({ x, y: y0 + y, z: d, d: 0.9, tone: lit ? 'ivory' : 'rose', at: 0, move: slide, grow: (t) => out(clamp((t - (lit ? 0.82 : late + 0.16) - x / 20 * 0.06) / 0.1)) });
        }
      });
      return { list, yaw: -0.46, pitch: 0.34, fill: 0.88 };
    },

    /* For the footer in winter (snow.js): two balls of snow, a scarf, and one lit block in hand. */
    snowman() {
      const list = [], put = (x, y, z, tone, d = 1) => list.push({ x, y, z, d, tone, at: 0.05 + clamp(y / 17) * 0.4 + rnd() * 0.12 });
      const ball = (cy, r, wear) => {
        const n = Math.ceil(r);
        for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) {
          const q = Math.hypot(x, y, z);
          if (q > r || q < r - 1.6 || cy + y < 1) continue; // flat where he stands
          put(x, cy + y, z, wear(x, y, z) || (rnd() > 0.3 ? 'snow' : 'frost'));
        }
      };
      ball(3, 5.1, (x, y, z) => x === 0 && z >= 4 && (y === 0 || y === 2) && 'purple');
      ball(11, 3.95, () => '');
      for (const z of [4, 5, 6]) put(0, 9, z, 'peach');
      for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const q = Math.hypot(x, z); if (q > 2.6 && q < 4.8) put(x, 7, z, rnd() > 0.35 ? 'magenta' : 'rose'); }
      put(2, 6, 5, 'magenta'); put(2, 5, 5, 'rose'); put(2, 4, 5, 'magenta');
      put(-5, 5, 1, 'purple'); put(-6, 5, 1, 'purple');
      put(5, 5, 2, 'purple'); put(6, 5, 2, 'purple');
      for (const x of [5, 6]) for (const y of [6, 7]) for (const z of [2, 3]) put(x, y, z, 'peach');
      // His eyes are drawn on the front of his head. look: where they turn, -1 to 1
      // each way, and how far they are open.
      const over = (g, on, t, look) => {
        const open = ease(clamp((t - 0.8) / 0.2)) * (look.open ?? 1), box = (tone, x, y, w, h) => { g.fillStyle = `rgb(${TONES[tone].join()})`; g.fillRect(x - w / 2, y - h / 2, w, h); };
        if (open < 0.03) return;
        on(4.7);
        for (const x of [-1.05, 2.05]) {
          box('night', x, 11.9, 2.7, 3.2 * open + 0.25);
          if (open < 0.25) continue;
          box('ivory', x, 11.9, 2.25, 2.75 * open);
          const px = x + look.x * 0.52, py = 11.9 + look.y * 0.68 * open;
          box('night', px, py, 1.3, 1.45 * open);
          box('ivory', px - 0.3, py + 0.35 * open, 0.4, 0.4 * open);
        }
      };
      return { list, over, yaw: -0.3, pitch: 0.2, fill: 0.68 };
    },

    /* The glass over the answer: what you see under it is really there. */
    proof() {
      const list = [], c = 8, tick = [[4, 8], [4, 7], [5, 7], [5, 6], [6, 6], [6, 5], [7, 5], [7, 6], [8, 6], [8, 7], [9, 7], [9, 8], [10, 8], [10, 9], [11, 9], [11, 10], [12, 10], [6, 7], [7, 7], [8, 8], [9, 9], [10, 10], [5, 8], [11, 11]];
      const come = (t) => { const k = 1 - out(clamp((t - 0.2) / 0.45)); return { x: 5 * k, y: 4 * k }; };
      for (let x = 0; x <= 16; x++) for (let y = 0; y <= 16; y++) {
        const r = Math.hypot(x - c, y - c);
        if (r > 8.4) continue;
        if (r > 6.3) list.push({ x, y, z: 0, d: 2.6 + rnd() * 0.7, tone: rnd() > 0.55 ? 'rose' : pick(0.7), at: rnd() * 0.3, move: come });
        else {
          const n = tick.findIndex(([i, j]) => i === x && j === y);
          list.push({ x, y, z: 0, d: 0.5 + rnd() * 0.4, tone: rnd() > 0.3 ? 'night' : 'violet', at: rnd() * 0.3, move: come });
          if (n >= 0) list.push({ x, y, z: 0.9, d: 1.5, tone: rnd() > 0.35 ? 'ivory' : 'peach', at: 0, grow: (t) => out(clamp((t - 0.68 - (x - 4) / 8 * 0.18) / 0.1)) });
        }
      }
      for (let i = 0; i < 9; i++) for (let j = -1; j <= 1; j++) {
        const x = 14 + i + (j > 0 ? 1 : 0), y = 2 - i - (j < 0 ? 1 : 0);
        if (list.some((b) => b.x === x && b.y === y)) continue;
        list.push({ x, y, z: 0.2, d: 2.2 + rnd() * 0.6, tone: rnd() > 0.4 ? 'peach' : 'rose', at: rnd() * 0.3, move: come });
      }
      return { list, yaw: 0.46, pitch: 0.32, fill: 0.92 };
    },
  };
}

/* --- Drawing --------------------------------------------------------------- */

export function sculpture(canvas, name, sign) {
  const rnd = seeded(name.length * 131 + 7), { list, yaw, pitch, roll = 0, fill, low = 0, over } = shapes(rnd)[name](sign);
  const g = canvas.getContext('2d');
  list.forEach((b) => { b.off = [(rnd() - 0.5) * 26, (rnd() - 0.5) * 22, (rnd() - 0.2) * 20]; });
  let W = 0, H = 0, ratio = 1;
  const cr = Math.cos(roll), sr = Math.sin(roll);

  // The finished piece, measured as it will be seen, so that it sits in the middle.
  let unit = 1, print = 4; // and how fine the print on each face can be
  const edge = [1e9, -1e9, 1e9, -1e9], ca0 = Math.cos(yaw), sa0 = Math.sin(yaw), cp0 = Math.cos(pitch), sp0 = Math.sin(pitch);
  for (const b of list) {
    const m = b.move?.(1);
    for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, b.d]) {
      const x = b.x + i + (m?.x || 0), y = b.y + j + (m?.y || 0), z = b.z + k;
      const u = x * ca0 + z * sa0, v = -x * sa0 * sp0 - y * cp0 + z * ca0 * sp0, h = u * cr - v * sr, w = u * sr + v * cr;
      edge[0] = Math.min(edge[0], h); edge[1] = Math.max(edge[1], h); edge[2] = Math.min(edge[2], w); edge[3] = Math.max(edge[3], w);
    }
  }
  const eh = (edge[0] + edge[1]) / 2, ev = (edge[2] + edge[3]) / 2, u0 = eh * cr + ev * sr, v0 = -eh * sr + ev * cr;
  const back = [u0 * ca0 - v0 * sa0 * sp0, -v0 * cp0, u0 * sa0 + v0 * ca0 * sp0]; // that middle, as a point in the piece

  function fit() {
    const r = canvas.getBoundingClientRect();
    ratio = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    unit = Math.min(W / (edge[1] - edge[0]), H / (edge[3] - edge[2])) * fill * ratio;
    print = unit > 15 ? 4 : unit > 10 ? 3 : unit > 7 ? 2 : 1;
  }

  function draw(t, sway = 0, nod = 0, look = { x: 0, y: 0 }) {
    const a = yaw + sway, p = pitch + nod, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p);
    // Where one step along each axis lands on the canvas, and how near it comes.
    const X = [ca * unit, -sa * sp * unit, -sa * cp], Y = [0, -cp * unit, sp], Z = [sa * unit, ca * sp * unit, ca * cp];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    const base = [cr, sr, -sr, cr, canvas.width / 2, canvas.height * (0.5 + low)];
    const show = [];
    for (const b of list) {
      const came = b.at ? out(clamp((t - b.at * 0.6) / 0.34)) : b.grow ? 1 : out(clamp(t / 0.34)), m = b.move?.(t), full = b.grow ? b.grow(t) : 1;
      if (came < 0.02 || full < 0.02) continue;
      const k = 1 - came;
      const x = b.x - back[0] + (m?.x || 0) + b.off[0] * k * k, y = b.y - back[1] + (m?.y || 0) + b.off[1] * k * k, z = b.z - back[2] + b.off[2] * k * k;
      const d = b.d * full;
      let alpha = clamp(came * 1.6), ghost = 0;
      if (b.fade) { ghost = ease(clamp((t - b.fade.when) / 0.16)); if (!b.fade.keep) alpha *= 1 - ghost; if (alpha < 0.02) continue; }
      // What is not needed shrinks to a dotted outline of itself.
      const dot = ghost * 0.31;
      show.push({ x: x + dot, y: y + dot, z: z + dot, d, tone: b.tone, alpha, near: x * X[2] + y * Y[2] + z * 0.001, size: 1 - k * 0.5 - ghost * 0.62 });
    }
    // Column by column from the back, so that no block cuts through another.
    show.sort((p1, p2) => p1.near - p2.near);
    const side = (img, px, py, ux, uy, vx, vy) => {
      // The canvas is told where the face's corner is and where its two edges run.
      const [m0, m1, m2, m3, m4, m5] = base, f = 1.015 / CELL;
      ux *= f; uy *= f; vx *= f; vy *= f;
      g.setTransform(m0 * ux + m2 * uy, m1 * ux + m3 * uy, m0 * vx + m2 * vy, m1 * vx + m3 * vy, m0 * px + m2 * py + m4, m1 * px + m3 * py + m5);
      g.drawImage(img, 0, 0);
    };
    for (const b of show) {
      g.globalAlpha = b.alpha;
      const s = b.size, at = (x, y, z) => [x * X[0] + y * Y[0] + z * Z[0], x * X[1] + y * Y[1] + z * Z[1]];
      const x1 = b.x + s, y1 = b.y + s, z1 = b.z + b.d * s;
      const xs = sa > 0 ? b.x : x1; // the side that faces us
      let c = at(xs, y1, sa > 0 ? b.z : z1);
      const dir = sa > 0 ? 1 : -1;
      side(face(b.tone, 'side', print), c[0], c[1], Z[0] * b.d * s * dir, Z[1] * b.d * s * dir, -Y[0] * s, -Y[1] * s);
      c = at(b.x, y1, b.z);
      side(face(b.tone, 'top', print), c[0], c[1], X[0] * s, X[1] * s, Z[0] * b.d * s, Z[1] * b.d * s);
      c = at(b.x, y1, z1);
      side(face(b.tone, 'front', print), c[0], c[1], X[0] * s, X[1] * s, -Y[0] * s, -Y[1] * s);
    }
    g.globalAlpha = 1;
    // Anything drawn flat on the piece's front, in blocks, at the depth it asks for.
    over?.(g, (z) => {
      const e = -back[0] * X[0] - back[1] * Y[0] + (z - back[2]) * Z[0], f = -back[0] * X[1] - back[1] * Y[1] + (z - back[2]) * Z[1];
      g.setTransform(cr * X[0] - sr * X[1], sr * X[0] + cr * X[1], cr * Y[0] - sr * Y[1], sr * Y[0] + cr * Y[1], base[0] * e + base[2] * f + base[4], base[1] * e + base[3] * f + base[5]);
    }, t, look);
  }
  return { fit, draw };
}

/* --- On the page ----------------------------------------------------------- */

const TIME = 2600; // how long a sculpture takes to build, in milliseconds

export function mountArt(canvases, { still = false } = {}) {
  const sign = document.documentElement.dataset.currency || 'inr';
  const sees = new IntersectionObserver((es) => es.forEach((e) => {
    const p = pieces.get(e.target);
    p.seen = e.isIntersecting;
    if (e.isIntersecting && !p.began) { p.began = true; p.t0 = performance.now(); }
    if (e.isIntersecting) wake();
  }), { threshold: 0.35 });
  const pieces = new Map();
  canvases.forEach((c) => {
    const p = { ...sculpture(c, c.dataset.art, sign), began: false, done: still, sway: 0, nod: 0, toSway: 0, toNod: 0 };
    pieces.set(c, p);
    p.fit();
    if (still) p.draw(1);
    else sees.observe(c);
    // The piece turns a little towards the pointer, as if you walked past it.
    if (!still && matchMedia('(hover: hover)').matches) {
      const box = c.closest('[data-art-box]') || c;
      box.addEventListener('pointermove', (e) => {
        const r = box.getBoundingClientRect();
        p.toSway = ((e.clientX - r.left) / r.width - 0.5) * 0.36; p.toNod = ((e.clientY - r.top) / r.height - 0.5) * 0.16; wake();
      }, { passive: true });
      box.addEventListener('pointerleave', () => { p.toSway = p.toNod = 0; wake(); });
    }
  });

  let running = false;
  function wake() { if (!running) { running = true; requestAnimationFrame(frame); } }
  function frame(now) {
    let busy = false;
    pieces.forEach((p) => {
      if (!p.began || !p.seen) return;
      const t = clamp((now - p.t0) / TIME), moving = Math.abs(p.toSway - p.sway) + Math.abs(p.toNod - p.nod) > 0.002;
      if (p.done && !moving) return;
      p.sway += (p.toSway - p.sway) * 0.12; p.nod += (p.toNod - p.nod) * 0.12;
      p.draw(t, p.sway, p.nod);
      p.done = t >= 1;
      busy = true;
    });
    if (busy) requestAnimationFrame(frame); else running = false;
  }
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return; // a phone's address bar coming and going
    width = innerWidth;
    pieces.forEach((p) => { p.fit(); if (p.done) p.draw(1, p.sway, p.nod); });
  });
  // For tests and pictures: every piece at one exact moment.
  return { still(t) { pieces.forEach((p) => { p.fit(); p.draw(t); }); } };
}
