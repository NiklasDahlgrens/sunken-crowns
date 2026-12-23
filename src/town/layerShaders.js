import * as THREE from 'three';
import { ASPECT, EYE_HEIGHT, HALF_FIELD, PITCH } from './perspective.js';
import { WIND } from './wind.js';

// How the pieces of a town are painted and moved: see layers.js.

// ShaderMaterial flags for colours that are already multiplied by their alpha. Order comes from renderOrder alone.
export const PAINTED = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

/** GLSL: how much land there is at a point of the ground plane. Beyond the cliffs a shadow falls on nothing. */
export const LAND = /* glsl */ `
  uniform sampler2D uLand;
  uniform vec4 uLandBox; // corner and size on the painting, in percent
  float landAt(vec2 ground) {
    vec2 view = vec2(-${EYE_HEIGHT.toFixed(2)}, ground.y);
    float depth = -(view.x * ${Math.sin(PITCH).toFixed(6)} + view.y * ${Math.cos(PITCH).toFixed(6)});
    float up = (view.x * ${Math.cos(PITCH).toFixed(6)} - view.y * ${Math.sin(PITCH).toFixed(6)}) / depth;
    vec2 spot = vec2(ground.x / depth / ${(HALF_FIELD * ASPECT).toFixed(6)} + 1.0, 1.0 - up / ${HALF_FIELD.toFixed(6)}) * 50.0;
    return texture2D(uLand, (spot - uLandBox.xy) / uLandBox.zw).a;
  }
`;

// Everything a thing can do: trees sway, bells swing, ships rock, wheels turn, crystals float, flags flutter.
const MOVED = /* glsl */ `
  attribute vec3 local;   // across and down the thing, 0..1, and how high above its foot
  uniform float uTime;
  uniform float uSway;
  uniform vec3 uHang;     // the point it hangs from or turns around, and how narrow the wheel is painted
  uniform vec4 uTurn;     // swing, rock (radians), spin (radians per second), seed
  uniform vec2 uFloat;    // height, speed
  uniform vec4 uFlutter;  // amount, and which edge is held: left, right, top
  ${WIND}
  vec3 moved(vec3 p) {
    float wind = windAt(p.x, uTime);
    float gust = abs(wind);
    float bend = local.z * local.z * uSway;
    p.x += bend * wind * 0.16 + bend * gust * (sin(uTime * 1.1 + p.x * 0.09) * 0.34 + sin(uTime * 2.7 + p.x * 0.8 + p.y * 0.7) * 0.09);
    p.y += bend * gust * sin(uTime * 2.1 + p.x * 0.9) * 0.07;
    if (uFlutter.x > 0.0) {
      float reach = dot(uFlutter.yzw, vec3(local.x, 1.0 - local.x, local.y));
      float wave = sin(uTime * 4.6 * (0.8 + 0.2 * gust) - reach * 6.0 + local.y * 1.3 + uTurn.w) * uFlutter.x * reach * gust;
      p.y += wave * (1.0 - uFlutter.w);
      p.x += wave * (uFlutter.w + 0.35);
    }
    float angle = uTurn.x * sin(uTime * 1.9 + uHang.x) * gust + uTurn.y * sin(uTime * 0.8 + uTurn.w) + uTurn.z * uTime;
    if (angle != 0.0) {
      // The painter looked down at it: a circle stays a circle on the painting, not in space.
      vec2 round = vec2(1.0 / uHang.z, ${Math.cos(PITCH).toFixed(6)});
      vec2 arm = (p.xy - uHang.xy) * round;
      arm = vec2(arm.x * cos(angle) - arm.y * sin(angle), arm.x * sin(angle) + arm.y * cos(angle));
      p.xy = uHang.xy + arm / round;
    }
    p.y += uFloat.x * sin(uTime * uFloat.y + uTurn.w);
    return p;
  }
`;

export const THING_VERTEX = /* glsl */ `
  ${MOVED}
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(moved(position), 1.0);
  }
`;

