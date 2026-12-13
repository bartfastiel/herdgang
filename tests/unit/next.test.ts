import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeNext } from '../../src/next.ts';

const O = 'https://app.example.org';

test('after signing in: pages of this app only', () => {
  assert.equal(safeNext('/', O), O + '/');
  assert.equal(safeNext('/a/b?c=1#d', O), O + '/a/b?c=1#d');
  for (const v of [null, '', 'a', 'https://evil.example/', 'javascript:alert(1)', '/login/', '/login/?next=/', '//evil.example', '/\\evil.example', '/\t/evil.example', '/\n/evil.example', '/\\/evil.example'])
    assert.equal(safeNext(v, O), '/', JSON.stringify(v));
  // dot segments collapse to a path with two slashes: stays on this origin because the result is absolute
  assert.equal(new URL(safeNext('/.//evil.example', O), O).origin, O);
});
