'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import {
  Color,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { Ripples } from './ripples';

/** The glow is drawn at a quarter of the size, which also makes it soft. */
const GLOW_SCALE = 0.25;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/* Spreads the light of dense areas along one direction. Run once across and once down. */
const blurShader = /* glsl */ `
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uFloor;
varying vec2 vUv;
void main() {
  float light = 0.0;
  float total = 0.0;
  for (int i = -14; i <= 14; i += 1) {
    float weight = exp(-abs(float(i)) / 3.6) * (1.0 - float(i * i) / 225.0);
    light += max(0.0, texture2D(uSource, vUv + uStep * float(i)).r - uFloor) * weight;
    total += weight;
  }
  gl_FragColor = vec4(vec3(light / total), 1.0);
}
`;

/* Looks at the finished picture through the liquid. Its slopes refract the light a little, and split
   it into colours where they are steep, like a film of oil. */
const fragmentShader = /* glsl */ `
uniform sampler2D uScene;
uniform sampler2D uLiquid;
uniform sampler2D uLight;
uniform vec3 uGlow;
uniform float uAspect;
varying vec2 vUv;
void main() {
  vec3 liquid = texture2D(uLiquid, vUv).rgb;
  vec2 e = vec2(1.0 / 192.0, 0.0);
  vec2 slope = vec2(
    texture2D(uLiquid, vUv + e.xy).b - texture2D(uLiquid, vUv - e.xy).b,
    texture2D(uLiquid, vUv + e.yx).b - texture2D(uLiquid, vUv - e.yx).b);
  vec2 push = (slope * 0.17 - liquid.rg * 0.03) / vec2(uAspect, 1.0);
  /* However much the pointer moves, the picture only bends this far. */
  push *= 0.016 / max(0.016, length(push));
  vec2 split = slope * 0.008;
  vec2 bent = vUv + push;
  vec3 colour = vec3(texture2D(uScene, bent + split).r, texture2D(uScene, bent).g, texture2D(uScene, bent - split).b);
  colour += texture2D(uLight, bent).r * uGlow;
  float glint = pow(max(0.0, dot(normalize(vec3(slope * 14.0, 1.0)), normalize(vec3(-0.6, 0.8, 0.5)))), 12.0) * liquid.b;
  colour += (0.6 + 0.4 * cos(liquid.b * 9.0 + vec3(0.0, 2.0, 4.0))) * glint * 0.07;
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`;

function createLiquid() {
  const createTarget = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  const target = createTarget();
  const across = createTarget();
  const light = createTarget();
  const ripples = new Ripples();
  const blur = new ShaderMaterial({
    uniforms: { uSource: { value: null as Texture | null }, uStep: { value: new Vector2() }, uFloor: { value: 0 } },
    vertexShader,
    fragmentShader: blurShader,
    depthTest: false,
    depthWrite: false,
  });
  const material = new ShaderMaterial({
    uniforms: {
      uScene: { value: target.texture },
      uLiquid: { value: ripples.texture },
      uLight: { value: light.texture },
      uGlow: { value: new Color() },
      uAspect: { value: 1 },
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
  return { target, across, light, ripples, blur, material, quad, screen, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}

type Liquid = ReturnType<typeof createLiquid>;

/** Blurs the bright parts of the scene into a separate picture of light. */
function drawGlow(gl: WebGLRenderer, { target, across, light, blur, quad, screen, camera }: Liquid, threshold: number) {
  const values = blur.uniforms;
  quad.material = blur;
  for (const [source, goal, x, y, floor] of [
    [target, across, 1 / light.width, 0, threshold],
    [across, light, 0, 1 / light.height, 0],
  ] as const) {
    values.uSource!.value = source.texture;
    (values.uStep!.value as Vector2).set(x, y);
    values.uFloor!.value = floor;
    gl.setRenderTarget(goal);
    gl.render(screen, camera);
  }
}

/** Puts the scene and its glow on the page. */
function drawScreen(gl: WebGLRenderer, { material, ripples, quad, screen, camera }: Liquid, glow: number, tint: string, aspect: number) {
  const values = material.uniforms;
  values.uLiquid!.value = ripples.texture;
  (values.uGlow!.value as Color).set(tint).multiplyScalar(glow);
  values.uAspect!.value = aspect;
  quad.material = material;
  gl.setRenderTarget(null);
  gl.render(screen, camera);
}

interface LiquidPassProps {
  /** Lets the pointer disturb the picture. */
  enabled: boolean;
  /** Strength of the soft light around dense particles. */
  glow: number;
  /** Only what is brighter than this glows. */
  threshold?: number;
  /** Colour of the glow. */
  tint?: string;
}

/** Draws the scene with a soft glow, through a sheet of liquid that the pointer disturbs. */
export function LiquidPass({ enabled, glow, threshold = 0.18, tint = '#ffffff' }: LiquidPassProps) {
  const [liquid] = useState(createLiquid);
  const size = useThree((state) => state.size);
  const pixelRatio = useThree((state) => state.viewport.dpr);

  useEffect(() => {
    const width = Math.round(size.width * pixelRatio);
    const height = Math.round(size.height * pixelRatio);
    liquid.target.setSize(width, height);
    for (const small of [liquid.across, liquid.light]) {
      small.setSize(Math.max(1, Math.round(width * GLOW_SCALE)), Math.max(1, Math.round(height * GLOW_SCALE)));
    }
  }, [liquid, size, pixelRatio]);

  useEffect(
    () => () => {
      for (const each of [liquid.target, liquid.across, liquid.light, liquid.ripples]) each.dispose();
      for (const each of [liquid.blur, liquid.material, liquid.quad.geometry]) each.dispose();
    },
    [liquid],
  );

  useFrame(({ gl, scene, camera, pointer }, delta) => {
    const aspect = size.width / size.height;
    if (enabled) liquid.ripples.update(gl, pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5, aspect, Math.min(delta, 0.05));
    gl.setRenderTarget(liquid.target);
    gl.clear();
    gl.render(scene, camera);
    drawGlow(gl, liquid, threshold);
    drawScreen(gl, liquid, glow, tint, aspect);
  }, 1);

  return null;
}
