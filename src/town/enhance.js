import * as THREE from 'three';

// Enlarges a painting once, on the graphics card, when a town opens. The paintings are shown two to five times larger
// than they were painted, which leaves them soft beside the crisp figures. Five passes redraw them:
//   trace, smooth   find out where lines run, and how clearly
//   settle          takes the JPEG noise off the lines and lets colours go on beyond a cut-out edge
//   enlarge         resamples the picture, along its lines rather than across them
//   refine          draws the ink thinner and darker, wakes the texture of the paint, adds the grain of the paper
// The first three work at the size of the painting, so they cost little. Colours stay close to the range of the paint
// around them: ink may get darker, but nothing beside it gets a bright halo.

const LOW_MEMORY = 4; // gigabytes; a machine with less gets the painting refined, but not enlarged

const FULL_VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const LUMA = /* glsl */ `
  float luma(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }
`;

// A line has no front and back, so its direction is kept as a doubled angle: that way neighbours can be averaged.
// x, y: direction times steepness; z: steepness.
const TRACE = /* glsl */ `
  uniform sampler2D uPaint;
  ${LUMA}
  float here;
  float at(int x, int y) {
    ivec2 last = textureSize(uPaint, 0) - 1;
    vec4 paint = texelFetch(uPaint, clamp(ivec2(gl_FragCoord.xy) + ivec2(x, y), ivec2(0), last), 0);
    return paint.a < 0.1 ? here : luma(paint.rgb); // the edge of a cut-out is not a painted line
  }
  void main() {
    vec4 middle = texelFetch(uPaint, ivec2(gl_FragCoord.xy), 0);
    here = luma(middle.rgb);
    float nw = at(-1, -1), n = at(0, -1), ne = at(1, -1), w = at(-1, 0), e = at(1, 0), sw = at(-1, 1), s = at(0, 1), se = at(1, 1);
    vec2 slope = vec2(3.0 * (ne + se - nw - sw) + 10.0 * (e - w), 3.0 * (sw + se - nw - ne) + 10.0 * (s - n)) / 16.0;
    if (middle.a < 0.1) slope = vec2(0.0);
    float steep = length(slope);
    vec2 turned = vec2(slope.x * slope.x - slope.y * slope.y, 2.0 * slope.x * slope.y) / max(steep, 0.0001);
    gl_FragColor = vec4(turned * 0.5 + 0.5, steep, 1.0);
  }
`;

const SMOOTH = /* glsl */ `
  uniform sampler2D uPaint;
  void main() {
    vec2 texel = 1.0 / vec2(textureSize(uPaint, 0));
    vec2 uv = gl_FragCoord.xy * texel;
    vec4 sum = texture2D(uPaint, uv) * 0.25;
    for (int i = 0; i < 4; i++) {
      vec2 way = vec2(i < 2 ? 1.2 : -1.2, i % 2 == 0 ? 1.2 : -1.2);
      sum += texture2D(uPaint, uv + way * texel) * 0.0875;
      sum += texture2D(uPaint, uv + (i < 2 ? vec2(way.y, 0.0) : vec2(0.0, way.y)) * 1.17 * texel) * 0.1;
    }
    gl_FragColor = sum;
  }
`;

// What the later passes know about the line at a spot: the direction across it, and whether there is one at all.
const LINE = /* glsl */ `
  uniform sampler2D uLines;
  struct Line { vec2 across; float certain; float steep; };
  Line lineAt(vec2 uv) {
    vec3 traced = texture2D(uLines, uv).xyz;
    vec2 turned = traced.xy * 2.0 - 1.0;
    float clear = length(turned);
    float angle = 0.5 * atan(turned.y, turned.x + 0.00001);
    float certain = smoothstep(0.03, 0.12, clear) * smoothstep(0.45, 0.95, clear / max(traced.z, 0.001));
    return Line(vec2(cos(angle), sin(angle)), certain, traced.z);
  }
`;

