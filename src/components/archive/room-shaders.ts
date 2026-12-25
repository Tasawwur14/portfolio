/** A dome of slow violet dust around the visitor. It stands still in the room when they turn. */
export const domeVertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
}
`;

export const domeFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uFocus;
uniform vec3 uFocusDirection;
uniform vec3 uLook;
varying vec3 vDirection;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.103, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

/* Smooth noise from -1 to 1. */
float noise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 e = vec2(0.0, 1.0);
  float near = mix(mix(hash(cell), hash(cell + e.yxx), f.x), mix(hash(cell + e.xyx), hash(cell + e.yyx), f.x), f.y);
  float far = mix(mix(hash(cell + e.xxy), hash(cell + e.yxy), f.x), mix(hash(cell + e.xyy), hash(cell + e.yyy), f.x), f.y);
  return mix(near, far, f.z) * 2.0 - 1.0;
}

void main() {
  vec3 direction = normalize(vDirection);
  float cloud = noise(direction * 2.6 + uTime * 0.03) * 0.8 + noise(direction * 5.2 - uTime * 0.045) * 0.4;
  float dust = pow(clamp(0.5 + 0.5 * cloud, 0.0, 1.0), 1.8);

  vec3 base = mix(vec3(0.012, 0.014, 0.02), vec3(0.045, 0.043, 0.052), (0.5 + 0.5 * direction.y) * 0.35);
  /* The sculpture in view lights the dust around it. */
  float lit = pow(max(0.0, dot(direction, uFocusDirection)), 8.0) * uFocus * 0.35;
  float ahead = max(0.0, dot(direction, uLook));
  vec3 colour = (base + vec3(0.66, 0.55, 0.88) * lit) * dust * mix(0.85, 1.06, pow(ahead, 1.4));
  colour = mix(colour, base * 0.6, 0.55 * (1.0 - ahead) * 0.35);
  gl_FragColor = vec4(colour, 1.0);
}
`;

/**
 * Particles that gather out of a wide cloud into a sculpture. The cloud never fades away completely, so
 * the clouds of the sculptures around the visitor fill the room with dust.
 * aSeed: four random numbers.
 */
