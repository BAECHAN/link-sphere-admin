import { toast } from '@baechan/ui/lib/toast/toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';
import { NetworkError, SessionEndedError } from '@/api/errors';
import type { components } from '@/api/openapi.gen';

import { AI_STATUSES_KEY } from './ai-status';

/** 고른 글을 다시 분석하도록 맡긴다. 분석은 서버에서 이어진다. */
export function useRetryAnalysis({ onSuccess }: { onSuccess: () => void }) {
  const queryClient = useQueryClient();
  const refreshList = () => queryClient.invalidateQueries({ queryKey: AI_STATUSES_KEY });

  return useMutation({
    mutationFn: (postIds: string[]) =>
      dataOf(api.POST('/admin/post/ai-analysis', { body: { postIds } })),
    onSuccess: (result) => {
      onSuccess();
      notifyResult(result);

      // 방금 맡긴 글을 또 맡기지 않게 목록이 바뀔 때까지 기다린다
      return refreshList();
    },
    onError: (error) => {
      notifyFailure(error);
      // 실패했어도 서버는 처리했을 수 있다. 바로 다시 맡길 수 있게 기다리지는 않는다
      void refreshList();
    },
  });
}

function notifyResult({ requestedIds, skippedIds }: components['schemas']['PostAIRetryResponse']) {
  const skipped = `${skippedIds.length}건은 이미 분석 중이거나 끝났거나 지워진 글이라 건너뛰었어요.`;

  if (requestedIds.length === 0) {
    toast.info(skipped);

    return;
  }

  const requested = `${requestedIds.length}건을 다시 분석하고 있어요.`;

  toast.success(skippedIds.length > 0 ? `${requested} ${skipped}` : requested);
}

function notifyFailure(error: Error) {
  // 로그인이 끝난 안내는 로그인 화면으로 보내는 쪽이 한다
  if (error instanceof SessionEndedError) {
    return;
  }

  toast.error(
    error instanceof NetworkError
      ? '서버의 응답을 받지 못했어요. 상태가 "처리 중"으로 바뀌었는지 확인해 주세요.'
      : '다시 분석하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
  );
}
