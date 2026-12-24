/**
 * aSeed: four random numbers per particle. The plane is 3 wide and 4 tall, uv runs from the top left.
 * uSurface and uFeatures come from FaceMaps.
 */
export const liveVertexShader = /* glsl */ `
uniform sampler2D uSurface;
uniform sampler2D uFeatures;
uniform float uTime;
uniform float uMotion;
uniform float uPresence;
uniform float uPointSize;
uniform float uPixelRatio;
attribute vec4 aSeed;
varying float vAlpha;
varying float vLight;
varying float vStretch;

const float TAU = 6.2831853;
const float RELIEF = 1.7;

void main() {
  vec3 shape = texture2D(uSurface, uv).rgb;
  float depth = shape.b;
  vec2 marks = texture2D(uFeatures, uv).rg;
  float feature = marks.r;
  float cover = marks.g;

  /* One light from the right, like the resting portrait. */
  vec3 surface = normalize(vec3(shape.rg, 0.62 / RELIEF));
  float key = max(0.0, dot(surface, normalize(vec3(0.92, 0.28, 0.42))));
  float bright = smoothstep(0.42, 0.95, key);
  /* A faint second light keeps the shape of the dark side readable. */
  float fill = max(0.0, dot(surface, normalize(vec3(-0.45, 0.35, 0.82))));
  float lit = (0.03 + pow(fill, 3.0) * 0.2 + bright * 1.25) * feature;

  vec3 place = position;
  place.z = (depth - 0.5) * RELIEF;

  /* The outline crumbles. On the lit side, specks blow off to the right. */
  float ragged = 1.0 - smoothstep(0.2, 0.9, cover);
  vec3 current = vec3(
    sin(place.y * 2.3 + uTime * 0.6 + aSeed.z * TAU),
    cos(place.x * 2.7 - uTime * 0.5 + aSeed.w * TAU),
    sin(place.x * 2.0 + place.y * 1.7 + uTime * 0.4 + aSeed.x * TAU));
  float phase = fract(uTime * 0.11 + aSeed.x);
  float away = phase * phase;
  float windward = smoothstep(0.1, 0.75, position.x);
  float leaves = step(0.93 - ragged * 0.25, aSeed.y) * windward;
  vec3 grain = aSeed.yzw - 0.5;
  place += grain * vec3(0.035, 0.035, 0.08) * (1.0 + ragged * 3.5);
  place += current * (0.007 + ragged * 0.03) * uMotion;
  place += vec3(0.35 + aSeed.w * 0.75, (aSeed.z - 0.42) * 0.55, 0.0) * leaves * away * uMotion;
  place.xy += current.xy * 0.06 * leaves * away * uMotion;

  /* Without a face the particles hang in a slow cloud. */
  float scatter = 1.0 - uPresence;
  float turn = aSeed.x * TAU + uTime * 0.05 * uMotion * (0.4 + aSeed.y);
  vec3 cloud = vec3(cos(turn) * (0.7 + aSeed.y * 2.6), (aSeed.z - 0.5) * 4.6, sin(turn) * 1.6);
  cloud += current * 0.18 * uMotion;
  place = mix(place, cloud, scatter * scatter * (3.0 - 2.0 * scatter));

  float kept = smoothstep(aSeed.z * 0.75, aSeed.z * 0.75 + 0.25, cover);
  float fading = 1.0 - leaves * smoothstep(0.45, 1.0, phase);
  float portrait = kept * fading * mix(0.55, 1.0, aSeed.w);
  vAlpha = mix(0.1 * step(0.55, aSeed.w), portrait, uPresence);
  vLight = mix(0.8, lit, uPresence);
  vStretch = leaves * smoothstep(0.05, 0.4, phase) * step(0.5, aSeed.w) * uPresence * uMotion;

  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  float size = mix(0.7, 1.3, aSeed.z) * mix(0.72, 1.2, clamp(lit, 0.0, 1.0)) * (1.0 + vStretch * 1.1);
  gl_PointSize = clamp(uPointSize * uPixelRatio * mix(0.6, size, uPresence) * (5.5 / -view.z), 0.8, 22.0);
}
`;

export const liveFragmentShader = /* glsl */ `
varying float vAlpha;
varying float vLight;
varying float vStretch;

void main() {
  /* Specks in flight are flat and wide. */
  vec2 at = (gl_PointCoord - 0.5) * vec2(1.0, 1.0 + vStretch * 1.8);
  float shape = 1.0 - smoothstep(0.16, 0.5, length(at));
  float alpha = shape * vAlpha * min(vLight, 1.0);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vec3(0.9 + 0.1 * min(vLight, 1.0)), alpha);
}
`;
