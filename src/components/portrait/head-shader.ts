/** aSeed: phase, level (0 chin, 1 crown), flies (0 or 1), chance. aLook: size, spark. */
export const headVertexShader = /* glsl */ `
uniform float uTime;
uniform float uReveal;
uniform float uPointSize;
uniform float uPixelRatio;
attribute vec4 aSeed;
attribute vec2 aLook;
varying float vAlpha;
varying float vLight;
varying float vSpark;

const float TAU = 6.2831853;

float random(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec2 heading(float angle) { return vec2(cos(angle), sin(angle)); }

/* How far a thread has been carried after a share of its life. Slow at the skin, then faster. */
vec3 carry(vec3 start, float level, float age) {
  float reach = age * mix(1.9, 2.6, level) + age * age * mix(3.4, 4.6, level);
  /* The breath leaves forwards and up. Everything higher is swept back over the skull. */
  float breath = smoothstep(0.35, 1.1, start.x) * (1.0 - smoothstep(0.25, 1.05, start.y));
  float gust = 0.42 * sin(uTime * 0.13 + 1.1) + 0.16 * sin(uTime * 0.071 + level * 1.7);
  float angle = mix(2.52, 0.95, breath) + gust;
  vec2 forward = heading(angle);
  vec2 aside = vec2(-forward.y, forward.x);

  /* Neighbouring levels bend almost alike, so threads run side by side without tangling. */
  float phase = level * TAU + uTime * 0.12;
  float bend = (sin(reach * 1.1 + phase) - sin(phase)) * 0.82 * age;
  float lift = sin(age * 4.2 + level * TAU) * age * age * 0.6;
  /* Late in its life a thread frays. */
  float stray = (sin(aSeed.x * 911.0 + level * 40.0) + 0.6 * sin(aSeed.x * 517.0)) * age * age * 0.2;
  return vec3(forward * reach + aside * (bend + stray) + vec2(0.0, lift), sin(reach * 0.85 + phase) * age * 0.5);
}

void main() {
  float flies = aSeed.z;
  vec3 skin = normalize(normal);
  vec3 place = position;

  float age = fract(aSeed.x + uTime * 0.034 * mix(0.85, 1.35, aSeed.y));
  place += (carry(position, aSeed.y, age) + skin * age * 0.2) * flies;

  /* Points on the skin wander a little in its plane and never leave it. */
  vec3 tangent = normalize(cross(skin, abs(skin.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 bitangent = cross(skin, tangent);
  float clock = uTime * 0.55;
  vec3 wander = tangent * sin(clock + aSeed.x * TAU + position.y * 2.1)
    + bitangent * cos(clock * 0.8 + aSeed.w * TAU + position.x * 2.3);
  place += wander * 0.011 * (1.0 - flies);

  /* The portrait gathers out of a loose cloud when it first appears. */
  float loose = pow(1.0 - uReveal, 2.0);
  place += (skin + wander * 0.8) * loose * (0.4 + aSeed.w * 1.6);

  /* Soft light from the front. The outline is bright because the particles stand closer there. */
  vec3 viewNormal = normalize(normalMatrix * skin);
  float key = max(0.0, dot(viewNormal, normalize(vec3(0.62, 0.48, 0.92))));
  float rim = pow(1.0 - abs(viewNormal.z), 2.4);
  float facing = mix(0.03, 1.0, smoothstep(-0.1, 0.22, viewNormal.z));
  float skinLight = (0.3 + key * 0.62 + rim * 0.16) * facing;
  float leaving = smoothstep(0.03, 0.2, age) * flies;
  vLight = mix(skinLight, mix(0.8, 1.2, random(aSeed.y * 9.1)), leaving);

  float life = smoothstep(0.015, 0.12, age) * (1.0 - smoothstep(0.66, 1.0, age));
  float grain = random(aSeed.x * 3.7 + aSeed.w);
  vAlpha = mix(0.72, life * 0.9 * mix(0.28, 1.0, grain), flies) * uReveal;
  vSpark = aLook.y * smoothstep(0.2, 0.8, vLight);

  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uPointSize * uPixelRatio * aLook.x * (1.0 + vSpark * 0.9) * mix(1.0, 0.82, age * flies) * (5.5 / -view.z), 0.7, 18.0);
}
`;

export const headFragmentShader = /* glsl */ `
varying float vAlpha;
varying float vLight;
varying float vSpark;

void main() {
  float radius = length(gl_PointCoord - 0.5) * (1.0 + vSpark * 0.9);
  float core = 1.0 - smoothstep(0.1, 0.38, radius);
  float halo = exp(-radius * radius * 9.0) * vSpark * 0.3 * (1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5)));
  float alpha = (core + halo) * vAlpha * vLight;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(vec3(0.9 + vLight * 0.25 + core * vSpark * 0.4), min(1.0, alpha));
}
`;
