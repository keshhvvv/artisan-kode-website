/* ==========================================================================
   Artisan Kode — The world behind the homepage

   One fixed canvas, one continuous place. Scrolling flies the camera through
   it: a glass star at the centre of a burst, a wall of raw pixels that turns
   into words, four sculptures made of rings, and the star again at the end.

   How a frame is made
     1. light      strands, circuits, dust and lit parts, in high dynamic range
     2. glass      back faces, then front faces. Each bends what is already
                   drawn behind it, a little differently per colour
     3. bloom      bright areas spill light, at falling resolutions
     4. finish     tone, a trace of lens fringing, vignette, fine grain

   still(...) exists so any moment can be rendered by hand; the pictures used for reduced motion are made that way.
   ========================================================================== */

import * as T from '/assets/vendor/three.js';

const DEPTH = { star: 0, words: -34, sheets: -64, beacon: -88, lattice: -112, links: -136, end: -196 };
const SIDE = 3.1; // structures stand this far off the flight path
const STANDS = ['sheets', 'beacon', 'lattice', 'links'];

const hex = (h) => new T.Color(h).convertSRGBToLinear();
const PEACH = '#F8CEAA', PINK = '#E26296', CIRCUIT = '#EFE6FF';

function seeded(s) { return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const SIDEWAYS = new T.Vector3(1, 0, 0), UP = new T.Vector3(0, 1, 0), TOWARD = new T.Vector3(0, 0, 1);
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/* --- Light: strands ------------------------------------------------------- */

const RAMP = /* glsl */`
  vec3 ramp(float s) {
    vec3 c = mix(vec3(1.0, .80, .58), vec3(.95, .42, .19), smoothstep(.0, .26, s));
    c = mix(c, vec3(.76, .125, .30), smoothstep(.22, .52, s));
    c = mix(c, vec3(.51, .045, .262), smoothstep(.48, .74, s));
    return mix(c, vec3(.16, .022, .24), smoothstep(.7, 1., s));
  }`;

function strands(count, time, rnd) {
  const SEG = 26;
  const g = new T.InstancedBufferGeometry();
  const base = [], idx = [];
  for (let i = 0; i <= SEG; i++) base.push(i / SEG, -1, 0, i / SEG, 1, 0);
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(base), 3));
  g.setIndex(idx);
  const dir = new Float32Array(count * 3), par = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, z = (rnd() * 2 - 1) * 0.86, r = Math.sqrt(1 - z * z);
    dir.set([Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.92, z], i * 3);
    const long = rnd() < 0.12;
    par.set([long ? 4.6 + rnd() * 3.2 : 1.9 + Math.pow(rnd(), 1.5) * 3.1, rnd(), rnd(), 0.006 + Math.pow(rnd(), 3) * 0.03], i * 4);
  }
  g.setAttribute('aDir', new T.InstancedBufferAttribute(dir, 3));
  g.setAttribute('aPar', new T.InstancedBufferAttribute(par, 4));
  const m = new T.ShaderMaterial({
    uniforms: { uT: time, uGrow: { value: 0 }, uGain: { value: 1 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aDir; attribute vec4 aPar;
      uniform float uT, uGrow;
      varying float vS, vE, vA, vSeed;
      vec3 at(float s) {
        vec3 d = normalize(aDir);
        vec3 u = normalize(cross(d, vec3(.31, .9, .29))), v = cross(d, u);
        float g = clamp(uGrow * 1.35 - aPar.y * .35, 0., 1.);
        g = 1. - pow(1. - g, 3.);
        float L = aPar.x * g, k = aPar.y * 40.;
        vec3 p = aDir * (.12 + L * s);
        float sw = s * s * aPar.x;
        p += (u * sin(s * 3.4 + k + uT * .22) + v * cos(s * 2.7 + k * 1.7 - uT * .18)) * sw * .24 * g;
        p += (u * cos(s * 11. + k * 2.3 + uT * .5) + v * sin(s * 13. + k - uT * .4)) * sw * s * .055 * g;
        return p;
      }
      void main() {
        float s = position.x;
        vec3 p = at(s), q = at(s + .012);
        vec4 w = modelMatrix * vec4(p, 1.);
        vec3 tan = normalize((modelMatrix * vec4(q - p, 0.)).xyz + 1e-5);
        vec3 toCam = cameraPosition - w.xyz;
        float dist = length(toCam);
        vec3 side = normalize(cross(tan, toCam));
        float want = aPar.w * (1. - s * .8) * smoothstep(0., .1, s);
        float least = dist * .00085;
        float wd = max(want, least);
        vA = clamp(want / wd, .12, 1.) * smoothstep(.6, 3.5, dist);
        w.xyz += side * position.y * wd;
        vS = s * mix(.72, 1.12, aPar.z); vE = position.y; vSeed = aPar.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uT, uGain; varying float vS, vE, vA, vSeed; ${RAMP}
      void main() {
        float body = 1. - vE * vE;
        float run = fract(vS * .8 - uT * .09 + vSeed * 7.);
        float pulse = exp(-pow((run - .5) * 16., 2.));
        float a = body * vA * pow(1. - clamp(vS, 0., 1.), .8);
        gl_FragColor = vec4(ramp(vS) * a * (.05 + .14 * smoothstep(.02, .3, vS) + pulse * .8 * smoothstep(.05, .3, vS)) * uGain, 1.);
      }`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/* The strands that leave the burst straighten into circuit traces. */
function circuits(count, time, rnd) {
  const pos = [], nxt = [], par = [], idx = [], ends = [];
  const strip = (pts, seed) => {
    const len = pts.slice(1).reduce((a, p, i) => a + p.distanceTo(pts[i]), 0);
    let run = 0;
    pts.forEach((p, i) => {
      if (i) run += p.distanceTo(pts[i - 1]);
      const n = pts[i + 1] || p.clone().multiplyScalar(2).sub(pts[i - 1]);
      for (const e of [-1, 1]) { pos.push(p.x, p.y, p.z); nxt.push(n.x, n.y, n.z); par.push(run / len, e, seed); }
      if (i) { const k = pos.length / 3; idx.push(k - 4, k - 3, k - 2, k - 3, k - 1, k - 2); }
    });
  };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  for (let i = 0; i < count; i++) {
    const a = (i + rnd() * 0.8) / count * Math.PI * 2;
    const z = (rnd() * 2 - 1) * 1.7;
    const seed = rnd();
    const c = Math.cos(a), s = Math.sin(a);
    const p = V(c * 1.5, s * 1.3, z * 0.5);
    const pts = [p];
    let q = V(c * (3.1 + rnd()), s * (2.6 + rnd() * 0.8), z);
    pts.push(q);
    // then only straight and 45 degree runs, the way a board is routed
    let h = Math.round(a / (Math.PI / 4));
    const n = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const d = 0.45 + rnd() * 1.5;
      const b = h * Math.PI / 4;
      q = V(q.x + Math.cos(b) * d, q.y + Math.sin(b) * d, q.z + (k === 1 ? (rnd() - 0.5) * 1.2 : 0));
      pts.push(q);
      if (k === 0 && rnd() < 0.5) {
        const b2 = (h + (rnd() < 0.5 ? 1 : -1)) * Math.PI / 4, d2 = 0.4 + rnd() * 0.9;
        const e = V(q.x + Math.cos(b2) * d2, q.y + Math.sin(b2) * d2, q.z);
        strip([q, e], seed);
        ends.push([e, rnd()]);
      }
      h += rnd() < 0.5 ? 1 : -1;
    }
    strip(pts, seed);
    ends.push([q, rnd()]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aNext', new T.BufferAttribute(new Float32Array(nxt), 3));
  g.setAttribute('aPar', new T.BufferAttribute(new Float32Array(par), 3));
  g.setIndex(idx);
  const uniforms = { uT: time, uGrow: { value: 0 }, uPx: { value: 1 } };
  const lines = new T.Mesh(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aNext, aPar; varying vec3 vP; varying float vF;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        vec3 tan = normalize((modelMatrix * vec4(aNext - position, 0.)).xyz);
        vec3 toCam = cameraPosition - w.xyz; float dist = length(toCam);
        w.xyz += normalize(cross(tan, toCam)) * aPar.y * max(.0085, dist * .0008);
        vP = aPar; vF = smoothstep(1., 4., dist);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uT, uGrow; varying vec3 vP; varying float vF;
      void main() {
        float g = clamp(uGrow * 2. - 1. - vP.z * .15, 0., 1.);
        if (vP.x > g) discard;
        float run = fract(vP.x * .7 - uT * .16 + vP.z * 5.);
        float pulse = exp(-pow((run - .5) * 22., 2.));
        vec3 c = mix(vec3(.75, .2, .42), vec3(.80, .72, 1.), smoothstep(.0, .35, vP.x));
        gl_FragColor = vec4(c * (.22 + pulse * 1.8) * smoothstep(0., .18, vP.x) * vF, 1.);
      }`,
  }));
  lines.frustumCulled = false;
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(new Float32Array(ends.flatMap(([p]) => [p.x, p.y, p.z])), 3));
  pg.setAttribute('aR', new T.BufferAttribute(new Float32Array(ends.map(([, r]) => r)), 1));
  const nodes = new T.Points(pg, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aR; uniform float uPx, uGrow, uT; varying float vR, vF, vB;
      void main() {
        vec4 v = modelViewMatrix * vec4(position, 1.);
        float on = smoothstep(.86, 1., uGrow - aR * .04);
        vR = aR; vF = smoothstep(1., 4., -v.z) * on; vB = .75 + .5 * sin(uT * 1.3 + aR * 40.);
        gl_PointSize = uPx * (.17 + aR * .1) * on / -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`
      varying float vR, vF, vB;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.; float r = length(p);
        float dotted = smoothstep(.5, .38, r);
        float ring = smoothstep(.95, .82, r) * smoothstep(.62, .74, r) + smoothstep(.3, .2, r);
        float a = vR < .45 ? dotted : ring;
        gl_FragColor = vec4(vec3(.86, .78, 1.) * a * vF * vB * .8, 1.);
      }`,
  }));
  nodes.frustumCulled = false;
  return { lines, nodes, uniforms };
}

