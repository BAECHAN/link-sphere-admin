import type { ListedStatus } from './status';

export type TabId = 'retryable' | 'held' | 'blocked' | 'done';

export const TABS: Record<TabId, { label: string; statuses: ListedStatus[] }> = {
  retryable: {
    label: '재분석 가능',
    statuses: ['FAILED', 'SUMMARY_MISSING', 'NOT_ANALYZED', 'STALLED'],
  },
  // 또 돌려도 링크가 안 열리기 쉽다. 사이트가 접속을 풀 수 있어 다시 돌리는 것은 막지 않는다
  held: { label: '재분석 보류', statuses: ['UNREACHABLE'] },
  blocked: { label: '재분석 불가', statuses: ['PROCESSING', 'INSUFFICIENT_CONTENT'] },
  done: { label: '분석 완료', statuses: ['COMPLETED'] },
};
export const TAB_IDS = Object.keys(TABS) as TabId[];

/** 주소에 남는 조건. 비어 있으면 전체 탭의 첫 쪽이다. */
export type PostSearch = {
  tab?: TabId;
  /** 탭 안에서 하나만 볼 때 */
  status?: ListedStatus;
  /** 검색어. 있으면 탭과 상관없이 모든 글에서 찾는다 */
  q?: string;
  /** 2쪽부터 적는다 */
  page?: number;
};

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

  if (q) {
    return { q, page, tab: undefined, status: undefined };
  }

  const tab = TAB_IDS.find((id) => id === search.tab);
  const status = tab && TABS[tab].statuses.find((item) => item === search.status);

  return { tab, status, page, q: undefined };
}
