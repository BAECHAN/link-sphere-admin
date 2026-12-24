import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { pageAfterResize, usePageSize } from './page-size';

afterEach(() => localStorage.clear());

it.each([
  { page: 1, from: 10, to: 50, expected: 1 },
  { page: 5, from: 10, to: 50, expected: 1 },
  { page: 6, from: 10, to: 50, expected: 2 },
  { page: 9, from: 10, to: 50, expected: 2 },
  { page: 1, from: 50, to: 10, expected: 1 },
  { page: 2, from: 50, to: 10, expected: 6 },
] as const)(
  '$from개씩 $page쪽을 보다 $to개씩 보면 보던 첫 글이 있는 $expected쪽을 연다',
  ({ page, from, to, expected }) => {
    expect(pageAfterResize(page, from, to)).toBe(expected);
  }
);

it('고르지 않았으면 10개, 골랐으면 다음에 열 때도 그 개수다', () => {
  const { result } = renderHook(usePageSize);

  expect(result.current[0]).toBe(10);
  act(() => result.current[1](50));
  expect(result.current[0]).toBe(50);
  expect(renderHook(usePageSize).result.current[0]).toBe(50);
});

it.each(['', '25', '100', 'abc'])('저장된 값이 "%s"이면 10개씩 본다', (stored) => {
  // 어떤 이름으로 저장하는지 알아내 그 자리에 이상한 값을 넣는다
  const { result } = renderHook(usePageSize);

  act(() => result.current[1](50));
  localStorage.setItem(localStorage.key(0) ?? '', stored);

  expect(renderHook(usePageSize).result.current[0]).toBe(10);
});