export const sculptureVertexShader = /* glsl */ `
uniform float uTime;
uniform float uForm;
uniform float uLeave;
uniform float uWind;
uniform float uTour;
uniform float uMotion;
uniform float uPixelRatio;
attribute vec4 aSeed;
varying float vAlpha;
varying float vSettled;
varying float vGlow;
varying float vTour;
varying vec3 vColour;

const float TAU = 6.2831853;

/* A slow, smooth current. */
vec3 flow(vec3 p) {
  return vec3(
    sin(p.y * 1.9 + 0.4) + sin(p.z * 3.1 + 1.3) * 0.5,
    sin(p.z * 1.7 + 2.1) + sin(p.x * 2.9 + 0.2) * 0.5,
    sin(p.x * 2.1 + 4.2) + sin(p.y * 3.3 + 0.7) * 0.5) / 1.5;
}

vec3 randomDirection(vec2 seed) {
  float height = seed.x * 2.0 - 1.0;
  float angle = seed.y * TAU;
  return vec3(sqrt(1.0 - height * height) * vec2(cos(angle), sin(angle)), height);
}

void main() {
  float seed = aSeed.x;
  /* Each particle sets off at its own moment and slows down as it arrives. */
  float delay = aSeed.y * 0.6;
  float t = clamp((uForm - delay) / (1.0 - delay), 0.0, 1.0);
  float settled = 1.0 - pow(1.0 - t, 3.0);
  vSettled = settled;
  vTour = uTour;

  vec3 facing = normalize(normalMatrix * normal);
  float edge = smoothstep(0.35, 1.0, 1.0 - abs(facing.z));
  float runaway = smoothstep(0.94, 1.0, seed) * edge * 1.6;
  vec3 away = normalize(position + 0.001);

  vec3 scattered = position + normalize(away * 0.6 + randomDirection(aSeed.zw) * 0.4) * 4.2 * (0.55 + 0.6 * fract(seed * 7.31));
  float phase = seed * TAU * 2.0;
  scattered += vec3(sin(uTime * 0.32 + phase) * 0.6, sin(uTime * 0.24 + phase * 0.7) * 0.5, cos(uTime * 0.28 + phase * 0.7) * 0.6)
    * 0.3 * (1.0 + edge) * uMotion;

  /* The finished sculpture breathes. Wind picks a little dust off its outline. */
  vec3 breath = flow(position * 0.75 + uTime * 0.22 + seed * 3.0) * 0.022 * (1.0 + edge * 0.8);
  vec3 wind = normalize(vec3(cos(uTime * 0.11), 0.15 + 0.1 * sin(uTime * 0.07), sin(uTime * 0.11)));
  float puff = 0.55 + 0.45 * sin(uTime * 0.4 + seed * TAU);
  vec3 blown = (wind * puff + flow(position * 0.35 + uTime * 0.15 + seed * 2.0) * 0.35)
    * (pow(edge, 1.2) * smoothstep(0.55, 1.0, aSeed.w) + runaway * 1.5) * uWind * 0.2;
  vec3 creep = away * runaway * 0.06;
  vec3 shimmer = away * sin(uTime * 1.6 + seed * 20.0) * 0.008 * uTour;
  vec3 formed = position + (breath + blown + creep + shimmer) * uMotion;

  vec3 place = mix(scattered, formed, settled);
  /* A sculpture that is left behind bursts outwards. */
  place += (away + flow(position * 0.9 + seed * 5.0) * 0.4) * uLeave * (0.6 + seed * 2.4) * (0.4 + 0.6 * settled) * 1.4;
  place += vec3(sin(uTime * 0.55), cos(uTime * 0.68 + 1.5) * 0.9, sin(uTime * 0.47 + 0.7) * 0.6) * 0.06 * uMotion;

  vec4 view = modelViewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * view;
  float depth = -view.z;

  float key = max(0.0, dot(facing, normalize(vec3(-0.5, 0.75, 0.8))));
  float light = 0.2 + key * 0.95 + pow(1.0 - abs(facing.z), 2.0) * 0.35;
  float sparkles = smoothstep(0.9, 1.0, seed);
  vGlow = sparkles * 0.9 + smoothstep(0.7, 1.0, seed) * 0.15 + smoothstep(0.55, 1.0, seed) * uTour * 0.85;
  vColour = mix(vec3(0.72), vec3(light), settled) * vec3(1.0, 0.96, 0.88);

  /* The back of a sculpture must not show through its front. */
  float front = mix(0.08, 1.0, smoothstep(-0.15, 0.25, facing.z));
  float vary = mix(0.3, 0.6, uTour);
  float chance = fract(sin(seed * 91.234) * 43758.5453);
  float opacity = 0.05 + 0.95 * min(1.0, uForm + 0.05);
  float haze = 1.0 - smoothstep(1.5, 12.0, depth);
  vAlpha = mix(1.0, front, settled) * opacity * haze * clamp(1.0 - vary * 0.5 + chance * vary - 0.15, 0.35, 1.15);
  /* Dust right in front of the eyes would cover the view. */
  vAlpha *= smoothstep(0.25, 0.9, depth);

  float twinkle = 1.0 + sparkles * (0.4 + 0.6 * sin(uTime * 2.6 + seed * 40.0)) * settled * 0.5;
  float size = 1.55 * (0.92 + 0.18 * aSeed.z) * (1.1 - 0.1 * settled) * (1.0 + edge * 0.2) * twinkle * (1.0 + uTour * 0.1 * settled)
    * uPixelRatio * mix(2.4, 5.5 / max(depth, 1.0), 0.55);
  gl_PointSize = clamp(size, uPixelRatio, 22.0 * uPixelRatio);
}
`;

export const sculptureFragmentShader = /* glsl */ `
varying float vAlpha;
varying float vSettled;
varying float vGlow;
varying float vTour;
varying vec3 vColour;

void main() {
  float radius = length(gl_PointCoord - 0.5);
  /* A crisp grain, a small light on some of them, and an aura that only shows during the tour. */
  float grain = 1.0 - smoothstep(0.24, 0.3, radius);
  float spark = (1.0 - smoothstep(0.0, 0.1, radius)) * vGlow * (0.35 + 0.65 * vSettled);
  float aura = (1.0 - smoothstep(0.0, 0.5, radius)) * vGlow * vTour * 0.9;
  float core = (1.0 - smoothstep(0.0, 0.28, radius)) * (0.22 + 0.35 * vSettled + vGlow * 0.35);
  float alpha = (grain + spark * 0.4 + aura * 0.35) * vAlpha;
  if (alpha < 0.01) discard;
  vec3 violet = vec3(0.2, 0.0, 1.0) * (0.8 + vTour * 0.7);
  gl_FragColor = vec4(vColour * (0.9 + core + violet + aura * (0.65 + vTour * 0.6)), min(1.0, alpha));
}
`;
