export const SORT_LABELS = {
  LATEST: '등록 최신순',
  OLDEST: '등록 오래된순',
  NAME: '이름 가나다순',
  NAME_REVERSED: '이름 가나다 역순',
  STATUS: '손볼 상태부터',
  STATUS_REVERSED: '꺼진 출처부터',
  CRAWL_LATEST: '마지막 수집 최신순',
  CRAWL_OLDEST: '마지막 수집 오래된순',
  POST_LATEST: '마지막 글 최신순',
  POST_OLDEST: '마지막 글 오래된순',
};
export type SourceSort = keyof typeof SORT_LABELS;

const SORTS = Object.keys(SORT_LABELS) as SourceSort[];

/** 주소에 남는 조건. 비어 있으면 모든 봇의 출처를 등록 최신순으로 본다. */
export type BotSearch = {
  /** 고른 봇의 id */
  bot?: string;
  /** 검색어. 있으면 봇과 상관없이 모든 출처에서 찾는다 */
  q?: string;
  /** 고른 정렬. 기본 정렬이면 적지 않는다 */
  sort?: SourceSort;
};

export const sortOf = ({ sort = 'LATEST' }: BotSearch) => sort;

/** 주소창의 값이라 아무 글자나 올 수 있다. 없는 봇인지는 목록을 받은 뒤에 안다. */
export function toBotSearch(search: Record<string, unknown>): BotSearch {
  // 숫자만 적힌 검색어는 라우터가 숫자로 읽어 준다
  const q = ['string', 'number'].includes(typeof search.q) ? String(search.q).trim() : '';
  const picked = SORTS.find((item) => item === search.sort);

  return {
    bot: !q && typeof search.bot === 'string' ? search.bot : undefined,
    q: q || undefined,
    sort: picked === sortOf({}) ? undefined : picked,
  };
}
