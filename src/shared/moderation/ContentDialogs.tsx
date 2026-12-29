import { deleteContent, describeModerationFailure, restoreContent } from './actions';
import { ConfirmDialog } from './ConfirmDialog';
import { CONTENT_NAMES, type ContentTarget } from './content';
import type { ModerationDialogProps } from './dialog-props';
import { HideDialog } from './HideDialog';

/** 글이나 댓글 하나를 다루는 창 */
export type ContentDialog =
  | {
      type: 'hide';
      target: ContentTarget;
      /** 함께 처리될 신고 수. 모르면 비운다 */
      reportCount?: number;
    }
  | {
      type: 'restore' | 'delete';
      target: ContentTarget;
      /** 숨겼다고 알린 회원이 있는 것을 아는지 */
      hasNotifiedReporters?: boolean;
    };

type ContentDialogsProps = ModerationDialogProps & { dialog: ContentDialog };

/** 숨기는 창, 되돌리기 확인 창, 완전히 지우기 확인 창 가운데 하나. 신고 화면과 글 관리가 함께 쓴다. */
export function ContentDialogs({ dialog, onDone, ...props }: ContentDialogsProps) {
  const { target } = dialog;

  switch (dialog.type) {
    case 'hide':
      return (
        <HideDialog target={target} reportCount={dialog.reportCount} onDone={onDone} {...props} />
      );

    case 'restore':
      return (
        <ConfirmDialog
          title="다시 보이게 할까요?"
          description={describeRestore(target, dialog.hasNotifiedReporters)}
          confirm={{ label: '다시 보이게 하기', pending: '되돌리는 중' }}
          mutationFn={() => restoreContent(target)}
          describeError={(error) =>
            describeModerationFailure(error, target.type, '다시 보이게 하지')
          }
          onDone={() => onDone('다시 보이게 했어요.')}
          {...props}
        />
      );

    case 'delete':
      return (
        <ConfirmDialog
          title="완전히 지울까요?"
          description={`불법촬영물일 때만 지워요. 되돌릴 수 없고, ${
            dialog.hasNotifiedReporters
              ? '글쓴이와 신고한 회원에게 알려요.'
              : '글쓴이에게 알려요. 숨겼다고 알린 회원이 있으면 함께 알려요.'
          }`}
          confirm={{ label: '완전히 지우기', pending: '지우는 중', isDestructive: true }}
          mutationFn={() => deleteContent(target)}
          describeError={(error) => describeModerationFailure(error, target.type, '지우지')}
          onDone={() => onDone(`${CONTENT_NAMES[target.type]}을 완전히 지웠어요.`, true)}
          {...props}
        />
      );
  }
}

function describeRestore({ type, isUnreachable }: ContentTarget, hasNotifiedReporters?: boolean) {
  if (isUnreachable) {
    return type === 'POST'
      ? '비공개 글이라 글쓴이에게만 알려요.'
      : '댓글이 달린 글이 숨겨졌거나 비공개라 모두에게 보이지는 않아요. 댓글 쓴 사람에게 알려요.';
  }

  return hasNotifiedReporters
    ? '모두에게 다시 보이고, 글쓴이와 신고한 회원에게 알려요.'
    : '모두에게 다시 보이고 글쓴이에게 알려요. 숨겼다고 알린 회원이 있으면 함께 알려요.';
}