function glowSprite(size, stops) {
  const m = new T.ShaderMaterial({
    uniforms: { uA: { value: 1 }, uC: { value: stops } },
    transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vU; void main(){ vU = uv * 2. - 1.;
      vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); float s = length(modelMatrix[0].xyz);
      c.xy += position.xy * s; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float uA; uniform vec3 uC[3]; varying vec2 vU;
      void main(){ float r = length(vU); float e = smoothstep(1., 0., r);
      vec3 c = uC[0] * pow(e, 14.) + uC[1] * pow(e, 5.) + uC[2] * pow(e, 2.2);
      gl_FragColor = vec4(c * uA, 1.); }`,
  });
  const q = new T.Mesh(new T.PlaneGeometry(size, size), m);
  q.frustumCulled = false;
  return q;
}

/* --- Light: dust that becomes words ---------------------------------------- */

function wordTargets(count, narrow, rnd, own) {
  const cv = document.createElement('canvas');
  const lines = own || (narrow
    ? ['Your', 'Business', 'Open till 7', 'Call to book']
    : ['Your Business', 'Call or book online', 'Open today until 7']);
  cv.width = 1900; cv.height = lines.length * 190 + 40;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.font = '500 160px Jost, sans-serif';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  lines.forEach((l, i) => c.fillText(l, 10, 120 + i * 190));
  const w = Math.max(...lines.map((l) => c.measureText(l).width));
  const px = c.getImageData(0, 0, cv.width, cv.height).data;
  const hits = [];
  for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) if (px[(y * cv.width + x) * 4 + 3] > 120) hits.push(x, y);
  const k = Math.min((narrow ? 5.3 : 6.4) / w, (narrow ? 4.4 : 4.1) / (lines.length * 190)), width = w * k, out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const h = Math.floor(rnd() * hits.length / 2) * 2;
    out.set([(hits[h] + rnd() * 2) * k - width / 2, (cv.height / 2 - hits[h + 1] - rnd() * 2) * k, DEPTH.words + (rnd() - 0.5) * 0.1], i * 3);
  }
  return out;
}

function dust(count, narrow, time, rnd, own) {
  const g = new T.BufferGeometry();
  const a = new Float32Array(count * 3), b = new Float32Array(count * 3), d = new Float32Array(count * 3), r = new Float32Array(count * 4);
  const cols = narrow ? 118 : 220, rows = Math.ceil(count / cols);
  const pw = narrow ? 5.3 : 6.9, ph = narrow ? 5.4 : 5.2;
  for (let i = 0; i < count; i++) {
    const t = rnd() * Math.PI * 2, rad = 2.5 + Math.pow(rnd(), 0.7) * 13;
    a.set([Math.cos(t) * rad, Math.sin(t) * rad * 0.75, (rnd() - 0.5) * 11], i * 3);
    b.set([((i % cols) / cols - 0.5) * pw, (0.5 - Math.floor(i / cols) / rows) * ph, DEPTH.words], i * 3);
    const t2 = rnd() * Math.PI * 2, r2 = 3.2 + rnd() * 11;
    d.set([Math.cos(t2) * r2, Math.sin(t2) * r2 * 0.7, DEPTH.words - 6 - rnd() * 46], i * 3);
    r.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  g.setAttribute('position', new T.BufferAttribute(a, 3));
  g.setAttribute('aPix', new T.BufferAttribute(b, 3));
  g.setAttribute('aWord', new T.BufferAttribute(wordTargets(count, narrow, rnd, own), 3));
  g.setAttribute('aFar', new T.BufferAttribute(d, 3));
  g.setAttribute('aR', new T.BufferAttribute(r, 4));
  const m = new T.ShaderMaterial({
    uniforms: { uT: time, uM: { value: 0 }, uPx: { value: 1 }, uGrow: { value: 0 }, uShow: { value: 1 }, uFit: { value: narrow ? 1.35 : 1 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 aPix, aWord, aFar; attribute vec4 aR;
      uniform float uT, uM, uPx, uGrow, uShow, uFit; varying vec3 vC;
      vec3 swirl(vec3 p, float k) {
        return vec3(sin(p.y * .9 + uT * .5 + k), cos(p.x * .7 - uT * .4 + k * 1.7), sin(p.x * .8 + p.y * .6 + uT * .3)) ;
      }
      void main() {
        float lag = aR.x * .35;
        float m1 = smoothstep(0., 1., clamp((uM - lag) / .65, 0., 1.));
        float m2 = smoothstep(0., 1., clamp((uM - 1. - lag) / .65, 0., 1.));
        float m3 = smoothstep(0., 1., clamp((uM - 2. - lag) / .65, 0., 1.));
        vec3 home = position * mix(.05, 1., uGrow);
        home += swirl(position, aR.y * 6.) * .25;
        vec3 noise = vec3(0., 0., (step(.5, aR.y) * 2. - 1.) * aR.z * .05);
        vec3 p = mix(home, aPix + noise, m1);
        p = mix(p, aWord, m2);
        p = mix(p, aFar + swirl(aFar, aR.y * 6.) * .3, m3);
        float fly = m1 * (1. - m1) + m2 * (1. - m2) + m3 * (1. - m3);
        p += swirl(p * .9, aR.y * 6.28) * fly * (1.4 + aR.z * 3.2);
        vec4 v = modelViewMatrix * vec4(p, 1.);
        float dist = -v.z;
        // As pixels every dot shows one shade of a picture; as words they agree.
        vec2 cell = floor(aPix.xy * 4.4) / 4.4;
        float shade = fract(sin(cell.x * 57.1 + cell.y * 311.7) * 437.5);
        float form = .5 + .5 * sin(cell.x * 1.1 + sin(cell.y * 1.4) * 1.6 + 1.);
        shade = clamp(form * .75 + (shade - .5) * .7, 0., 1.);
        vec3 pixel = mix(vec3(.05, .008, .09), vec3(.42, .05, .17), smoothstep(0., .55, shade));
        pixel = mix(pixel, vec3(.95, .42, .26), smoothstep(.55, 1., shade)) * (.35 + aR.w * .5);
        float wx = clamp(aWord.x / 6.4 + .5, 0., 1.);
        vec3 word = mix(vec3(1., .82, .66), vec3(.95, .36, .55), wx * wx) * .42;
        vec3 ember = mix(vec3(.62, .12, .30), vec3(1., .72, .52), aR.z * aR.z) * (.05 + pow(aR.w, 9.) * 2.2);
        vec3 c = mix(ember, pixel, m1); c = mix(c, word, m2); c = mix(c, ember * .8, m3);
        c *= 1. + fly * 2.;
        float size = mix(.013 + pow(aR.w, 7.) * .045, .036 * uFit, m1); size = mix(size, .024 * uFit, m2); size = mix(size, .012 + pow(aR.w, 6.) * .04, m3);
        float s = uPx * size / dist;
        vC = c * clamp(s / 1.4, .05, 1.) * smoothstep(.4, 2.4, dist) * smoothstep(46., 22., dist) * uShow;
        gl_PointSize = max(s, 1.4);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(vC * smoothstep(1., .35, r), 1.); }`,
  });
  const p = new T.Points(g, m);
  p.frustumCulled = false;
  return p;
}

