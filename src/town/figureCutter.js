import { cutFigure } from './figureCut.js';
import { createCanvas } from './fill.js';

// Every figure is cut apart once and kept for the next visit. That takes a tenth of a second or more, and people come into a
// town while Tala walks through it, so a worker does it. Where a worker cannot paint, the cut is made on the spot.

const KEPT = 48; // figures
const WORKER_IDLE_MS = 10000;

const cuts = new Map(); // key -> { canvas, rows }, the one used last at the end
const waiting = new Set(); // keys of those that the worker has
let canWorkerPaint = typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function';
let worker = null;
let idleTimer = null;

const ids = new WeakMap(); // picture or rig -> a number that is its name in the keys
let lastId = 0;
function idOf(thing) {
  if (!thing) return 0;
  if (!ids.has(thing)) ids.set(thing, ++lastId);
  return ids.get(thing);
}

function keep(key, cut) {
  cuts.delete(key);
  cuts.set(key, cut);
  if (cuts.size > KEPT) cuts.delete(cuts.keys().next().value);
  return cut;
}

function endWorker() {
  worker?.terminate();
  worker = null;
}

/** From now on every figure is cut on the spot, also those that the worker still owes. */
function giveUpOnWorker(reason) {
  console.warn('Figures are cut without a worker:', reason);
  canWorkerPaint = false;
  waiting.clear();
  endWorker();
}

function receive({ data: { id: key, error, rows, width, height, buffer } }) {
  if (!waiting.delete(key)) return;
  if (error) {
    giveUpOnWorker(error);
    return;
  }
  const canvas = createCanvas(width, height);
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buffer), width, height), 0, 0);
  keep(key, { canvas, rows });
  if (waiting.size === 0) idleTimer = setTimeout(endWorker, WORKER_IDLE_MS);
}

function startWorker() {
  const started = new Worker(new URL('./figureCutWorker.js', import.meta.url), { type: 'module' });
  started.addEventListener('message', receive);
  started.addEventListener('error', ({ message }) => giveUpOnWorker(message));
  return started;
}

async function order(key, source, rig, load) {
  waiting.add(key);
  clearTimeout(idleTimer);
  try {
    const pictures = await Promise.all([source, load].map((picture) => picture && createImageBitmap(picture)));
    if (!waiting.has(key)) return;
    worker ??= startWorker();
    worker.postMessage({ id: key, source: pictures[0], rig, load: pictures[1] }, pictures.filter(Boolean));
  } catch (err) {
    giveUpOnWorker(err?.message);
  }
}

/** The sheet with the parts of a figure, { canvas, rows }, or null while it is being cut: ask again in the next frame. */
export function getFigureCut(source, rig, load) {
  const key = `${idOf(source)}:${idOf(rig)}:${idOf(load)}`;
  if (cuts.has(key)) return keep(key, cuts.get(key));
  if (!canWorkerPaint) return keep(key, cutFigure(source, rig, load));
  if (!waiting.has(key)) order(key, source, rig, load);
  return null;
}

/** Whether somebody's cut is still on its way. */
export const isCutting = () => waiting.size > 0;
