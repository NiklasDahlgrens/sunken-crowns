// Which character is under the pointer. A sprite's square is mostly empty, so a hit only counts where the figure is
// painted.

const MASK_SIZE = 40;
const MIN_ALPHA = 60; // of 255
const HIDDEN_BY = 0.6; // how much nearer the ground has to be to hide a body, in world units

const masks = new WeakMap(); // image -> alpha values of the figure, top row first
let scratchCanvas = null;
let scratchCtx = null;

function getMask(image) {
  if (!image || (image.width <= 1 && image.height <= 1)) return null;
  let mask = masks.get(image);
  if (!mask) {
    if (!scratchCanvas) {
      scratchCanvas = document.createElement('canvas');
      scratchCanvas.width = MASK_SIZE;
      scratchCanvas.height = MASK_SIZE;
      scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    }
    scratchCtx.clearRect(0, 0, MASK_SIZE, MASK_SIZE);
    scratchCtx.drawImage(image, 0, 0, MASK_SIZE, MASK_SIZE);
    const { data } = scratchCtx.getImageData(0, 0, MASK_SIZE, MASK_SIZE);
    mask = new Uint8Array(MASK_SIZE * MASK_SIZE);
    for (let i = 0, p = 3; i < mask.length; i++, p += 4) mask[i] = data[p];
    masks.set(image, mask);
  }
  return mask;
}

function isPainted(texture, { x, y }) {
  const mask = getMask(texture?.image);
  if (!mask) return true; // allow clicking a figure whose sheet is still streaming in
  const column = Math.max(0, Math.min(MASK_SIZE - 1, Math.floor(x * MASK_SIZE)));
  const row = Math.max(0, Math.min(MASK_SIZE - 1, Math.floor((1 - y) * MASK_SIZE)));
  return mask[row * MASK_SIZE + column] > MIN_ALPHA;
}

/**
 * The living units whose figure the ray hits, nearest first, as [{ unit, isHidden }]. `ground` is the world position
 * of the tile under the same ray, or null; a body behind it is hidden and only shows through as a silhouette.
 */
export function pickBodies(raycaster, units, ground) {
  const { origin, direction } = raycaster.ray;
  const groundDistance = ground
    ? (ground.x - origin.x) * direction.x + (ground.y - origin.y) * direction.y + (ground.z - origin.z) * direction.z
    : Infinity;
  const hits = [];
  for (const unit of units) {
    if (!unit.alive || !unit.view.group.visible) continue;
    const hit = raycaster.intersectObject(unit.view.sprite, false)[0];
    if (hit && isPainted(unit.view.sprite.material.map, hit.uv)) hits.push({ unit, hit });
  }
  hits.sort((a, b) => a.hit.distance - b.hit.distance);
  return hits.map(({ unit, hit }) => ({ unit, isHidden: groundDistance < hit.distance - HIDDEN_BY }));
}
