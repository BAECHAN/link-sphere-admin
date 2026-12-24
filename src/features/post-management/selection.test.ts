import { expect, it } from 'vitest';

import { toggleAll, toggleOne } from './selection';
import type { Post, PostStatus } from './status';

const post = (id: string, status: PostStatus): Post => ({
  id,
  status,
  isPrivate: false,
  hasSummary: false,
  createdAt: '2026-12-01T00:00:00Z',
  analysisLogs: [],
});
const posts = [
  post('1', 'PROCESSING'),
  post('2', 'FAILED'),
  post('3', 'COMPLETED'),
  post('4', 'STALLED'),
];

it('한꺼번에 고르면 돌릴 수 있는 글만 고른다', () => {
  expect(toggleAll(posts, [])).toEqual(['2', '4']);
});

it('하나라도 골랐으면 한꺼번에 푼다', () => {
  expect(toggleAll(posts, ['2'])).toEqual([]);
});

it('하나씩 고르고 푼다', () => {
  expect(toggleOne(['1'], '2')).toEqual(['1', '2']);
  expect(toggleOne(['1', '2'], '1')).toEqual(['2']);
});
