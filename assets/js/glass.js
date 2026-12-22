/* ==========================================================================
   Artisan Kode — Glass structures

   Five models, all built from code, nothing to download:

     skyline   glass towers on a site plate. Golf Course Road, as a maquette
     sheets    the layers of a web page, standing in glass
     beacon    one tower with a lit core, sending rings outward
     lattice   a grid of glass blocks with a single one lit: the found answer
     links     interlocked rings with light running through them

   mountGlass(host, { model })            one model (hero, page headers)
   mountGlass(host, { models: [...] })    several, switched with .show(i)

   Two tiers. "full" uses real transmission: the lit floors inside each tower
   are refracted through its walls. "lite" (phones, weaker machines) swaps
   that pass for transparent glass with the same reflections. If "full" runs
   slowly it lowers its own resolution, then drops to "lite".

   The canvas is opaque and painted the page colour. That is deliberate: glass
   can only refract what is drawn behind it in the same scene.

   Rebuild /assets/vendor/three.js only if you need a class it does not export.
   ========================================================================== */

import * as T from '/assets/vendor/three.js';

const C = {
  space:   0x06050b,  /* brand: ak-space   */
  surface: 0x120e1c,  /* brand: ak-surface */
  pink:    0xe26296,  /* brand: ak-pink    */
  circuit: 0xefe6ff,  /* brand: ak-circuit */
  peach:   0xf8ceaa,  /* brand: ak-peach   */
  purple:  0x802e84,  /* brand: ak-purple  */
  magenta: 0xbe3c8c,  /* brand: ak-magenta */
  core:    0xfff8f0,  /* brand: ak-core    */
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

function pickTier() {
  const forced = new URLSearchParams(location.search).get('glass');
  if (forced) return forced;
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return 'none';
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  if (navigator.connection?.saveData) return 'none';
  const small = window.matchMedia('(max-width: 820px)').matches;
  const weak = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  return small || weak ? 'lite' : 'full';
}

/* Repeatable randomness, so the skyline is the same building every visit. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* --- Light ----------------------------------------------------------------
   A dark studio with softboxes, rendered once into an environment map. The
   narrow bright strips are what appear as crisp lines along the glass edges. */

function studioLight(renderer) {
  const room = new T.Scene();
  const box = (color, power, w, h, x, y, z) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  room.add(new T.Mesh(
    new T.SphereGeometry(30, 24, 16),
    new T.MeshBasicMaterial({ color: 0x1b1428, side: T.BackSide })
  ));
  box(0xffffff, 14, 1.4, 20, -12, 5, 6);
  box(0xf3c6dc, 0.9, 9, 16, -9, 3, 12);
  box(0xf8ceaa, 9, 5, 9, 13, 7, -3);
  box(0xffffff, 12, 0.8, 18, 9, 2, 12);
  box(C.pink, 9, 14, 7, -7, -3, -13);
  box(C.circuit, 5, 16, 3, 0, 15, 0);
  const gen = new T.PMREMGenerator(renderer);
  const rt = gen.fromScene(room, 0.015);
  gen.dispose();
  return rt;
}

/* The light behind the structures. It fades to exactly the page colour, so the
   plane has no visible edge, and it gives the glass something to bend. */
function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#06050B';
  g.fillRect(0, 0, 512, 512);
  const spot = (x, y, r, stops) => {
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([at, c]) => s.addColorStop(at, c));
    g.fillStyle = s;
    g.fillRect(0, 0, 512, 512);
  };
  spot(256, 256, 250, [[0, 'rgba(128,46,132,.60)'], [0.35, 'rgba(94,34,104,.34)'], [0.7, 'rgba(52,22,68,.18)'], [1, 'rgba(6,5,11,0)']]);
  spot(290, 300, 120, [[0, 'rgba(226,98,150,.42)'], [1, 'rgba(248,206,170,0)']]);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/* --- Shapes ---------------------------------------------------------------- */

