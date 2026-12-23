import { expect, it } from 'vitest';

import { pageNumbers } from './page-numbers';

it.each([
  [1, 1, [1]],
  [1, 2, [1, 2]],
  [1, 12, [1, 2, 3, '…', 12]],
  [3, 12, [1, 2, 3, 4, '…', 12]],
  [4, 12, [1, 2, 3, 4, 5, '…', 12]],
  [6, 12, [1, '…', 5, 6, 7, '…', 12]],
  [12, 12, [1, '…', 10, 11, 12]],
])('%i쪽을 볼 때 %i쪽까지 있으면 %j를 보인다', (current, last, expected) => {
  expect(pageNumbers(current, last)).toEqual(expected);
});
