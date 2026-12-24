import {
  DataTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { DEPTH, PICTURE, type FaceFrame } from '@/lib/face/protocol';

/** Seconds a new camera picture takes to fade in. Long enough to hide the steps, too short to see. */
const PICTURE_FADE = 0.08;
const DEPTH_FADE = 0.1;
/** Nothing changes any more once this many seconds have passed without a new picture. */
const SETTLED = 0.8;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const blendShader = /* glsl */ `
uniform sampler2D uSource;
uniform sampler2D uBefore;
uniform float uShare;
varying vec2 vUv;
void main() {
  gl_FragColor = mix(texture2D(uBefore, vUv), texture2D(uSource, vUv), uShare);
}
`;

/* The average of a ring of samples. Wide rings leave only the large shapes. */
const ring = /* glsl */ `
float ring(sampler2D map, vec2 at, vec2 reach) {
  vec2 slant = reach * 0.707;
  return 0.125 * (texture2D(map, at + vec2(reach.x, 0.0)).r + texture2D(map, at - vec2(reach.x, 0.0)).r
    + texture2D(map, at + vec2(0.0, reach.y)).r + texture2D(map, at - vec2(0.0, reach.y)).r
    + texture2D(map, at + slant).r + texture2D(map, at - slant).r
    + texture2D(map, at + vec2(slant.x, -slant.y)).r + texture2D(map, at + vec2(-slant.x, slant.y)).r);
}
`;

/* Red and green: how steep the face is to the side and downwards. Blue: how close it is. */
const surfaceShader = /* glsl */ `
uniform sampler2D uSource;
varying vec2 vUv;
${ring}
float height(vec2 at) {
  return texture2D(uSource, at).r * 0.4 + ring(uSource, at, vec2(0.014, 0.0105)) * 0.6;
}
void main() {
  vec2 s = vec2(0.017, 0.013);
  float left = height(vUv - vec2(s.x, 0.0));
  float right = height(vUv + vec2(s.x, 0.0));
  float up = height(vUv - vec2(0.0, s.y));
  float down = height(vUv + vec2(0.0, s.y));
  gl_FragColor = vec4((left - right) / (6.0 * s.x), (down - up) / (8.0 * s.y), (left + right + up + down) * 0.25, 1.0);
}
`;

/* Red: lips, brows and nostrils, which are darker than the skin near them. The light in the visitor's
   room is ignored. Green: how much belongs to the face. */
const featureShader = /* glsl */ `
uniform sampler2D uSource;
varying vec2 vUv;
${ring}
void main() {
  vec4 picture = texture2D(uSource, vUv);
  float near = ring(uSource, vUv, vec2(0.012, 0.009));
  float far = ring(uSource, vUv, vec2(0.09, 0.068));
  float feature = clamp(1.0 + (near - far) / max(far, 0.12) * 0.9, 0.35, 1.12) * picture.b;
  gl_FragColor = vec4(feature, picture.g, 0.0, 1.0);
}
`;

function createInput(width: number, height: number, format: typeof RGBAFormat | typeof RedFormat) {
  const texture = new DataTexture(new Uint8Array(width * height * (format === RGBAFormat ? 4 : 1)), width, height, format);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

const createTarget = (width: number, height: number) => new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false });

const createPass = (fragmentShader: string) =>
  new ShaderMaterial({
    uniforms: { uSource: { value: null }, uBefore: { value: null }, uShare: { value: 1 } },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });

/** A picture that fades into each new version instead of jumping to it. */
class Fading {
  private front;
  private back;

  constructor(
    readonly input: DataTexture,
    readonly seconds: number,
  ) {
    const { width, height } = input.image;
    this.front = createTarget(width, height);
    this.back = createTarget(width, height);
  }

  get texture(): Texture {
    return this.front.texture;
  }

  get goal() {
    return this.back;
  }

  swap() {
    [this.front, this.back] = [this.back, this.front];
  }

  dispose() {
    for (const each of [this.input, this.front, this.back]) each.dispose();
  }
}

/**
 * About 20 portraits arrive each second and the screen shows 60 pictures or more. This blends them on
 * the graphics card at every refresh, then works out the shape and features once for all particles.
 */
export class FaceMaps {
  private readonly picture = new Fading(createInput(PICTURE.width, PICTURE.height, RGBAFormat), PICTURE_FADE);
  private readonly depth = new Fading(createInput(DEPTH.width, DEPTH.height, RedFormat), DEPTH_FADE);
  private readonly surfaceTarget = createTarget(DEPTH.width * 2, DEPTH.height * 2);
  private readonly featureTarget = createTarget(PICTURE.width, PICTURE.height);
  private readonly blend = createPass(blendShader);
  private readonly surfacePass = createPass(surfaceShader);
  private readonly featurePass = createPass(featureShader);
  private readonly quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2), this.blend);
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private version = -1;
  private rested = 0;

  constructor() {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  get surface(): Texture {
    return this.surfaceTarget.texture;
  }

  get features(): Texture {
    return this.featureTarget.texture;
  }

  update(gl: WebGLRenderer, frame: FaceFrame, version: number, seconds: number) {
    const first = this.version === -1;
    if (version !== this.version) {
      this.version = version;
      this.rested = 0;
      this.picture.input.image.data = frame.picture;
      this.picture.input.needsUpdate = true;
      this.depth.input.image.data = frame.depth;
      this.depth.input.needsUpdate = true;
    } else if (this.rested > SETTLED) return;
    this.rested += seconds;

    for (const fading of [this.picture, this.depth]) {
      const values = this.blend.uniforms;
      values.uBefore!.value = fading.texture;
      values.uShare!.value = first ? 1 : 1 - Math.exp(-seconds / fading.seconds);
      this.draw(gl, this.blend, fading.input, fading.goal);
      fading.swap();
    }
    this.draw(gl, this.surfacePass, this.depth.texture, this.surfaceTarget);
    this.draw(gl, this.featurePass, this.picture.texture, this.featureTarget);
    gl.setRenderTarget(null);
  }

  dispose() {
    for (const each of [this.picture, this.depth, this.surfaceTarget, this.featureTarget]) each.dispose();
    for (const each of [this.blend, this.surfacePass, this.featurePass, this.quad.geometry]) each.dispose();
  }

  private draw(gl: WebGLRenderer, pass: ShaderMaterial, source: Texture, goal: WebGLRenderTarget) {
    pass.uniforms.uSource!.value = source;
    this.quad.material = pass;
    gl.setRenderTarget(goal);
    gl.render(this.scene, this.camera);
  }
}