function footprint(kind, w, d) {
  const s = new T.Shape();
  if (kind === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const p = [Math.cos(a) * w / 2, Math.sin(a) * d / 2];
      i ? s.lineTo(...p) : s.moveTo(...p);
    }
    s.closePath();
  } else if (kind === 'blade') {
    s.moveTo(-w / 2, 0);
    s.quadraticCurveTo(0, d * 0.95, w / 2, 0);
    s.quadraticCurveTo(0, -d * 0.95, -w / 2, 0);
  } else if (kind === 'chamfer') {
    const c = Math.min(w, d) * 0.28;
    s.moveTo(-w / 2, -d / 2);
    s.lineTo(w / 2 - c, -d / 2);
    s.lineTo(w / 2, -d / 2 + c);
    s.lineTo(w / 2, d / 2);
    s.lineTo(-w / 2 + c, d / 2);
    s.lineTo(-w / 2, d / 2 - c);
    s.closePath();
  } else {
    s.moveTo(-w / 2, -d / 2);
    s.lineTo(w / 2, -d / 2);
    s.lineTo(w / 2, d / 2);
    s.lineTo(-w / 2, d / 2);
    s.closePath();
  }
  return s;
}

/* A solid standing on y = 0 with a polished edge. */
function solid(shape, height, bevel = 0.018) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: height - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 20,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

/* --- Materials ------------------------------------------------------------- */

function makeMaterials() {
  return {
    glass: new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0,
      ior: 1.55,
      transmission: 1,
      thickness: 0.42,
      dispersion: 2.4,
      attenuationColor: new T.Color(0xd79ac2),
      attenuationDistance: 3.2,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      iridescence: 0.18,
      iridescenceIOR: 1.3,
      envMapIntensity: 1.5,
    }),
    liteGlass: new T.MeshPhysicalMaterial({
      color: 0xd49ac8,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      envMapIntensity: 4,
      side: T.DoubleSide,
    }),
    edge: new T.LineBasicMaterial({ color: C.circuit, transparent: true, opacity: 0.42 }),
    faint: new T.LineBasicMaterial({ color: C.circuit, transparent: true, opacity: 0.13 }),
    floor: new T.MeshBasicMaterial({ color: 0xffffff }),
    core: new T.MeshBasicMaterial({ color: new T.Color(C.circuit).multiplyScalar(1.9) }),
    violet: new T.MeshBasicMaterial({ color: new T.Color(C.pink).multiplyScalar(1.5) }),
  };
}

/* --- Models -----------------------------------------------------------------
   Each returns { group, tick(t) }. Units are arbitrary; every model is about
   four units tall and centred on the origin. */

function pane(kit, geo, edges = true) {
  const m = new T.Mesh(geo, kit.shell);
  m.userData.glass = true;
  if (edges) m.add(new T.LineSegments(new T.EdgesGeometry(geo, 32), kit.edge));
  return m;
}

function tower(kit, rnd, { kind = 'box', w, d, h, x = 0, z = 0, turn = 0, lit = 0.2, gap = 0.105 }) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  g.add(pane(kit, solid(footprint(kind, w, d), h)));

  // Floor plates. Most sit dark violet; some are left with the lights on.
  const n = Math.floor((h - 0.12) / gap);
  const floors = new T.InstancedMesh(solid(footprint(kind, w * 0.8, d * 0.8), 0.014, 0.002), kit.floor, n);
  const o = new T.Object3D();
  const c = new T.Color();
  for (let i = 0; i < n; i++) {
    o.position.y = 0.08 + i * gap;
    o.updateMatrix();
    floors.setMatrixAt(i, o.matrix);
    const r = rnd();
    if (r < lit * 0.22) c.set(C.core);
    else if (r < lit * 0.7) c.set(C.circuit).multiplyScalar(0.6);
    else c.set(C.magenta).multiplyScalar(0.12 + rnd() * 0.32);
    floors.setColorAt(i, c);
  }
  g.add(floors);
  return g;
}

function lines(points, mat) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(points), 3));
  return new T.LineSegments(g, mat);
}

