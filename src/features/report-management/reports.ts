import { useQuery } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';
import type { components } from '@/api/openapi.gen';

import type { ReportSearch, ReportTab } from './report-search';

export type ReportCardData = components['schemas']['ReportCardResponse'];
export type AppealCardData = components['schemas']['AppealCardResponse'];
type CardPage = { content: (ReportCardData | AppealCardData)[]; totalCount: number };

export const PAGE_SIZE = 10;
export const REPORTS_KEY = ['reports'];

/**
 * 한 탭의 카드 한 쪽. 읽을 때마다 서버가 누가 보았는지 남기므로, 창으로 돌아올 때 다시 받지 않고 처리한 뒤와 새로고침 버튼으로만
 * 다시 받는다.
 */
export const useReports = ({ tab, page = 1 }: ReportSearch) =>
  useQuery({
    queryKey: [...REPORTS_KEY, tab, page],
    queryFn: ({ signal }) => fetchCards(tab, page, signal),
    refetchOnWindowFocus: false,
    // 쪽을 바꾸는 동안에는 앞의 카드를 남긴다. 탭이 다르면 버튼도 달라 남기지 않는다
    placeholderData: (previous, query) => (query?.queryKey[1] === tab ? previous : undefined),
    // 다른 화면에 갔다 오면 옛 카드를 보이지 않고 다시 받는다
    gcTime: 0,
  });

function fetchCards(
  tab: ReportTab | undefined,
  page: number,
  signal: AbortSignal
): Promise<CardPage> {
  if (tab === 'appeals') {
    return dataOf(
      api.GET('/admin/appeal', { params: { query: { page, size: PAGE_SIZE } }, signal })
    );
  }

  const status = tab === 'done' ? 'RESOLVED' : 'OPEN';

  return dataOf(
    api.GET('/admin/report', { params: { query: { status, page, size: PAGE_SIZE } }, signal })
  );
}

/** 서버가 한 번에 받는 신고 수 */
const MAX_IDS_PER_REQUEST = 100;

/** 화면에서 본 신고만 닫는다. 결과는 서버가 그때의 상태로 정한다. */
export async function dismissReports(reportIds: string[]) {
  for (let start = 0; start < reportIds.length; start += MAX_IDS_PER_REQUEST) {
    await api.POST('/admin/report/dismissal', {
      body: { reportIds: reportIds.slice(start, start + MAX_IDS_PER_REQUEST) },
    });
  }
}

/** @param answer 글쓴이에게 보일 설명. 대상이 이미 지워졌으면 비운다 */
export const rejectAppeal = (hideId: string, answer?: string) =>
  api.POST('/admin/appeal/{hideId}/rejection', { params: { path: { hideId } }, body: { answer } });