const SETTLE = /* glsl */ `
  uniform sampler2D uPaint;
  ${LUMA}
  ${LINE}
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    ivec2 last = textureSize(uPaint, 0) - 1;
    vec4 here = texelFetch(uPaint, at, 0);
    Line line = lineAt(gl_FragCoord.xy / vec2(last + 1));
    // The brush is round, but long and narrow on a line, where it also evens out the steps of the pixels.
    float narrow = mix(0.3, 1.6, line.certain);
    float lengthwise = mix(0.3, 0.12, line.certain);
    float picky = mix(400.0, 60.0, line.certain);
    vec4 alike = vec4(0.0);
    vec4 around = vec4(0.0);
    for (int y = -2; y <= 2; y++) {
      for (int x = -2; x <= 2; x++) {
        vec4 paint = texelFetch(uPaint, clamp(at + ivec2(x, y), ivec2(0), last), 0);
        float across = dot(vec2(x, y), line.across);
        float along = float(x * x + y * y) - across * across;
        float weight = paint.a * exp(-across * across * narrow - along * lengthwise);
        vec3 apart = paint.rgb - here.rgb;
        around += vec4(paint.rgb, 1.0) * weight;
        alike += vec4(paint.rgb, 1.0) * weight * exp(-dot(apart, apart) * picky);
      }
    }
    // Where nothing is painted, the colour of the nearest paint goes on.
    vec4 sum = here.a > 0.1 ? alike : around;
    vec3 settled = sum.rgb / max(sum.a, 0.0001);
    // Away from lines the unevenness is that of paint and paper, and stays.
    float grit = here.a > 0.9 ? (luma(here.rgb) - luma(settled)) * (1.0 - smoothstep(0.02, 0.09, line.steep)) : 0.0;
    gl_FragColor = vec4(settled + grit / (1.0 + abs(grit) * 30.0), here.a);
  }
`;

const ENLARGE = /* glsl */ `
  uniform sampler2D uPaint;
  uniform float uScale;
  ${LINE}
  void main() {
    ivec2 last = textureSize(uPaint, 0) - 1;
    vec2 spot = gl_FragCoord.xy / uScale;
    Line line = lineAt(spot / vec2(last + 1));
    ivec2 corner = ivec2(floor(spot - 0.5));
    vec4 sum = vec4(0.0);
    float total = 0.0;
    for (int y = -1; y <= 2; y++) {
      for (int x = -1; x <= 2; x++) {
        ivec2 at = corner + ivec2(x, y);
        vec2 way = vec2(at) + 0.5 - spot;
        float across = dot(way, line.across);
        // Close to Lanczos: a sharp middle, a slightly negative rim. On a line it reaches farther lengthwise.
        float far = dot(way, way);
        far = min(4.0, mix(far, across * across + (far - across * across) * 0.3, line.certain));
        float fade = 1.0 - far * 0.25;
        fade *= fade;
        float weight = (1.0 - far) * fade * fade;
        sum += texelFetch(uPaint, clamp(at, ivec2(0), last), 0) * weight;
        total += weight;
      }
    }
    gl_FragColor = sum / total;
  }
`;

const REFINE = /* glsl */ `
  uniform sampler2D uPaint;
  uniform float uScale;
  uniform float uThin;
  uniform float uClarity;
  uniform float uGrain;
  ${LUMA}
  ${LINE}
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x), f.y);
  }
  void main() {
    vec2 texel = 1.0 / vec2(textureSize(uPaint, 0));
    vec2 uv = gl_FragCoord.xy * texel;
    Line line = lineAt(uv);
    // One pixel of the painting to either side of the line, and one along it.
    vec2 across = line.across * texel * uScale;
    vec2 along = vec2(-line.across.y, line.across.x) * texel * uScale;
    vec4 paint = texture2D(uPaint, uv);
    vec4 left = texture2D(uPaint, uv - across), right = texture2D(uPaint, uv + across);
    vec4 back = texture2D(uPaint, uv - along), front = texture2D(uPaint, uv + along);

    // The light beside a dark line moves in on it, though not into its middle: the line gets thinner, not paler.
    float slope = (luma(right.rgb) - luma(left.rgb)) * 0.5;
    float bend = luma(right.rgb) + luma(left.rgb) - 2.0 * luma(paint.rgb);
    float outside = 0.5 - 0.5 * bend / (abs(bend) + abs(slope) * 0.5 + 0.004);
    float move = slope / (abs(slope) + 0.02) * outside * uThin * line.certain;
    vec3 color = texture2D(uPaint, uv + across * move).rgb;

    // Sharpening across a line, hardly along it: that would only bring out the steps of the pixels.
    vec3 detail = (paint.rgb - (left.rgb + right.rgb) * 0.5) * (0.5 + 0.24 * line.certain)
      + (paint.rgb - (back.rgb + front.rgb) * 0.5) * (0.5 - 0.8 * line.certain);
    float loud = abs(luma(detail)); // the faintest is noise and stays as it is, the strongest needs no help
    color += detail * uClarity * smoothstep(0.008, 0.045, loud) / (1.0 + loud * 3.0);
    vec3 low = min(paint.rgb, min(min(left.rgb, right.rgb), min(back.rgb, front.rgb)));
    vec3 high = max(paint.rgb, max(max(left.rgb, right.rgb), max(back.rgb, front.rgb)));
    color = clamp(color, low - 0.15, high + 0.03); // ink may get darker, but light beside it no brighter

    float grain = hash(gl_FragCoord.xy) * 0.4 + noise(gl_FragCoord.xy * 0.45) * 0.6 - 0.5;
    color += grain * uGrain * (1.0 - 0.6 * abs(2.0 * luma(color) - 1.0));

    // A hard cut-out edge gets crisp again, a soft one stays soft.
    float edge = length(vec2(right.a - left.a, front.a - back.a)) * 0.5;
    float cover = clamp((paint.a - 0.5) * (1.0 + 0.9 * smoothstep(0.15, 0.4, edge)) + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0) * cover, cover);
  }
`;

