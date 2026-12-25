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
/** Longest movement counted in one frame, as a share of the screen. */
const LONGEST = 0.06;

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
uniform vec2 uPointer;
uniform vec2 uPush;
uniform float uAspect;
uniform float uSeconds;
varying vec2 vUv;

const float RADIUS = 0.12;
const float CALM = 2.1;

void main() {
  vec2 texel = vec2(${(1 / SIZE).toFixed(6)});
  vec2 flowing = texture2D(uBefore, vUv).rg;
  vec2 at = clamp(vUv - flowing * uSeconds * 0.12, texel, 1.0 - texel);
  vec3 here = texture2D(uBefore, at).rgb;
  vec3 around = 0.25 * (texture2D(uBefore, at + vec2(texel.x, 0.0)).rgb + texture2D(uBefore, at - vec2(texel.x, 0.0)).rgb
    + texture2D(uBefore, at + vec2(0.0, texel.y)).rgb + texture2D(uBefore, at - vec2(0.0, texel.y)).rgb);
  vec2 flow = mix(here.rg, around.rg, 0.18) * exp(-uSeconds * CALM);
  float height = mix(here.b, around.b, 0.22) * exp(-uSeconds * CALM * 0.72);

  /* The pointer pushes a soft round area along, stirs it a little and lifts it. */
  vec2 away = (vUv - uPointer) * vec2(uAspect, 1.0);
  float touch = exp(-dot(away, away) / (RADIUS * RADIUS));
  float speed = min(1.0, length(uPush) * 28.0);
  flow += touch * (uPush * 6.0 + vec2(-away.y, away.x) * speed * 0.075);
  height += touch * speed * 0.24;
  gl_FragColor = vec4(clamp(flow, -1.0, 1.0), clamp(height, 0.0, 1.0), 1.0);
}
`;

const createTarget = () => new WebGLRenderTarget(SIZE, SIZE, { type: HalfFloatType, depthBuffer: false });

/** A thin sheet of liquid, simulated on the graphics card, that the mouse disturbs. */
export class Ripples {
  private front = createTarget();
  private back = createTarget();
  private readonly material = new ShaderMaterial({
    uniforms: {
      uBefore: { value: null as Texture | null },
      uPointer: { value: new Vector2(-10, -10) },
      uPush: { value: new Vector2() },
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
  private readonly pointer = new Vector2(-10, -10);
  private readonly last = new Vector2(-10, -10);
  private present = false;

  constructor() {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  get texture(): Texture {
    return this.front.texture;
  }

  /** Follows the mouse until the returned function is called. A finger scrolls or taps, so it leaves no trace. */
  listen(): () => void {
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      this.pointer.set(event.clientX / window.innerWidth, 1 - event.clientY / window.innerHeight);
      // Coming back from outside is not a movement.
      if (!this.present) this.last.copy(this.pointer);
      this.present = true;
    };
    const leave = () => {
      this.present = false;
    };
    const page = document.documentElement;
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('blur', leave);
    page.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('blur', leave);
      page.removeEventListener('pointerleave', leave);
    };
  }

  update(gl: WebGLRenderer, aspect: number, seconds: number) {
    const values = this.material.uniforms;
    const push = (values.uPush!.value as Vector2).copy(this.pointer).sub(this.last).clampLength(0, LONGEST);
    if (!this.present) push.set(0, 0);
    this.last.copy(this.pointer);
    (values.uPointer!.value as Vector2).copy(this.pointer);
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
