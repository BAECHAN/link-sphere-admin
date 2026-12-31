import { expect, it } from 'vitest';

import { type ReportSearch, toReportSearch } from './report-search';

it.each<{ name: string; search: Record<string, unknown>; expected: ReportSearch }>([
  {
    name: '탭과 쪽을 읽는다',
    search: { tab: 'done', page: 3 },
    expected: { tab: 'done', page: 3 },
  },
  {
    name: '첫 쪽은 적지 않는다',
    search: { tab: 'appeals', page: 1 },
    expected: { tab: 'appeals' },
  },
  { name: '모르는 탭과 쪽은 버린다', search: { tab: 'open', page: 'x' }, expected: {} },
  { name: '없는 쪽 번호는 버린다', search: { page: -2 }, expected: {} },
])('$name', ({ search, expected }) => {
  expect(toReportSearch(search)).toEqual(expected);
});
