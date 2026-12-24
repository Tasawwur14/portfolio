/** Slow violet fog on all sides. It moves past when the visitor turns. */
export const fogVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

export const fogFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uAspect;
uniform float uGlow;
uniform float uLookYaw;
uniform float uLookPitch;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec2 q = (p + vec2(uLookYaw, uLookPitch) * 1.5) * 1.7 + vec2(uTime * 0.018, -uTime * 0.012);
  float cloud = noise(q + noise(q * 0.8 + uTime * 0.02) * 0.45) * 0.62 + noise(q * 1.7 - uTime * 0.015) * 0.38;
  float amount = smoothstep(0.16, 0.92, cloud);
  /* The sculpture lights the fog around it once it stands. */
  float halo = exp(-dot(p, p) * 3.2) * uGlow;
  vec3 colour = mix(vec3(0.004, 0.004, 0.008), vec3(0.078, 0.069, 0.098), amount);
  colour += vec3(0.052, 0.043, 0.078) * halo * (0.55 + amount * 0.9);
  colour *= 1.0 - smoothstep(0.36, 0.98, length(p * vec2(1.0, 1.15))) * 0.95;
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;

/** Particles that gather out of a wide cloud into a sculpture. */
export const sculptureVertexShader = /* glsl */ `
uniform float uTime;
uniform float uForm;
uniform float uMotion;
uniform float uPointSize;
uniform float uPixelRatio;
attribute vec4 aSeed;
varying float vAlpha;
varying float vGlow;
varying vec3 vColour;

const float TAU = 6.2831853;

/* A slow, smooth current. Fed into itself it folds into billows. */
vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.9 + t) + sin(p.z * 3.1 - t * 0.7 + 1.3) * 0.5,
    sin(p.z * 1.7 - t * 0.8 + 2.1) + sin(p.x * 2.9 + t * 0.6) * 0.5,
    sin(p.x * 2.1 + t * 0.9 + 4.2) + sin(p.y * 3.3 - t * 0.5 + 0.7) * 0.5) / 1.5;
}

void main() {
  /* Each particle sets off at its own moment and slows down as it arrives. */
  float start = aSeed.x * 0.38;
  float t = clamp((uForm - start) / 0.62, 0.0, 1.0);
  t = 1.0 - pow(1.0 - t, 3.0);
  float loose = 1.0 - t;

  vec3 current = vec3(
    sin(position.y * 1.7 + uTime * 0.5 + aSeed.y * TAU),
    cos(position.z * 1.5 + position.x * 1.2 - uTime * 0.4 + aSeed.z * TAU),
    sin(position.x * 1.9 - uTime * 0.45 + aSeed.w * TAU));
  vec3 outward = normalize(aSeed.yzw - 0.5 + 0.0001);
  float reach = 0.5 + 5.0 * aSeed.x * aSeed.x;
  vec3 place = position * (1.0 + loose * 0.45) + outward * reach * loose;
  float turn = loose * loose * (0.5 + aSeed.y * 0.9);
  place.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * place.xz;
  place += current * loose * 0.4;

  /* Most particles keep to the surface. The rest billow off it like smoke, more in some places than others. */
  vec3 slow = flow(position, uTime * 0.28);
  vec3 folds = flow(position * 2.1 + slow * 1.3, uTime * 0.22);
  float puff = smoothstep(-0.35, 0.75, folds.x * 0.55 + slow.y * 0.6);
  float far = aSeed.w * aSeed.w * aSeed.w;
  place += folds * 0.035;
  place += (normal * 0.4 + folds * 0.36 + slow * 0.16) * far * (0.12 + puff);

  vec3 facing = normalize(normalMatrix * normal);
  float key = max(0.0, dot(facing, normalize(vec3(-0.5, 0.75, 0.8))));
  float rim = pow(1.0 - abs(facing.z), 2.0);
  /* Surfaces seen from the side hold more particles per pixel, so each one is dimmer there. */
  float shaped = (0.32 + key * 1.1 + rim * 0.3) * mix(1.0, 0.45, step(facing.z, 0.0)) * (0.4 + 0.6 * abs(facing.z));
  float light = mix(0.42, shaped, t * t);
  vec3 tint = mix(vec3(0.52, 0.4, 0.96), vec3(0.78, 0.7, 1.0), aSeed.z);
  vColour = mix(tint, vec3(1.0, 0.97, 1.0), smoothstep(0.3, 0.95, light) * (1.0 - far * 0.6));
  float bright = step(0.985, aSeed.y);
  vGlow = bright * light;
  vAlpha = min(1.0, light * mix(0.55, 1.15, aSeed.z)) * mix(1.0, 0.6, loose) * mix(1.0, 0.6, far) * smoothstep(0.0, 0.22, uForm);

  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  float near = smoothstep(0.3, 1.4, -view.z);
  vAlpha *= near;
  gl_PointSize = clamp(uPointSize * uPixelRatio * mix(0.6, 1.4, aSeed.y) * (1.0 + vGlow * 2.0) * (8.0 / max(0.4, -view.z)), 0.7, 14.0);
}
`;

export const sculptureFragmentShader = /* glsl */ `
varying float vAlpha;
varying float vGlow;
varying vec3 vColour;
void main() {
  float radius = length(gl_PointCoord - 0.5);
  if (radius > 0.5) discard;
  float spread = radius * (1.0 + vGlow);
  float alpha = ((1.0 - smoothstep(0.2, 0.42, spread)) + exp(-spread * spread * 6.0) * vGlow * 0.5) * vAlpha;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vColour, alpha);
}
`;

/** Loose dust through the whole room. */
export const dustVertexShader = /* glsl */ `
uniform float uTime;
uniform float uStir;
uniform float uPixelRatio;
attribute vec4 aSeed;
varying float vAlpha;
void main() {
  vec3 place = position;
  vec3 drift = vec3(sin(uTime * 0.12 + aSeed.x * 40.0), cos(uTime * 0.1 + aSeed.y * 40.0), sin(uTime * 0.08 + aSeed.z * 40.0));
  place += drift * (0.25 + uStir * 0.35);
  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  float near = smoothstep(0.6, 2.5, -view.z);
  vAlpha = near * (0.16 + aSeed.w * aSeed.w * 0.4) * (1.0 + uStir * 0.8) * (0.75 + 0.25 * sin(uTime * 0.7 + aSeed.x * 60.0));
  gl_PointSize = clamp(uPixelRatio * (1.0 + aSeed.w * aSeed.y * 2.4) * (8.0 / max(0.5, -view.z)), 0.8, 7.0);
}
`;

export const dustFragmentShader = /* glsl */ `
varying float vAlpha;
void main() {
  float radius = length(gl_PointCoord - 0.5);
  float alpha = (1.0 - smoothstep(0.2, 0.48, radius)) * vAlpha;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(0.8, 0.77, 0.9, alpha);
}
`;
