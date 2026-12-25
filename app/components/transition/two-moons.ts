/* Two moons: dunes rise in layers, night climbs behind them, and the moons of
   Arrakis line up before the desert sinks away.

   Nothing paints the ring. The far moon is full. The near one looks a little
   smaller and is dark copper, because it is inside the planet's shadow. The ring is
   the part of the far moon that still shows, and all light follows from that. */

import type { Scene } from "./renderer";

const fragment = /* glsl */ `
float ease(float x){ x = clamp(x, 0., 1.); return 1. - pow(1. - x, 3.); }
float ridge(float x, float i){
  float s = i * 13.7, k = 1.1 + i * .22;
  float d = abs(sin(x * k + s + .35 * sin(x * 1.7 + s)));            // sharp crests, soft bowls
  return (1. - d) * (.17 - i * .012) + .035 * sin(x * 2.9 + s * 2.);
}
const float R1 = .165, R2 = .152;                       // the far moon and the near one
float sq(float x){ return x * x; }
// the near moon has mountains, so its edge lets light through the valleys first
float rim(vec2 dir){ return R2 + (noise(dir * 7. + 3.) - .5) * .0016 + (noise(dir * 24. + 9.) - .5) * .0020; }
vec2 ball(vec2 n){ return n / (.5 + .5 * sqrt(max(1. - dot(n, n), 0.))); }   // wraps a flat pattern round a sphere
void main(){
  float unit = min(uRes.x, uRes.y);
  vec2 p = gl_FragCoord.xy / unit; vec2 size = uRes / unit;
  vec2 uv = gl_FragCoord.xy / uRes;
  float along = uCover + uReveal;                       // 0..2
  float drift = along + uHeld * .5;                     // the dunes keep sliding while we wait
  float grain = h2(gl_FragCoord.xy + 3.);
  // night climbs up behind the dunes, then drops away
  float top = mix(-.25, 1.35, ease(uCover * 1.25)) - 1.7 * uReveal * uReveal * (3. - 2. * uReveal);
  float edge = top + .05 * sin(uv.x * 5. + 1.) + .09 * noise(vec2(p.x * 3.2, uTime * .3));
  float a = smoothstep(0., .16, edge - uv.y);
  vec3 col = mix(vec3(.62, .27, .10), vec3(.105, .052, .035), smoothstep(.18, .72, uv.y));
  col = mix(col, vec3(.035, .024, .024), smoothstep(.55, 1.05, uv.y));
  // The far moon drifts one way and the near one, being closer, crosses faster the other
  // way. Time slows down as they line up, and they keep creeping while the page loads.
  float w = 1. - uCover;
  float m = 1.15 * (.05 * uReveal + .95 * pow(uReveal, 2.2) - .045 * w - .955 * pow(w, 2.75)) + .004 * (1. - exp(-9. * uHeld));
  vec2 c1 = vec2(size.x * .5 + m * .62, size.y * (.70 - m * m * .35));
  vec2 c2 = vec2(size.x * .5 - m * 1.05, size.y * (.70 - m * m * .60) + .003);
  vec2 gap = c2 - c1;
  float d1 = length(p - c1), d2 = length(p - c2), px = 1.5 / unit;
  float edge2 = rim((p - c2) / max(d2, 1e-4));
  // how much of the far moon still shows (the overlap of two circles), and how far the eye opens up to it
  float k = min(length(gap) / (R1 + R2), 1.);
  float shown = 1. - sq(R2 / R1) * .6366 * (acos(k) - k * sqrt(1. - k * k));
  float gain = pow(shown, -.55);
  col *= .6 + .4 * shown;
  float star = h2(floor(p * 130.));
  col += vec3(1., .88, .68) * step(.9962, star) * smoothstep(.34, .1, length(fract(p * 130.) - .5)) * (.6 + .4 * sin(uTime * 3. + star * 900.)) * smoothstep(.45, .75, uv.y) * (1.5 - .8 * shown);
  // dust in the air glows around whatever light is left
  vec2 middle = c1 - gap * .5 * (1. - shown) / shown;
  col += vec3(1., .60, .27) * shown * gain * .30 / (1. + sq(length(p - middle) / .22));
  // five ridges, each on its own clock: find the nearest one here and the one behind it
  float i = -1., back = -1., x = 0., y = 0.;
  for (int j = 0; j < 5; j++) {
    float r = float(j);
    float up = ease(uCover * 1.75 - (4. - r) * .02 - r * .16);
    float down = clamp(uReveal * 1.7 - (4. - r) * .13, 0., 1.); down *= down;
    float across = p.x * (1.1 + r * .10) + drift * (.10 + r * .11);
    float below = uv.y - mix(-.42, .50 - r * .105, up) + down * 1.05 - ridge(across, r);
    if (below < .0018) { back = i; i = r; x = across; y = below; }
  }
  // a pixel shows sand, the near moon or the far one, so one pattern is enough for all three
  float behind = smoothstep(R1 + px, R1 - px, d1), front = smoothstep(edge2 + px, edge2 - px, d2);
  vec2 n = front > 0. ? (p - c2) / R2 : (p - c1) / R1;
  float mark = fbm(i >= 0. ? vec2(x * 7., y * 16.) : front > 0. ? ball(n) * 2.1 + 20. : ball(n) * 1.6 + 4.);
  // the far moon, full, and the near one in front of it
  if (behind + front > 0.) {
    float bulge = sqrt(max(1. - dot(n, n), 0.));
    vec3 face = vec3(1., .72, .42) * mix(1.06, .60, smoothstep(.40, .60, mark)) * (.62 + .8 * mark) * (.86 + .14 * bulge);
    face *= mix(vec3(1., .60, .30), vec3(1.), smoothstep(0., .008, d2 - edge2));   // reddened by dust around the near moon
    vec3 copper = vec3(.40, .160, .070) * (.25 + 1.1 * mark) * (.675 + .325 * dot(n, vec2(-.6, .8))) * mix(.18, 1., shown);
    col = mix(mix(col, 1. - exp(-2.1 * gain * face), behind), copper, front);
  }
  // glare: along each ray from its centre, the far moon shows up to where the near one
  // starts, and again from where that one ends
  vec2 dir = (p - c1) / max(d1, 1e-4);
  float b = dot(dir, gap), disc = sq(R2) - dot(gap, gap) + b * b, root = sqrt(max(disc, 0.));
  float hides = step(0., disc) * step(0., b + root);
  float cut = max(disc, 0.) / sqrt(max(disc, 0.) + sq(.012 + 1.6 * max(d1 - R1, 0.)));   // blurs with distance
  float from = mix(R1, clamp(b - cut, 0., R1), hides), to = mix(R1, clamp(b + cut, 0., R1), hides);
  // light spreads round every lit point: this is the sum over both stretches
  vec4 u = (vec4(from, 0., R1, to) - d1) / .018;
  float glare = dot(d1 * atan(u) + .009 * log(1. + u * u), vec4(1., -1., 1., -1.)) / R1;
  col += vec3(1., .67, .36) * .27 * gain * glare * (1. - behind * (1. - front));
  // light bent round the near moon by its dust: the horns of the crescent reach for each other
  if (disc > 0.) col += vec3(1., .52, .20) * gain * .30 * exp(-max(b + root - R1, 0.) / .007) * exp(-abs(d2 - edge2) / .0022);
  // the sand: only the nearest ridge is drawn in full
  if (i >= 0.) {
    float moonlight = .22 + .78 * shown;                // the desert goes dark with the moon
    float bend = x - y * (.75 + .2 * i) + .035 * sin(y * 34. + i * 2.) + .05 * noise(vec2(y * 14., i));   // the crease wanders down the face
    float slope = ridge(bend + .012, i) - ridge(bend, i);
    float near = moonlight * exp(-abs(p.x - c1.x) * (1.7 - i * .15));
    vec3 base = mix(vec3(.50, .215, .085), vec3(.075, .036, .021), i / 4.);
    vec3 lit = mix(vec3(.88, .47, .21), vec3(.42, .20, .09), i / 4.);
    vec3 c = mix(base, lit, smoothstep(-.005, .007, slope) * (.35 + .65 * near) * exp(y * 5.));
    float rip = sin((y * 90. + mark * 9.) * (1. + i * .12));
    c *= 1. + .11 * rip * exp(y * 6.);
    c += vec3(1., .72, .40) * exp(y * (150. - i * 16.)) * (.22 * moonlight + near * .75);
    float dim = (.93 + .12 * grain) * (.55 + .45 * shown), cov = smoothstep(.0018, -.0018, y);
    if (back >= 0.) { col = mix(vec3(.60, .28, .12), vec3(.16, .08, .04), back / 4.) * dim; a = 1.; }
    col = mix(col, c * dim, cov); a = max(a, cov);
  }
  gl_FragColor = vec4(col * a, a);
}
`;

const scene: Scene = { fragment, coverS: 1.3, revealS: 1.25, labelY: 26 };
export default scene;
