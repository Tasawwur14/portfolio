import {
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

const SIZE = 192;
/** Longest movement counted in one frame, as a share of the screen. A fast sweep never tears the picture. */
const LONGEST = 0.05;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/* Red and green: where the liquid flows. Blue: how high it stands. Everything calms down by itself. */
const fragmentShader = /* glsl */ `
uniform sampler2D uBefore;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uAspect;
uniform float uSeconds;
varying vec2 vUv;

void main() {
  vec2 texel = vec2(${(1 / SIZE).toFixed(6)});
  vec2 moving = texture2D(uBefore, vUv).rg;
  vec2 at = clamp(vUv - moving * uSeconds * 0.3, texel, 1.0 - texel);
  vec3 here = texture2D(uBefore, at).rgb;
  vec3 around = 0.25 * (texture2D(uBefore, at + vec2(texel.x, 0.0)).rgb + texture2D(uBefore, at - vec2(texel.x, 0.0)).rgb
    + texture2D(uBefore, at + vec2(0.0, texel.y)).rgb + texture2D(uBefore, at - vec2(0.0, texel.y)).rgb);
  vec3 liquid = mix(here, around, 0.2) * vec3(vec2(exp(-uSeconds * 2.3)), exp(-uSeconds * 1.7));

  /* The pointer draws a stroke, not a row of dots. */
  vec2 wide = vec2(uAspect, 1.0);
  vec2 stroke = (uTo - uFrom) * wide;
  vec2 from = (vUv - uFrom) * wide;
  float along = clamp(dot(from, stroke) / max(dot(stroke, stroke), 1e-8), 0.0, 1.0);
  float gap = length(from - stroke * along);
  float touch = exp(-gap * gap / 0.0062) * min(1.0, length(stroke) * 26.0);
  liquid.rg += (uTo - uFrom) * touch * 5.0;
  liquid.b += touch * 0.2 * (1.0 - liquid.b);
  gl_FragColor = vec4(clamp(liquid, -1.0, 1.0), 1.0);
}
`;

const createTarget = () => new WebGLRenderTarget(SIZE, SIZE, { type: HalfFloatType, depthBuffer: false });

/** A thin sheet of liquid, simulated on the graphics card, that the pointer disturbs. */
export class Ripples {
  private front = createTarget();
  private back = createTarget();
  private readonly material = new ShaderMaterial({
    uniforms: {
      uBefore: { value: null as Texture | null },
      uFrom: { value: new Vector2() },
      uTo: { value: new Vector2() },
      uAspect: { value: 1 },
      uSeconds: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
  private readonly quad = new Mesh(new PlaneGeometry(2, 2), this.material);
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly last = new Vector2();
  private started = false;

  constructor() {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  get texture(): Texture {
    return this.front.texture;
  }

  /** Pointer coordinates run from 0 to 1, starting at the bottom left. */
  update(gl: WebGLRenderer, x: number, y: number, aspect: number, seconds: number) {
    const values = this.material.uniforms;
    const to = (values.uTo!.value as Vector2).set(x, y);
    if (!this.started) this.last.copy(to);
    this.started = true;
    const step = to.clone().sub(this.last).clampLength(0, LONGEST);
    (values.uFrom!.value as Vector2).copy(to).sub(step);
    this.last.copy(to);
    values.uBefore!.value = this.front.texture;
    values.uAspect!.value = aspect;
    values.uSeconds!.value = seconds;
    gl.setRenderTarget(this.back);
    gl.render(this.scene, this.camera);
    [this.front, this.back] = [this.back, this.front];
  }

  dispose() {
    for (const each of [this.front, this.back, this.material, this.quad.geometry]) each.dispose();
  }
}
