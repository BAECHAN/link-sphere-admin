import { expect, it } from 'vitest';

import { type BotSearch, toBotSearch } from './bot-search';

it.each<{ name: string; search: Record<string, unknown>; expected: BotSearch }>([
  {
    name: '봇과 정렬을 읽는다',
    search: { bot: 'a', sort: 'STATUS' },
    expected: { bot: 'a', sort: 'STATUS' },
  },
  {
    name: '검색하면 모든 출처에서 찾으므로 봇은 버린다',
    search: { bot: 'a', q: ' 블로그 ', sort: 'NAME' },
    expected: { q: '블로그', sort: 'NAME' },
  },
  { name: '숫자만 적힌 검색어도 글자로 읽는다', search: { q: 2026 }, expected: { q: '2026' } },
  { name: '빈 검색어는 버린다', search: { bot: 'a', q: '  ' }, expected: { bot: 'a' } },
  { name: '기본 정렬은 적지 않는다', search: { sort: 'LATEST' }, expected: {} },
  { name: '모르는 정렬은 버린다', search: { sort: 'unknown', bot: 1 }, expected: {} },
])('$name', ({ search, expected }) => {
  expect(toBotSearch(search)).toEqual(expected);
});
