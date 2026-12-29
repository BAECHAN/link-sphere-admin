import { Button } from '@baechan/ui/atoms/button';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';

import { formatDateTime } from '@/shared/format-date';
import { CONTENT_NAMES, HIDE_REASON_LABELS } from '@/shared/moderation/content';

import { AcknowledgeButton } from './AcknowledgeButton';
import { describeAuthor, describeWait, isMasked, toContentTarget } from './card-text';
import { CardShell } from './CardShell';
import { ContentText } from './ContentText';
import type { ReportDialog } from './dialog';
import { type AppealCardData, rejectAppeal } from './reports';

type AppealCardProps = {
  card: AppealCardData;
  /** 카드를 받은 때 */
  now: number;
  onOpen: (dialog: ReportDialog) => void;
  /** 창 없이 바로 처리하기 시작할 때 */
  onStart: () => void;
  onDone: (notice: string) => void;
};

/** 숨긴 글이나 댓글을 다시 봐 달라는 글쓴이의 요청. */
export function AppealCard({ card, now, onOpen, onStart, onDone }: AppealCardProps) {
  const { target, hideId, reason, note, hiddenAt, message, appealedAt } = card;
  const contentTarget = toContentTarget(target);

  return (
    <CardShell
      type={target.type}
      author={isMasked(target) ? undefined : (target.authorNickname ?? '탈퇴한 회원')}
      writtenAt={target.createdAt}
      time={describeWait(appealedAt, now)}
      actions={
        target.exists ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpen({ type: 'restore', target: contentTarget })}
            >
              다시 보이게 하기
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpen({ type: 'reject', target: contentTarget, hideId })}
            >
              그대로 두기
            </Button>
          </>
        ) : (
          <AcknowledgeButton
            type={target.type}
            mutationFn={() => rejectAppeal(hideId)}
            onStart={onStart}
            onDone={onDone}
          />
        )
      }
      authorNote={target.exists ? describeAuthor(target, true) : undefined}
    >
      {isMasked(target) ? (
        <p className="flex items-center gap-1.5 text-sm text-fg-neutral-muted">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          다른 회원의 비공개 글{target.type === 'COMMENT' && '에 단 댓글'}
        </p>
      ) : (
        <ContentText
          target={target}
          note={target.exists ? undefined : `이미 지워진 ${CONTENT_NAMES[target.type]}이에요.`}
          contents={target.content ? [target.content] : []}
        />
      )}
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-md bg-bg-neutral-weak p-3 text-sm wrap-anywhere">
        <Row name="숨긴 이유">
          {HIDE_REASON_LABELS[reason]} <Time at={hiddenAt} />
        </Row>
        {note && <Row name="내 메모">{note}</Row>}
        <Row name="글쓴이의 말">
          “{message}” <Time at={appealedAt} />
        </Row>
      </dl>
    </CardShell>
  );
}

const Row = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    <dt className="pt-0.5 text-xs text-fg-neutral-muted">{name}</dt>
    <dd>{children}</dd>
  </>
);

const Time = ({ at }: { at: string }) => (
  <time dateTime={at} className="text-xs text-fg-neutral-muted">
    {formatDateTime(at)}
  </time>
);