function skyline(kit) {
  const group = new T.Group();
  const inner = new T.Group();
  inner.position.y = -2.1;
  group.add(inner);
  const rnd = seeded(54);

  const plan = [
    { kind: 'chamfer', w: 0.98, d: 0.98, h: 4.5, x: 0.05, z: -0.1, turn: 0.2, lit: 0.34 },
    { kind: 'blade', w: 1.5, d: 0.72, h: 3.45, x: -1.18, z: 0.12, turn: 0.62, lit: 0.24 },
    { kind: 'hex', w: 0.95, d: 0.95, h: 2.75, x: 1.18, z: 0.3, turn: 0.1, lit: 0.3 },
    { kind: 'box', w: 0.72, d: 0.72, h: 1.75, x: -0.42, z: 1.12, turn: -0.18, lit: 0.36 },
    { kind: 'box', w: 0.6, d: 0.95, h: 3.1, x: 0.98, z: -1.05, turn: 0.32, lit: 0.18 },
    { kind: 'chamfer', w: 0.82, d: 0.62, h: 2.2, x: -1.05, z: -1.12, turn: -0.3, lit: 0.22 },
    { kind: 'hex', w: 0.62, d: 0.62, h: 1.05, x: 0.72, z: 1.32, turn: 0.4, lit: 0.45 },
  ];
  const towers = plan.map((p) => {
    const t = tower(kit, rnd, p);
    inner.add(t);
    return t;
  });

  // Site plate and survey grid
  const plate = pane(kit, solid(footprint('chamfer', 4.5, 4.5), 0.1, 0.02));
  plate.position.y = -0.14;
  inner.add(plate);
  const pts = [];
  for (let i = -8; i <= 8; i++) {
    const v = i * 0.55;
    pts.push(v, 0, -4.4, v, 0, 4.4, -4.4, 0, v, 4.4, 0, v);
  }
  const grid = lines(pts, kit.faint);
  grid.position.y = -0.17;
  inner.add(grid);

  return {
    group,
    tick(t, enter) {
      group.rotation.y = -0.5 + t * 0.07;
      // Towers rise out of the plate once, on arrival.
      towers.forEach((tw, i) => {
        const k = Math.min(Math.max(enter * 1.9 - i * 0.13, 0), 1);
        tw.scale.y = Math.max(1 - Math.pow(1 - k, 4), 0.001);
      });
    },
  };
}

function sheets(kit) {
  const group = new T.Group();
  const inner = new T.Group();
  group.add(inner);
  const bar = new T.BoxGeometry(1, 1, 0.012);
  const layouts = [
    [[0, 1.05, 2.0, 0.05, 1], [-0.55, 0.62, 0.9, 0.2, 0], [-0.62, 0.3, 0.76, 0.05, 1], [-0.75, -0.1, 0.5, 0.14, 0]],
    [[-0.68, 0.5, 0.62, 0.62, 1], [0.04, 0.5, 0.62, 0.62, 0], [0.76, 0.5, 0.62, 0.62, 1], [0, -0.35, 2.06, 0.04, 1]],
    [[-0.5, 0.75, 1.05, 0.05, 1], [-0.42, 0.58, 1.2, 0.05, 1], [-0.55, 0.41, 0.95, 0.05, 1], [0.7, 0.3, 0.55, 1.0, 0]],
    [[0, 0.9, 2.06, 0.04, 1], [0, -0.9, 2.06, 0.04, 1], [-0.7, 0, 0.6, 0.9, 0]],
  ];
  const items = layouts.map((rows, i) => {
    const s = new T.Group();
    const g = solid(footprint('box', 2.6, 0.07), 3.1, 0.014);
    g.translate(0, -1.55, 0);
    s.add(pane(kit, g));
    rows.forEach(([x, y, w, h, tone]) => {
      const m = new T.Mesh(bar, tone ? kit.violet : kit.core);
      m.position.set(x, y, -0.07);
      m.scale.set(w, h, 1);
      s.add(m);
    });
    inner.add(s);
    return s;
  });
  return {
    group,
    tick(t) {
      group.rotation.set(0.14, 0.52 + Math.sin(t * 0.22) * 0.14, 0);
      const open = 0.62 + Math.sin(t * 0.45) * 0.1;
      items.forEach((s, i) => {
        const k = i - (items.length - 1) / 2;
        s.position.set(k * 0.16, k * -0.14, k * open);
      });
    },
  };
}

