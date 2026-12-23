/* The sandstorm: a wall of sand crosses the screen with a dim sun behind it,
   buries the page, and the wind carries it off the next one. */

import type { Scene } from "./renderer";

const fragment = /* glsl */ `
void main(){
  vec2 uv = gl_FragCoord.xy / uRes, p = gl_FragCoord.xy / min(uRes.x, uRes.y);
  float asp = uRes.x / min(uRes.x, uRes.y);
  float t = uTime;
  // the front is torn by turbulence and leans into the wind
  float torn = fbm(vec2(p.y * 2.6 - t * .5, p.x * 1.1 - t * 1.6)) * .75 + .22 * noise(vec2(p.y * 11., p.x * 3. - t * 6.));
  float x = p.x / asp + (uv.y - .5) * -.22;
  float front = mix(-.75, 1.75, uCover) - x - torn * .62 + .2;
  float back  = mix(-.95, 2.10, uReveal) - x - torn * .62 + .2;
  float dens = smoothstep(0., .26, front) * (1. - smoothstep(0., .34, back));
  // body of the storm: long streaks folded into billows
  vec2 q = vec2(p.x * 1.5 - t * 1.9, p.y * 3.1);
  float w1 = fbm(q), w2 = fbm(q * vec2(1.4, 2.3) + w1 * 2.4 - vec2(t * 1.1, 0.));
  float streak = noise(vec2(p.x * 3. - t * 11., p.y * 85. + w1 * 9.));
  vec3 col = mix(vec3(.13, .062, .028), vec3(.64, .31, .125), smoothstep(.22, .72, w2));
  col = mix(col, vec3(.98, .74, .44), smoothstep(.56, .92, w2 * .8 + streak * .22));
  col += vec3(.95, .6, .3) * pow(streak, 5.) * .26;
  // a low sun that never quite goes out
  vec2 s = p - vec2(asp * .5, uRes.y / min(uRes.x, uRes.y) * .66);
  float sun = length(s);
  float haze = smoothstep(.3, .75, w1);
  col += vec3(1., .70, .38) * (smoothstep(.125, .112, sun) * .55 * (1. - haze * .75) + exp(-sun * 4.2) * .38);
  // lit crests on both edges
  col += vec3(1., .72, .40) * (smoothstep(.34, .0, abs(front - .12)) * .42 + smoothstep(.34, 0., abs(back - .04)) * .48);
  col *= .9 + .2 * h2(gl_FragCoord.xy + fract(t) * 37.);
  // grains running ahead of the front and trailing off its back
  vec2 g = vec2(p.x * 46. - t * 120. + noise(p * 9.) * 3., p.y * 340. + sin(p.x * 7. - t * 8.) * 5.);
  vec2 gf = fract(g) - .5;
  float fleck = step(.955, h2(floor(g))) * smoothstep(.5, .0, abs(gf.x)) * smoothstep(.5, .2, abs(gf.y));
  float ahead = smoothstep(-.5, 0., front) * (1. - smoothstep(.1, .62, back));
  float a = max(dens, fleck * ahead * .9);
  col = mix(vec3(1., .78, .47), col, dens);
  gl_FragColor = vec4(col * a, a);
}
`;

const scene: Scene = { fragment, coverS: 1, revealS: 1.1, labelY: 8 };
export default scene;
