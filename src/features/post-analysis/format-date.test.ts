import { expect, it } from 'vitest';

import { formatDate } from './format-date';

const now = new Date('2026-12-23T00:00:00Z');

it('한국 시각의 날짜로 적고, 올해가 아니면 연도를 붙인다', () => {
  expect(formatDate('2026-12-01T16:00:00Z', now)).toBe('12월 2일');
  expect(formatDate('2025-12-31T14:59:00Z', now)).toBe('2025년 12월 31일');
  expect(formatDate('2025-12-31T15:00:00Z', now)).toBe('1월 1일');
});
