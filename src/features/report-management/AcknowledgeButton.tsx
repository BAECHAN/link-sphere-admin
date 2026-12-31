import { Button } from '@baechan/ui/atoms/button';

import { notifyFailure } from '@/shared/failures';
import { describeModerationFailure, useModerationAction } from '@/shared/moderation/actions';
import type { ContentType } from '@/shared/moderation/content';

import { REPORTS_KEY } from './reports';

type AcknowledgeButtonProps = {
  type: ContentType;
  mutationFn: () => Promise<unknown>;
  onStart: () => void;
  onDone: (notice: string) => void;
};

/** 이미 지워진 대상의 신고나 요청을 닫는다. 바뀌는 것이 없어 다시 묻지 않는다. */
export function AcknowledgeButton({ type, mutationFn, onStart, onDone }: AcknowledgeButtonProps) {
  const { isPending, mutate } = useModerationAction({
    mutationFn,
    listKey: REPORTS_KEY,
    onSuccess: () => onDone('확인한 것으로 처리했어요.'),
    onError: (error) => notifyFailure(error, describeModerationFailure(error, type, '처리하지')),
  });

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => {
        if (!isPending) {
          onStart();
          mutate();
        }
      }}
    >
      {isPending ? '처리하는 중' : '확인했어요'}
    </Button>
  );
}
