/* Two moons: dunes rise in layers, night climbs behind them, and the moons of
   Arrakis cross in a ring of fire before the desert sinks away. */

import type { Scene } from "./renderer";

const fragment = /* glsl */ `
float ease(float x){ x = clamp(x, 0., 1.); return 1. - pow(1. - x, 3.); }
float ridge(float x, float i){
  float s = i * 13.7, k = 1.1 + i * .22;
  float d = abs(sin(x * k + s + .35 * sin(x * 1.7 + s)));            // sharp crests, soft bowls
  return (1. - d) * (.17 - i * .012) + .035 * sin(x * 2.9 + s * 2.);
}
void main(){
  float unit = min(uRes.x, uRes.y);
  vec2 p = gl_FragCoord.xy / unit; vec2 size = uRes / unit;
  vec2 uv = gl_FragCoord.xy / uRes;
  float along = uCover + uReveal;                       // 0..2
  float drift = along + uHeld * .5;                     // the dunes keep sliding while we wait
  float grain = h2(gl_FragCoord.xy + 3.);
  // night climbs up behind the dunes, then drops away
  float top = mix(-.25, 1.35, ease(uCover * 1.25)) - 1.7 * uReveal * uReveal * (3. - 2. * uReveal);
  float edge = top + .05 * sin(uv.x * 5. + 1.) + .10 * fbm(vec2(p.x * 2.5, uTime * .3));
  float a = smoothstep(0., .16, edge - uv.y);
  vec3 col = mix(vec3(.62, .27, .10), vec3(.105, .052, .035), smoothstep(.18, .72, uv.y));
  col = mix(col, vec3(.035, .024, .024), smoothstep(.55, 1.05, uv.y));
  float star = h2(floor(p * 130.));
  col += vec3(1., .88, .68) * step(.9962, star) * smoothstep(.34, .1, length(fract(p * 130.) - .5)) * (.6 + .4 * sin(uTime * 3. + star * 900.)) * smoothstep(.45, .75, uv.y);
  // two moons on crossing paths: they meet when the page is fully covered
  float m = (along - 1.) * 1.15;
  vec2 c1 = vec2(size.x * .5 + m * .62, size.y * (.70 - m * m * .35));
  vec2 c2 = vec2(size.x * .5 - m * 1.05, size.y * (.70 - m * m * .60));
  float R1 = .165, R2 = .150, d1 = length(p - c1), d2 = length(p - c2), px = 1.5 / unit;
  float meet = exp(-m * m * 26.);
  col += vec3(1., .62, .28) * exp(-d1 * 3.4) * (.30 + .35 * meet);
  vec2 n1 = (p - c1) / R1;
  float face = .62 + .38 * dot(n1, normalize(vec2(-.6, .7)));
  vec3 moon = mix(vec3(.55, .25, .11), vec3(1., .85, .60), clamp(face, 0., 1.)) * (.78 + .36 * fbm(n1 * 2.6 + 5.));
  col = mix(col, moon, smoothstep(R1 + px, R1 - px, d1));
  vec2 n2 = (p - c2) / R2;
  vec3 dark = mix(vec3(.045, .026, .018), vec3(.36, .17, .08), smoothstep(.55, 1.25, dot(n2, normalize(c1 - c2 + 1e-4)) + .45 * length(n2)));
  col = mix(col, dark, smoothstep(R2 + px, R2 - px, d2));
  col += vec3(1., .74, .42) * meet * (smoothstep(.012, 0., abs(d1 - R1 + .004)) * .8 + smoothstep(.075, 0., abs(d1 - R1)) * .34);    // ring of fire
  // five ridges, each on its own clock
  for (int k = 0; k < 5; k++) {
    float i = float(k);
    float up = ease(uCover * 1.75 - (4. - i) * .02 - i * .16);
    float down = clamp(uReveal * 1.7 - (4. - i) * .13, 0., 1.); down *= down;
    float x = p.x * (1.1 + i * .10) + drift * (.10 + i * .11);
    float h = mix(-.42, .50 - i * .105, up) - down * 1.05 + ridge(x, i);
    float y = p.y / size.y - h;
    if (y < .004) {
      float bend = x - y * (.75 + .2 * i) + .035 * sin(y * 34. + i * 2.) + .05 * noise(vec2(y * 14., i));   // the crease wanders down the face
      float slope = ridge(bend + .012, i) - ridge(bend, i);
      float near = exp(-abs(p.x - c1.x) * (1.7 - i * .15));
      vec3 base = mix(vec3(.50, .215, .085), vec3(.075, .036, .021), i / 4.);
      vec3 lit = mix(vec3(.88, .47, .21), vec3(.42, .20, .09), i / 4.);
      vec3 c = mix(base, lit, smoothstep(-.005, .007, slope) * (.35 + .65 * near) * exp(y * 5.));
      float rip = sin((y * 90. + fbm(vec2(x * 7., y * 16.)) * 9.) * (1. + i * .12));
      c *= 1. + .11 * rip * exp(y * 6.);
      c += vec3(1., .72, .40) * exp(y * (150. - i * 16.)) * (.22 + near * (.55 + .5 * meet));
      c *= .93 + .12 * grain;
      float cov = smoothstep(.0018, -.0018, y);
      col = mix(col, c, cov); a = max(a, cov);
    }
  }
  gl_FragColor = vec4(col * a, a);
}
`;

const scene: Scene = { fragment, coverS: 1.15, revealS: 1.15, labelY: 26 };
export default scene;
