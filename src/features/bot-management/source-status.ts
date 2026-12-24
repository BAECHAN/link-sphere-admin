import type { BadgeProps } from '@baechan/ui/atoms/badge';

import type { components } from '@/api/openapi.gen';
import { formatDate } from '@/shared/format-date';

export type FeedSource = components['schemas']['FeedSourceResponse'];
export type SourceStatus = 'FAILED' | 'UNREAD' | 'OK' | 'DISABLED';

type StatusInfo = {
  label: string;
  tone?: BadgeProps['tone'];
};

/** 표에는 손볼 것부터 이 순서로 나온다. */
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
 * lastFetchedAt은 읽는 데 성공한 시각이라 실패해도 그대로 남는다. 수집은 늘 아침 7시쯤이라 시각은 적지 않는다.
 */
export function describeLastCrawl(source: FeedSource) {
  const { lastFetchedAt, lastErrorAt } = source;

  if (statusOf(source) !== 'FAILED') {
    return lastFetchedAt ? [formatDate(lastFetchedAt)] : [];
  }

  const succeeded = lastFetchedAt ? `${formatDate(lastFetchedAt)}까지 성공` : '성공한 적 없음';

  // 서버가 실패한 시각을 남기기 전에 난 실패는 언제인지 알 수 없다
  return lastErrorAt ? [`${formatDate(lastErrorAt)} 실패`, succeeded] : [succeeded];
}

/**
 * 손볼 것부터, 같은 상태면 이름순으로 늘어놓는다.
 * @param held 방금 켜거나 끈 출처의 바뀌기 전 상태. 누른 줄이 자리를 옮기지 않게 이 상태로 자리를 정한다
 */
export function sortSources(sources: FeedSource[], held: Record<string, SourceStatus> = {}) {
  const rank = (source: FeedSource) => STATUS_ORDER.indexOf(held[source.id] ?? statusOf(source));

  return sources.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'ko'));
}
