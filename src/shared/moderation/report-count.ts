import { queryOptions, useQuery } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';

/** 처리할 신고, 다시 봐 달라는 요청, 처리한 신고의 수. 메뉴와 신고 화면의 탭이 함께 쓴다. */
export const reportCountQuery = queryOptions({
  queryKey: ['report-count'],
  queryFn: ({ signal }) => dataOf(api.GET('/admin/report/count', { signal })),
});

/** 처리할 일의 수. 아직 모르면 0이다. */
export function useTodoCount() {
  const { data } = useQuery(reportCountQuery);

  return data ? data.openCount + data.appealCount : 0;
}
