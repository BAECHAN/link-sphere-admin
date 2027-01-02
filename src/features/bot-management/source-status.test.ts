import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SourceSort } from './bot-search';
import {
  describeLastCrawl,
  type FeedSource,
  matchesQuery,
  sortSources,
  statusOf,
} from './source-status';

const source = (changes: Partial<FeedSource> = {}): FeedSource => ({
  id: 'id',
  name: '출처',
  url: 'https://blog.example.com/rss',
  botId: 'bot',
  enabled: true,
  createdAt: '2026-09-03T07:28:14Z',
  lastFetchedAt: '2026-12-21T22:00:00Z',
  lastError: null,
  lastErrorAt: null,
  postCount: 0,
  lastPostedAt: null,
  ...changes,
});
const failure = { lastError: '피드가 HTTP 403로 답함', lastErrorAt: '2026-12-25T22:00:00Z' };

describe('statusOf', () => {
  it.each([
    ['읽었고 오류가 없으면 정상', {}, 'OK'],
    ['한 번도 읽지 않았으면 아직 안 읽음', { lastFetchedAt: null }, 'UNREAD'],
    ['전에 읽었어도 마지막에 실패했으면 읽기 실패', failure, 'FAILED'],
    ['꺼 두었으면 오류가 있어도 꺼짐', { ...failure, enabled: false }, 'DISABLED'],
  ])('%s', (_, changes, expected) => {
    expect(statusOf(source(changes))).toBe(expected);
  });
});

describe('describeLastCrawl', () => {
  // 올해가 아닌 날짜에는 연도가 붙으므로 오늘을 정해 둔다
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T00:00:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['정상이면 읽은 때', {}, ['12월 22일 07:00']],
    [
      '실패했으면 실패한 때와 언제까지 읽혔는지',
      failure,
      ['12월 26일 07:00 실패', '12월 22일 07:00까지 성공'],
    ],
    [
      '처음부터 실패했으면 성공한 적이 없다고',
      { ...failure, lastFetchedAt: null },
      ['12월 26일 07:00 실패', '성공한 적 없음'],
    ],
    [
      '실패한 시각을 모르면 언제까지 읽혔는지만',
      { ...failure, lastErrorAt: null },
      ['12월 22일 07:00까지 성공'],
    ],
    ['아직 안 읽었으면 아무것도', { lastFetchedAt: null }, []],
    ['꺼 두었으면 끄기 전에 읽은 때', { ...failure, enabled: false }, ['12월 22일 07:00']],
  ])('%s 알린다', (_, changes, expected) => {
    expect(describeLastCrawl(source(changes))).toEqual(expected);
  });
});

describe('sortSources', () => {
  const names = (sources: FeedSource[]) => sources.map(({ name }) => name);
  const sources = [
    source({ id: '1', name: '꺼짐', enabled: false, createdAt: '2026-12-01T00:00:00Z' }),
    source({ id: '2', name: '정상 나', lastPostedAt: '2026-12-10T00:00:00Z' }),
    source({ id: '3', name: '정상 가', lastFetchedAt: '2026-12-20T22:00:00Z' }),
    source({ id: '4', name: '안 읽음', lastFetchedAt: null, createdAt: '2026-12-23T00:00:00Z' }),
    source({ id: '5', name: '실패', ...failure, lastPostedAt: '2026-12-05T00:00:00Z' }),
  ];

  it.each<[SourceSort, string[]]>([
    ['LATEST', ['안 읽음', '꺼짐', '실패', '정상 가', '정상 나']],
    ['OLDEST', ['실패', '정상 가', '정상 나', '꺼짐', '안 읽음']],
    ['NAME', ['꺼짐', '실패', '안 읽음', '정상 가', '정상 나']],
    ['NAME_REVERSED', ['정상 나', '정상 가', '안 읽음', '실패', '꺼짐']],
    ['STATUS', ['실패', '안 읽음', '정상 가', '정상 나', '꺼짐']],
    ['STATUS_REVERSED', ['꺼짐', '정상 가', '정상 나', '안 읽음', '실패']],
    // 실패한 출처는 성공한 때가 아니라 실패한 때로 줄 세운다. 아직 안 읽은 출처는 늘 맨 뒤다
    ['CRAWL_LATEST', ['실패', '꺼짐', '정상 나', '정상 가', '안 읽음']],
    ['CRAWL_OLDEST', ['정상 가', '꺼짐', '정상 나', '실패', '안 읽음']],
    ['POST_LATEST', ['정상 나', '실패', '꺼짐', '안 읽음', '정상 가']],
    ['POST_OLDEST', ['실패', '정상 나', '꺼짐', '안 읽음', '정상 가']],
  ])('%s로 늘어놓고, 값이 같으면 이름순이다', (sort, expected) => {
    expect(names(sortSources(sources, sort))).toEqual(expected);
  });

  it('상태로 줄 세우면 방금 켜거나 끈 출처는 바뀌기 전 자리에 둔다', () => {
    expect(names(sortSources(sources, 'STATUS', { 1: 'FAILED' }))).toEqual([
      '꺼짐',
      '실패',
      '안 읽음',
      '정상 가',
      '정상 나',
    ]);
  });
});

describe('matchesQuery', () => {
  const chrome = source({ name: 'Chrome 블로그', url: 'https://developer.example.com/feed.xml' });

  it.each([
    ['이름의 일부', '블로그', true],
    ['주소의 일부', 'example.com/feed', true],
    ['대소문자가 다른 말', 'chROME', true],
    ['어디에도 없는 말', '유튜브', false],
  ])('%s로 찾는다', (_, query, expected) => {
    expect(matchesQuery(chrome, query)).toBe(expected);
  });
});