function beacon(kit) {
  const group = new T.Group();
  const inner = new T.Group();
  inner.position.y = -1.9;
  group.add(inner);
  const mast = tower(kit, seeded(9), { kind: 'hex', w: 1.05, d: 1.05, h: 3.9, lit: 0.2, gap: 0.2 });
  inner.add(mast);
  const core = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 3.6, 16), kit.core);
  core.position.y = 1.95;
  inner.add(core);
  const rings = [0, 1, 2].map((i) => {
    const r = new T.Mesh(new T.TorusGeometry(1.15 + i * 0.42, 0.055 - i * 0.01, 20, 96), kit.shell);
    r.userData.glass = true;
    r.rotation.x = Math.PI / 2;
    r.position.y = 2.9 - i * 0.62;
    inner.add(r);
    return r;
  });
  const pulses = [0, 1, 2].map(() => {
    const p = new T.Mesh(new T.TorusGeometry(1, 0.006, 6, 120), new T.MeshBasicMaterial({
      color: C.circuit, transparent: true, depthWrite: false,
    }));
    p.rotation.x = Math.PI / 2;
    p.position.y = 0.03;
    inner.add(p);
    return p;
  });
  return {
    group,
    tick(t) {
      group.rotation.y = t * 0.16;
      group.rotation.x = 0.2;
      rings.forEach((r, i) => {
        r.position.y = 2.9 - i * 0.62 + Math.sin(t * 0.7 + i) * 0.07;
        r.rotation.y = Math.sin(t * 0.4 + i * 1.3) * 0.12;
      });
      pulses.forEach((p, i) => {
        const k = (t * 0.16 + i / 3) % 1;
        p.scale.setScalar(0.6 + k * 2.3);
        p.material.opacity = (1 - k) * 0.7;
      });
    },
  };
}

function lattice(kit) {
  const group = new T.Group();
  const geo = solid(footprint('box', 0.86, 0.86), 0.86, 0.03);
  geo.translate(0, -0.43, 0);
  const seed = new T.BoxGeometry(0.42, 0.42, 0.42);
  const dim = new T.BoxGeometry(0.09, 0.09, 0.09);
  const blocks = [];
  let found = null;
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    // Open the front corner so the lit block can be seen.
    if (x + y + z >= 2) continue;
    const b = pane(kit, geo);
    const isFound = x === 1 && y === 0 && z === 0;
    b.add(new T.Mesh(isFound ? seed : dim, isFound ? kit.core : kit.violet));
    b.userData.home = [x, y, z];
    if (isFound) found = b;
    group.add(b);
    blocks.push(b);
  }
  return {
    group,
    tick(t) {
      group.rotation.set(0.42, 0.62 + Math.sin(t * 0.2) * 0.28, 0);
      const s = 1.04 + Math.sin(t * 0.5) * 0.05;
      blocks.forEach((b) => {
        const [x, y, z] = b.userData.home;
        const out = b === found ? 0.34 + Math.sin(t * 0.8) * 0.1 : 0;
        b.position.set(x * s + out, y * s, z * s + out * 0.6);
      });
    },
  };
}

function links(kit) {
  const group = new T.Group();
  const geo = new T.TorusGeometry(0.92, 0.2, 28, 96);
  const bead = new T.SphereGeometry(0.075, 20, 14);
  const rings = [-1, 0, 1].map((i) => {
    const holder = new T.Group();
    const r = new T.Mesh(geo, kit.shell);
    r.userData.glass = true;
    holder.add(r);
    holder.position.y = i * 1.22;
    holder.rotation.y = i === 0 ? Math.PI / 2 : 0;
    const beads = [0, 1, 2, 3].map((k) => {
      const b = new T.Mesh(bead, k === 0 ? kit.core : kit.violet);
      holder.add(b);
      return b;
    });
    group.add(holder);
    return { beads, dir: i === 0 ? -1 : 1 };
  });
  return {
    group,
    tick(t) {
      group.rotation.set(0.16, 0.5 + t * 0.18, 0.42);
      rings.forEach(({ beads, dir }) => beads.forEach((b, k) => {
        const a = dir * (t * 0.75) + k * 0.24;
        b.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
      }));
    },
  };
}

const MODELS = { skyline, sheets, beacon, lattice, links };

/* --- Mount ------------------------------------------------------------------ */

