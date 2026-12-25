'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import {
  Color,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { Ripples } from './ripples';

/** Bright parts are collected at half the size and spread at a quarter. The glow is soft anyway. */
const BRIGHT_SCALE = 0.5;
const GLOW_SCALE = 0.25;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/* Keeps only what is bright enough to glow. */
const brightShader = /* glsl */ `
uniform sampler2D uSource;
uniform float uFloor;
varying vec2 vUv;
void main() {
  vec3 colour = texture2D(uSource, vUv).rgb;
  float light = dot(colour, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(colour * smoothstep(uFloor, uFloor + 0.3, light), 1.0);
}
`;

/* Adds up ever smaller copies of the bright parts. The small copies make a wide haze, the large ones a
   tight glow. Each copy is read with a smooth curve, so its pixels never show. */
const spreadShader = /* glsl */ `
uniform sampler2D uSource;
varying vec2 vUv;

vec3 smoothCopy(float level) {
  vec2 size = vec2(textureSize(uSource, int(level)));
  vec2 at = vUv * size - 0.5;
  vec2 f = fract(at);
  at -= f;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 low = w0 + w1;
  vec2 high = 1.0 - low;
  vec2 a = (at - 0.5 + w1 / low) / size;
  vec2 b = (at + 1.5 + w3 / high) / size;
  return textureLod(uSource, a, level).rgb * low.x * low.y
    + textureLod(uSource, vec2(b.x, a.y), level).rgb * high.x * low.y
    + textureLod(uSource, vec2(a.x, b.y), level).rgb * low.x * high.y
    + textureLod(uSource, b, level).rgb * high.x * high.y;
}

void main() {
  vec3 light = vec3(0.0);
  float left = 1.0;
  for (int level = 0; level < 7; level += 1) {
    light += smoothCopy(float(level)) * left * 0.15;
    left *= 0.85;
  }
  gl_FragColor = vec4(light + smoothCopy(7.0) * left, 1.0);
}
`;

/* Looks at the finished picture through the liquid. Its slopes refract the light, and split it into
   colours where they are steep, like a film of oil. */
const fragmentShader = /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uLiquid;
uniform sampler2D uLight;
uniform vec3 uGlow;
uniform float uDark;
uniform float uAspect;
uniform float uSlap;
uniform vec4 uSlapSide;
varying vec2 vUv;

const float STRENGTH = 0.065;

/* A blow against one side of the screen. The picture gives way, then two waves run across it. */
vec2 slap(vec2 uv) {
  if (uSlap < 0.0) return vec2(0.0);
  /* uSlapSide: direction towards the side (x, y), where along it the blow landed (z). */
  bool upright = abs(uSlapSide.x) > 0.5;
  float side = upright ? uSlapSide.x : uSlapSide.y;
  float across = upright ? uv.x : uv.y;
  float along = upright ? uv.y : uv.x;
  float reach = exp(-abs(along - uSlapSide.z) * 2.0);
  vec2 bend = vec2(0.0);
  if (uSlap < 0.07) {
    float t = uSlap / 0.07;
    bend.x -= side * 4.0 * t * (1.0 - t) * 0.075 * reach;
  }
  for (int i = 0; i < 2; i += 1) {
    float t = uSlap - 0.07 - float(i) * 0.11;
    if (t <= 0.0) continue;
    float gap = across - (side > 0.0 ? 1.0 - t * 3.2 : t * 3.2);
    float behind = smoothstep(0.0, 0.12, gap * side);
    float wave = exp(-t * 3.8 - float(i) * 0.55 - abs(gap) * 2.0) * 0.055 * behind * reach;
    bend += vec2(-side, sin(gap * 25.0 - t * 8.0) * 0.35) * wave;
  }
  return upright ? bend : bend.yx;
}

