import { describeModerationFailure } from '@/shared/moderation/actions';
import { ConfirmDialog } from '@/shared/moderation/ConfirmDialog';
import { CONTENT_NAMES } from '@/shared/moderation/content';
import { ContentDialogs } from '@/shared/moderation/ContentDialogs';
import type { ModerationDialogProps } from '@/shared/moderation/dialog-props';

import type { ReportDialog } from './dialog';
import { RejectDialog } from './RejectDialog';
import { dismissReports, REPORTS_KEY } from './reports';

type ReportDialogsProps = Omit<ModerationDialogProps, 'listKey'> & { dialog: ReportDialog };

export function ReportDialogs({ dialog, onDone, ...rest }: ReportDialogsProps) {
  const props = { ...rest, listKey: REPORTS_KEY };
  const { target } = dialog;

  switch (dialog.type) {
    case 'dismiss': {
      const kept = `${CONTENT_NAMES[target.type]}은 그대로`;

      return (
        <ConfirmDialog
          title="문제없다고 볼까요?"
          description={
            dialog.reporterCount > 0
              ? `${kept} 두고, 신고한 회원 ${dialog.reporterCount}명에게 알려요.`
              : `${kept} 둬요.`
          }
          confirm={{ label: '문제없음', pending: '처리하는 중' }}
          mutationFn={() => dismissReports(dialog.reportIds)}
          describeError={(error) => describeModerationFailure(error, target.type, '처리하지')}
          onDone={() => onDone('문제없음으로 처리했어요.')}
          {...props}
        />
      );
    }

    case 'reject':
      return <RejectDialog target={target} hideId={dialog.hideId} onDone={onDone} {...props} />;

    default:
      return <ContentDialogs dialog={dialog} onDone={onDone} {...props} />;
  }
}
