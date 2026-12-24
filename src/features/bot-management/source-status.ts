import type { BadgeProps } from '@baechan/ui/atoms/badge';

import type { components } from '@/api/openapi.gen';
import { formatDateTime } from '@/shared/format-date';

import type { SourceSort } from './bot-search';

export type FeedSource = components['schemas']['FeedSourceResponse'];
export type SourceStatus = 'FAILED' | 'UNREAD' | 'OK' | 'DISABLED';

type StatusInfo = {
  label: string;
  tone?: BadgeProps['tone'];
};

/** 상태로 줄 세우면 손볼 것부터 이 순서로 나온다. */
export const STATUS_INFO: Record<SourceStatus, StatusInfo> = {
  FAILED: { label: '읽기 실패', tone: 'critical' },
  UNREAD: { label: '아직 안 읽음', tone: 'warning' },
  OK: { label: '정상', tone: 'positive' },
  DISABLED: { label: '꺼짐' },
};
const STATUS_ORDER = Object.keys(STATUS_INFO);

export function statusOf({ enabled, lastError, lastFetchedAt }: FeedSource): SourceStatus {
  if (!enabled) {
    return 'DISABLED';
  }

  // 앞서 읽은 적이 있어도 마지막에 실패했으면 이유가 남아 있다
  if (lastError) {
    return 'FAILED';
  }

  return lastFetchedAt ? 'OK' : 'UNREAD';
}

/**
 * 마지막 수집을 한두 줄로 알린다. 실패했으면 언제까지 읽혔는지도 함께 알린다. 아직 읽지 않았으면 비어 있다.
 * lastFetchedAt은 읽는 데 성공한 시각이라 실패해도 그대로 남는다.
 */
export function describeLastCrawl(source: FeedSource) {
  const { lastFetchedAt, lastErrorAt } = source;

  if (statusOf(source) !== 'FAILED') {
    return lastFetchedAt ? [formatDateTime(lastFetchedAt)] : [];
  }

  const succeeded = lastFetchedAt ? `${formatDateTime(lastFetchedAt)}까지 성공` : '성공한 적 없음';

  // 서버가 실패한 시각을 남기기 전에 난 실패는 언제인지 알 수 없다
  return lastErrorAt ? [`${formatDateTime(lastErrorAt)} 실패`, succeeded] : [succeeded];
}

type Compare = (a: FeedSource, b: FeedSource) => number;

const reverse =
  (compare: Compare): Compare =>
  (a, b) =>
    compare(b, a);
const byName: Compare = (a, b) => a.name.localeCompare(b.name, 'ko');

/** 시각이 없는 출처는 어느 방향이든 맨 뒤에 둔다. 글 관리의 정렬과 같다. */
const byTime =
  (
    timeOf: (source: FeedSource) => string | null | undefined,
    order: 'latest' | 'oldest'
  ): Compare =>
  (a, b) => {
    const [timeA, timeB] = [timeOf(a), timeOf(b)];

    if (!timeA || !timeB) {
      return Number(!timeA) - Number(!timeB);
    }

    const gap = Date.parse(timeA) - Date.parse(timeB);

    return order === 'latest' ? -gap : gap;
  };

const createdAt = (source: FeedSource) => source.createdAt;
const lastPostedAt = (source: FeedSource) => source.lastPostedAt;
/** 마지막 수집 칸의 첫 줄에 보이는 시각 */
const lastCrawledAt = (source: FeedSource) =>
  (statusOf(source) === 'FAILED' && source.lastErrorAt) || source.lastFetchedAt;

/**
 * 고른 순서로 늘어놓는다. 값이 같으면 이름순이다.
 * @param held 방금 켜거나 끈 출처의 바뀌기 전 상태. 상태로 줄 세울 때 누른 줄이 자리를 옮기지 않게 이 상태로 자리를 정한다
 */
export function sortSources(
  sources: FeedSource[],
  sort: SourceSort,
  held: Record<string, SourceStatus> = {}
) {
  const rank = (source: FeedSource) => STATUS_ORDER.indexOf(held[source.id] ?? statusOf(source));
  const byStatus: Compare = (a, b) => rank(a) - rank(b);
  const compares: Record<SourceSort, Compare> = {
    LATEST: byTime(createdAt, 'latest'),
    OLDEST: byTime(createdAt, 'oldest'),
    NAME: byName,
    NAME_REVERSED: reverse(byName),
    STATUS: byStatus,
    STATUS_REVERSED: reverse(byStatus),
    CRAWL_LATEST: byTime(lastCrawledAt, 'latest'),
    CRAWL_OLDEST: byTime(lastCrawledAt, 'oldest'),
    POST_LATEST: byTime(lastPostedAt, 'latest'),
    POST_OLDEST: byTime(lastPostedAt, 'oldest'),
  };

  return sources.toSorted((a, b) => compares[sort](a, b) || byName(a, b));
}

/** 이름이나 주소에 검색어가 들어 있는지. 대소문자는 가리지 않는다. */
export const matchesQuery = ({ name, url }: FeedSource, query: string) =>
  [name, url].some((text) => text.toLowerCase().includes(query.toLowerCase()));
