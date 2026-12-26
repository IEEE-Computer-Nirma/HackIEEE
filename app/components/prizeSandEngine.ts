import * as THREE from "three";
import { TOTAL_POOL } from "../data/prizes";

/* The moving part of PrizeSand. It lives in its own file so that three.js is
   only downloaded when the prizes are about to be seen.

   One grain is one cent, so every number is built from its own share of the
   same 70,000 grains. The canvas reads where each character of the real text
   sits and pours grains into that shape. */

const CENTS = 100;
const GRAINS = TOTAL_POOL * CENTS;

/* One texel per grain in every data texture. */
const SIDE = Math.ceil(Math.sqrt(GRAINS));

/* By then every grain the pointer moved is home again. */
const SETTLE_SECONDS = 4;

/* How long the total, the tracks and the places rest, and how long the sand
   takes from one to the next. */
const REST_SECONDS = [2.2, 2.4, 3.8];
const REMIX_SECONDS = 2.1;

/* Where a grain is when nobody touches it. Shared by both shaders, so the
   pointer pushes exactly the grains it appears to be over. */
const GRAIN_GLSL = /* glsl */ `
  uniform sampler2D tShapes;  // total xy, tracks xy (CSS px from the top left)
  uniform sampler2D tPlaces;  // places xy
  uniform sampler2D tSeed;
  uniform sampler2D tState;   // what the pointer did: offset xy, velocity xy

  uniform vec2 uView;
  uniform float uReach;
  uniform float uTime;
  uniform float uFrom;        // -1 is loose sand blowing in from the left
  uniform float uTo;
  uniform float uMix;

  struct Grain {
    vec2 at;
    vec4 seed;
    float moved;  // 0..1 between the two shapes
    float air;    // 1 halfway between them
    float alpha;
  };

  Grain grain(ivec2 cell) {
    vec4 shapes = texelFetch(tShapes, cell, 0);
    vec2 places = texelFetch(tPlaces, cell, 0).xy;
    Grain g;
    g.seed = texelFetch(tSeed, cell, 0);

    vec2 to = uTo < 0.5 ? shapes.xy : uTo < 1.5 ? shapes.zw : places;
    vec2 from = uFrom < 0.5 ? shapes.xy : uFrom < 1.5 ? shapes.zw : places;
    bool arriving = uFrom < -0.5;
    if (arriving) {
      from = vec2(to.x - uView.x * (0.3 + 0.5 * g.seed.y), mix(to.y, uView.y * g.seed.w, 0.6));
    }

    // The change sweeps from left to right, each grain in its own time.
    float front = clamp((arriving ? to.x : from.x) / uView.x, 0.0, 1.0);
    float go = clamp((uMix - 0.34 * front - 0.18 * g.seed.x) / 0.48, 0.0, 1.0);
    g.moved = go * go * go * (go * (go * 6.0 - 15.0) + 10.0);
    g.air = sin(3.14159265 * go);

    // Grains spread a little on the way, along straight and steady paths.
    vec2 spread = (g.seed.zw - 0.5) * vec2(46.0, 60.0) * uReach;
    g.at = mix(from, to, g.moved) + g.air * spread;
    g.alpha = arriving ? smoothstep(0.0, 0.4, go) : mix(1.0, 0.85, g.air);
    return g;
  }
`;

const FLOW_GLSL = /* glsl */ `
  /* Curl of a few travelling waves: the sand swirls without bunching up. */
  vec2 flow(vec2 p, float t) {
    vec2 q = p * 0.0058;
    float a = cos(q.x * 1.1 + q.y * 1.7 + t * 0.9);
    float b = cos(q.x * -2.3 + q.y * 1.3 - t * 1.3);
    float c = cos(q.x * 3.7 + q.y * 4.1 + t * 1.9);
    return vec2(1.7 * a + 0.8 * b + 1.1 * c, -1.1 * a + 1.4 * b - 1.0 * c);
  }
`;

