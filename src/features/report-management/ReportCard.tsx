import { Badge } from '@baechan/ui/atoms/badge';
import { Button } from '@baechan/ui/atoms/button';
import { DropdownMenuItem } from '@baechan/ui/atoms/dropdown-menu';
import { KebabMenu } from '@baechan/ui/elements/KebabMenu';
import { EyeOff } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { formatDateTime } from '@/shared/format-date';
import { HIDE_REASON_LABELS, REPORT_REASON_LABELS } from '@/shared/moderation/content';

import { AcknowledgeButton } from './AcknowledgeButton';
import {
  describeAuthor,
  describeReported,
  describeWait,
  isErased,
  isMasked,
  toContentTarget,
} from './card-text';
import { CardShell } from './CardShell';
import { ContentText } from './ContentText';
import type { ReportDialog } from './dialog';
import { dismissReports, type ReportCardData } from './reports';

type BadgeInfo = { label: string; tone?: ComponentProps<typeof Badge>['tone'] };

const BADGES: Record<NonNullable<ReportCardData['badge']>, BadgeInfo> = {
  HIDDEN: { label: '숨김', tone: 'warning' },
  RESTORED: { label: '다시 보이게 함' },
  GONE_AFTER_HIDDEN: { label: '숨긴 뒤 지워짐' },
  DELETED: { label: '완전히 지움', tone: 'critical' },
  NO_VIOLATION: { label: '문제없음' },
  ALREADY_GONE: { label: '이미 지워짐' },
};

type ReportCardProps = {
  card: ReportCardData;
  /** 카드를 받은 때 */
  now: number;
  onOpen: (dialog: ReportDialog) => void;
  /** 창 없이 바로 처리하기 시작할 때 */
  onStart: () => void;
  onDone: (notice: string) => void;
};

/** 한 글이나 댓글에 온 신고. 처리하기 전과 뒤에 함께 쓴다. */
export function ReportCard({ card, now, onOpen, onStart, onDone }: ReportCardProps) {
  const { target, reports, resolvedAt } = card;
  const { hide } = target;
  const badge = card.badge && BADGES[card.badge];
  const isGone = isErased(card, now);
  const contentTarget = toContentTarget(target);
  const reportIds = reports.map(({ id }) => id);
  const hasNotifiedReporters = card.badge === 'HIDDEN';

  return (
    <CardShell
      type={target.type}
      badge={
        badge && (
          <Badge variant="secondary" tone={badge.tone}>
            {badge.label}
          </Badge>
        )
      }
      author={isGone || isMasked(target) ? undefined : (target.authorNickname ?? '탈퇴한 회원')}
      writtenAt={isGone ? undefined : target.createdAt}
      time={
        resolvedAt ? (
          <>
            <time dateTime={resolvedAt}>{formatDateTime(resolvedAt)}</time> 처리
          </>
        ) : (
          reports[0] && describeWait(reports[0].createdAt, now)
        )
      }
      menu={
        resolvedAt &&
        hide && (
          <KebabMenu aria-label="메뉴" className="-my-2 -mr-2 size-9">
            <DropdownMenuItem
              variant="destructive"
              onSelect={() =>
                onOpen({ type: 'delete', target: contentTarget, hasNotifiedReporters })
              }
            >
              완전히 지우기
            </DropdownMenuItem>
          </KebabMenu>
        )
      }
      actions={renderActions()}
      authorNote={resolvedAt || !target.exists ? undefined : describeAuthor(target)}
    >
      <ContentText target={target} {...describeReported(card, now)} />
      <Reporters reports={reports} />
      {resolvedAt && hide && (
        <p className="mt-3 text-sm wrap-anywhere">
          숨긴 이유: {HIDE_REASON_LABELS[hide.reason]}
          {hide.note && <span className="text-fg-neutral-muted"> · 내 메모: {hide.note}</span>}
        </p>
      )}
    </CardShell>
  );

  function renderActions(): ReactNode {
    if (!target.exists) {
      return (
        !resolvedAt && (
          <AcknowledgeButton
            type={target.type}
            mutationFn={() => dismissReports(reportIds)}
            onStart={onStart}
            onDone={onDone}
          />
        )
      );
    }

    if (!resolvedAt) {
      return (
        <>
          <Button
            size="sm"
            onClick={() =>
              onOpen({ type: 'hide', target: contentTarget, reportCount: reports.length })
            }
          >
            <EyeOff aria-hidden />
            숨기기
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              onOpen({
                type: 'dismiss',
                target: contentTarget,
                reportIds,
                reporterCount: reports.filter(({ reporterNickname }) => reporterNickname).length,
              })
            }
          >
            문제없음
          </Button>
        </>
      );
    }

    return hide ? (
      <Button
        size="sm"
        variant="outline"
        onClick={() => onOpen({ type: 'restore', target: contentTarget, hasNotifiedReporters })}
      >
        다시 보이게 하기
      </Button>
    ) : (
      <Button
        size="sm"
        variant="outline"
        onClick={() => onOpen({ type: 'hide', target: contentTarget })}
      >
        숨기기
      </Button>
    );
  }
}

function Reporters({ reports }: { reports: ReportCardData['reports'] }) {
  return (
    <section className="mt-3 rounded-md bg-bg-neutral-weak p-3">
      <h2 className="mb-2 text-xs font-medium text-fg-neutral-muted">신고 {reports.length}건</h2>
      <ul className="space-y-1.5 text-sm">
        {reports.map(({ id, reporterNickname, reason, detail, createdAt }) => (
          <li key={id} className="flex gap-2">
            <span className="max-w-1/3 shrink-0 font-medium wrap-anywhere">
              {reporterNickname ?? '탈퇴한 회원'}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere text-fg-neutral-muted">
              {REPORT_REASON_LABELS[reason]}
              {detail && ` · “${detail}”`}
            </span>
            <time dateTime={createdAt} className="shrink-0 pt-0.5 text-xs text-fg-neutral-muted">
              {formatDateTime(createdAt)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