const kits = new WeakMap();

/** The passes, compiled once for each renderer; they go when its context goes. */
function kitOf(renderer) {
  if (kits.has(renderer)) return kits.get(renderer);
  const pass = (fragmentShader, ...names) =>
    new THREE.ShaderMaterial({
      uniforms: Object.fromEntries(['uPaint', ...names].map((name) => [name, { value: null }])),
      vertexShader: FULL_VERTEX, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  sheet.frustumCulled = false;
  const kit = {
    sheet,
    scene: new THREE.Scene().add(sheet),
    camera: new THREE.Camera(),
    trace: pass(TRACE),
    smooth: pass(SMOOTH),
    settle: pass(SETTLE, 'uLines'),
    enlarge: pass(ENLARGE, 'uLines', 'uScale'),
    refine: pass(REFINE, 'uLines', 'uScale', 'uThin', 'uClarity', 'uGrain'),
  };
  kits.set(renderer, kit);
  return kit;
}

/** Disposes the enhance shader kit cached for a renderer when that renderer is torn down. */
export function disposeEnhanceKit(renderer) {
  const kit = kits.get(renderer);
  if (!kit) return;
  kit.sheet.geometry.dispose();
  for (const pass of [kit.trace, kit.smooth, kit.settle, kit.enlarge, kit.refine]) pass.dispose();
  kits.delete(renderer);
}

/** Draws `source` into `result`, `scale` times larger. Whatever it needs on the way is gone afterwards. */
function redraw(renderer, source, result, scale, { thin, clarity, grain }) {
  const kit = kitOf(renderer);
  const paint = new THREE.Texture(source);
  Object.assign(paint, {
    flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, needsUpdate: true,
  });
  const target = (width, height) =>
    new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, colorSpace: THREE.NoColorSpace });
  const [traced, lines, settled] = [1, 2, 3].map(() => target(source.width, source.height));
  const enlarged = target(result.width, result.height);

  const { autoClear } = renderer;
  const before = renderer.getRenderTarget();
  renderer.autoClear = false;
  const run = (material, to, values) => {
    for (const [name, value] of Object.entries(values)) material.uniforms[name].value = value;
    kit.sheet.material = material;
    renderer.setRenderTarget(to);
    renderer.render(kit.scene, kit.camera);
  };
  const uLines = lines.texture;
  run(kit.trace, traced, { uPaint: paint });
  run(kit.smooth, lines, { uPaint: traced.texture });
  run(kit.settle, settled, { uPaint: paint, uLines });
  run(kit.enlarge, enlarged, { uPaint: settled.texture, uLines, uScale: scale });
  run(kit.refine, result, { uPaint: enlarged.texture, uLines, uScale: scale, uThin: thin, uClarity: clarity, uGrain: grain });
  renderer.setRenderTarget(before);
  renderer.autoClear = autoClear;
  for (const thing of [paint, traced, lines, settled, enlarged]) thing.dispose();
}

/**
 * A crisp, larger texture of `source` (image, canvas or ImageData, cut-out edges welcome). Its colours are multiplied by
 * their alpha and its first row is the top one, like the other textures of a town. `dispose()` of the texture frees all.
 *   scale    how much larger; less where the graphics card or the memory sets a limit. 1 refines without enlarging
 *   thin     0..1, how far the light moves in on ink lines
 *   clarity  0..2, how much lines and brush strokes are sharpened
 *   grain    how strong the grain of the paper is, as a share of white
 */
export function enhance(renderer, source, { scale = 2, anisotropy = 1, thin = 0.6, clarity = 1.4, grain = 0.03 } = {}) {
  const { width, height } = source;
  const isSmall = (navigator.deviceMemory ?? LOW_MEMORY) < LOW_MEMORY;
  const largest = renderer.capabilities.maxTextureSize / Math.max(width, height);
  const real = Math.min(isSmall ? 1 : scale, largest);
  const result = new THREE.WebGLRenderTarget(Math.round(width * real), Math.round(height * real), {
    depthBuffer: false, colorSpace: THREE.NoColorSpace, anisotropy, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const draw = () => redraw(renderer, source, result, real, { thin, clarity, grain });
  draw();
  // A graphics card that was lost for a moment comes back empty.
  renderer.domElement.addEventListener('webglcontextrestored', draw);
  result.texture.addEventListener('dispose', () => {
    renderer.domElement.removeEventListener('webglcontextrestored', draw);
    result.dispose();
  });
  return result.texture;
}
