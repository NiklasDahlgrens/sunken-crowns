// One wind for the whole town. It breathes, and now and then a gust crosses the town from side to side, so that trees,
// smoke, petals and flames bend one after the other. `air.wind` in the town's scene says how hard it usually blows.
//
// The same formula exists twice: shaders bend painted things with it, windAt() moves the particles.

const DELAY = 0.03; // seconds per unit of space until a gust has come that far

/**
 * GLSL. Needs the shared uniforms `uWind` and `uTime`. About 0.5 to 1 in a usual breeze and up to 2 in a gust, times
 * the wind of the town; negative when it blows to the left.
 */
export const WIND = /* glsl */ `
  uniform float uWind;
  float windAt(float x, float time) {
    float t = time - x * ${DELAY} * sign(uWind);
    float gust = max(0.0, sin(t * 0.37) * sin(t * 0.23 + 1.0));
    return uWind * (0.72 + 0.18 * sin(t * 0.61) + 0.08 * sin(t * 1.7 + 1.3) + gust * gust * 1.1);
  }
`;

/** The wind at `x` (in space) for a town whose usual wind is `strength`. */
export function windAt(strength, x, time) {
  const t = time - x * DELAY * Math.sign(strength);
  const gust = Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1));
  return strength * (0.72 + 0.18 * Math.sin(t * 0.61) + 0.08 * Math.sin(t * 1.7 + 1.3) + gust * gust * 1.1);
}
