import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const HTML_PAGES = ['index.html', 'post.html', 'profile.html', 'auth.html'];

/**
 * Recursively collects all file paths under a directory matching an extension.
 */
function collectFiles(dir, ext) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, ext));
    } else if (entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results.sort();
}

test('HTML entry points link to valid CSS and JS assets without legacy paths', () => {
  for (const page of HTML_PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const assetRefs = [
      ...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/g),
      ...html.matchAll(/<script[^>]+src=["']([^"']+)["']/g),
    ].map((match) => match[1]);

    assert.ok(assetRefs.length >= 2, `${page} should include stylesheet and script tags`);

    for (const ref of assetRefs) {
      assert.ok(
        !ref.startsWith('styles/') && !ref.startsWith('javascript/') && !ref.startsWith('assets/'),
        `${page} still references legacy path: ${ref}`,
      );
      assert.ok(fs.existsSync(path.join(ROOT, ref)), `${page} references missing asset: ${ref}`);
    }

    const imgRefs = [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/g)].map((m) => m[1]);
    for (const imgRef of imgRefs) {
      if (/^(?:https?:|data:)/i.test(imgRef)) continue;
      assert.ok(fs.existsSync(path.join(ROOT, imgRef)), `${page} references missing image: ${imgRef}`);
    }
  }
});

test('All JS files under src/js parse as ES modules and resolve relative imports', () => {
  const jsFiles = collectFiles(path.join(ROOT, 'src/js'), '.js');
  assert.equal(jsFiles.length, 15, 'Expected all 15 JS modules under src/js');

  for (const file of jsFiles) {
    const source = fs.readFileSync(file, 'utf8');
    const syntaxCheck = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      input: source,
      encoding: 'utf8',
    });
    assert.equal(
      syntaxCheck.status,
      0,
      `Syntax check failed for ${path.relative(ROOT, file)}: ${syntaxCheck.stderr}`,
    );

    const dir = path.dirname(file);
    for (const match of source.matchAll(/import\s+[^'"]+from\s+['"](\.[^'"]+)['"]/g)) {
      const target = path.resolve(dir, match[1]);
      assert.ok(
        fs.existsSync(target),
        `${path.relative(ROOT, file)} has broken import: ${match[1]}`,
      );
    }
  }
});

test('SCSS compiles cleanly from src/styles/main.scss to src/styles/main.css', () => {
  const sassBin = path.join(ROOT, 'node_modules/sass/sass.js');
  const entryScss = path.join(ROOT, 'src/styles/main.scss');
  const builtCssPath = path.join(ROOT, 'src/styles/main.css');

  const compiled = execFileSync(process.execPath, [sassBin, '--no-source-map', entryScss], {
    encoding: 'utf8',
  });
  assert.ok(compiled.length > 0, 'Compiled CSS output should not be empty');
  assert.ok(fs.existsSync(builtCssPath), 'src/styles/main.css should exist on disk');

  const diskCss = fs.readFileSync(builtCssPath, 'utf8').replace(/\n?\/\*# sourceMappingURL=.*?\*\/\s*$/, '');
  assert.equal(diskCss.trim(), compiled.trim(), 'src/styles/main.css should match compiled SCSS');
});