const COLOR_GLSL = /* glsl */ `
  vec3 sand(float l) {
    vec3 c = mix(vec3(0.27, 0.12, 0.05), vec3(0.56, 0.26, 0.10), smoothstep(0.0, 0.28, l));
    c = mix(c, vec3(0.89, 0.51, 0.18), smoothstep(0.22, 0.52, l));
    c = mix(c, vec3(0.97, 0.81, 0.59), smoothstep(0.46, 0.78, l));
    return mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.78, 1.05, l));
  }
`;

/* The hover. Each grain carries its own speed: the pointer drags it along,
   the air curls it, and a soft spring brings it home. */
const STIR_SHADER = /* glsl */ `
  uniform vec2 uPointer;
  uniform vec2 uPointerLast;
  uniform vec2 uPointerSpeed;
  uniform float uPress;
  uniform float uRadius;
  uniform float uStep;

  ${GRAIN_GLSL}
  ${FLOW_GLSL}

  void main() {
    ivec2 cell = ivec2(gl_FragCoord.xy);
    vec4 state = texelFetch(tState, cell, 0);
    Grain g = grain(cell);
    vec2 p = g.at + state.xy;
    vec2 v = state.zw;

    // Distance to the stroke the pointer drew this frame, not just to its end.
    vec2 stroke = uPointer - uPointerLast;
    float along = clamp(dot(p - uPointerLast, stroke) / max(dot(stroke, stroke), 0.001), 0.0, 1.0);
    vec2 d = p - uPointerLast - stroke * along;
    float near = exp(-dot(d, d) / (uRadius * uRadius)) * uPress;

    float drag = near * min(length(uPointerSpeed) / 260.0, 1.0) * 11.0;
    v = mix(v, uPointerSpeed * (0.25 + 0.6 * g.seed.x), 1.0 - exp(-drag * uStep));

    vec2 away = d / (length(d) + 10.0);
    v += (away * 900.0 + vec2(-away.y, away.x) * 1150.0) * near * (0.35 + 1.3 * g.seed.y * g.seed.y) * uReach * uStep;
    v += flow(p * 1.5, uTime * 1.7) * min(length(v), 420.0) * 1.1 * uStep;

    float spring = mix(13.0, 40.0, g.seed.z);
    v -= state.xy * spring * uStep;
    v *= exp(-1.45 * sqrt(spring) * uStep);

    gl_FragColor = vec4(state.xy + v * uStep, v);
  }
`;

const STIR_VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const VERTEX_SHADER = /* glsl */ `
  uniform sampler2D tLight;  // sunlight on the grain in each of the three shapes
  uniform vec2 uPointer;
  uniform float uPress;
  uniform float uRadius;
  uniform float uDpr;

  varying vec3 vColor;
  varying float vAlpha;

  ${GRAIN_GLSL}
  ${COLOR_GLSL}

  void main() {
    ivec2 cell = ivec2(gl_VertexID % ${SIDE}, gl_VertexID / ${SIDE});
    Grain g = grain(cell);
    vec4 state = texelFetch(tState, cell, 0);
    vec2 p = g.at + state.xy;

    vec3 suns = texelFetch(tLight, cell, 0).xyz;
    float to = uTo < 0.5 ? suns.x : uTo < 1.5 ? suns.y : suns.z;
    float from = uFrom < -0.5 ? to : uFrom < 0.5 ? suns.x : uFrom < 1.5 ? suns.y : suns.z;

    // Sand catches the light when it moves or is touched, never by itself.
    float speed = min(length(state.zw) / 420.0, 1.0);
    vec2 d = p - uPointer;
    float near = exp(-dot(d, d) / (uRadius * uRadius * 1.8)) * uPress;
    float glint = step(0.93, g.seed.x) * pow(0.5 + 0.5 * sin(uTime * (0.8 + 2.4 * g.seed.z) + g.seed.w * 120.0), 40.0) * uPress;

    float l = mix(from, to, g.moved) + (g.seed.z - 0.5) * 0.24;
    l += g.air * 0.12 + near * 0.12 + speed * 0.16 + glint;

    vColor = sand(l);
    vAlpha = g.alpha;

    gl_PointSize = (1.25 + 0.85 * g.seed.w + glint * 1.4) * uDpr;
    gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  }
`;

