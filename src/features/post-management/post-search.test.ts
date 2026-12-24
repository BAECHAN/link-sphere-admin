import { expect, it } from 'vitest';

import { toPostSearch } from './post-search';

/** 라우터는 주소에 있던 값 위에 이 결과를 덮어쓴다. 결과에 없는 이름은 주소의 값이 그대로 남는다. */
const read = (search: Record<string, unknown>) => ({ ...search, ...toPostSearch(search) });

it.each([
  { name: '탭과 상태와 쪽을 읽는다', search: { tab: 'retryable', status: 'STALLED', page: 3 } },
  { name: '검색어와 쪽을 읽는다', search: { q: '텍사스', page: 2 } },
  { name: '정렬을 읽는다', search: { tab: 'done', sort: 'OLDEST' } },
  { name: '검색에서도 정렬을 읽는다', search: { q: '텍사스', sort: 'ANALYSIS_LATEST' } },
])('$name', ({ search }) => {
  expect(read(search)).toEqual(search);
});

it.each([
  { name: '모르는 탭', search: { tab: 'unknown', status: 'FAILED' } },
  { name: '빈 검색어와 모르는 탭', search: { q: ' ', tab: 'unknown' } },
  { name: '탭 없이 적은 상태', search: { status: 'FAILED' } },
  { name: '첫 쪽', search: { page: 1 } },
  { name: '0쪽', search: { page: 0 } },
  { name: '소수인 쪽', search: { page: 2.5 } },
  { name: '글자로 적은 쪽', search: { page: '2쪽' } },
  { name: '빈 검색어', search: { q: '  ' } },
  { name: '모르는 정렬', search: { sort: 'latest' } },
  { name: '전체 탭의 기본 정렬', search: { sort: 'LATEST' } },
])('버린다: $name', ({ search }) => {
  expect(read(search)).toEqual({});
});

it('탭에 없는 상태는 버리고 탭은 남긴다', () => {
  expect(read({ tab: 'done', status: 'FAILED' })).toEqual({ tab: 'done' });
});

it('기본 정렬은 탭마다 다르고, 주소에 적혀 있으면 버린다', () => {
  expect(read({ tab: 'done', sort: 'ANALYSIS_LATEST' })).toEqual({ tab: 'done' });
  expect(read({ tab: 'done', sort: 'LATEST' })).toEqual({ tab: 'done', sort: 'LATEST' });
  expect(read({ q: '글', sort: 'LATEST' })).toEqual({ q: '글' });
});

it('검색하면 모든 글에서 찾으므로 탭과 상태는 버린다', () => {
  expect(read({ q: '글', tab: 'done', status: 'COMPLETED' })).toEqual({ q: '글' });
  expect(read({ q: '글', tab: 'unknown' })).toEqual({ q: '글' });
});

it('숫자만 적힌 검색어도 글자로 읽는다', () => {
  expect(read({ q: 2026 })).toEqual({ q: '2026' });
});

it('서버가 받을 수 없게 큰 쪽은 받을 수 있는 가장 큰 쪽으로 읽는다', () => {
  expect(read({ page: 99_999_999_999 })).toEqual({ page: 2_147_483_647 });
});