void main() {
  vec3 liquid = texture2D(uLiquid, vUv).rgb;
  vec2 e = vec2(1.0 / 192.0, 0.0);
  vec2 slope = vec2(
    texture2D(uLiquid, vUv + e.xy).b - texture2D(uLiquid, vUv - e.xy).b,
    texture2D(uLiquid, vUv + e.yx).b - texture2D(uLiquid, vUv - e.yx).b);
  vec2 flow = liquid.rg * smoothstep(0.005, 0.05, liquid.b);
  vec2 blow = slap(vUv);
  vec2 centred = vUv - 0.5;
  vec2 bent = clamp(vUv + (flow * 0.65 + slope * 3.0) * STRENGTH / vec2(uAspect, 1.0) + blow, 0.001, 0.999);
  vec2 split = slope * STRENGTH * 0.12 + centred / max(0.0001, length(centred)) * length(blow) * 0.5;
  vec3 colour = vec3(texture2D(uScene, bent + split).r, texture2D(uScene, bent).g, texture2D(uScene, bent - split).b);

  float glint = pow(max(0.0, dot(normalize(vec3(slope * 18.0, 1.0)), normalize(vec3(-0.6, 0.8, 0.5)))), 12.0) * liquid.b;
  colour += (0.65 + 0.35 * cos(liquid.b * 9.0 + vec3(0.0, 2.0, 4.0))) * glint * 0.13;
  /* The corners fall into shadow. */
  if (uDark > 0.0) colour *= smoothstep(0.8, 0.28, length(centred) * (uDark + 0.35));
  vec3 light = texture2D(uLight, bent).rgb * uGlow;
  colour += light - min(colour * light, 1.0);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;

function createPass(fragment: string) {
  return new ShaderMaterial({
    uniforms: { uSource: { value: null as Texture | null }, uFloor: { value: 0 } },
    vertexShader,
    fragmentShader: fragment,
    depthTest: false,
    depthWrite: false,
  });
}

function createLiquid() {
  const options = { type: HalfFloatType, depthBuffer: false } as const;
  const target = new WebGLRenderTarget(1, 1, options);
  const bright = new WebGLRenderTarget(1, 1, { ...options, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const light = new WebGLRenderTarget(1, 1, options);
  const ripples = new Ripples();
  const material = new ShaderMaterial({
    uniforms: {
      uScene: { value: target.texture },
      uLiquid: { value: ripples.texture },
      uLight: { value: light.texture },
      uGlow: { value: new Color() },
      uDark: { value: 0 },
      uAspect: { value: 1 },
      uSlap: { value: -1 },
      uSlapSide: { value: [1, 0, 0.5, 0] },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
  const screen = new Scene();
  const quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  screen.add(quad);
  return {
    target,
    bright,
    light,
    ripples,
    collect: createPass(brightShader),
    spread: createPass(spreadShader),
    material,
    quad,
    screen,
    camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1),
  };
}

type Liquid = ReturnType<typeof createLiquid>;

/** Spreads the bright parts of the scene into a separate picture of light. */
function drawGlow(gl: WebGLRenderer, { target, bright, light, collect, spread, quad, screen, camera }: Liquid, threshold: number) {
  collect.uniforms.uFloor!.value = threshold;
  for (const [material, source, goal] of [
    [collect, target, bright],
    [spread, bright, light],
  ] as const) {
    material.uniforms.uSource!.value = source.texture;
    quad.material = material;
    gl.setRenderTarget(goal);
    gl.render(screen, camera);
  }
}

/** A blow against the side of the screen. `at` is when it landed, in performance.now() time. */
export interface Slap {
  at: number;
  /** Points towards the side: one of (1, 0), (-1, 0), (0, 1) and (0, -1), with y up. */
  side: readonly [number, number];
  /** Where along that side, from 0 to 1, starting at the bottom left. */
  along: number;
}

const SLAP_SECONDS = 0.7;

interface Look {
  glow: number;
  tint: string;
  dark: number;
  slap: Slap | null;
}

/** Puts the scene and its glow on the page. */
function drawScreen(gl: WebGLRenderer, { material, ripples, quad, screen, camera }: Liquid, { glow, tint, dark, slap }: Look, aspect: number) {
  const values = material.uniforms;
  const since = slap ? (performance.now() - slap.at) / 1000 : Infinity;
  values.uLiquid!.value = ripples.texture;
  (values.uGlow!.value as Color).set(tint).multiplyScalar(glow);
  values.uDark!.value = dark;
  values.uAspect!.value = aspect;
  values.uSlap!.value = since < SLAP_SECONDS ? since : -1;
  if (slap) values.uSlapSide!.value = [...slap.side, slap.along, 0];
  quad.material = material;
  gl.setRenderTarget(null);
  gl.render(screen, camera);
}

interface LiquidPassProps {
  /** Lets the mouse disturb the picture. */
  enabled: boolean;
  /** Strength of the soft light around dense particles. */
  glow: number;
  /** Only what is brighter than this glows. */
  threshold?: number;
  /** Colour of the glow. */
  tint?: string;
  /** How dark the corners are. 0 leaves them alone. */
  dark?: number;
  /** Holds the latest blow against a side of the screen. */
  slap?: { readonly current: Slap | null };
}

/** Draws the scene with a soft glow, through a sheet of liquid that the mouse disturbs. */
export function LiquidPass({ enabled, glow, threshold = 0.5, tint = '#ffffff', dark = 0, slap }: LiquidPassProps) {
  const [liquid] = useState(createLiquid);
  const size = useThree((state) => state.size);
  const pixelRatio = useThree((state) => state.viewport.dpr);

  useEffect(() => {
    const width = Math.round(size.width * pixelRatio);
    const height = Math.round(size.height * pixelRatio);
    liquid.target.setSize(width, height);
    for (const [small, scale] of [[liquid.bright, BRIGHT_SCALE], [liquid.light, GLOW_SCALE]] as const) {
      // Eight ever smaller copies need at least 128 pixels to start from.
      small.setSize(Math.max(128, Math.round(width * scale)), Math.max(128, Math.round(height * scale)));
    }
  }, [liquid, size, pixelRatio]);

  useEffect(() => (enabled ? liquid.ripples.listen() : undefined), [liquid, enabled]);

  useEffect(
    () => () => {
      for (const each of [liquid.target, liquid.bright, liquid.light, liquid.ripples]) each.dispose();
      for (const each of [liquid.collect, liquid.spread, liquid.material, liquid.quad.geometry]) each.dispose();
    },
    [liquid],
  );

  useFrame(({ gl, scene, camera }, delta) => {
    const aspect = size.width / size.height;
    if (enabled) liquid.ripples.update(gl, aspect, Math.min(delta, 0.05));
    gl.setRenderTarget(liquid.target);
    gl.clear();
    gl.render(scene, camera);
    drawGlow(gl, liquid, threshold);
    drawScreen(gl, liquid, { glow, tint, dark, slap: slap?.current ?? null }, aspect);
  }, 1);

  return null;
}
