const TABS = ['appeals', 'done'] as const;

/** 처리할 신고는 id가 없다 */
export type ReportTab = (typeof TABS)[number];

/** 주소에 남는 조건. 비어 있으면 처리할 신고의 첫 쪽이다. */
export type ReportSearch = { tab?: ReportTab; page?: number };

/** 주소창의 값이라 아무 글자나 올 수 있다. */
export function toReportSearch(search: Record<string, unknown>): ReportSearch {
  const page = Number(search.page);

  return {
    tab: TABS.find((tab) => tab === search.tab),
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  };
}