/* --- Glass ------------------------------------------------------------------- */

function glassMaterial(shared, side, o = {}) {
  return new T.ShaderMaterial({
    side,
    uniforms: {
      tBack: shared.tBack, uRes: shared.uRes, uT: shared.uT,
      uBend: { value: o.bend ?? 0.16 }, uTint: { value: o.tint ?? new T.Vector3(0.78, 0.62, 0.86) },
      uSpill: { value: o.spill ?? 1 }, uSplit: { value: o.split ?? 0.2 }, uEdge: { value: o.edge ?? 0 }, uBackFace: { value: side === T.BackSide ? 1 : 0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aCut; varying vec3 vN, vP, vCut;
      void main() {
        vCut = aCut;
        #ifdef USE_INSTANCING
          mat4 mm = modelMatrix * instanceMatrix;
        #else
          mat4 mm = modelMatrix;
        #endif
        vec4 w = mm * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(mm) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tBack; uniform vec2 uRes; uniform float uBend, uSpill, uSplit, uEdge, uBackFace; uniform vec3 uTint;
      varying vec3 vN, vP, vCut;
      // A dark studio: thin white strips, one broad pink wall, a purple floor.
      float strip(vec3 d, vec3 c, vec3 u, float w, float h) {
        vec3 n = normalize(c), r = normalize(cross(u, n)), t = cross(n, r);
        float k = dot(d, n); if (k < .05) return 0.;
        vec2 q = vec2(dot(d, r), dot(d, t)) / k;
        return smoothstep(w, w * .55, abs(q.x)) * smoothstep(h, h * .7, abs(q.y));
      }
      vec3 studio(vec3 d) {
        vec3 c = vec3(.010, .006, .018) + vec3(.05, .012, .07) * smoothstep(.3, -1., d.y);
        c += vec3(1., .97, .95) * 5.5 * strip(d, vec3(-1., .35, .55), vec3(0., 1., 0.), .06, 1.5);
        c += vec3(1., .90, .84) * 4. * strip(d, vec3(.8, .25, .8), vec3(.15, 1., 0.), .035, 1.1);
        c += vec3(.86, .20, .42) * 1.5 * strip(d, vec3(1., .1, -.5), vec3(0., 1., 0.), .75, 1.);
        c += vec3(.36, .07, .55) * 1.3 * strip(d, vec3(-.7, -.5, -.8), vec3(0., 1., 0.), 1., .8);
        c += vec3(1., .86, .74) * 2.4 * strip(d, vec3(.1, 1., .15), vec3(0., 0., 1.), .9, .16);
        return c;
      }
      void main() {
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN);
        if (dot(N, V) < 0.) N = -N;
        float nv = clamp(dot(N, V), 0., 1.);
        float f = .045 + .955 * pow(1. - nv, 5.);
        vec2 uv = gl_FragCoord.xy / uRes;
        vec2 n2 = (viewMatrix * vec4(N, 0.)).xy;
        n2.x *= uRes.y / uRes.x;
        float bend = uBend * (.35 + .65 * (1. - nv));
        vec3 through = vec3(0.);
        for (int i = 0; i < 5; i++) {
          float k = float(i) / 4.;
          vec3 s = texture2D(tBack, uv - n2 * bend * (1. + (k - .5) * uSplit * 2.)).rgb;
          vec3 w = vec3(smoothstep(.7, 0., k), 1. - abs(k - .5) * 1.7, smoothstep(.3, 1., k));
          through += min(s, vec3(9.)) * w;
        }
        through /= vec3(1.79, 2.45, 1.79);
        vec3 R = reflect(-V, N);
        vec3 film = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + nv * 1.4 + .15));
        vec3 light = studio(R) * mix(vec3(1.), film * 1.5, .32);
        float rim = pow(1. - nv, 2.6);
        vec3 c = through * uTint * uSpill * (1. - f * .7);
        c += light * (f * 1.5 + .035);
        c += vec3(.50, .13, .42) * rim * .16;
        if (uBackFace > .5) c = mix(through, c, .75);
        if (uEdge > 0.) {
          vec3 e = smoothstep(fwidth(vCut) * 1.6, vec3(0.), vCut);
          c += vec3(1., .86, .74) * max(e.x, max(e.y, e.z)) * uEdge * (.35 + .65 * (1. - uBackFace));
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}

/* The brand star as a cut stone, in the logo's own proportions: two long
   upright rays, four at thirty degrees, two short ones level. */
function starGeometry() {
  const S = 0.112, rays = [[90, 27], [30, 22.1], [0, 11.3], [-30, 22.1], [-90, 27], [-150, 22.1], [-180, 11.3], [-210, 22.1]];
  const out = [];
  rays.forEach(([deg, r], i) => {
    const next = i === rays.length - 1 ? -270 : rays[i + 1][0];
    const a = deg * Math.PI / 180, b = (deg + next) / 2 * Math.PI / 180, inner = deg - next > 40 ? 4.4 : 5.6;
    out.push([Math.cos(a) * r * S, Math.sin(a) * r * S, 0], [Math.cos(b) * inner * S, Math.sin(b) * inner * S, 0]);
  });
  const v = [], D = 0.62, n = out.length;
  for (let i = 0; i < n; i++) { // the outline runs clockwise
    const p = out[i], q = out[(i + 1) % n];
    v.push(0, 0, D, ...q, ...p, 0, 0, -D, ...p, ...q);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('aCut', new T.BufferAttribute(new Float32Array(v.map((_, i) => (i % 9 === 0 || i % 9 === 4 || i % 9 === 8 ? 1 : 0))), 3));
  g.computeVertexNormals();
  return g;
}

/* --- Rings: one band of satin metal, repeated ------------------------------ */

/* Every sculpture is the same thin band, many times over. What changes is the
   path the bands follow, how each one is turned, and how its outline waves.
   They are lit from inside by a small light, and by the studio around them. */
function rings(n, time, { segs = 180, wide = 0.08, thin = 0.018, lobes = 2, heat = 1.6, run = 0, closed = false } = {}) {
  const cross = [], C = 10;
  for (let i = 0; i < C; i++) { // a rounded rectangle, as a squashed superellipse
    const a = i / C * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 0.36;
    const x = Math.sign(c) * Math.abs(c) ** p, y = Math.sign(s) * Math.abs(s) ** p;
    cross.push([x * thin / 2, y * wide / 2, Math.sign(c) * Math.abs(c) ** (2 - p), Math.sign(s) * Math.abs(s) ** (2 - p)]);
  }
  const pos = [], off = [], idx = [];
  for (let i = 0; i <= segs; i++) for (const c of cross) { pos.push(i / segs * Math.PI * 2, 0, 0); off.push(...c); }
  for (let i = 0; i < segs; i++) for (let j = 0; j < C; j++) { const a = i * C + j, b = i * C + (j + 1) % C; idx.push(a, a + C, b, b, a + C, b + C); }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aOff', new T.BufferAttribute(new Float32Array(off), 4));
  g.setIndex(idx);
  const shape = new Float32Array(n * 4), k = new Float32Array(n);
  for (let i = 0; i < n; i++) k[i] = i / (closed ? n : n - 1);
  g.setAttribute('aShape', new T.InstancedBufferAttribute(shape, 4)); // radius, wave height, wave turn, ruffle
  g.setAttribute('aK', new T.InstancedBufferAttribute(k, 1));
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uT: time, uLobes: { value: lobes }, uHeart: { value: new T.Vector3() }, uHeat: { value: heat }, uRun: { value: run }, uHot: { value: hex(PEACH) }, uClosed: { value: closed ? 1 : 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aOff, aShape; attribute float aK; uniform float uLobes;
      varying vec3 vN, vP, vT; varying float vK;
      vec3 at(float a) {
        float w = cos(a * uLobes + aShape.z), r = aShape.x * (1. + aShape.y * w);
        return vec3(cos(a) * r, sin(a) * r, aShape.w * sin(a * uLobes + aShape.z));
      }
      void main() {
        float a = position.x;
        vec3 p = at(a), t = normalize(at(a + .01) - at(a - .01));
        vec3 up = vec3(0., 0., 1.), out3 = normalize(cross(t, up)); up = cross(out3, t);
        p += out3 * aOff.x + up * aOff.y;
        mat4 mm = modelMatrix * instanceMatrix;
        vec4 w = mm * vec4(p, 1.);
        vP = w.xyz; vN = normalize(mat3(mm) * (out3 * aOff.z + up * aOff.w)); vT = normalize(mat3(mm) * t);
        vK = aK;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uHeart, uHot; uniform float uT, uHeat, uRun, uClosed;
      varying vec3 vN, vP, vT; varying float vK;
      float strip(vec3 d, vec3 c, vec3 u, float w, float h) {
        vec3 n = normalize(c), r = normalize(cross(u, n)), t = cross(n, r);
        float k = dot(d, n); if (k < .05) return 0.;
        vec2 q = vec2(dot(d, r), dot(d, t)) / k;
        return smoothstep(w * 1.5, w * .3, abs(q.x)) * smoothstep(h * 1.3, h * .5, abs(q.y));
      }
      vec3 studio(vec3 d) {
        vec3 c = vec3(.02, .008, .035) + vec3(.10, .02, .12) * smoothstep(.4, -1., d.y);
        c += vec3(1., .93, .9) * 3.4 * strip(d, vec3(-1., .5, .7), vec3(0., 1., 0.), .22, 1.5);
        c += vec3(.95, .25, .48) * 1.9 * strip(d, vec3(1., .15, -.1), vec3(0., 1., 0.), .7, 1.2);
        c += vec3(.42, .16, .95) * 1.3 * strip(d, vec3(-.6, -.7, -.3), vec3(0., 1., 0.), .9, .8);
        c += vec3(1., .72, .52) * 1.6 * strip(d, vec3(.1, 1., .2), vec3(0., 0., 1.), .9, .3);
        return c;
      }
      void main() {
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN);
        if (dot(N, V) < 0.) N = -N;
        float nv = clamp(dot(N, V), 0., 1.), f = pow(1. - nv, 5.);
        // the metal: warm at one end of the row, violet at the other, with a film of colour that turns with the view
        float at = mix(vK, .5 - .5 * cos(6.283 * vK), uClosed);
        vec3 metal = mix(vec3(1., .66, .47), vec3(.90, .23, .46), smoothstep(.0, .5, at));
        metal = mix(metal, vec3(.42, .13, .62), smoothstep(.45, 1., at));
        vec3 film = .5 + .5 * cos(6.283 * (vec3(0., .3, .62) + nv * .9 + at * .35));
        metal = mix(metal, metal * film * 2., .35);
        vec3 c = studio(reflect(-V, N)) * mix(metal, vec3(1.), f * .8) * (.55 + .8 * f);
        // light from the heart reaches the faces turned to it
        vec3 L = uHeart - vP; float d2 = dot(L, L); L /= sqrt(d2);
        float facing = max(dot(normalize(vN), L), 0.);
        vec3 H = normalize(L + V); float th = dot(vT, H);
        c += uHot * metal * uHeat * (facing * .9 + .06) / (.25 + d2);
        c += uHot * uHeat * pow(max(1. - th * th, 0.), 60.) * facing * .8 / (.4 + d2);
        float run = fract(vK - uT * .11), pulse = exp(-pow((run - .5) * 9., 2.));
        c += (metal * .5 + uHot * .35) * pulse * uRun;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new T.InstancedMesh(g, m, n);
  mesh.frustumCulled = false;
  const o = new T.Object3D(), heart = m.uniforms.uHeart.value;
  return {
    mesh,
    /* place(k, o) sets o's position and turn for the ring k of the way along, and
       returns [radius, height of the wave in its outline, where the wave starts, ruffle]. */
    lay(place) {
      for (let i = 0; i < n; i++) {
        o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1);
        shape.set(place(k[i], o), i * 4);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true; g.attributes.aShape.needsUpdate = true;
      mesh.parent.updateMatrixWorld(true);
      heart.setFromMatrixPosition(mesh.parent.matrixWorld);
    },
  };
}

/* --- The world ----------------------------------------------------------------- */

export function mountWorld(canvas, { tier = 'full', root = document } = {}) {
  const lite = tier === 'lite';
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch { return null; }
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = T.NoToneMapping;

  // An inner page opens on one thing: the star, a structure, or words of its own.
  const opening = root.querySelector('[data-hero]');
  const lead = opening?.dataset.hero;
  const spelled = opening?.dataset.words?.split('|');
  const onStage = (n) => (lead ? lead === n : !!root.querySelector(`[data-stop="${n}"]`));

  // The four structures stand along the flight path in the order the page names
  // them, on alternating sides.
  const row = [...new Set([...root.querySelectorAll('[data-stop]')].map((e) => e.dataset.stop))].filter((n) => STANDS.includes(n));
  const order = lead ? STANDS : [...row, ...STANDS.filter((n) => !row.includes(n))];
  const Z = { ...DEPTH };
  order.forEach((n, i) => { Z[n] = DEPTH[STANDS[i]]; });
  const sideOf = (n) => (order.indexOf(n) % 2 ? -1 : 1);

  const rnd = seeded(5417);
  const narrow = () => canvas.clientWidth / canvas.clientHeight < 0.95;
  const shared = { tBack: { value: null }, uRes: { value: new T.Vector2(1, 1) }, uT: { value: 0 } };
  const time = shared.uT;

  const light = new T.Scene(), glassBack = new T.Scene(), glassFront = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 90);

  // Every glass piece exists twice, inner faces and outer faces, moving together.
  const pairs = [];
  function glass(geo, parent, opts) {
    const anchor = new T.Object3D();
    parent.add(anchor);
    const b = new T.Mesh(geo, glassMaterial(shared, T.BackSide, opts));
    const f = new T.Mesh(geo, glassMaterial(shared, T.FrontSide, opts));
    for (const m of [b, f]) { m.matrixAutoUpdate = false; m.frustumCulled = false; }
    glassBack.add(b); glassFront.add(f);
    pairs.push({ anchor, b, f });
    return anchor;
  }

  /* The star and its burst: at the start of the page and again at the end. */
  const star = new T.Group();
  light.add(star);
  const fibre = strands(lite ? 1100 : 2600, time, rnd);
  const board = circuits(lite ? 26 : 40, time, rnd);
  const core = glowSprite(9, [new T.Vector3(3, 2.1, 1.35), new T.Vector3(0.20, 0.065, 0.035), new T.Vector3(0.035, 0.005, 0.02)]);
  star.add(core, fibre, board.lines, board.nodes);
  const gem = glass(starGeometry(), star, { bend: 0.42, tint: new T.Vector3(0.62, 0.42, 0.60), spill: 1.0, split: 0.3, edge: 1.1 });

  let motes = null, motesNarrow = null;
  function makeDust() {
    if (motes) { light.remove(motes); motes.geometry.dispose(); }
    motesNarrow = narrow();
    motes = dust(lite ? 13000 : 32000, motesNarrow, time, seeded(77), spelled);
    light.add(motes);
  }

  /* The home page opens on a night sky: a few small stars cut like the brand's. */
  let glints = null;
  if (!lead && root.querySelector('[data-stop="star"]')) {
    const own = seeded(41), n = 210, pos = new Float32Array(n * 3), r = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      // Two in three keep to a band that rises to the right, as the Milky Way does.
      const band = i % 3 > 0, x = (own() - 0.5) * 34;
      const y = band ? x * 0.3 + 1.6 + (own() + own() + own() - 1.5) * 4.4 : (own() - 0.5) * 18;
      pos.set([x, y, -14 + own() * 15], i * 3);
      r.set([own(), band ? own() * 0.86 : own()], i * 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aR', new T.BufferAttribute(r, 2));
    glints = new T.Points(g, new T.ShaderMaterial({
      uniforms: { uPx: board.uniforms.uPx, uT: time, uGlow: { value: 0 }, uIn: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec2 aR; uniform float uPx, uT, uGlow, uIn; varying vec3 vC;
        void main(){ vec3 p = position + vec3(sin(uT * .05 + aR.x * 40.) * .35, cos(uT * .04 + aR.y * 40.) * .25, 0.);
          vec4 v = modelViewMatrix * vec4(p, 1.); float d = -v.z;
          float beat = .5 + .5 * sin(uT * (.35 + aR.y * .7) + aR.x * 60.);
          vC = mix(vec3(1., .84, .72), vec3(.88, .80, 1.), step(.55, aR.x)) * (.22 + .78 * beat * beat) * mix(.55, 1.15, uGlow) * uIn * smoothstep(2., 6., d);
          gl_PointSize = clamp(uPx * (.12 + pow(aR.y, 5.) * .5) * mix(.85, 1.15, uGlow) / d, 5., 90.); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 q = abs(gl_PointCoord * 2. - 1.);
          float ray = max(0., 1. - q.x * 9. - q.y) + max(0., 1. - q.y * 9. - q.x), r = length(q);
          gl_FragColor = vec4(vC * (ray * 1.1 + smoothstep(.16, 0., r) + pow(max(0., 1. - r), 3.) * .1), 1.); }`,
    }));
    glints.frustumCulled = false;
    light.add(glints);
  }

  /* A thin, still sky the whole way along, so there is always depth to fly through. */
  {
    const n = lite ? 900 : 2200, pos = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = 4.5 + Math.pow(rnd(), 0.6) * 17;
      pos.set([Math.cos(a) * d, Math.sin(a) * d * 0.7, 6 - rnd() * 232], i * 3);
      r[i] = rnd();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aR', new T.BufferAttribute(r, 1));
    const sky = new T.Points(g, new T.ShaderMaterial({
      uniforms: { uPx: board.uniforms.uPx, uT: time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float aR; uniform float uPx, uT; varying vec3 vC;
        void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); float d = -v.z;
          float s = uPx * (.014 + pow(aR, 5.) * .05) / d;
          vC = mix(vec3(.95, .42, .5), vec3(.86, .80, 1.), fract(aR * 7.)) * (.25 + pow(aR, 5.) * 1.5) * (.8 + .2 * sin(uT + aR * 60.))
             * smoothstep(1., 5., d) * smoothstep(52., 26., d) * clamp(s / 1.3, .1, 1.);
          gl_PointSize = max(s, 1.3); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC * smoothstep(1., .3, length(gl_PointCoord * 2. - 1.)), 1.); }',
    }));
    sky.frustumCulled = false;
    light.add(sky);
  }

  /* Four structures along the flight path. */
  const at = (z, side) => { const g = new T.Group(); g.position.set(side * SIDE, 0, z); light.add(g); return g; };

  const sheets = at(Z.sheets, sideOf('sheets')), beacon = at(Z.beacon, sideOf('beacon'));
  const lattice = at(Z.lattice, sideOf('lattice')), links = at(Z.links, sideOf('links'));
  const ringsIn = (parent, n, bright, o) => {
    const r = rings(lite ? Math.round(n * 0.7) : n, time, { segs: lite ? 110 : 180, ...o });
    const heart = glowSprite(2.6, [new T.Vector3(2.2, 1.5, 1), new T.Vector3(0.5, 0.17, 0.18), new T.Vector3(0.1, 0.02, 0.07)].map((v) => v.multiplyScalar(bright)));
    heart.material.depthTest = true; // the rings pass in front of their light
    parent.add(r.mesh, heart);
    return r;
  };
  const rise = ringsIn(sheets, 80, 0.8, { heat: 2 });                             // Build: layers that lift and turn into one form
  const round = ringsIn(beacon, 84, 1, { heat: 2.4, run: 1, closed: true });       // Platform: a loop without an end, light going round it
  const iris = ringsIn(lattice, 42, 0.8, { wide: 0.15 });                         // Consult: rings that turn into focus around a light
  const knot = ringsIn(links, 80, 0.7, { heat: 1.5, run: 0.5 });                  // How it works: one fold that leads into the next

  const halos = [sheets, beacon, lattice, links].map((g) => {
    const h = glowSprite(13, [new T.Vector3(0, 0, 0), new T.Vector3(0.085, 0.018, 0.05), new T.Vector3(0.06, 0.009, 0.05)]);
    h.material.depthTest = true;
    h.position.set(g === beacon || g === links ? -0.8 : 0.8, 0.3, -3.4);
    g.add(h);
    return h;
  });

  /* --- Frame pipeline --------------------------------------------------- */

  const HALF = T.HalfFloatType;
  const target = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: HALF, depthBuffer: false, ...o });
  /* Rungs of detail, finest first. A graphics chip built into the processor
     starts on the second: measured on a Radeon laptop at 1536 x 864, the first
     takes 36 ms a frame at the star and the second 12 ms. */
  const dpr = devicePixelRatio || 1;
  const rungs = lite
    ? [{ scale: Math.min(dpr, 1.5), samples: 2, inner: true }]
    : [{ scale: Math.min(dpr, 1.5), samples: 4, inner: true }, { scale: Math.min(dpr, 1), samples: 2, inner: true }];
  rungs.push({ scale: Math.min(dpr, 1), samples: 0, inner: true }, { scale: Math.min(dpr, 0.8), samples: 0, inner: false }, { scale: 0.6, samples: 0, inner: false });
  const main = target({ depthBuffer: true, samples: rungs[0].samples });
  const copy = target();
  const LEVELS = 5;
  const down = Array.from({ length: LEVELS }, () => target());
  const up = Array.from({ length: LEVELS - 1 }, () => target());
  shared.tBack.value = copy.texture;

  const flat = new T.PerspectiveCamera();
  const quadGeo = new T.BufferGeometry();
  quadGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const VS = 'varying vec2 vU; void main(){ vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
  const pass = (fragmentShader, uniforms) => {
    const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const s = new T.Scene();
    const q = new T.Mesh(quadGeo, m);
    q.frustumCulled = false;
    s.add(q);
    return { s, u: uniforms, run(to) { renderer.setRenderTarget(to); renderer.render(s, flat); } };
  };
  const COPY = 'uniform sampler2D t; varying vec2 vU; void main(){ gl_FragColor = texture2D(t, vU); }';
  const pCopy = pass(COPY, { t: { value: main.texture } });
  for (const sc of [glassBack, glassFront]) {
    const q = new T.Mesh(quadGeo, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: COPY, uniforms: { t: { value: copy.texture } }, depthTest: false, depthWrite: false }));
    q.frustumCulled = false;
    q.renderOrder = -10;
    sc.add(q);
  }
  const pDown = pass(/* glsl */`
    uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vU;
    vec3 g(vec2 o){ vec3 c = min(texture2D(t, vU + o * px).rgb, vec3(24.)); 
      if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.35, 1.5, l) / (1. + l * .06); } return c; }
    void main(){
      vec3 c = g(vec2(0.)) * .25;
      c += (g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .125;
      c += (g(vec2(-2., 0.)) + g(vec2(2., 0.)) + g(vec2(0., -2.)) + g(vec2(0., 2.))) * .0625;
      gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
  const pUp = pass(/* glsl */`
    uniform sampler2D t, b; uniform vec2 px; varying vec2 vU;
    void main(){ vec3 c = vec3(0.);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.);
        c += texture2D(t, vU + vec2(float(x), float(y)) * px).rgb * w; }
      gl_FragColor = vec4(texture2D(b, vU).rgb + c / 16. * .92, 1.); }`, { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
  const pEnd = pass(/* glsl */`
    uniform sampler2D t, b; uniform float uT, uFade, uAsp; varying vec2 vU;
    vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){
      vec2 d = vU - .5; float r2 = dot(d * vec2(min(uAsp, 1.6) / 1.2, 1.), d * vec2(min(uAsp, 1.6) / 1.2, 1.));
      vec2 ca = d * r2 * .0022;
      vec3 c = vec3(texture2D(t, vU + ca).r, texture2D(t, vU).g, texture2D(t, vU - ca).b);
      c += texture2D(b, vU).rgb * .13;
      c = film(c * 1.05 * (1. - r2 * .85) * uFade);
      c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
      c += (hash(gl_FragCoord.xy + fract(uT) * 91.7) - .5) * .022;
      vec3 page = vec3(.0235, .0196, .0431);
      gl_FragColor = vec4(page + c * (1. - page), 1.); }`,
  { t: { value: main.texture }, b: { value: up[0].texture }, uT: time, uFade: { value: 1 }, uAsp: { value: 1 } });

  let scale = rungs[0].scale, inner = true;
  let W = 1, H = 1;

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    const w = Math.round(W * scale), h = Math.round(H * scale);
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    main.setSize(w, h); copy.setSize(w, h);
    shared.uRes.value.set(w, h);
    let a = w, b = h;
    down.forEach((d, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); d.setSize(a, b); if (up[i]) up[i].setSize(a, b); });
    camera.aspect = W / H;
    camera.fov = 32;
    const px = h / (2 * Math.tan(camera.fov * Math.PI / 360));
    pEnd.u.uAsp.value = W / H;
    if (motesNarrow !== narrow()) makeDust();
    motes.material.uniforms.uPx.value = px;
    board.uniforms.uPx.value = px;
    measure();
  }

  /* --- Flight plan ---------------------------------------------------------
     A stop is a scroll position with a camera pose. sx, sy slide the picture
     inside the frame, which leaves room for words without turning the camera. */

  function openingPoses(slim, far) {
    if (lead === 'star') return slim
      ? [{ z: 19, sy: 0.34 }, { z: 9, sy: 0.24, roll: 0.05 }]
      : [{ z: 13.5, sx: 0.46, sy: 0.12, roll: -0.12 }, { z: 6, sx: 0.3, roll: 0.06 }];
    if (lead === 'spark') return slim
      ? [{ z: 9, sy: 0.42, grow: 0 }, { z: 6, sy: 0.6, grow: 0 }]
      : [{ z: 5.6, sx: 0.5, sy: 0.16, grow: 0 }, { z: 4, sx: 0.5, sy: 0.4, grow: 0 }];
    if (lead === 'words') {
      const d = slim ? 25 : 13.6, at = slim ? { sy: 0.42 } : { sx: 0.38, sy: 0.27 };
      return [{ z: Z.words + d, m: 2, ...at }, { z: Z.words + d - 2, m: 2.2, ...at }];
    }
    const side = lead === 'beacon' || lead === 'links' ? -1 : 1, dist = (slim ? 21 : 12.4);
    const at = slim ? { x: side * SIDE, sy: 0.4 } : { x: side * SIDE, sx: 0.5, sy: 0.1 };
    return [{ ...at, z: Z[lead] + dist, m: 3 }, { ...at, z: Z[lead] + dist * 0.8, m: 3 }];
  }

  let stops = [];
  function measure() {
    const slim = narrow();
    const far = slim ? 1.55 : 1;
    const y = window.scrollY, vh = window.innerHeight;
    const box = (sel) => { const e = root.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top + y, h: r.height }; };
    const list = [];
    const add = (px, pose) => list.push({ px, x: 0, y: 0, sx: 0, sy: 0, m: 0, grow: 1, dim: 1, roll: 0, ...pose });
    const hero = box('[data-stop="star"]'), why = box('[data-stop="words"]');
    if (lead) {
      const b = box('[data-hero]'), end = box('[data-stop="end"]');
      // It leaves with the first screen, as if it stood on the page, and only
      // once it is out of sight does the camera fly on past it.
      const [first, then] = openingPoses(slim, far), last = end ? end.top - vh * 1.7 : document.documentElement.scrollHeight - vh;
      const gone = { ...then, sy: (first.sy || 0) + 2.4 }, past = { z: (Z[lead] ?? 0) - 6, m: 3, dim: 0.5, grow: then.grow ?? 1 };
      add(0, first);
      add(b.top + b.h, gone);
      add(b.top + b.h * 1.25, { ...past, sy: 2.4 });
      add(b.top + b.h * 1.6, { ...past, z: past.z - 4 });
      if (last > b.top + b.h * 1.7) add(last, { z: -152, m: 3, dim: 0.5, grow: 0 });
    } else if (hero) {
    add(0, { z: 13 });
    add(hero.top + hero.h * 0.45, { z: 8.4, roll: 0.05 });
    }
    if (why) {
      const d = slim ? 23 : 13.5;
      add(why.top - vh * 0.35, { z: -2, m: 0.2, roll: 0.2 });
      add(why.top, { z: Z.words + d + 2, m: 1, sx: slim ? 0 : 0.4, sy: slim ? 0.3 : 0 });
      add(why.top + (why.h - vh) * 0.30, { z: Z.words + d, m: 1, sx: slim ? 0 : 0.4, sy: slim ? 0.3 : 0 });
      add(why.top + (why.h - vh) * 0.72, { z: Z.words + d - 0.6, m: 2, sx: slim ? 0 : 0.4, sy: slim ? 0.3 : 0 });
      add(why.top + why.h - vh, { z: Z.words + d - 1, m: 2.02, sx: slim ? 0 : 0.4, sy: slim ? 0.3 : 0 });
    }
    order.forEach((n) => {
      const b = box(`[data-stop="${n}"]`);
      if (!b) return;
      const s = sideOf(n), dist = 12.4 * far;
      const pose = slim ? { x: s * SIDE, sy: 0.36 } : { x: s * 0.4, sx: 0 };
      add(b.top + b.h / 2 - vh / 2 - vh * 0.12, { ...pose, z: Z[n] + dist + 0.5, m: 3 });
      add(b.top + b.h / 2 - vh / 2 + vh * 0.12, { ...pose, z: Z[n] + dist - 0.7, m: 3 });
    });
    const price = box('[data-stop="price"]'), vow = box('[data-stop="vow"]'), end = box('[data-stop="end"]');
    if (price) {
      add(price.top - vh * 0.2, { z: -152, m: 3, dim: 0.55, grow: 0 });
      add(price.top + price.h - vh * 0.7, { z: -160, m: 3, dim: 0.55, grow: 0 });
    }
    if (vow) {
      const pose = slim ? { sy: 0.62, sx: 0.45 } : { sy: 0.44, sx: 0.66 };
      add(vow.top, { z: Z.end + 27, m: 3, grow: 0, ...pose });
      add(vow.top + vow.h - vh, { z: Z.end + 22, m: 3, grow: 0, ...pose });
      add(vow.top + vow.h, { z: Z.end + 21, m: 3, grow: 0, ...pose, sy: 1.7 });
    }
    if (end) {
      const d = slim ? 20 : 12.8, sx = slim ? 0 : 0.5, sy = slim ? 0.42 : 0.08;
      add(end.top - vh * 0.25, { z: Z.end + d + 6, m: 3, grow: 0, sx, sy: 1.7 });
      add(end.top + vh * 0.12, { z: Z.end + d + 5, m: 3, grow: 0.02, sx, sy });
      add(end.top + end.h - vh, { z: Z.end + d, m: 3, grow: 1, sx, sy });
      add(end.top + end.h - vh * 0.35, { z: Z.end + d - 1.5, m: 3, grow: 1, dim: 0.12, sx, sy: sy + 0.35 });
    }
    list.sort((p, q) => p.px - q.px);
    stops = list;
  }
  const keys = ['x', 'y', 'z', 'sx', 'sy', 'm', 'grow', 'dim', 'roll'];
  function poseAt(px) {
    if (!stops.length) return null;
    let i = 0;
    while (i < stops.length - 2 && px > stops[i + 1].px) i++;
    const a = stops[i], b = stops[i + 1] || a;
    const t = ease(clamp((px - a.px) / Math.max(b.px - a.px, 1)));
    const o = {};
    keys.forEach((k) => { o[k] = mix(a[k], b[k], t); });
    return o;
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e) => { pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = e.clientY / innerHeight * 2 - 1; };
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', onMove, { passive: true });

  const cast = { sheets: onStage('sheets'), beacon: onStage('beacon'), lattice: onStage('lattice'), links: onStage('links') };
  let clock = 0, now = null, born = 0;
  // The home page opens on a quiet sky that brightens once in each round of the
  // story in front of it (assets/js/story.js).
  let glow = 0, wantGlow = 0;

  function frame(dt, px, snap = false) {
    clock += dt; born += dt;
    time.value = clock;
    const want = poseAt(px);
    if (!want) return;
    if (!now || snap) now = want;
    else { const k = 1 - Math.exp(-dt * 7); keys.forEach((n) => { now[n] = mix(now[n], want[n], k); }); }
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;

    // The big bang: a point of light, a breath, then everything at once.
    const bang = clamp((born - 0.35) / 2.6);
    const burst = (1 - Math.pow(1 - bang, 4)) * now.grow;
    const grow = now.z < -140 ? now.grow : burst;

    camera.position.set(now.x + pointer.x * 0.55, now.y - pointer.y * 0.4, now.z);
    camera.rotation.set(-pointer.y * 0.018, pointer.x * 0.024, now.roll);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] -= now.sx;
    camera.projectionMatrix.elements[9] -= now.sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    star.position.z = now.z < -140 ? Z.end : Z.star;
    const near = (z, ahead = 30) => z < now.z + 3.5 && z > now.z - ahead;
    star.visible = (near(star.position.z, 34) || Math.abs(now.z) < 9) && !(glints && now.z > -100);
    star.rotation.set(Math.sin(clock * 0.16) * 0.05, Math.sin(clock * 0.12) * 0.1, clock * 0.008);
    fibre.material.uniforms.uGrow.value = grow;
    board.uniforms.uGrow.value = grow;
    fibre.visible = board.lines.visible = board.nodes.visible = grow > 0.03;
    const flash = now.z < -140 ? Math.exp(-Math.pow((grow - 0.22) * 9, 2)) * 1.2 : Math.exp(-Math.pow((born - 0.6) * 3.2, 2)) * 2.2;
    core.material.uniforms.uA.value = 0.62 + grow * 0.3 + flash;
    core.scale.setScalar(mix(0.34, 1, grow) + flash * 0.4);
    const g = mix(0.16, 1, 1 - Math.pow(1 - clamp(grow * 1.6), 3));
    gem.scale.setScalar(g);
    gem.rotation.set(0.1 + Math.sin(clock * 0.3) * 0.12 + pointer.y * 0.2, 0.12 + Math.sin(clock * 0.21) * 0.3 + pointer.x * 0.35, 0);

    // On the home page the dust only gathers as the visitor scrolls to the words.
    const show = glints ? clamp((px / window.innerHeight - 0.4) / 0.8) : 1;
    motes.visible = now.z > -100 && lead !== 'spark' && show > 0;
    motes.material.uniforms.uShow.value = show;
    if (glints) {
      glow += clamp(wantGlow - glow, -dt / 1.2, dt / 1.6);
      glints.visible = now.z > -30;
      glints.material.uniforms.uGlow.value = ease(glow);
      glints.material.uniforms.uIn.value = ease(clamp(born / 1.2));
    }
    motes.material.uniforms.uM.value = lead === 'words' ? Math.min(now.m, (now.m > 2 ? 2 : 1) + ease(clamp((born - 0.9) / 1.8))) : now.m;
    motes.material.uniforms.uGrow.value = now.z < -140 ? 1 : burst;

    sheets.visible = cast.sheets && near(Z.sheets); beacon.visible = cast.beacon && near(Z.beacon); lattice.visible = cast.lattice && near(Z.lattice); links.visible = cast.links && near(Z.links);
    // Each sculpture starts as a closed stack and opens as the visitor arrives.
    const opened = (z) => { const k = lead ? clamp((born - 0.2) / 2.6) : 1 - clamp((now.z - z - (narrow() ? 19.4 : 12.6)) / 9); return 1 - Math.pow(1 - k, 3); };
    const tilt = pointer.y * 0.12, swing = pointer.x * 0.18;
    if (sheets.visible) {
      const u = opened(Z.sheets);
      sheets.scale.setScalar(0.9);
      sheets.rotation.set(0.2 + tilt, 0.4 + swing, -0.2);
      rise.lay((k, o) => {
        o.position.y = (k - 0.5) * 3.7 * u;
        o.rotateOnAxis(UP, k * 4.7 * u + clock * 0.12);
        o.rotateOnAxis(SIDEWAYS, mix(1.57, 0.35, u));
        return [1.18, 0.3, 0, 0];
      });
    }
    if (beacon.visible) {
      const u = opened(Z.beacon);
      beacon.rotation.set(-0.75 + tilt, 0.2 + swing, 0.2);
      round.lay((k, o) => {
        const a = k * Math.PI * 2 * u + (1 - u) * 2;
        o.position.set(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0);
        o.rotateOnAxis(TOWARD, a);
        o.rotateOnAxis(SIDEWAYS, Math.PI / 2);
        o.rotateOnAxis(UP, 0.75);
        return [0.82, 0.45, a + clock * 0.35, 0];
      });
    }
    if (lattice.visible) {
      const u = opened(Z.lattice);
      lattice.rotation.set(0.1 + tilt, 0.35 + swing, 0);
      iris.lay((k, o) => {
        o.rotateOnAxis(TOWARD, k * 2.4 * u + clock * 0.1);
        o.rotateOnAxis(SIDEWAYS, ((1 - k) * 1.5 + 0.1 * Math.sin(clock * 0.4 + k * 5)) * u);
        return [0.42 + k * 1.95, 0, 0, 0];
      });
    }
    if (links.visible) {
      const u = opened(Z.links);
      links.rotation.set(0.35 + tilt, 0.4 + swing, 0.5);
      knot.lay((k, o) => {
        o.position.y = (k - 0.5) * 1.6 * u;
        o.rotateOnAxis(UP, k * 3.77 * u + clock * 0.08);
        o.rotateOnAxis(SIDEWAYS, 0.7 * Math.sin(k * Math.PI * 2) * u + 0.2);
        return [1.85, 0.28, k * Math.PI * 2 * u, 0];
      });
    }

    light.updateMatrixWorld(true);
    let any = false;
    for (const { anchor, b, f } of pairs) {
      let on = true;
      for (let o = anchor; o; o = o.parent) if (!o.visible) { on = false; break; }
      b.visible = f.visible = on;
      if (on) { any = true; b.matrixWorld.copy(anchor.matrixWorld); f.matrixWorld.copy(anchor.matrixWorld); b.matrix.copy(b.matrixWorld); f.matrix.copy(f.matrixWorld); }
    }

    renderer.setRenderTarget(main);
    renderer.clear();
    renderer.render(light, camera);
    if (any) {
      if (inner) { pCopy.run(copy); renderer.setRenderTarget(main); renderer.render(glassBack, camera); }
      pCopy.run(copy); renderer.setRenderTarget(main); renderer.render(glassFront, camera);
    }
    let src = main;
    down.forEach((d, i) => { pDown.u.t.value = src.texture; pDown.u.px.value.set(1 / src.width, 1 / src.height); pDown.u.first.value = i ? 0 : 1; pDown.run(d); src = d; });
    for (let i = LEVELS - 2; i >= 0; i--) { pUp.u.t.value = src.texture; pUp.u.b.value = down[i].texture; pUp.u.px.value.set(1 / src.width, 1 / src.height); pUp.run(up[i]); src = up[i]; }
    pEnd.u.uFade.value = now.dim;
    pEnd.run(null);
  }

  /* Watch the real frame rate and give up detail, one rung at a time, until it
     is smooth. A screen capped at 30 by a battery saver gains nothing from
     that, so if two rungs down brings no more speed, the detail comes back. */
  let rung = 0, seen = 0, sum = 0, count = 0, before = 0, held = 0, settled = false;
  const pace = () => { sum = count = 0; seen = 0; };
  function take(n) {
    rung = n;
    const r = rungs[n];
    scale = r.scale; inner = r.inner;
    if (main.samples !== r.samples) { main.samples = r.samples; main.dispose(); }
    resize();
    pace();
  }
  function adapt(dt) {
    // The first frames after a change include compiling and settling.
    if (settled || ++seen < 20 || dt > 0.4) return;
    sum += dt;
    if (++count < 40) return;
    const mean = sum / count;
    pace();
    if (mean < 0.0195) { before = 0; return; }
    if (before && mean > before * 0.92) {
      if (rung - held >= 2 || rung === rungs.length - 1) { settled = true; take(held); return; }
    } else { before = mean; held = rung; }
    if (rung < rungs.length - 1) take(rung + 1);
  }

  let raf = 0, last = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = last ? (t - last) / 1000 : 0.016;
    last = t;
    adapt(dt);
    frame(Math.min(dt, 0.05), window.scrollY);
  }
  function sync() { cancelAnimationFrame(raf); last = 0; if (!document.hidden) raf = requestAnimationFrame(loop); }

  makeDust();
  take(!lite && builtIn(renderer.getContext()) ? 1 : 0);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  ro.observe(document.body);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); document.documentElement.classList.remove('has-world'); });
  sync();

  return {
    // Render one exact moment: seconds since arrival, at the current scroll.
    still(seconds) { cancelAnimationFrame(raf); clock = born = seconds; glow = wantGlow; frame(0, window.scrollY, true); },
    brighten(v) { wantGlow = v; },
    get state() { return { rung, scale, inner, ...now }; },
  };
}

/* Graphics that share the processor's memory: smooth only with less to draw. */
function builtIn(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /intel(?!.*\barc\b)|radeon(\(tm\)| \(tm\))? (graphics|vega \d+ (mobile )?graphics)|adreno|mali/i.test(name);
}

