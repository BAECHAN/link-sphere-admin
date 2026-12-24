import { useState } from 'react';

/** 한 쪽에 볼 글 수. 가장 큰 값은 서버가 한 번에 다시 맡아 주는 최대 수와 같아 한 쪽을 모두 고를 수 있다. */
export const PAGE_SIZES = [10, 50] as const;

export type PageSize = (typeof PAGE_SIZES)[number];

const PAGE_SIZE_KEY = 'post-page-size';

/** 고른 개수를 이 브라우저에 기억한다. 고르지 않았거나 모르는 값이면 10개다. */
export function usePageSize() {
  const [pageSize, setPageSize] = useState<PageSize>(readPageSize);
  const changePageSize = (next: PageSize) => {
    localStorage.setItem(PAGE_SIZE_KEY, String(next));
    setPageSize(next);
  };

  return [pageSize, changePageSize] as const;
}

const readPageSize = () =>
  PAGE_SIZES.find((size) => String(size) === localStorage.getItem(PAGE_SIZE_KEY)) ?? 10;

/** 보기 개수를 바꾼 뒤, 보던 첫 글이 들어 있는 쪽 */
export const pageAfterResize = (page: number, from: PageSize, to: PageSize) =>
  Math.floor(((page - 1) * from) / to) + 1;