/* Spice in the air: extra grains that lift off the numbers and drift downwind
   until they fade. The numbers underneath them do not move. */
const SPICE_VERTEX = /* glsl */ `
  uniform sampler2D tLight;
  uniform float uDpr;
  uniform float uSpice;

  varying vec3 vColor;
  varying float vAlpha;

  ${GRAIN_GLSL}
  ${FLOW_GLSL}
  ${COLOR_GLSL}

  void main() {
    int n = int(float(gl_VertexID) * ${GRAINS}.0 / uSpice);
    ivec2 cell = ivec2(n % ${SIDE}, n / ${SIDE});
    Grain g = grain(cell);
    vec4 state = texelFetch(tState, cell, 0);
    float life = fract(uTime * (0.09 + 0.13 * g.seed.z) + g.seed.w);
    vec2 p = g.at + state.xy;
    p += life * uReach * (vec2(70.0 + 150.0 * g.seed.x, -16.0) + flow(p, uTime * 0.6) * 16.0);

    vec3 suns = texelFetch(tLight, cell, 0).xyz;
    float l = uTo < 0.5 ? suns.x : uTo < 1.5 ? suns.y : suns.z;
    vColor = sand(l + (g.seed.z - 0.5) * 0.24);
    vAlpha = g.alpha * (1.0 - g.air) * smoothstep(0.0, 0.06, life) * (1.0 - life);

    // Mostly fine dust, with a few grains closer to the eye.
    gl_PointSize = (1.25 + 0.85 * g.seed.w + 1.1 * pow(g.seed.y, 6.0)) * uDpr;
    gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  }
`;

const COPY_SHADER = /* glsl */ `
  uniform sampler2D tNumbers;

  void main() {
    gl_FragColor = texelFetch(tNumbers, ivec2(gl_FragCoord.xy), 0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float edge = smoothstep(0.5, 0.28, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(vColor, edge * vAlpha);
  }
`;

interface Pile {
  x: Float32Array;
  y: Float32Array;
  light: Float32Array;
}

/* Fixed seed: a resize must not reshuffle the sand. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/* Indices 0..count-1 ordered by key. Packing key and index into one number
   keeps this on the typed-array sort, which is quick enough for 70,000. */
function orderBy(count: number, key: (i: number) => number) {
  const packed = new Float64Array(count);
  for (let i = 0; i < count; i++) packed[i] = Math.round((key(i) + 4096) * 16) * 131072 + i;
  packed.sort();
  const order = new Uint32Array(count);
  for (let i = 0; i < count; i++) order[i] = packed[i] % 131072;
  return order;
}

function sortedByX(pile: Pile, random: () => number, spread: number): Pile {
  const count = pile.x.length;
  const order = orderBy(count, (i) => pile.x[i] + (random() - 0.5) * spread);
  const sorted = { x: new Float32Array(count), y: new Float32Array(count), light: new Float32Array(count) };
  for (let n = 0; n < count; n++) {
    const i = order[n];
    sorted.x[n] = pile.x[i];
    sorted.y[n] = pile.y[i];
    sorted.light[n] = pile.light[i];
  }
  return sorted;
}

/* Lets the browser draw a frame between two pieces of work. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

function dataTexture(data: Float32Array) {
  const texture = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

/* Pours `count` grains into the text of `el`, lit as a rounded ridge of sand
   under a low sun from the upper right. */
