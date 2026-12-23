/* The sandworm: a mouth opens where the visitor clicked, swallows the page, and
   the next one appears at the end of its throat. Everything lives in log-polar
   space: rows of teeth are evenly spaced in log(radius), so growing one number
   (lips) is an endless fall. */

import type { Scene } from "./renderer";

const fragment = /* glsl */ `
const float ROWS = 2.1;   // rows of teeth per e-fold of radius
const float TEETH = 32.;
void main(){
  float unit = min(uRes.x, uRes.y);
  // opens under the pointer, then slides to the middle of the screen
  vec2 center = mix(uOrigin, vec2(.5), uCover * uCover * (3. - 2. * uCover));
  float corner = log(length(max(center, 1. - center) * uRes) / unit);
  float lips = mix(log(.02), corner + 1.1, .45 * uCover + .55 * uCover * uCover) + .9 * uHeld;
  float hole = -30.;                     // the opening onto the next page
  if (uReveal > 0.) {
    hole = mix(log(.012), corner + .75, .35 * uReveal + .65 * uReveal * uReveal);
    lips += hole - log(.012);
  }
  vec2 p = (gl_FragCoord.xy - center * uRes) / unit;
  float r = max(length(p), 1e-4), ang = atan(p.y, p.x), th = ang / TAU;
  vec2 dir = p / r, tang = vec2(-dir.y, dir.x), L = normalize(vec2(-.45, .9));
  // the gullet is not a perfect circle, and it swallows
  float lr = log(r) + .045 * sin(ang * 3. + uTime * 1.7) + .03 * sin(ang * 5. - uTime * 2.3);
  float z = ROWS * (lips - lr);          // 0 at the lips, grows down the throat
  float zHole = ROWS * (lips - hole);
  float grain = h2(gl_FragCoord.xy + fract(uTime) * 61.);
  vec3 col = vec3(0.); float alpha = 0.;

  if (z < 0.) {
    // sand heaving up around the mouth, in rings, like a thumper at work
    float d = -z;
    float rough = fbm(p * 7. + uTime * .4);
    alpha = smoothstep(1.15, .1, d + (rough - .5) * 1.1);
    float swell = sin(d * 13. - uTime * 9. + rough * 3.);
    float lit = .5 + .5 * dot(dir, L) * swell;
    col = mix(vec3(.30, .15, .065), vec3(.93, .68, .40), lit * .75 + rough * .25);
    col *= mix(.45, 1., smoothstep(0., .35, d)) * (.86 + .24 * grain);
    // thrown grains
    vec2 g = vec2(th * 900., d * 34. - uTime * 20.);
    vec2 gi = floor(g), gf = fract(g) - .5;
    float spray = step(.972 - .05 * smoothstep(1.9, .3, d), h2(gi)) * smoothstep(.5, .1, length(gf * vec2(1., .8)));
    spray *= smoothstep(2.0, .3, d);
    col = mix(mix(vec3(1., .78, .47), col, alpha), vec3(1., .82, .54), spray * .5);
    alpha = max(alpha, spray);
  } else {
    float shade = smoothstep(.015, 1.05, r);
    shade = .05 + .95 * shade;
    // muscle rings between the teeth
    float ridge = .5 + .5 * sin(z * TAU * 1.5 + sin(ang * 9.) * .5);
    col = mix(vec3(.10, .035, .02), vec3(.43, .17, .075), ridge * ridge) * (.7 + .5 * noise(vec2(th * 60., z * 7.)));
    col *= shade;
    alpha = z < zHole ? 1. : 0.;

    float aa = 1.6 * TEETH / (TAU * r * unit);
    for (int i = 0; i < 3; i++) {        // deepest row first, nearest row painted last
      float id = floor(z) - float(i);
      if (id < 0. || id > zHole - .15) continue;
      float f = z - id;
      float a = th * TEETH + h1(id + 3.) * TEETH + .16 * f * f * (mod(id, 2.) * 2. - 1.);
      float cell = mod(floor(a), TEETH), u = fract(a) - .5;
      float rnd = h2(vec2(cell, id * 7.3));
      float len = mix(1.3, 2.9, rnd * rnd);
      float w = .46 * pow(max(1. - f / len, 0.), .9);
      float s = abs(u);
      col *= 1. - .6 * smoothstep(w + .24, w, s) * smoothstep(len + .3, len - .5, f);
      if (f < len) {
        float m = smoothstep(w + aa, w - aa, s);
        float side = u / max(w, 1e-3);
        float lit = clamp(.5 + .5 * dot(tang * side * .9 + dir * .3, L), 0., 1.);
        vec3 tooth = mix(vec3(.27, .115, .05), vec3(.99, .83, .58), pow(lit, 1.35));
        tooth += vec3(.35, .24, .12) * smoothstep(.22, .0, abs(side + .28)) * .55;      // wet edge
        tooth *= mix(.38, 1., smoothstep(0., .5, f)) * (.9 + .2 * noise(vec2(u * 26., f * 5. + rnd * 40.)));
        tooth *= mix(.16, 1.12, max(smoothstep(.0, .62, r), .85 * smoothstep(3.2, .3, z)));
        float root = smoothstep(.02, .6, f);                    // grows out of the gum, no cut edge
        col = mix(col, tooth, m * root);
        alpha = max(alpha, m * step(.5, root));
      }
    }
    // sand pouring over the lips and past the camera
    float fall = smoothstep(.72, .98, noise(vec2(th * 150., lr * 2.6 + uTime * 3.4)));
    col += vec3(1., .66, .34) * fall * (.10 + .55 * smoothstep(1.6, 0., z)) * smoothstep(.05, .7, r);
    // spice burning at the bottom
    float ember = exp(-r * r * 26.) * (1. - uReveal) * smoothstep(.35, 1., uCover);
    col += vec3(1., .46, .13) * ember * (.62 + .16 * sin(uTime * 5.));
    // daylight from the next page, spilling up the throat
    float spill = exp(-max(zHole - z, 0.) * 1.5) * step(z, zHole) * uReveal;
    col += vec3(1., .72, .40) * spill * .55;
    col *= .93 + .1 * grain;
  }
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const scene: Scene = { fragment, coverS: 0.95, revealS: 1, labelY: 0 };
export default scene;
