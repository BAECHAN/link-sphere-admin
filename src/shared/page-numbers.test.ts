import { expect, it } from 'vitest';

import { pageNumbers } from './page-numbers';

it.each([
  [1, 1, 11, [1]],
  [1, 2, 11, [1, 2]],
  [1, 11, 11, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  [1, 12, 11, [1, 2, 3, 4, 5, 6, 7, 8, 9, '…', 12]],
  [6, 12, 11, [1, 2, 3, 4, 5, 6, 7, 8, 9, '…', 12]],
  [7, 12, 11, [1, '…', 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  [12, 12, 11, [1, '…', 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  [10, 20, 11, [1, '…', 7, 8, 9, 10, 11, 12, 13, '…', 20]],
  [3, 7, 7, [1, 2, 3, 4, 5, 6, 7]],
  [1, 11, 7, [1, 2, 3, 4, 5, '…', 11]],
  [1, 12, 7, [1, 2, 3, 4, 5, '…', 12]],
  [4, 12, 7, [1, 2, 3, 4, 5, '…', 12]],
  [5, 12, 7, [1, '…', 4, 5, 6, '…', 12]],
  [8, 12, 7, [1, '…', 7, 8, 9, '…', 12]],
  [9, 12, 7, [1, '…', 8, 9, 10, 11, 12]],
  [12, 12, 7, [1, '…', 8, 9, 10, 11, 12]],
  [10, 20, 7, [1, '…', 9, 10, 11, '…', 20]],
])('%i쪽을 볼 때 %i쪽까지 있으면 %i칸에 %j를 보인다', (current, last, slots, expected) => {
  expect(pageNumbers(current, last, slots)).toEqual(expected);
});

it.each([7, 11])(
  '쪽이 %i칸보다 많으면 어느 쪽을 보든 칸 수가 같고 지금 쪽이 들어 있다',
  (slots) => {
    for (let last = slots + 1; last <= 30; last += 1) {
      for (let current = 1; current <= last; current += 1) {
        const pages = pageNumbers(current, last, slots);

        expect(pages).toHaveLength(slots);
        expect(pages).toContain(current);
        expect(new Set(pages.filter((page) => page !== '…')).size).toBe(
          pages.filter((page) => page !== '…').length
        );
      }
    }
  }
);