export function mountGlass(host, { model, models } = {}) {
  let tier = pickTier();
  if (tier === 'none') return null;
  const names = models || [model || 'skyline'];
  const isHero = host.dataset.stage === 'hero';

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.transmissionResolutionScale = 0.7;
  renderer.setClearColor(C.space, 1);

  const scene = new T.Scene();
  // Tone mapping skips the clear colour, so the canvas matches the page exactly.
  const env = studioLight(renderer);
  scene.environment = env.texture;
  const key = new T.DirectionalLight(0xffffff, 0.35);
  key.position.set(4, 6, 5);
  scene.add(key);

  const glow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: glowTexture(), toneMapped: false })
  );
  glow.position.z = -3.2;
  glow.scale.set(isHero ? 13 : 10, isHero ? 13 : 10, 1);

  const camera = new T.PerspectiveCamera(26, 1, 0.1, 60);
  const mats = makeMaterials();
  const kit = { ...mats, shell: tier === 'full' ? mats.glass : mats.liteGlass };

  const stage = new T.Group();
  stage.add(glow);
  scene.add(stage);
  const built = names.map((n) => {
    const m = MODELS[n](kit);
    const slot = new T.Group();
    slot.add(m.group);
    stage.add(slot);
    return { ...m, slot, weight: 0 };
  });
  built[0].weight = 1;
  let active = 0;

  function useLite() {
    tier = 'lite';
    scene.traverse((o) => { if (o.userData.glass) o.material = mats.liteGlass; });
  }

  let dpr = Math.min(window.devicePixelRatio || 1, tier === 'full' ? 1.75 : 1.5);

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const wide = window.innerWidth >= 1000;
    if (isHero) {
      // Wide: towers stand right of the headline. Narrow: above it.
      stage.position.set(wide ? Math.min(w / h, 2.1) * 1.32 : 0, wide ? 0.05 : 0.7, 0);
      stage.scale.setScalar(wide ? 1.02 : Math.min(0.92, (w / h) * 1.12));
    } else {
      stage.position.set(0, 0, 0);
      stage.scale.setScalar(Math.min(1, (w / h) * 1.05));
    }
    if (reduced.matches) draw(0);
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (window.matchMedia('(hover: hover)').matches) {
    window.addEventListener('pointermove', onPointer, { passive: true });
  }

  let time = 0;
  let leave = 0;

  function draw(dt) {
    time += dt;
    const still = reduced.matches;
    const enter = still ? 1 : Math.min(time / 2.4, 1);
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    const r = host.getBoundingClientRect();
    const target = isHero ? Math.min(Math.max(-r.top / r.height, 0), 1) : 0;
    leave += (target - leave) * (still ? 1 : 0.12);

    built.forEach((b, i) => {
      const goal = i === active ? 1 : 0;
      b.weight += (goal - b.weight) * (still ? 1 : Math.min(dt * 5, 1));
      if (Math.abs(goal - b.weight) < 0.002) b.weight = goal;
      b.slot.visible = b.weight > 0.01;
      if (!b.slot.visible) return;
      const side = i < active ? 1 : -1;
      b.slot.scale.setScalar(0.55 + b.weight * 0.45);
      b.slot.position.y = side * (1 - b.weight) * 5;
      b.slot.rotation.y = side * (1 - b.weight) * 1.4;
      b.tick(still ? 2 : time, enter);
    });

    // Scrolling out of the hero walks the camera down to street level and in.
    camera.position.set(
      pointer.x * 0.7,
      (isHero ? 0.55 : 0.5) - pointer.y * 0.4 - leave * 1.5,
      (isHero ? 12.2 : 11.4) - leave * 3.6
    );
    camera.lookAt(0, isHero ? 0.1 + leave * 0.9 : 0, 0);
    renderer.render(scene, camera);
  }

  /* Watch the real frame rate and adapt. The limit sits below 30 frames a second
     because battery savers and some browsers cap a healthy page at exactly 30. */
  let slow = 0;
  let seen = 0;
  function adapt(dt) {
    if (++seen < 20) return;
    slow = dt > 0.04 ? slow + 1 : Math.max(slow - 1, 0);
    if (slow < 24) return;
    slow = 0;
    if (dpr > 1) { dpr = 1; resize(); }
    else if (tier === 'full') useLite();
  }

  let raf = 0;
  let last = 0;
  let onScreen = true;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = last ? (now - last) / 1000 : 0.016;
    last = now;
    adapt(dt);
    draw(Math.min(dt, 0.05));
  }
  function sync() {
    cancelAnimationFrame(raf);
    last = 0;
    if (onScreen && !document.hidden && !reduced.matches) raf = requestAnimationFrame(loop);
  }

  host.appendChild(renderer.domElement);
  resize();
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(host);
  document.addEventListener('visibilitychange', sync);
  renderer.domElement.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(raf);
    host.classList.remove('is-ready');
  });
  draw(0);
  sync();
  host.classList.add('is-ready');

  return {
    show(i) {
      if (i === active || !built[i]) return;
      active = i;
      if (reduced.matches) draw(0);
    },
    // For checking a frame by hand: stop the loop and render one moment.
    freeze(t, i = active) {
      cancelAnimationFrame(raf);
      onScreen = false;
      active = i;
      built.forEach((b, k) => { b.weight = k === i ? 1 : 0; });
      time = t;
      draw(0);
    },
    get tier() { return tier; },
  };
}
