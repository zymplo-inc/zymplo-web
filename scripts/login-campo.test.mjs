// The phone field of the sign-in pages. es, pt and en render the same component.
// The pattern is read from the source and compiled the way browsers do (flag v).
// It has backslashes, and the build drops them from a literal attribute (the browser
// then ignored the whole pattern), so it must be passed as an expression. When dist/
// exists, the built pages must carry the very same pattern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const files = ['src/components/Login/Login.astro'];
const pages = ['src/pages/app/login.astro', 'src/pages/pt/app/login.astro', 'src/pages/en/app/login.astro'];
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const pattern = (file) => {
  const source = read(file);
  assert.match(source, /<input[^>]*id="phone"[^>]*pattern=\{phonePattern\}/, 'passed as an expression');
  return source.match(/const phonePattern = String\.raw`([^`$]*)`;/)[1];
};

for (const file of files) {
  test(`phone pattern in ${file}`, () => {
    const p = pattern(file);
    const re = new RegExp(`^(?:${p})$`, 'v');
    const digits = (n) => '9'.repeat(n);
    for (const good of [digits(8), digits(15), '+' + digits(13), '+00 00 00000 0000', ` ${digits(10)} `]) {
      assert.ok(re.test(good), `accepts "${good}"`);
    }
    for (const bad of ['abc', '1', digits(7), digits(16), '++' + digits(10), digits(5) + '+' + digits(5), digits(8) + 'a', '+        ']) {
      assert.ok(!re.test(bad), `rejects "${bad}"`);
    }
  });

  // The way people write or paste a number (made-up, after the placeholder).
  test(`usual ways of writing a number in ${file}`, () => {
    const re = new RegExp(`^(?:${pattern(file)})$`, 'v');
    const nbsp = '\u00a0';
    for (const good of [
      '+55 11 90000-0000',
      '(11) 90000 0000',
      '+55 (11) 900000000',
      '+55.11.90000.0000',
      ['+55', '11', '90000', '0000'].join(nbsp),
      '+5511900000000',
      '(+55) 11 90000-0000',
    ]) {
      assert.ok(re.test(good), `accepts "${good}"`);
    }
    for (const bad of ['', '()-. ', '(11) 9000-0', '+55 (11) 90000-0000 0000', '+55 11 9000a-0000', '55/11/900000000', '55+11 900000000']) {
      assert.ok(!re.test(bad), `rejects "${bad}"`);
    }
  });

  test(`${file} sends digits only and says why it refuses`, () => {
    const source = read(file);
    const clean = source.match(/const phone = field\.value\.replace\(\/(.+)\/g, ''\);/);
    assert.ok(clean, 'cleans the value of the field');
    assert.equal('+55 (11) 90000-0000.\u00a0'.replace(new RegExp(clean[1], 'g'), ''), '5511900000000');
    assert.match(source, /body: JSON\.stringify\(\{ wa_id: phone \}\)/);
    assert.match(source, /data-invalid=\{t\.invalid\}/);
    assert.match(source, /field\.setCustomValidity\(t\.invalid\)/);
  });
}

for (const page of pages) {
  test(`${page} has its own text for a refused number`, () => {
    const texts = pages.map((p) => read(p).match(/\n  invalid: '([^'\n]+)',/)?.[1]);
    assert.ok(texts[pages.indexOf(page)], 'has the text');
    assert.equal(new Set(texts).size, pages.length, 'one per language');
  });

  const built = new URL(`../dist/${page.replace('src/pages/', '').replace('.astro', '/index.html')}`, import.meta.url);
  test(`${page} built with the same pattern`, { skip: !existsSync(built) && 'no dist/' }, () => {
    const html = readFileSync(built, 'utf8');
    const out = html.match(/<input[^>]*id="phone"[^>]*pattern="([^"]*)"/)[1];
    assert.equal(out, pattern(files[0]));
  });
}

// A page with its own field would escape the check above.
for (const page of pages) {
  test(`${page} takes the field from the component`, () => {
    const source = read(page);
    assert.match(source, /^import Login from '@components\/Login\/Login\.astro';$/m);
    assert.match(source, /^<Login [^\n]*\/>$/m);
    assert.ok(!/<(input|form|script)\b/i.test(source), 'no field, form or script of its own');
  });
}
