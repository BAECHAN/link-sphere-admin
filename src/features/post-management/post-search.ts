import type { paths } from '@/api/openapi.gen';

import type { ListedStatus } from './status';

export type TabId = 'retryable' | 'held' | 'blocked' | 'done';

export type PostSort = NonNullable<
  NonNullable<paths['/admin/post']['get']['parameters']['query']>['sort']
>;

export const SORT_LABELS: Record<PostSort, string> = {
  LATEST: '올린 날 최신순',
  OLDEST: '올린 날 오래된순',
  ANALYSIS_LATEST: '마지막 분석 최신순',
  ANALYSIS_OLDEST: '마지막 분석 오래된순',
};
export const SORTS = Object.keys(SORT_LABELS) as PostSort[];

type Tab = {
  label: string;
  statuses: ListedStatus[];
  /** 정렬을 고르지 않았을 때의 순서 */
  defaultSort: PostSort;
};

// 결과를 보는 탭은 방금 분석한 글부터 보여 준다. 맡길 글을 고르는 탭은 분석한 적 없는 글이 많아 올린 날로 줄 세운다
export const TABS: Record<TabId, Tab> = {
  retryable: {
    label: '재분석 가능',
    defaultSort: 'LATEST',
    statuses: ['FAILED', 'SUMMARY_MISSING', 'NOT_ANALYZED', 'STALLED'],
  },
  // 또 돌려도 링크가 안 열리기 쉽다. 사이트가 접속을 풀 수 있어 다시 돌리는 것은 막지 않는다
  held: { label: '재분석 보류', statuses: ['UNREACHABLE'], defaultSort: 'ANALYSIS_LATEST' },
  blocked: {
    label: '재분석 불가',
    statuses: ['PROCESSING', 'INSUFFICIENT_CONTENT'],
    defaultSort: 'ANALYSIS_LATEST',
  },
  done: { label: '분석 완료', statuses: ['COMPLETED'], defaultSort: 'ANALYSIS_LATEST' },
};
export const TAB_IDS = Object.keys(TABS) as TabId[];

/** 주소에 남는 조건. 비어 있으면 전체 탭의 첫 쪽이다. */
export type PostSearch = {
  tab?: TabId;
  /** 탭 안에서 하나만 볼 때 */
  status?: ListedStatus;
  /** 검색어. 있으면 탭과 상관없이 모든 글에서 찾는다 */
  q?: string;
  /** 고른 정렬. 그 탭의 기본 정렬이면 적지 않는다 */
  sort?: PostSort;
  /** 2쪽부터 적는다 */
  page?: number;
};

/** 지금 목록의 순서. 전체 탭과 검색은 올린 날 최신순이 기본이다. */
export const sortOf = ({ tab, sort }: PostSearch): PostSort =>
  sort ?? (tab ? TABS[tab].defaultSort : 'LATEST');

/** 서버가 쪽 번호로 받는 가장 큰 수 */
const MAX_PAGE = 2_147_483_647;

/**
 * 주소창의 값이라 아무 글자나 올 수 있다. 모르는 값은 버린다. 라우터가 이 결과를 원래 값 위에 덮어쓰므로, 버릴 값도 빼지 않고
 * undefined로 돌려준다.
 */
export function toPostSearch(search: Record<string, unknown>): PostSearch {
  // 숫자만 적힌 검색어는 라우터가 숫자로 읽어 준다
  const q = ['string', 'number'].includes(typeof search.q) ? String(search.q).trim() : '';
  const page =
    Number.isInteger(search.page) && Number(search.page) > 1
      ? Math.min(Number(search.page), MAX_PAGE)
      : undefined;
  const tab = q ? undefined : TAB_IDS.find((id) => id === search.tab);
  const picked = SORTS.find((item) => item === search.sort);
  const sort = picked === sortOf({ tab }) ? undefined : picked;

  if (q) {
    return { q, sort, page, tab, status: undefined };
  }

  const status = tab && TABS[tab].statuses.find((item) => item === search.status);

  return { tab, status, sort, page, q: undefined };
}
