import { describe, expect, it } from 'vitest';

import { describeLastCrawl, type FeedSource, sortSources, statusOf } from './source-status';

const source = (changes: Partial<FeedSource> = {}): FeedSource => ({
  id: 'id',
  name: '출처',
  url: 'https://blog.example.com/rss',
  botId: 'bot',
  enabled: true,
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
  it.each([
    ['정상이면 읽은 날', {}, ['12월 22일']],
    ['실패했으면 실패한 날과 언제까지 읽혔는지', failure, ['12월 26일 실패', '12월 22일까지 성공']],
    [
      '처음부터 실패했으면 성공한 적이 없다고',
      { ...failure, lastFetchedAt: null },
      ['12월 26일 실패', '성공한 적 없음'],
    ],
    [
      '실패한 시각을 모르면 언제까지 읽혔는지만',
      { ...failure, lastErrorAt: null },
      ['12월 22일까지 성공'],
    ],
    ['아직 안 읽었으면 아무것도', { lastFetchedAt: null }, []],
    ['꺼 두었으면 끄기 전에 읽은 날', { ...failure, enabled: false }, ['12월 22일']],
  ])('%s 알린다', (_, changes, expected) => {
    expect(describeLastCrawl(source(changes))).toEqual(expected);
  });
});

describe('sortSources', () => {
  const names = (sources: FeedSource[]) => sources.map(({ name }) => name);
  const sources = [
    source({ id: '1', name: '꺼짐', enabled: false }),
    source({ id: '2', name: '정상 나' }),
    source({ id: '3', name: '정상 가' }),
    source({ id: '4', name: '안 읽음', lastFetchedAt: null }),
    source({ id: '5', name: '실패', ...failure }),
  ];

  it('손볼 것부터, 같은 상태면 이름순으로 늘어놓는다', () => {
    expect(names(sortSources(sources))).toEqual(['실패', '안 읽음', '정상 가', '정상 나', '꺼짐']);
  });

  it('방금 켜거나 끈 출처는 바뀌기 전 자리에 둔다', () => {
    expect(names(sortSources(sources, { 1: 'FAILED' }))).toEqual([
      '꺼짐',
      '실패',
      '안 읽음',
      '정상 가',
      '정상 나',
    ]);
  });
});
