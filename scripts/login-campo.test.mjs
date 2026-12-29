// The phone field of the sign-in pages (es in src/pages, pt and en in the component).
// The pattern is read from the source and compiled the way browsers do (flag v).
// A backslash is refused: the built page came out without it and the browser then
// ignored the whole pattern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = ['src/pages/app/login.astro', 'src/components/Login/Login.astro'];
const pattern = (file) => {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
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

test('both files use the same pattern', () => {
  assert.equal(pattern(files[0]), pattern(files[1]));
});
