"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A stretch of desert seen from above, with words carved into it. A worm ploughs
 * through `before` under the surface, the sand settles as `lines`, and a slab of dark
 * stone comes up behind it with the message on it. After that nothing moves until the
 * visitor does: the worm follows the pointer, and a tap thumps the ground. Drawing
 * stops as soon as the sand is at rest.
 *
 * `children` must hold two buttons marked `data-key`: the first is drawn as a block of
 * stone, the second as a socket cut into the slab (their labels stay ordinary HTML).
 *
 * Without WebGL2, or with reduced motion, the page shows the final words, still.
 */

const VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

/* Every pass measures in CSS pixels with y pointing down, like the page. Only the
   last one flips, because it draws to the screen. */
const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.03 + 11.7) * 0.29 + noise(p * 4.1 + 3.1) * 0.16; }
float calm(vec2 p, vec4 box, float reach) {
  vec2 d = max(max(box.xy - p, p - box.zw), 0.0);
  return 1.0 - smoothstep(0.0, reach, length(d));
}`;

/* The resting desert, drawn once: r = ripples, g = the dunes under them, b = churned-up
   roughness, a = how thick the sand lies over the stone. */
const BASE = `#version 300 es
precision highp float;
uniform vec2 uTexel;
uniform float uScale;
uniform vec4 uTitle;
out vec4 o;
${NOISE}
void main() {
  vec2 p = gl_FragCoord.xy * uTexel;
  vec2 q = p / uScale;
  float phase = dot(q, vec2(0.9, 0.43)) / 17.0 + (fbm(q / 330.0 + 3.0) - 0.5) * 11.0 + (noise(q / 62.0) - 0.5) * 1.1;
  float t = fract(phase);
  float ridge = smoothstep(0.0, 1.0, t < 0.68 ? t / 0.68 : (1.0 - t) / 0.32);
  float size = mix(0.3, 1.85, smoothstep(0.3, 0.7, fbm(q / 210.0 + 9.0)));
  size *= mix(1.0, 0.34, calm(p, uTitle, 60.0));
  float dunes = (fbm(q / 520.0 + 1.7) - 0.5) * 110.0;
  vec2 r = mat2(0.8, 0.6, -0.6, 0.8) * p; // turned, so the grains do not line up with the pixels
  o = vec4(ridge * size * uScale, dunes * uScale, 0.7 * noise(r / 2.7) + 1.3 * noise(r / 6.5) - 1.0,
    (fbm(p / 42.0 + 5.0) - 0.5) * 17.0 + (noise(p / 9.0) - 0.5) * 1.6);
}`;

/* What the worm does to it: r = sand it lifts, g = how disturbed the ground still is. */
const SIM = `#version 300 es
precision highp float;
uniform sampler2D uSim;
uniform vec2 uTexel, uFrom, uTo;
uniform float uRadius, uLift, uArc, uFall, uHeal;
uniform vec4 uBody;
out vec4 o;
${NOISE}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(uSim, 0) - 1;
  vec2 here = texelFetch(uSim, c, 0).rg;
  vec2 near = 0.25 * (texelFetch(uSim, clamp(c + ivec2(1, 0), ivec2(0), top), 0).rg +
    texelFetch(uSim, clamp(c - ivec2(1, 0), ivec2(0), top), 0).rg +
    texelFetch(uSim, clamp(c + ivec2(0, 1), ivec2(0), top), 0).rg +
    texelFetch(uSim, clamp(c - ivec2(0, 1), ivec2(0), top), 0).rg);
  vec2 s = mix(here, near, vec2(0.2, 0.06)) * vec2(uFall, uHeal);

  if (uLift > 0.0) {
    vec2 p = gl_FragCoord.xy * uTexel, along = uTo - uFrom;
    float len = length(along);
    float t = len > 0.0 ? clamp(dot(p - uFrom, along) / (len * len), 0.0, 1.0) : 0.0;
    float d = length(p - uFrom - along * t) / uRadius;
    float rings = 0.87 + 0.13 * cos((uArc + t * len) / uRadius * 7.5);
    float quiet = 1.0 - calm(p, uBody, 14.0); // it cannot lift the stone
    s.r = max(s.r, uLift * quiet * uRadius * 0.52 * rings * exp(-d * d * 2.1));
    s.g = max(s.g, uLift * quiet * (1.0 - smoothstep(0.62, 1.3, d)));
  }
  o = vec4(s, 0.0, 1.0);
}`;

/* textureLod everywhere: with plain texture() the loop is unrolled, and compiling takes seconds. */
const SAND = `#version 300 es
precision highp float;
uniform sampler2D uBase, uSim, uOld, uNew;
uniform vec2 uSize, uShake;
uniform float uDpr, uDepth, uFront, uRadius, uRise;
uniform vec3 uThump;
uniform vec4 uBody, uBlock, uSocket;
uniform vec2 uHot; // how far each button has answered the pointer
uniform float uPress;
out vec4 o;
${NOISE}
float carved(vec2 p, float wiped) {
  // Sand crumbles, so no edge is perfectly straight.
  vec2 rough = vec2(textureLod(uBase, p / uSize, 0.0).b, textureLod(uBase, (p + 37.0) / uSize, 0.0).b);
  vec2 uv = (p + rough * uDepth * 0.2) / uSize;
  float word = p.x < uFront ? textureLod(uNew, uv, 0.0).r : textureLod(uOld, uv, 0.0).r;
  return word * (1.0 - smoothstep(0.08, 0.7, wiped));
}
float slabEdge(vec2 p, vec4 box, float corner) {
  vec2 d = abs(p - (box.xy + box.zw) * 0.5) - (box.zw - box.xy) * 0.5 + corner;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
}
float edge(vec2 p) { return slabEdge(p, uBody, 18.0); }
// Distance to a button's rim, chipped the same way as the slab.
float key(vec2 p, vec4 box, vec4 base) { return slabEdge(p, box, 10.0) + base.b * 0.9 + base.a * 0.16; }
// Sand in the socket: always some along the rim, and it fills from below on hover.
float poured(vec2 p, float d, vec4 base) {
  float level = (uSocket.w - p.y) / (uSocket.w - uSocket.y) + base.a * 0.02;
  float rim = 1.0 - smoothstep(1.0, 2.4, abs(d + 2.2));
  return max(rim, smoothstep(-0.05, 0.05, uHot.y * 1.35 - 0.15 - level) * smoothstep(0.5, -1.0, d));
}
// The buttons as relief on the slab: a block standing out of it, a socket cut into it.
float keys(vec2 p, vec4 base) {
  float block = key(p, uBlock, base), socket = key(p, uSocket, base);
  float h = (9.0 - 6.0 * uPress) * (1.0 - smoothstep(-6.5, 0.0, block)) - 3.0 * (1.0 - smoothstep(0.0, 2.2, abs(block - 1.6)));
  h -= base.b * 0.32 * (1.0 - smoothstep(-8.0, -4.0, min(block, socket))); // smoother under the labels
  return h - 6.0 * (1.0 - smoothstep(-5.0, 0.5, socket)) * (1.0 - 0.8 * poured(p, socket, base));
}
// How far the stone stands above the sand lying on it. Its rim stays half buried.
float stone(vec2 p) {
  float d = edge(p);
  if (uRise <= 0.0 || d > 12.0) return -9.0;
  float drift = textureLod(uBase, p / uSize, 0.0).a;
  return mix(-15.0, 11.0, uRise) - 19.0 * smoothstep(-9.0, 6.0, d) - drift * (1.0 - smoothstep(0.7, 1.0, uRise) * smoothstep(-6.0, -20.0, d));
}
float height(vec2 p) {
  vec2 uv = p / uSize;
  vec4 base = textureLod(uBase, uv, 0.0);
  vec2 worm = textureLod(uSim, uv, 0.0).rg;
  float g = worm.g, word = carved(p, g);
  float h = base.r * (1.0 - 0.35 * g) + base.g + worm.r + base.b * (0.3 + 1.9 * g);
  h -= uDepth * smoothstep(0.0, 1.0, word);
  h += uDepth * 0.16 * smoothstep(0.0, 0.3, word) * (1.0 - smoothstep(0.3, 0.7, word));
  h += uRadius * (0.22 * g * (1.0 - g) - 0.1 * g * g);
  float up = stone(p);
  if (up > -0.6) {
    float slab = base.g + 11.0 * (1.0 - smoothstep(-15.0, 3.0, edge(p) + base.a * 0.3)) + base.b * 0.5 + base.a * 0.1 + keys(p, base);
    h = mix(h, slab, smoothstep(-0.6, 0.6, up));
  }
  float ring = (length(p - uThump.xy) - uThump.z * 640.0) / 30.0;
  return h + 9.0 * exp(-uThump.z * 2.8 - ring * ring);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr + uShake;
  vec2 uv = p / uSize;
  float h = height(p);
  vec3 n = normalize(vec3(h - height(p + vec2(1, 0)), h - height(p + vec2(0, 1)), 1.0));
  vec3 sun = normalize(vec3(-0.62, -0.5, 0.5));
  float light = max(dot(n, sun), 0.0);

  // Shadows of the worm and of the edges of the letters, cast away from the sun.
  vec2 worm = textureLod(uSim, uv, 0.0).rg;
  float floorH = worm.r - uDepth * smoothstep(0.0, 1.0, carved(p, worm.g)), shade = 0.0, reach = 2.5;
  for (int i = 0; i < 6; i++) {
    vec2 q = p + normalize(sun.xy) * reach;
    vec2 w = textureLod(uSim, q / uSize, 0.0).rg;
    float over = w.r - uDepth * smoothstep(0.0, 1.0, carved(q, w.g)) - floorH - reach * 0.63;
    shade = max(shade, smoothstep(0.0, 3.0 + reach * 0.12, over));
    reach *= 2.0;
  }
  light *= 1.0 - 0.72 * shade;
  float bare = smoothstep(-0.6, 0.6, stone(p));
  light *= 1.0 - 0.62 * uRise * (1.0 - bare) * (1.0 - smoothstep(-8.0, 9.0, edge(p + normalize(sun.xy) * 13.0))) * smoothstep(-14.0, -3.0, edge(p));

  vec3 c = mix(vec3(0.27, 0.115, 0.05), vec3(0.85, 0.53, 0.28), smoothstep(0.0, 0.54, light));
  c = mix(c, vec3(1.0, 0.8, 0.52), smoothstep(0.54, 0.98, light));
  vec4 base = textureLod(uBase, uv, 0.0);
  c *= 1.01 + 0.011 * base.a;
  c *= 1.0 - 0.74 * smoothstep(0.3, 0.95, carved(p, worm.g)); // damp sand at the bottom of the letters
  c *= mix(1.1, 0.8, clamp(dot(uv, vec2(0.45, 0.6)), 0.0, 1.0));

  vec3 rock = mix(vec3(0.025, 0.013, 0.01), vec3(0.135, 0.078, 0.052), smoothstep(0.1, 0.62, light));
  rock *= 0.72 + 0.56 * noise(p / vec2(110.0, 13.0) + 31.0);
  rock += vec3(0.86, 0.5, 0.25) * smoothstep(0.62, 1.0, light);
  // The block is paler stone, lit by the same sun, and it throws a shadow on the slab.
  float block = key(p, uBlock, base), socket = key(p, uSocket, base);
  float on = 1.0 - smoothstep(-0.8, 0.8, block);
  rock *= 1.0 - 0.75 * (1.0 - smoothstep(-5.0, 5.0, slabEdge(p + normalize(sun.xy) * (7.0 - 4.0 * uPress), uBlock, 10.0)));
  rock *= 1.0 - 0.55 * smoothstep(0.0, -3.0, socket);
  vec3 pale = mix(vec3(0.42, 0.23, 0.12), vec3(1.0, 0.8, 0.55), smoothstep(0.05, 0.48, light));
  pale = mix(pale, vec3(1.0, 0.92, 0.74), smoothstep(0.56, 0.95, light));
  pale *= 0.93 + 0.12 * noise(p / vec2(90.0, 7.0) + 12.0) + 0.1 * uHot.x;
  rock = mix(mix(rock, mix(c * 1.2, pale, 0.55 * uHot.y), poured(p, socket, base)), pale, on);
  c = mix(c, rock, bare);

  vec2 grain = floor(p * uDpr);
  c *= 0.91 + 0.18 * hash(grain);
  c += vec3(1.0, 0.85, 0.6) * step(0.9978, hash(grain + 71.3)) * light * 0.45 * (1.0 - bare);
  o = vec4(c, 1.0);
}`;

const INTRO_DELAY = 0.75;
const INTRO_TIME = 1.9;
const RISE_DELAY = 1.75; // the stone starts coming up once the worm is past it
const RISE_TIME = 1.1;
const REST_TIME = 8; // seconds until the last marks have healed
const MAX_PIXELS = 2_600_000;
const SLOW_FRAME = 0.03; // seconds; above this the sand is drawn with fewer pixels

type Point = { x: number; y: number };
type Uniforms = Record<string, number | number[]>;

/** Where each letter of an element sits, so the canvas can carve it in the same place. */
function lettersOf(element: HTMLElement, origin: DOMRect) {
  const style = getComputedStyle(element);
  const letters: { char: string; x: number; y: number }[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < (node.textContent ?? "").length; i++) {
      const char = node.textContent![i].toLowerCase();
      if (!char.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      letters.push({ char, x: box.left - origin.left, y: box.top - origin.top });
    }
  }
  return { letters, size: parseFloat(style.fontSize), font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}` };
}

