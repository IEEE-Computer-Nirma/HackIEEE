/* Draws a page-transition scene: one fragment shader over the whole screen. */

export type Scene = {
  /** GLSL with a main(). PRELUDE below is put in front of it. */
  fragment: string;
  coverS: number;
  revealS: number;
  /** How far below the middle the wordmark sits, in % of the screen height. */
  labelY: number;
};

export type Frame = {
  time: number;
  held: number;
  cover: number;
  reveal: number;
  /** Where the click was, 0..1 from the top left. */
  origin: { x: number; y: number };
};

export type Renderer = {
  /** False while the graphics driver is still compiling. */
  ready: () => boolean;
  /** Returns false when it could not draw, so the caller can fall back. */
  draw: (frame: Frame) => boolean;
  /** The browser may take the graphics context away at any time. */
  lost: () => boolean;
  destroy: () => void;
};

const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }";

const PRELUDE = /* glsl */ `
precision highp float;
uniform vec2 uRes;      // canvas size, px
uniform vec2 uOrigin;   // where the click was, 0..1 from the bottom left
uniform float uTime;    // seconds since the click
uniform float uHeld;    // seconds spent fully covered, waiting for the next page
uniform float uCover;   // 0..1, the old page disappears
uniform float uReveal;  // 0..1, the new page appears
const float TAU = 6.2831853;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return v; }
`;

const UNIFORMS = ["uRes", "uOrigin", "uTime", "uHeld", "uCover", "uReveal"] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

/* Full detail is wasted on something this fast, and phones would pay for it. */
const MAX_PIXELS = 1_500_000;
const MAX_DENSITY = 1.5;

/* Brings its own canvas each time: browsers allow only a few graphics contexts
   at once, and a canvas can never get a second one after losing its first. */
export function createRenderer(host: HTMLElement, fragment: string): Renderer | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false });
  if (!gl) return null;

  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, PRELUDE + fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader); // freed together with the program
  }
  gl.linkProgram(program);

  // One triangle that overshoots the screen on both axes.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  let uniforms: Uniforms | null = null;
  let failed = false;

  // Asking for the link status waits for the compiler, so it is left to the first draw.
  const link = () => {
    if (uniforms || failed) return uniforms;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      failed = true;
      return null;
    }
    gl.useProgram(program);
    const position = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])
    ) as Uniforms;
    return uniforms;
  };

  const resize = () => {
    const { innerWidth: w, innerHeight: h } = window;
    const density = Math.min(
      window.devicePixelRatio || 1,
      MAX_DENSITY,
      Math.sqrt(MAX_PIXELS / (w * h))
    );
    const width = Math.round(w * density);
    const height = Math.round(h * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
  };

  host.append(canvas);

  return {
    ready: () =>
      !parallel ||
      gl.isContextLost() ||
      Boolean(gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)),

    draw({ time, held, cover, reveal, origin }) {
      const u = gl.isContextLost() ? null : link();
      if (!u) {
        canvas.style.visibility = "hidden"; // a lost canvas would show up white
        return false;
      }
      resize();
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform2f(u.uOrigin, origin.x, 1 - origin.y);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uHeld, held);
      gl.uniform1f(u.uCover, cover);
      gl.uniform1f(u.uReveal, reveal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },

    lost: () => gl.isContextLost(),

    destroy() {
      canvas.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
