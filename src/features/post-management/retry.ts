import { toast } from '@baechan/ui/lib/toast/toast';
import { isCancelledError, useMutation, useQueryClient } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';
import { NetworkError, SessionEndedError } from '@/api/errors';
import type { components } from '@/api/openapi.gen';

import { POSTS_KEY } from './posts';

type RetryResult = components['schemas']['PostAIRetryResponse'];

/** 고른 글을 다시 분석하도록 맡긴다. 분석은 서버에서 이어진다. */
export function useRetryAnalysis({ onSuccess }: { onSuccess: (result: RetryResult) => void }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postIds: string[]) =>
      dataOf(api.POST('/admin/post/ai-analysis', { body: { postIds } })),
    onSuccess: async (result) => {
      onSuccess(result);
      notifyResult(result);

      try {
        // 방금 맡긴 글을 또 맡기지 않게 상태가 바뀔 때까지 기다린다
        await queryClient.invalidateQueries({ queryKey: POSTS_KEY }, { throwOnError: true });
      } catch (error) {
        // 여기서 던지면 맡기기까지 실패했다고 알린다
        notifyStaleStatuses(error);
      }
    },
    onError: (error) => {
      notifyFailure(error);
      // 실패했어도 서버는 처리했을 수 있다. 바로 다시 맡길 수 있게 기다리지는 않는다
      void queryClient.invalidateQueries({ queryKey: POSTS_KEY });
    },
  });
}

/** 모두 맡겼으면 줄이 "처리 중"으로 바뀌는 것으로 충분하다. 화면만 봐서는 모르는 건너뛴 글만 알린다. */
function notifyResult({ requestedIds, skippedIds }: RetryResult) {
  if (skippedIds.length === 0) {
    return;
  }

  const skipped = `${skippedIds.length}건은 이미 분석 중이거나 끝났거나 지워진 글이라 건너뛰었어요.`;

  toast.info(
    requestedIds.length > 0
      ? `${requestedIds.length}건을 다시 분석하고 있어요. ${skipped}`
      : skipped
  );
}

function notifyStaleStatuses(error: unknown) {
  // 로그인이 끝난 안내는 로그인 화면으로 보내는 쪽이 하고, 받는 사이 떠난 쪽의 상태는 알릴 필요가 없다
  if (error instanceof SessionEndedError || isCancelledError(error)) {
    return;
  }

  toast.info('요청은 처리됐지만 바뀐 상태를 불러오지 못했어요. 새로고침해 주세요.');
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
