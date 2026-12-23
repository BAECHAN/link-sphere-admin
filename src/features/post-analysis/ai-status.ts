import { infiniteQueryOptions, keepPreviousData } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';
import type { components } from '@/api/openapi.gen';

export type PostAIStatusPage = components['schemas']['PostAIStatusPageResponse'];
export type PostAIStatusItem = components['schemas']['PostAIStatusResponse'];
export type AIStatus = PostAIStatusItem['status'];

type StatusInfo = {
  label: string;
  description: string;
  countKey: keyof PostAIStatusPage['counts'];
};

export const STATUS_INFO: Record<AIStatus, StatusInfo> = {
  FAILED: {
    label: '실패',
    description: '분석하다 오류가 난 글이에요.',
    countKey: 'failed',
  },
  NONE: {
    label: '본문 없음',
    description: '링크에서 읽을 본문을 찾지 못한 글이에요. 다시 분석해도 같을 수 있어요.',
    countKey: 'none',
  },
  STALLED: {
    label: '멈춤',
    description: '맡긴 지 1시간이 넘도록 끝나지 않은 글이에요.',
    countKey: 'stalled',
  },
  PROCESSING: {
    label: '처리 중',
    description: '지금 분석하고 있는 글이에요. 끝날 때까지 다시 맡길 수 없어요.',
    countKey: 'processing',
  },
};

export const AI_STATUSES = Object.keys(STATUS_INFO) as AIStatus[];

/** 주소창의 값이라 아무 글자나 올 수 있다. 모르는 상태면 전체를 보여 준다. */
export function toAIStatus(value: unknown): AIStatus | undefined {
  return AI_STATUSES.find((status) => status === value);
}

export const AI_STATUSES_KEY = ['post-ai-statuses'];

export const aiStatusesQuery = (status?: AIStatus) =>
  infiniteQueryOptions({
    queryKey: [...AI_STATUSES_KEY, status ?? 'ALL'],
    queryFn: ({ pageParam, signal }) =>
      dataOf(
        api.GET('/admin/post/ai-status', {
          params: { query: { status, cursor: pageParam } },
          signal,
        })
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
    // 상태를 바꾸는 동안 표가 비었다가 다시 차지 않게 한다
    placeholderData: keepPreviousData,
  });
