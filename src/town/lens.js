import * as THREE from 'three';

// What happens to the finished picture of a town: far and near blur softly, bright spots bloom, the light of the hour
// colours everything. `evening` in the town's scene sets the colours.

const SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLUR_FRAGMENT = /* glsl */ `
  uniform sampler2D uImage;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(uImage, vUv).rgb * 0.227;
    sum += (texture2D(uImage, vUv + uStep * 1.385).rgb + texture2D(uImage, vUv - uStep * 1.385).rgb) * 0.316;
    sum += (texture2D(uImage, vUv + uStep * 3.231).rgb + texture2D(uImage, vUv - uStep * 3.231).rgb) * 0.0703;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

// The lens and the light: far and near blur softly, bright spots bloom, the low sun warms one side.
const LENS_FRAGMENT = /* glsl */ `
  uniform sampler2D uSharp;
  uniform sampler2D uSoft;
  uniform float uFocus;     // height on the screen that is sharp, 0..1 from below
  uniform float uDepth;     // how strongly the rest blurs
  uniform float uIndoors;
  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uSlide;      // where the camera is, so the sunbeams stay in the sky
  uniform vec3 uWarm;
  uniform vec3 uCool;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 sharp = texture2D(uSharp, vUv).rgb;
    vec3 soft = texture2D(uSoft, vUv).rgb;
    float away = vUv.y - uFocus;
    float blur = smoothstep(0.24, 0.75, away) * 0.8 + smoothstep(0.24, 0.5, -away);
    vec3 color = mix(sharp, soft, clamp(blur * uDepth + uIndoors, 0.0, 1.0));

    vec3 bloom = max(soft - 0.72, 0.0);
    color += bloom * vec3(1.0, 0.76, 0.52) * 0.5;

    // Evening: gold from the upper left, violet in the shade on the far side.
    float side = clamp(vUv.x * 0.62 + (1.0 - vUv.y) * 0.5, 0.0, 1.0);
    float light = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 grade = mix(uWarm, uCool, smoothstep(0.35, 1.05, side) * 0.75);
    grade = mix(grade * vec3(0.86, 0.84, 1.0), grade, smoothstep(0.05, 0.6, light));
    color *= grade;
    color = mix(vec3(light) * grade, color, 1.1);
    color = mix(color, color * color * (3.0 - 2.0 * color), 0.35);

    vec2 beam = vec2((vUv.x + uSlide.x) * uAspect + 0.35, 1.35 + uSlide.y - vUv.y);
    float angle = atan(beam.x, beam.y);
    float rays = sin(angle * 17.0 + uTime * 0.05) * 0.5 + sin(angle * 31.0 - uTime * 0.07) * 0.32 + sin(angle * 7.0) * 0.4;
    rays = smoothstep(0.1, 1.1, rays) * smoothstep(1.9, 0.25, length(beam)) * (1.0 - uIndoors);
    color += vec3(1.0, 0.78, 0.45) * rays * 0.13;

    vec2 corner = (vUv - 0.5) * vec2(1.0, 0.92);
    color *= 1.0 - smoothstep(0.32, 0.86, length(corner)) * 0.5;
    color = mix(color, color * vec3(0.62, 0.46, 0.34) + vec3(0.05, 0.02, 0.0), uIndoors);
    color += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export class Lens {
  /** `light` holds the uniforms the whole town shares. */
  constructor(renderer, { warm, cool }, light) {
    this.renderer = renderer;
    const target = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, colorSpace: THREE.NoColorSpace });
    this.targets = { sharp: target(), softA: target(), softB: target() };
    const screen = (fragmentShader, uniforms) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader: SCREEN_VERTEX, fragmentShader, depthTest: false, depthWrite: false });
    this.blur = screen(BLUR_FRAGMENT, { uImage: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.glass = screen(LENS_FRAGMENT, {
      uSharp: { value: this.targets.sharp.texture },
      uSoft: { value: this.targets.softA.texture },
      uFocus: { value: 0.4 },
      uDepth: { value: 1 },
      uIndoors: { value: 0 },
      uTime: light.uTime,
      uAspect: { value: 1 },
      uSlide: { value: new THREE.Vector2() },
      uWarm: { value: new THREE.Vector3(...warm) },
      uCool: { value: new THREE.Vector3(...cool) },
    });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.glass);
    this.screen.frustumCulled = false;
    this.screenScene = new THREE.Scene().add(this.screen);
  }

  /** In device pixels. */
  resize(width, height) {
    this.targets.sharp.setSize(width, height);
    for (const soft of [this.targets.softA, this.targets.softB]) soft.setSize(Math.ceil(width / 3), Math.ceil(height / 3));
    this.glass.uniforms.uAspect.value = width / height;
  }

  /** Which spot of the painting is in the middle, so that the sunbeams stay in the sky. */
  slide(x, y) {
    this.glass.uniforms.uSlide.value.set((x / 100 - 0.5) * 0.35, (0.5 - y / 100) * 0.3);
  }

  /** `focus`: the height on the screen that is sharp, 0..1 from below; `depth`: how strongly the rest blurs. */
  render(scene, camera, { focus, depth, indoors, isFast }) {
    const { renderer, targets, glass, blur, screen } = this;
    glass.uniforms.uFocus.value = focus;
    glass.uniforms.uDepth.value = depth;
    glass.uniforms.uIndoors.value = indoors;
    renderer.setRenderTarget(targets.sharp);
    renderer.render(scene, camera);

    screen.material = blur;
    const pass = (from, to, x, y) => {
      blur.uniforms.uImage.value = from.texture;
      blur.uniforms.uStep.value.set(x / to.width, y / to.height);
      renderer.setRenderTarget(to);
      renderer.render(this.screenScene, camera);
    };
    const reach = 1 + indoors * 1.6;
    pass(targets.sharp, targets.softB, reach, 0);
    pass(targets.softB, targets.softA, 0, reach);
    if (isFast) {
      pass(targets.softA, targets.softB, 1.7 * reach, 0);
      pass(targets.softB, targets.softA, 0, 1.7 * reach);
    }
    screen.material = glass;
    renderer.setRenderTarget(null);
    renderer.render(this.screenScene, camera);
  }

  dispose() {
    for (const thing of [this.blur, this.glass, this.screen.geometry, ...Object.values(this.targets)]) thing.dispose();
  }
}
