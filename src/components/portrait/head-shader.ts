/** aSeed: phase, level (0 chin, 1 crown), flies (0 or 1). aLook: size, spark. */
export const headVertexShader = /* glsl */ `
uniform float uTime;
uniform float uMotion;
uniform float uReveal;
uniform float uPointSize;
uniform float uPixelRatio;
attribute vec3 aOrigin;
attribute vec3 aOriginNormal;
attribute vec3 aSeed;
attribute vec2 aLook;
varying float vAlpha;
varying float vLight;
varying float vGlow;

const float TAU = 6.2831853;

vec2 turned(vec2 v, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}

/* Where the wind has taken a particle after a share of its life. Slow at the skin, then faster. */
vec3 carry(vec3 start, float level, float age) {
  float reach = (age * 0.3 + age * age * 0.7) * mix(5.2, 9.0, level);
  float band = level * TAU;

  /* The breath leaves forwards and up. Everything higher is swept back over the skull. */
  float breath = smoothstep(0.3, 1.0, start.x) * (1.0 - smoothstep(0.0, 0.7, start.y));
  vec3 wind = normalize(vec3(mix(-1.25, 0.8, breath), mix(0.85, 1.1, breath), 0.08));
  /* The whole current swings slowly. Neighbouring threads swing almost alike. */
  wind.xy = turned(wind.xy, (sin(uTime * 0.14) + 0.35 * sin(uTime * 0.07 + band * 0.25)) * 0.38);
  vec2 aside = vec2(-wind.y, wind.x);

  float phase = band + uTime * 0.13;
  float curl = (sin(reach * 1.15 + phase) - sin(phase)) * age * 0.9;
  /* Late in its life a thread frays. */
  float stray = (sin(aSeed.x * 137.7 + band * 9.0) + 0.5 * sin(aSeed.x * 73.3)) * age * age * 0.2;

  vec3 path = wind * reach;
  path.xy += aside * (curl + stray);
  path.y += sin(age * 4.0 + band) * age * age * 0.65;
  path.z += sin(reach * 0.9 + band) * age * 0.5;
  return path;
}

void main() {
  float flies = aSeed.z * uMotion;
  vec3 skin = normalize(mix(normal, aOriginNormal, flies));
  float life = fract(aSeed.x + uTime * 0.12 * mix(0.8, 1.4, aSeed.y));
  float age = life * flies;
  float phase = aSeed.x * TAU;

  vec3 place = mix(position, aOrigin, flies);
  place += carry(place, aSeed.y, age) + skin * age * 0.19;

  /* Points on the skin wander a little in its plane, which keeps the face alive and its shape intact. */
  vec3 tangent = normalize(cross(skin, abs(skin.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
  vec3 bitangent = cross(skin, tangent);
  float clock = uTime * 0.75;
  vec3 wander = tangent * sin(clock + phase + position.y * 2.0)
    + bitangent * cos(clock * 0.83 + phase * 1.7 + position.x * 2.4) * 0.65;
  place += wander * 0.034 * (1.0 - flies) * uMotion;
  place += skin * sin(uTime * 0.5 + phase) * 0.005 * uMotion;

  vec3 viewNormal = normalize(normalMatrix * skin);
  float key = max(0.0, dot(viewNormal, normalize(vec3(0.9, 0.8, 1.6))));
  float rim = pow(1.0 - abs(viewNormal.z), 2.1);
  /* The far side of the head stays dark, so it never shows through the near side. */
  float near = mix(0.04, 1.0, smoothstep(-0.12, 0.25, viewNormal.z));
  vLight = mix((0.35 + key * 0.6 + rim * 0.12) * near, mix(0.8, 1.25, aSeed.y), smoothstep(0.04, 0.22, age));

  float shown = smoothstep(0.02, 0.14, life) * (1.0 - smoothstep(0.68, 1.0, life));
  float grain = fract(sin(aSeed.x * 317.2 + aSeed.y * 324.8) * 43758.5);
  vAlpha = mix(0.44, shown * 0.6 * mix(0.3, 1.0, grain), flies) * uReveal;
  vGlow = aLook.y * 1.1 * smoothstep(0.18, 0.85, vLight) * mix(0.8, 1.0, flies);

  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uPointSize * uPixelRatio * aLook.x * (1.0 + vGlow * 0.85) * (5.5 / -view.z) * mix(1.0, 0.8, age), 0.65, 18.0);
}
`;

export const headFragmentShader = /* glsl */ `
varying float vAlpha;
varying float vLight;
varying float vGlow;

void main() {
  float radius = length(gl_PointCoord - 0.5) * (1.0 + vGlow * 0.85);
  float core = 1.0 - smoothstep(0.1, 0.37, radius);
  float halo = exp(-radius * radius * 4.5) * vGlow * 0.32;
  float alpha = (core + halo) * vAlpha * vLight;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(vec3(0.88 + vLight * 0.3 + core * vGlow * 0.35), alpha);
}
`;
