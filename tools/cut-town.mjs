// Optional tool, only for whoever adds or changes a town: cuts its painting into the layers the game shows in depth.
//
//   node tools/cut-town.mjs <cityId>                          cuts the town and saves assets/towns/<cityId>*
//   node tools/cut-town.mjs <cityId> --look=<folder>          also saves pictures for checking the result
//   node tools/cut-town.mjs <cityId> --look=<folder> --only=<name>,<name>   close-ups of these things; saves no assets
//   node tools/cut-town.mjs <cityId> --crop=<x0>,<y0>,<x1>,<y1> --look=<folder>   part of the painting, enlarged, with a
//                                                             grid in percent and all outlines: to read coordinates
//
// Outlines come from src/data/towns. Run it again after changing `things`, `ground`, `rim`, `erase` or `patches`; a test
// reminds you. The painting itself is never changed. Needs an installed Chrome, Edge or Chromium.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../tests/browser/driver.mjs';
import { serve } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [cityId, ...options] = process.argv.slice(2);
const option = (name) => options.find((o) => o.startsWith(`--${name}=`))?.slice(name.length + 3);
const look = option('look');
const only = option('only')?.split(',');
const crop = option('crop')?.split(',').map(Number);

// Ends by itself and closes its browser; an outside `timeout` would leave the browser running.
setTimeout(() => {
  console.log('Gave up: this took too long.');
  process.exit(1);
}, 240_000).unref();

const server = await serve(0);
const browser = await launchBrowser({ width: 900, height: 600 });
try {
  const page = await browser.newPage();
  await page.goto(`${server.url}/index.html`);
  const save = async (folder, files) => {
    await mkdir(folder, { recursive: true });
    for (const [name, data] of Object.entries(files)) {
      const file = path.join(folder, name);
      await writeFile(file, data.startsWith('data:') ? Buffer.from(data.split(',')[1], 'base64') : data);
      console.log(file.startsWith(root) ? path.relative(root, file) : file);
    }
  };
  if (crop) {
    const picture = await page.eval(async (id, box) => (await import('/tools/cutViews.js')).viewCrop(id, box), cityId, crop);
    await save(look ?? '.', { [`${cityId}-crop.jpg`]: picture });
  } else {
    const { files, views, empty, seconds } = await page.eval(
      async (id, wish) => (await import('/tools/cutViews.js')).cutAndView(id, wish), cityId, { look: !!look, only }
    );
    console.log(`Cut in ${seconds} seconds.`);
    if (empty.length) console.log(`Nothing was left of: ${empty.join(', ')}. Small things need a smaller \`edge\`, down to 0.`);
    if (!only) await save(path.join(root, 'assets', 'towns'), files);
    if (look) await save(look, views);
  }
  const problems = page.log.errors;
  if (problems.length) console.log(`PROBLEMS:\n${problems.join('\n')}`);
} finally {
  await browser.close();
}
process.exit(); // without waiting for connections that the browser left open