function pourText(el: HTMLElement, origin: DOMRect, count: number, random: () => number): Pile {
  const style = getComputedStyle(el);
  const fontSize = parseFloat(style.fontSize);
  const box = el.getBoundingClientRect();
  const scale = Math.min(2.5, Math.max(1, 220 / fontSize));
  const pad = Math.ceil(fontSize * 0.1);
  const width = Math.ceil((box.width + pad * 2) * scale);
  const height = Math.ceil((box.height + pad * 2) * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const pile = { x: new Float32Array(count), y: new Float32Array(count), light: new Float32Array(count) };
  if (!ctx) return pile;

  ctx.scale(scale, scale);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.textBaseline = "alphabetic";
  const node = el.firstChild as Text;
  const range = document.createRange();
  for (let i = 0; i < node.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const glyph = range.getBoundingClientRect();
    // Dune Rise is pinned to an 80% ascent in layout.tsx.
    ctx.fillText(node.data[i], glyph.left - box.left + pad, glyph.top - box.top + pad + glyph.height * 0.8);
  }

  // Distance from each inked pixel to the edge of its stroke (3-4 chamfer).
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const depth = new Float32Array(width * height);
  const inked = new Uint32Array(width * height);
  let found = 0;
  for (let i = 0; i < depth.length; i++) {
    if (pixels[i * 4 + 3] > 110) {
      depth[i] = 1e6;
      inked[found++] = i;
    }
  }
  if (found === 0) return pile;
  const ink = inked.subarray(0, found);
  for (const i of ink) {
    depth[i] = Math.min(depth[i], depth[i - 1] + 3, depth[i - width] + 3, depth[i - width - 1] + 4, depth[i - width + 1] + 4);
  }
  let deepest = 0;
  for (let n = ink.length - 1; n >= 0; n--) {
    const i = ink[n];
    depth[i] = Math.min(depth[i], depth[i + 1] + 3, depth[i + width] + 3, depth[i + width + 1] + 4, depth[i + width - 1] + 4);
    deepest = Math.max(deepest, depth[i]);
  }

  for (let n = 0; n < count; n++) {
    const i = ink[Math.floor(((n + random()) / count) * ink.length)];
    const px = i % width;
    const py = Math.floor(i / width);
    const rise = 1 - depth[i] / deepest;
    const gx = (depth[i + 1] - depth[i - 1]) / 6;
    const gy = (depth[i + width] - depth[i - width]) / 6;
    const facing = (-gx * 0.62 + gy * 0.68) * rise;

    // A few grains never make it onto the ridge and lie scattered around it.
    const spill = random() < 0.07 ? fontSize * 0.03 : 0.5 / scale;
    pile.x[n] = box.left - origin.left - pad + px / scale + (random() + random() - 1) * spill;
    pile.y[n] = box.top - origin.top - pad + py / scale + (random() + random() - 1) * spill;
    pile.light[n] = Math.max(0.16, 0.66 + facing * 0.62 - (py / height) * 0.12 - (spill > 1 ? 0.25 : 0));
  }
  return pile;
}

/* Runs the sand until the returned cleanup is called. */
export function startSand(scene: HTMLElement, stage: HTMLElement, mount: HTMLElement) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  } catch {
    scene.dataset.static = "";
    return () => {
      delete scene.dataset.static;
    };
  }
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%";
  mount.appendChild(canvas);

  const shapes = new Float32Array(SIDE * SIDE * 4);
  const places = new Float32Array(SIDE * SIDE * 4);
  const light = new Float32Array(SIDE * SIDE * 4);
  const seedRandom = createRandom(2027);
  const seed = new Float32Array(SIDE * SIDE * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = seedRandom();
  const textures = [shapes, places, light, seed].map(dataTexture);

  /* Offset and speed of every grain, read from one and written to the
     other. Offsets are small, so half floats are precise enough. */
  let [state, nextState] = [0, 1].map(
    () =>
      new THREE.WebGLRenderTarget(SIDE, SIDE, {
        type: THREE.HalfFloatType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
      }),
  );
  /* The numbers are drawn here, and only again when their sand moves. */
  const picture = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  const canStir =
    renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");

  const uniforms = {
    tShapes: { value: textures[0] },
    tPlaces: { value: textures[1] },
    tLight: { value: textures[2] },
    tSeed: { value: textures[3] },
    tState: { value: state.texture },
    uView: { value: new THREE.Vector2(1, 1) },
    uReach: { value: 1 },
    uDpr: { value: 1 },
    uSpice: { value: 1 },
    tNumbers: { value: picture.texture },
    uTime: { value: 0 },
    uFrom: { value: -1 },
    uTo: { value: 0 },
    uMix: { value: 0 },
    uPointer: { value: new THREE.Vector2(-9999, -9999) },
    uPointerLast: { value: new THREE.Vector2(-9999, -9999) },
    uPointerSpeed: { value: new THREE.Vector2() },
    uPress: { value: 0 },
    uRadius: { value: 100 },
    uStep: { value: 0 },
  };

  const sandMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sandGeometry = new THREE.BufferGeometry();
  sandGeometry.setDrawRange(0, GRAINS);
  const points = new THREE.Points(sandGeometry, sandMaterial);
  points.frustumCulled = false;
  const sandWorld = new THREE.Scene();
  sandWorld.add(points);

  const stirMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: STIR_VERTEX,
    fragmentShader: STIR_SHADER,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const stirGeometry = new THREE.PlaneGeometry(2, 2);
  const sheet = new THREE.Mesh(stirGeometry, stirMaterial);
  sheet.frustumCulled = false;
  const stirWorld = new THREE.Scene();
  stirWorld.add(sheet);
  const camera = new THREE.Camera();

  /* What the visitor sees: the picture of the numbers, then the spice. */
  const copyMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: STIR_VERTEX,
    fragmentShader: COPY_SHADER,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const backdrop = new THREE.Mesh(stirGeometry, copyMaterial);
  backdrop.frustumCulled = false;
  const spiceMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SPICE_VERTEX,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const spiceGeometry = new THREE.BufferGeometry();
  const spice = new THREE.Points(spiceGeometry, spiceMaterial);
  spice.frustumCulled = false;
  const view = new THREE.Scene();
  view.add(backdrop, spice);

  const numbers = (kind: string) => Array.from(stage.querySelectorAll<HTMLElement>(`[data-sand="${kind}"]`));

  let disposed = false;
  let ready = false;
  let visible = false;
  let begun = false;
  let raf = 0;
  let last = 0;
  let rested = 0;
  let untouched = SETTLE_SECONDS;
  let stale = true; // the picture no longer shows the current state
  let pours = 0;
  let resizeTimer = 0;
  const bounds = { width: 0, height: 0 };
  const pointer = { x: 0, y: 0, over: false, fresh: true };

  /* Decides where every grain belongs in each shape. Grains are matched
     left to right, so sand moves across the stage as sheets, and the sand
     of one number becomes exactly the numbers it pays for. */
  const pour = async () => {
    const turn = ++pours;
    const origin = scene.getBoundingClientRect();
    const random = createRandom(700);
    const text = async (el: HTMLElement) => {
      await breathe();
      if (disposed || turn !== pours) return null;
      // Measured afresh each time: the page may have scrolled meanwhile.
      const pile = pourText(el, scene.getBoundingClientRect(), Number(el.dataset.amount) * CENTS, random);
      await breathe();
      return sortedByX(pile, random, 60);
    };

    const total = await text(numbers("total")[0]);
    if (!total) return;
    for (let i = 0; i < GRAINS; i++) {
      shapes[i * 4] = total.x[i];
      shapes[i * 4 + 1] = total.y[i];
      light[i * 4] = total.light[i];
    }

    let first = 0;
    for (const trackEl of numbers("track")) {
      const track = await text(trackEl);
      if (!track) return;
      const share = track.x.length;
      for (let n = 0; n < share; n++) {
        const g = (first + n) * 4;
        shapes[g + 2] = track.x[n];
        shapes[g + 3] = track.y[n];
        light[g + 1] = track.light[n];
      }

      // The upper part of the track's number becomes the winner's.
      const byHeight = orderBy(share, (n) => track.y[n] + (random() - 0.5) * 40);
      let taken = 0;
      for (const placeEl of numbers("place").filter((el) => el.dataset.track === trackEl.dataset.track)) {
        const place = await text(placeEl);
        if (!place) return;
        const grains = byHeight.slice(taken, taken + place.x.length).sort();
        grains.forEach((n, k) => {
          const g = (first + n) * 4;
          places[g] = place.x[k];
          places[g + 1] = place.y[k];
          light[g + 2] = place.light[k] * (taken === 0 ? 1.16 : 0.7);
        });
        taken += place.x.length;
      }
      first += share;
    }

    bounds.width = origin.width;
    bounds.height = origin.height;
    const reach = Math.min(1, Math.max(0.4, origin.width / 1440));
    uniforms.uReach.value = reach;
    // Larger numbers leave more air to fill.
    uniforms.uSpice.value = Math.round(4000 + 13000 * (reach - 0.4));
    spiceGeometry.setDrawRange(0, uniforms.uSpice.value);
    uniforms.uRadius.value = 60 + 50 * reach;
    uniforms.uView.value.set(origin.width, origin.height);
    for (const texture of textures) texture.needsUpdate = true;
    stale = true;
  };

  /* Rest, remix into the next shape, rest again, for ever. */
  const remix = (dt: number) => {
    if (uniforms.uMix.value < 1) {
      uniforms.uMix.value = Math.min(1, uniforms.uMix.value + dt / REMIX_SECONDS);
    } else {
      rested += dt;
      if (rested > REST_SECONDS[uniforms.uTo.value]) {
        rested = 0;
        uniforms.uFrom.value = uniforms.uTo.value;
        uniforms.uTo.value = (uniforms.uTo.value + 1) % REST_SECONDS.length;
        uniforms.uMix.value = 0;
      }
    }
    // Captions wait until the sand has nearly landed.
    const beat = uniforms.uMix.value > 0.82 ? String(uniforms.uTo.value + 1) : "";
    if (stage.dataset.beat !== beat) stage.dataset.beat = beat;
  };

  const stir = (dt: number) => {
    const { uPointer: at, uPointerLast: before, uPointerSpeed: speed, uPress: press } = uniforms;
    press.value += ((pointer.over ? 1 : 0) - press.value) * (1 - Math.exp(-dt * (pointer.over ? 9 : 5)));
    if (pointer.over) {
      const rect = scene.getBoundingClientRect();
      const x = pointer.x - rect.left;
      const y = pointer.y - rect.top;
      if (pointer.fresh) at.value.set(x, y);
      pointer.fresh = false;
      before.value.copy(at.value);
      // The hand trails the cursor a little, which rounds off every turn.
      const follow = 1 - Math.exp(-dt * 16);
      at.value.x += (x - at.value.x) * follow;
      at.value.y += (y - at.value.y) * follow;
    } else {
      before.value.copy(at.value);
    }
    speed.value.subVectors(at.value, before.value).divideScalar(dt).clampLength(0, 1500);

    uniforms.uStep.value = dt;
    uniforms.tState.value = state.texture;
    renderer.setRenderTarget(nextState);
    renderer.render(stirWorld, camera);
    renderer.setRenderTarget(null);
    [state, nextState] = [nextState, state];
    uniforms.tState.value = state.texture;
  };

  const draw = () => {
    // Numbers at rest are a still picture; only the spice is drawn anew.
    const mixing = uniforms.uMix.value < 1;
    if (stale || mixing) {
      renderer.setRenderTarget(picture);
      renderer.render(sandWorld, camera);
      renderer.setRenderTarget(null);
    }
    stale = mixing; // one more frame, once it has landed
    renderer.render(view, camera);
  };

  /* One canvas pixel for each screen pixel the canvas covers. The browser has
     to say how many: off by one, it would stretch the canvas and smear every
     grain. Phones with more than two pixels per point get two. */
  const sharpen = new ResizeObserver(([entry]) => {
    const dpr = window.devicePixelRatio || 1;
    const exact = entry.devicePixelContentBoxSize?.[0];
    const shrink = Math.min(1, 2 / dpr);
    // Emulated screens in dev tools report points here, hence the check.
    const pixels = (points: number, told = 0) =>
      Math.round((Math.abs(told - points * dpr) < 2 ? told : points * dpr) * shrink);
    const width = pixels(entry.contentRect.width, exact?.inlineSize);
    const height = pixels(entry.contentRect.height, exact?.blockSize);
    if (!width || !height || (canvas.width === width && canvas.height === height)) return;
    renderer.setSize(width, height, false);
    picture.setSize(width, height);
    uniforms.uDpr.value = dpr * shrink;
    stale = true;
    if (ready) draw();
  });
  try {
    sharpen.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    sharpen.observe(canvas); // Safari
  }

  const frame = (now: number) => {
    raf = 0;
    if (!visible || disposed) return;
    const dt = last ? Math.min((now - last) / 1000, 1 / 24) : 0;
    last = now;
    if (dt > 0) {
      if (begun) remix(dt);
      untouched = pointer.over ? 0 : untouched + dt;
      uniforms.uTime.value += dt;
      if (canStir && untouched < SETTLE_SECONDS) {
        stir(dt);
        stale = true;
      }
    }
    draw();
    raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (raf || !ready || !visible || disposed) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  const onPointer = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (!pointer.over) pointer.fresh = uniforms.uPress.value < 0.15;
    pointer.over = true;
  };
  const onPointerGone = () => {
    pointer.over = false;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") onPointerGone();
  };

  const onScreen = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      wake();
    },
    { rootMargin: "80px" },
  );
  // The first number forms when there is someone to see it.
  const inView = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      begun = true;
      inView.disconnect();
    },
    { threshold: 0.35 },
  );
  const resize = new ResizeObserver(() => {
    if (!ready || (scene.clientWidth === bounds.width && scene.clientHeight === bounds.height)) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(pour, 160);
  });
  const onContextLost = (e: Event) => {
    e.preventDefault();
    scene.dataset.static = "";
  };

  scene.addEventListener("pointermove", onPointer);
  scene.addEventListener("pointerdown", onPointer);
  scene.addEventListener("pointerup", onPointerUp);
  scene.addEventListener("pointercancel", onPointerGone);
  scene.addEventListener("pointerleave", onPointerGone);
  canvas.addEventListener("webglcontextlost", onContextLost);

  const prepare = async () => {
    // The shapes are read from the display font, so it has to be in first. Ask
    // for that one alone: the spare behind it is Arial, which Android does not
    // have, and a missing font fails the whole wait.
    const sample = numbers("total")[0];
    const [family] = getComputedStyle(sample).fontFamily.split(",");
    await document.fonts.load(`64px ${family}`, sample.textContent ?? "");
    if (disposed) return;
    await breathe();
    if (disposed) return;
    const compiled = [renderer.compileAsync(view, camera)];
    await breathe();
    if (disposed) return;
    renderer.setRenderTarget(state);
    compiled.push(renderer.compileAsync(stirWorld, camera), renderer.compileAsync(sandWorld, camera));
    renderer.setRenderTarget(null);
    await Promise.all([pour(), ...compiled]);
    if (disposed) return;
    ready = true;
    onScreen.observe(scene);
    inView.observe(stage);
    resize.observe(scene);
  };
  // If the sand cannot start, show the plain numbers rather than nothing.
  prepare().catch(() => {
    if (!disposed) scene.dataset.static = "";
  });

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(resizeTimer);
    onScreen.disconnect();
    inView.disconnect();
    resize.disconnect();
    sharpen.disconnect();
    scene.removeEventListener("pointermove", onPointer);
    scene.removeEventListener("pointerdown", onPointer);
    scene.removeEventListener("pointerup", onPointerUp);
    scene.removeEventListener("pointercancel", onPointerGone);
    scene.removeEventListener("pointerleave", onPointerGone);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    for (const texture of textures) texture.dispose();
    state.dispose();
    nextState.dispose();
    picture.dispose();
    sandGeometry.dispose();
    stirGeometry.dispose();
    spiceGeometry.dispose();
    sandMaterial.dispose();
    stirMaterial.dispose();
    copyMaterial.dispose();
    spiceMaterial.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    delete scene.dataset.static;
    delete stage.dataset.beat;
  };
}
