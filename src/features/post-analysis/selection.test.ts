import { expect, it } from 'vitest';

import type { AIStatus, PostAIStatusItem } from './ai-status';
import { toggleAll, toggleOne } from './selection';

const item = (id: number, status: AIStatus = 'FAILED'): PostAIStatusItem => ({
  id: String(id),
  status,
  isPrivate: false,
  createdAt: '2026-12-01T00:00:00Z',
});
const items = [item(0, 'PROCESSING'), ...Array.from({ length: 12 }, (_, index) => item(index + 1))];

it('한꺼번에 고르면 처리 중인 글을 빼고 위에서부터 10건만 고른다', () => {
  expect(toggleAll(items, [])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
});

it('하나라도 골랐으면 한꺼번에 푼다', () => {
  expect(toggleAll(items, ['3'])).toEqual([]);
});

it('하나씩 고르고 푼다', () => {
  expect(toggleOne(['1'], '2')).toEqual(['1', '2']);
  expect(toggleOne(['1', '2'], '1')).toEqual(['2']);
});
