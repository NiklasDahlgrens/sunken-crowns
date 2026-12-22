import * as THREE from 'three';
import { worldUniforms } from './materials.js';

/**
 * Blend state of everything see-through in the world. Colours are premultiplied, so one draw can add light and
 * cover what is behind it. The alpha channel of the picture keeps how much of the scene still shows; the ink pass
 * fades its lines with it.
 */
export const COVERING_BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

const CAMERA_AXES_GLSL = /* glsl */ `
  vec3 cameraRight() { return vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); }
  vec3 cameraUp() { return vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); }
`;

const SOFT_EDGE_GLSL = /* glsl */ `
  uniform sampler2D uTerrainDepth;
  uniform vec3 uDepthScale;

  /** 0 where a veil touches the terrain, 1 from \`reach\` in front of it. Hides where the two intersect. */
  float softEdge(float reach) {
    float behind = texture2D(uTerrainDepth, gl_FragCoord.xy * uDepthScale.xy).r;
    return clamp((behind - gl_FragCoord.z) * uDepthScale.z / reach, 0.0, 1.0);
  }
`;

/** Material for createBillboards. Create it once per kind: maps come and go, the shader stays compiled. */
export function billboardMaterial({ vertexShader, fragmentShader, uniforms = {}, ...options }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...worldUniforms, ...uniforms },
    vertexShader: `${CAMERA_AXES_GLSL}\n${vertexShader}`,
    fragmentShader: `${SOFT_EDGE_GLSL}\n${fragmentShader}`,
    ...COVERING_BLEND,
    ...options,
  });
}

/** For cut-out billboards that hide what is behind them completely. */
export const OPAQUE = { transparent: false, depthWrite: true, blending: THREE.NoBlending };

const CORNERS = [[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]];

/**
 * Many quads in one draw call; the shader turns `position`, one of the CORNERS, toward the camera. `instances`
 * holds one list of values per attribute, for example { spot: [[x, y, z], …] }. Null without instances.
 */
export function createBillboards(instances, material, renderOrder = 0) {
  const [spots] = Object.values(instances);
  if (spots.length === 0) return null;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(CORNERS.flat(), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, values] of Object.entries(instances)) {
    const data = new Float32Array(values.flat());
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(data, values[0].length));
  }
  geometry.instanceCount = spots.length;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // the shaders move the quads
  mesh.renderOrder = renderOrder;
  return mesh;
}