export const THING_FRAGMENT = /* glsl */ `
  uniform sampler2D uPaint;
  uniform float uHaze;
  uniform vec3 uHazeColor;
  uniform vec4 uGlow; // colour, and how strongly it breathes
  uniform float uClock;
  uniform vec4 uTurn;
  varying vec2 vUv;
  void main() {
    vec4 paint = texture2D(uPaint, vUv);
    if (paint.a < 0.004) discard;
    vec3 color = mix(paint.rgb, uHazeColor * paint.a, uHaze);
    color += uGlow.rgb * paint.rgb * uGlow.a * (0.6 + 0.4 * sin(uClock * 1.3 + uTurn.w));
    gl_FragColor = vec4(color, paint.a);
  }
`;

export const SHADE_VERTEX = /* glsl */ `
  ${MOVED}
  varying vec2 vGround;
  uniform vec2 uCast;
  varying vec2 vUv;
  varying float vUp;
  void main() {
    vUv = uv;
    vec3 spot = moved(position);
    vUp = max(0.0, spot.y);
    vec3 p = vec3(spot.x + vUp * uCast.x, 0.0, spot.z + vUp * uCast.y);
    vGround = p.xz;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

export const SHADE_FRAGMENT = /* glsl */ `
  ${LAND}
  varying vec2 vGround;
  uniform sampler2D uPaint;
  uniform vec4 uShadow;
  varying vec2 vUv;
  varying float vUp;
  void main() {
    float a = texture2D(uPaint, vUv, 3.5).a * uShadow.a * 0.62 * exp(-vUp * 0.045) * landAt(vGround);
    gl_FragColor = vec4(uShadow.rgb * a, a);
  }
`;

export const FLAT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

export const LAND_FRAGMENT = /* glsl */ `
  uniform sampler2D uPaint;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uPaint, vUv);
    if (gl_FragColor.a < 0.004) discard;
  }
`;

// Two copies of the paint slide along the current, each fading out before it has to jump back.
export const FLOW_FRAGMENT = /* glsl */ `
  uniform sampler2D uPaint;
  uniform vec2 uFlow;
  uniform float uSpeed;
  uniform float uTime;
  uniform float uGlint;
  uniform vec3 uSun;
  uniform float uHaze;
  uniform vec3 uHazeColor;
  uniform float uSkyline; // below this line of the picture nothing drifts
  varying vec2 vUv;
  void main() {
    float cover = texture2D(uPaint, vUv).a;
    if (cover < 0.004) discard;
    vec2 flow = uFlow * smoothstep(uSkyline, uSkyline - 0.09, vUv.y);
    float offset = sin(vUv.x * 23.0) * 0.13 + sin(vUv.y * 17.0 + vUv.x * 9.0) * 0.1;
    float t = uTime * uSpeed + offset;
    float a = fract(t), b = fract(t + 0.5);
    vec2 ripple = vec2(sin(vUv.y * 60.0 + uTime * 2.6), sin(vUv.x * 48.0 - uTime * 2.1)) * 0.0035 * uGlint;
    vec3 first = texture2D(uPaint, vUv - flow * (a - 0.5) + ripple).rgb;
    vec3 second = texture2D(uPaint, vUv - flow * (b - 0.5) + ripple).rgb;
    vec3 color = mix(first, second, abs(a * 2.0 - 1.0));
    float crest = smoothstep(0.55, 0.95, dot(color, vec3(0.333))) * uGlint;
    color += uSun * crest * (0.3 + 0.35 * sin(uTime * 2.1 + vUv.x * 37.0 + vUv.y * 51.0));
    gl_FragColor = vec4(mix(color, uHazeColor, uHaze) * cover, cover);
  }
`;

export const MIST_VERTEX = /* glsl */ `
  attribute vec3 bank; // corner x, corner y, seed
  uniform float uTime;
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    vUv = bank.xy * 0.5 + 0.5;
    vSeed = bank.z;
    vec3 p = position;
    p.x += sin(uTime * 0.09 + bank.z * 2.0) * 4.0;
    p.y += sin(uTime * 0.13 + bank.z) * 0.9;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

export const MIST_FRAGMENT = /* glsl */ `
  uniform sampler2D uPaint;
  uniform float uTime;
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform float uDense;
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    float a = texture2D(uPaint, vUv + vec2(sin(uTime * 0.07 + vSeed), 0.0) * 0.02).a * uDense;
    gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.75, 0.2, vUv.y)) * a, a);
  }
`;
