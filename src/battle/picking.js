// Which character is under the pointer. A sprite's square is mostly empty, so a hit only counts where the figure is
// painted.

const MASK_SIZE = 40;
const MIN_ALPHA = 60; // of 255
const HIDDEN_BY = 0.6; // how much nearer the ground has to be to hide a body, in world units

const masks = new WeakMap(); // texture -> alpha values of the figure, top row first

function getMask(texture) {
  if (!masks.has(texture)) {
    const canvas = document.createElement('canvas');
    canvas.width = MASK_SIZE;
    canvas.height = MASK_SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(texture.image, 0, 0, MASK_SIZE, MASK_SIZE);
    const { data } = ctx.getImageData(0, 0, MASK_SIZE, MASK_SIZE);
    masks.set(texture, data.filter((_, i) => i % 4 === 3));
  }
  return masks.get(texture);
}

function isPainted(texture, { x, y }) {
  const column = Math.min(MASK_SIZE - 1, Math.floor(x * MASK_SIZE));
  const row = Math.min(MASK_SIZE - 1, Math.floor((1 - y) * MASK_SIZE));
  return getMask(texture)[row * MASK_SIZE + column] > MIN_ALPHA;
}

/**
 * The living units whose figure the ray hits, nearest first, as [{ unit, isHidden }]. `ground` is the world position
 * of the tile under the same ray, or null; a body behind it is hidden and only shows through as a silhouette.
 */
export function pickBodies(raycaster, units, ground) {
  const { origin, direction } = raycaster.ray;
  const groundDistance = ground ? ground.clone().sub(origin).dot(direction) : Infinity;
  return units
    .filter((unit) => unit.alive && unit.view.group.visible)
    .map((unit) => ({ unit, hit: raycaster.intersectObject(unit.view.sprite, false)[0] }))
    .filter(({ unit, hit }) => hit && isPainted(unit.view.sprite.material.map, hit.uv))
    .sort((a, b) => a.hit.distance - b.hit.distance)
    .map(({ unit, hit }) => ({ unit, isHidden: groundDistance < hit.distance - HIDDEN_BY }));
}
