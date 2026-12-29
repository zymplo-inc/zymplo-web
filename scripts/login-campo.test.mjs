// The phone field of the sign-in pages. es, pt and en render the same component.
// The pattern is read from the source and compiled the way browsers do (flag v).
// A backslash is refused: the built page came out without it and the browser then
// ignored the whole pattern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = ['src/components/Login/Login.astro'];
const pages = ['src/pages/app/login.astro', 'src/pages/pt/app/login.astro', 'src/pages/en/app/login.astro'];
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const pattern = (file) => {
  const source = read(file);
  return source.match(/<input[^>]*id="phone"[^>]*pattern="([^"]*)"/)[1];
};

for (const file of files) {
  test(`phone pattern in ${file}`, () => {
    const p = pattern(file);
    assert.ok(!p.includes('\\'), 'no backslash');
    const re = new RegExp(`^(?:${p})$`, 'v');
    const digits = (n) => '9'.repeat(n);
    for (const good of [digits(8), digits(15), '+' + digits(13), '+00 00 00000 0000', ` ${digits(10)} `]) {
      assert.ok(re.test(good), `accepts "${good}"`);
    }
    for (const bad of ['abc', '1', digits(7), digits(16), '++' + digits(10), digits(5) + '+' + digits(5), digits(8) + 'a', '+        ']) {
      assert.ok(!re.test(bad), `rejects "${bad}"`);
    }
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
