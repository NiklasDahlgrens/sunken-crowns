// Static checks over the module graph: a broken import, a wrong letter case in a file name or a missing
// asset fails here instead of showing up as a 404 or a blank page in the browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'index.html';

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const listFiles = (dir, extension) =>
  fs
    .readdirSync(path.join(ROOT, dir), { recursive: true })
    .map((file) => `${dir}/${file.replaceAll('\\', '/')}`)
    .filter((file) => file.endsWith(extension));

/** Compares every path segment with the name on disk, because most web servers are case-sensitive. */
function existsExactly(file) {
  let dir = ROOT;
  return path.posix
    .normalize(file)
    .split('/')
    .every((name) => {
      const found = fs.existsSync(dir) && fs.readdirSync(dir).includes(name);
      dir = path.join(dir, name);
      return found;
    });
}

const modules = listFiles('src', '.js');

/** [{ specifier, names }] for static and dynamic imports and re-exports; `names` are the bindings asked for. */
function importsOf(file) {
  const text = read(file);
  const found = [];
  const statement = /^\s*(?:import|export)\s+(?:([\w$*{}\s,]+?)\s+from\s+)?['"]([^'"]+)['"]/gm;
  for (const [, clause = '', specifier] of text.matchAll(statement)) {
    const [, braces = ''] = clause.match(/\{([^}]*)\}/) || [];
    const names = braces
      .split(',')
      .map((name) => name.trim().split(/\s+as\s+/)[0])
      .filter(Boolean);
    const defaultName = clause.replace(/\{[^}]*\}/, '').replace(/\*\s+as\s+\S+/, '').replace(',', '').trim();
    if (defaultName) names.push('default');
    found.push({ specifier, names });
  }
  for (const [, specifier] of text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    found.push({ specifier, names: [] });
  }
  return found;
}

function exportsOf(file) {
  const text = read(file);
  const declared = text.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm);
  const names = new Set([...declared].map((match) => match[1]));
  for (const [, list] of text.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const name of list.split(',')) names.add(name.trim().split(/\s+as\s+/).pop());
  }
  if (/^export\s+default\b/m.test(text)) names.add('default');
  return names;
}

const isRelative = (specifier) => specifier.startsWith('.');
const resolveFrom = (file, specifier) => path.posix.join(path.posix.dirname(file), specifier);

test('every import points to an existing file and an exported name', () => {
  const problems = [];
  for (const file of modules) {
    for (const { specifier, names } of importsOf(file)) {
      if (!isRelative(specifier)) continue;
      const target = resolveFrom(file, specifier);
      if (!existsExactly(target)) {
        problems.push(`${file} imports ${specifier}, which does not exist`);
        continue;
      }
      const available = exportsOf(target);
      for (const name of names) {
        if (!available.has(name)) problems.push(`${file} imports ${name}, which ${target} does not export`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('every module is used by the page', () => {
  const entries = [...read(PAGE).matchAll(/(?:src=|import\(\s*|import\s+)["']\.?\/?(src\/[^"']+\.js)["']/g)];
  const reached = new Set();
  const queue = entries.map((match) => match[1]);
  while (queue.length > 0) {
    const file = queue.pop();
    if (reached.has(file)) continue;
    reached.add(file);
    for (const { specifier } of importsOf(file)) {
      if (isRelative(specifier)) queue.push(resolveFrom(file, specifier));
    }
  }
  assert.ok(entries.length > 0, 'index.html loads no module');
  assert.deepEqual(modules.filter((file) => !reached.has(file)), []);
});

test('every asset named in the page, the styles and the code exists', () => {
  const files = [PAGE, 'styles.css', ...listFiles('styles', '.css'), ...modules];
  const missing = files.flatMap((file) =>
    [...read(file).matchAll(/assets\/[\w./-]+\.(?:jpe?g|png|webp|svg|mp3|ogg)/g)]
      .map((match) => match[0])
      .filter((asset) => !existsExactly(asset))
      .map((asset) => `${file}: ${asset}`)
  );
  assert.deepEqual(missing, []);
});

test('the page links only to files that exist', () => {
  const links = [...read(PAGE).matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  assert.ok(links.length > 0);
  assert.deepEqual(links.filter((link) => !existsExactly(link)), []);
});

test('packages resolve through the import map', (t) => {
  if (!fs.existsSync(path.join(ROOT, 'node_modules/three'))) return t.skip('run npm install first');
  const { imports } = JSON.parse(read(PAGE).match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  const problems = [];
  for (const file of modules) {
    for (const { specifier } of importsOf(file)) {
      if (isRelative(specifier)) continue;
      const prefix = Object.keys(imports).find((key) => key === specifier || (key.endsWith('/') && specifier.startsWith(key)));
      const target = prefix && imports[prefix] + specifier.slice(prefix.length);
      if (!target || !fs.existsSync(path.join(ROOT, target))) problems.push(`${file}: ${specifier}`);
    }
  }
  assert.deepEqual(problems, []);
});
