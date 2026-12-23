import { expect, it } from 'vitest';

import { toRedirectPath } from './redirect-path';

it.each(['/', '/posts?status=FAILED', '/a//b'])('이 사이트의 경로는 받는다: %s', (path) => {
  expect(toRedirectPath(path)).toBe(path);
});

it.each([
  'https://other.example',
  '//other.example',
  '/\\other.example',
  '/\t/other.example',
  '/\n/other.example',
  'javascript:alert(1)',
  'posts',
  '',
  undefined,
  1,
])('다른 사이트로 갈 수 있는 값은 버린다: %s', (value) => {
  expect(toRedirectPath(value)).toBeUndefined();
});