/** Draws the letters with sloping sides: white in the groove, fading to black at its rim. */
function carve(element: HTMLElement, origin: DOMRect, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillRect(0, 0, width, height);
  ctx.scale(width / origin.width, height / origin.height);
  const { letters, size, font } = lettersOf(element, origin);
  ctx.font = font;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const ascent = ctx.measureText("a").fontBoundingBoxAscent;
  const slope = size * 0.1;
  const steps = 18;
  for (let i = steps; i > 0; i--) {
    const level = Math.round(255 * (1 - (i - 0.5) / steps));
    ctx.strokeStyle = `rgb(${level},${level},${level})`;
    ctx.lineWidth = (2 * slope * i) / steps;
    for (const { char, x, y } of letters) ctx.strokeText(char, x, y + ascent);
  }
  ctx.fillStyle = "#fff";
  for (const { char, x, y } of letters) ctx.fillText(char, x, y + ascent);
  return canvas;
}

function createSand(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  // Heights need more than 8 bits, and iOS only has the second extension.
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;

  const textures = new Set<WebGLTexture>();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = (fragment: string) => {
    const built = gl.createProgram();
    const shaders = [compile(gl.VERTEX_SHADER, VERTEX), compile(gl.FRAGMENT_SHADER, fragment)];
    shaders.forEach((shader) => gl.attachShader(built, shader));
    gl.bindAttribLocation(built, 0, "a");
    gl.linkProgram(built);
    shaders.forEach((shader) => gl.deleteShader(shader));
    if (gl.getProgramParameter(built, gl.LINK_STATUS)) return built;
    console.warn("[WormSand]", gl.getProgramInfoLog(built));
    gl.deleteProgram(built);
    return null;
  };
  const programs = { base: program(BASE), sim: program(SIM), sand: program(SAND) };
  const target = gl.createFramebuffer();

  const texture = () => {
    const made = gl.createTexture();
    textures.add(made);
    gl.bindTexture(gl.TEXTURE_2D, made);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    return made;
  };

  return {
    ok: Boolean(programs.base && programs.sim && programs.sand),
    /** A blank surface to draw heights on. New textures start at zero. */
    heights(width: number, height: number) {
      const made = texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      return made;
    },
    image(source: HTMLCanvasElement) {
      const made = texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source);
      return made;
    },
    clear() {
      textures.forEach((made) => gl.deleteTexture(made));
      textures.clear();
    },
    draw(
      name: keyof typeof programs,
      into: WebGLTexture | null,
      [width, height]: number[],
      inputs: Record<string, WebGLTexture>,
      uniforms: Uniforms,
    ) {
      const active = programs[name]!;
      gl.useProgram(active);
      gl.bindFramebuffer(gl.FRAMEBUFFER, into ? target : null);
      if (into) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
      gl.viewport(0, 0, width, height);
      Object.entries(inputs).forEach(([key, value], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value);
        gl.uniform1i(gl.getUniformLocation(active, key), unit);
      });
      for (const [key, value] of Object.entries(uniforms)) {
        const at = gl.getUniformLocation(active, key);
        if (typeof value === "number") gl.uniform1f(at, value);
        else if (value.length === 2) gl.uniform2fv(at, value);
        else if (value.length === 3) gl.uniform3fv(at, value);
        else gl.uniform4fv(at, value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      this.clear();
      Object.values(programs).forEach((built) => gl.deleteProgram(built));
      gl.deleteFramebuffer(target);
      gl.deleteBuffer(buffer);
    },
  };
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export default function WormSand({
  before,
  lines,
  children,
}: {
  before: string;
  lines: string[];
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const beforeRef = useRef<HTMLSpanElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // "wait": nothing yet. "carved": the canvas draws the title. "plain": the page does.
  const [title, setTitle] = useState<"wait" | "carved" | "plain">("wait");
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const heading = titleRef.current!;
    const first = beforeRef.current!;
    const body = bodyRef.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sand = createSand(canvas);

    let stopped = false;
    let frame = 0;
    let layout: ReturnType<typeof build> | undefined;
    let last = 0;
    let clock = still ? INTRO_DELAY + INTRO_TIME + RISE_TIME : 0;
    let activeUntil = 0;
    const keys = [...body.querySelectorAll<HTMLElement>("[data-key]")];
    const touched = window.matchMedia("(hover: hover)").matches ? ":hover, :focus-visible" : ":active, :focus-visible";
    const hot = [0, 0];
    let press = 0;
    let shown = false;
    let sharpness = 1;
    const early: number[] = [];
    let pointer: Point | null = null;
    let thump = { x: 0, y: 0, at: -100 };
    const worm = { x: 0, y: 0, vx: 0, vy: 0, arc: 0, placed: false };
    let mark: Point | null = null;

    const giveUp = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      setTitle("plain");
      setSettled(true);
    };

    function build() {
      sand!.clear();
      const origin = root.getBoundingClientRect();
      const { width, height } = origin;
      const dpr = sharpness * Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height)));
      const size = [Math.round(width * dpr), Math.round(height * dpr)];
      const small = [Math.round(width / 2.5), Math.round(height / 2.5)];
      [canvas.width, canvas.height] = size;
      const box = (element: HTMLElement) => {
        const r = element.getBoundingClientRect();
        return [r.left - origin.left, r.top - origin.top, r.right - origin.left, r.bottom - origin.top];
      };
      const titleBox = box(heading);
      const bodyBox = box(body);
      const base = sand!.heights(size[0], size[1]);
      sand!.draw("base", base, size, {}, {
        uTexel: [width / size[0], height / size[1]],
        uScale: clamp(width / 1100, 0.78, 1.2),
        uTitle: titleBox,
      });
      return {
        width, height, dpr, size, small, titleBox, bodyBox, base,
        keyBoxes: { uBlock: box(keys[0]), uSocket: box(keys[1]) },
        sims: [sand!.heights(small[0], small[1]), sand!.heights(small[0], small[1])],
        words: {
          uOld: sand!.image(carve(first, origin, size[0], size[1])),
          uNew: sand!.image(carve(heading, origin, size[0], size[1])),
        },
        depth: parseFloat(getComputedStyle(heading).fontSize) * 0.095,
        bigWorm: clamp((titleBox[3] - titleBox[1]) * 0.62, 62, 190),
        smallWorm: clamp(Math.min(width, height) * 0.07, 30, 62),
      };
    }

    function tick(now: number) {
      if (stopped || !layout) return;
      const passed = Math.max(0.001, (now - last) / 1000);
      const dt = Math.min(passed, 0.1);
      last = now;
      // The story keeps real time, so the message is never late on a slow device.
      clock += Math.min(passed, 0.6);
      // Time a few frames before the worm arrives, while nothing moves yet.
      if (clock < INTRO_DELAY) early.push(passed);
      else if (early.length) {
        const middle = early.sort((a, b) => a - b)[early.length >> 1];
        early.length = 0;
        if (middle > SLOW_FRAME) {
          sharpness = 0.55;
          layout = build();
        }
      }
      const { width, height, titleBox, bodyBox, small, size, dpr } = layout;
      const intro = clamp((clock - INTRO_DELAY) / INTRO_TIME, 0, 1);
      const crossing = intro > 0 && intro < 1;
      const rise = ease(clamp((clock - RISE_DELAY) / RISE_TIME, 0, 1));

      let radius = layout.smallWorm;
      let lift = 0;
      let next: Point | null = null;
      if (crossing) {
        radius = layout.bigWorm;
        lift = 1;
        const x = -radius * 2 + (width + radius * 4) * (0.35 * ease(intro) + 0.65 * intro);
        next = { x, y: (titleBox[1] + titleBox[3]) / 2 + Math.sin((x / width) * 6.3) * radius * 0.16 };
        activeUntil = clock + REST_TIME;
      } else if (intro === 1 && pointer && !still) {
        if (!worm.placed) Object.assign(worm, { placed: true, x: width + 120, y: pointer.y });
        // Steer towards the pointer. The swaying comes from the distance covered.
        const pull = Math.min(1, dt * 7);
        const [dx, dy] = [pointer.x - worm.x, pointer.y - worm.y];
        const gap = Math.hypot(dx, dy);
        const top = Math.min(gap * 4.2, 1250);
        const sway = Math.sin(worm.arc / 85) * 0.45 * Math.min(1, gap / 140);
        if (gap > 1) {
          worm.vx += ((dx - dy * sway) / gap * top - worm.vx) * pull;
          worm.vy += ((dy + dx * sway) / gap * top - worm.vy) * pull;
        }
        worm.x += worm.vx * dt;
        worm.y += worm.vy * dt;
        // It sinks out of sight when it slows down.
        lift = ease(clamp((Math.hypot(worm.vx, worm.vy) - 30) / 260, 0, 1));
        if (lift > 0) {
          next = { x: worm.x, y: worm.y };
          activeUntil = clock + REST_TIME;
        }
      }
      // The buttons answer the pointer or the keyboard, then hold still again.
      const follow = (value: number, goal: number, speed: number) =>
        still || Math.abs(goal - value) < 0.004 ? goal : value + (goal - value) * (1 - Math.exp(-dt * speed));
      const goals = keys.map((key) => (key.matches(touched) ? 1 : 0));
      const pressed = keys[0].matches(":active") ? 1 : 0;
      goals.forEach((goal, i) => (hot[i] = follow(hot[i], goal, 9)));
      press = follow(press, pressed, 26);
      const answering = press !== pressed || goals.some((goal, i) => goal !== hot[i]);

      const from = mark ?? next ?? { x: 0, y: 0 };
      const to = next ?? from;
      const { sims } = layout;
      sand!.draw("sim", sims[1], small, { uSim: sims[0] }, {
        uTexel: [width / small[0], height / small[1]],
        uFrom: [from.x, from.y],
        uTo: [to.x, to.y],
        uRadius: radius,
        uLift: next ? lift : 0,
        uArc: worm.arc,
        uFall: Math.exp(-dt / (crossing ? 0.3 : 0.24)),
        uHeal: Math.exp(-dt / (clock < INTRO_DELAY + INTRO_TIME + 2 ? 0.55 : 1.5)),
        uBody: crossing ? [-999, -999, -998, -998] : bodyBox,
      });
      sims.reverse();
      worm.arc += Math.hypot(to.x - from.x, to.y - from.y);
      mark = next;

      const tremor = crossing ? 2.2 * Math.sin(intro * Math.PI) : 0;
      sand!.draw("sand", null, size, { uBase: layout.base, uSim: sims[0], ...layout.words }, {
        uSize: [width, height],
        uDpr: dpr,
        uShake: [Math.sin(clock * 71) * tremor, Math.cos(clock * 83) * tremor],
        uDepth: layout.depth,
        uRadius: radius,
        uFront: intro === 0 ? -9999 : intro === 1 ? 9999 : to.x - radius * 0.2,
        uThump: [thump.x, thump.y, clock - thump.at],
        uBody: bodyBox,
        ...layout.keyBoxes,
        uHot: hot,
        uPress: press,
        uRise: rise,
      });

      if (!shown) {
        shown = true;
        setTitle("carved");
      }
      if (rise > 0.75) setSettled(true);
      frame = intro < 1 || rise < 1 || answering || clock < activeUntil ? requestAnimationFrame(tick) : 0;
    }

    const wake = () => {
      if (stopped || !layout || frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const locate = (event: PointerEvent) => {
      const origin = root.getBoundingClientRect();
      return { x: event.clientX - origin.left, y: event.clientY - origin.top };
    };
    const onMove = (event: PointerEvent) => {
      if (still) return;
      pointer = locate(event);
      activeUntil = Math.max(activeUntil, clock + 1);
      wake();
    };
    const onDown = (event: PointerEvent) => {
      if (still || (event.target as Element).closest("a")) return;
      thump = { ...locate(event), at: clock };
      onMove(event);
    };

    const keyEvents = ["pointerover", "pointerout", "pointerdown", "pointerup", "focusin", "focusout"];

    let resize: ResizeObserver | undefined;
    const start = async () => {
      if (!sand?.ok) return giveUp();
      const { fontFamily, fontSize } = getComputedStyle(heading);
      // The letters are carved in this font, but a slow connection must not hold the page back.
      await Promise.race([
        document.fonts.load(`${fontSize} ${fontFamily}`, lines.join("")).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
      if (stopped) return;
      root.addEventListener("pointermove", onMove, { passive: true });
      root.addEventListener("pointerdown", onDown, { passive: true });
      keyEvents.forEach((name) => body.addEventListener(name, wake, { passive: true }));
      resize = new ResizeObserver(() => {
        // Leaving the page also reports a size: zero.
        if (stopped || !root.offsetWidth) return;
        layout = build();
        mark = null;
        activeUntil = Math.max(activeUntil, clock + 0.1);
        wake();
      });
      resize.observe(root);
    };
    canvas.addEventListener("webglcontextlost", giveUp);
    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      resize?.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onDown);
      keyEvents.forEach((name) => body.removeEventListener(name, wake));
      canvas.removeEventListener("webglcontextlost", giveUp);
      sand?.destroy();
    };
  }, [lines]);

  return (
    <main
      ref={rootRef}
      className="relative z-[80] flex min-h-[100dvh] w-full flex-col justify-center overflow-hidden bg-[#c9874d] px-[6vw] py-12 text-[#1d0f06]"
    >
      <noscript>
        <style>{"main h1 { color: inherit } main div { opacity: 1; background: #170d08 } main div:has(h1) { background: none }"}</style>
      </noscript>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${
          title === "carved" ? "opacity-100" : "opacity-0"
        }`}
      />
      <div className="pointer-events-none relative select-none whitespace-nowrap font-[family-name:var(--font-dune)] lowercase leading-[1.16]">
        <h1
          ref={titleRef}
          className={`w-fit text-[clamp(1.4rem,min(7.1vw,15dvh),8.6rem)] ${title === "plain" ? "" : "text-transparent"}`}
        >
          {lines.map((line) => (
            <span key={line} className="block">
              {line}{" "}
            </span>
          ))}
        </h1>
        <span
          ref={beforeRef}
          aria-hidden="true"
          className="invisible absolute left-0 top-1/2 -translate-y-1/2 text-[clamp(2.2rem,min(11vw,23dvh),13.4rem)]"
        >
          {before}
        </span>
      </div>
      <div
        ref={bodyRef}
        data-carved={title === "carved" || undefined}
        className={`relative mt-[clamp(1.25rem,4dvh,2.75rem)] w-full px-6 py-7 text-[#ffecd2] transition-opacity duration-500 motion-reduce:transition-none sm:w-fit sm:px-9 sm:py-8 ${
          settled ? "opacity-100" : "opacity-0"
        } ${title === "plain" ? "rounded-[18px] bg-[#170d08]" : ""}`}
      >
        {children}
      </div>
    </main>
  );
}
