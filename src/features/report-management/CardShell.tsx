import { Badge } from '@baechan/ui/atoms/badge';
import { Fragment, type ReactNode } from 'react';

import { formatDateTime } from '@/shared/format-date';
import { CONTENT_NAMES, type ContentType } from '@/shared/moderation/content';

type CardShellProps = {
  type: ContentType;
  /** 처리한 결과 */
  badge?: ReactNode;
  /** 쓴 사람과 쓴 때. 볼 수 없는 것은 비운다 */
  author?: string;
  writtenAt?: string | null;
  /** 기다린 시간이나 처리한 때 */
  time: ReactNode;
  menu?: ReactNode;
  /** 버튼 */
  actions?: ReactNode;
  /** 글쓴이가 전에 숨겨진 적이 있는지 */
  authorNote?: string;
  children: ReactNode;
};

/** 신고 하나와 다시 봐 달라는 요청 하나가 함께 쓰는 틀. */
export function CardShell({
  type,
  badge,
  author,
  writtenAt,
  time,
  menu,
  actions,
  authorNote,
  children,
}: CardShellProps) {
  const written = [
    author && <span className="wrap-anywhere">{author}</span>,
    writtenAt && <time dateTime={writtenAt}>{formatDateTime(writtenAt)}</time>,
  ].filter(Boolean);

  return (
    <article className="rounded-lg border border-stroke-neutral-weak bg-bg-layer-default p-4">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-xs text-fg-neutral-muted">
          <Badge variant="outline">{CONTENT_NAMES[type]}</Badge>
          {badge}
          {written.length > 0 && (
            <span>
              {written.map((item, index) => (
                <Fragment key={index}>
                  {index > 0 && ' · '}
                  {item}
                </Fragment>
              ))}
            </span>
          )}
          <span className="ml-auto">{time}</span>
        </div>
        {menu}
      </div>
      <div className="mt-3">{children}</div>
      {actions && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {actions}
          {authorNote && (
            <span className="ml-auto text-xs text-fg-neutral-muted">{authorNote}</span>
          )}
        </div>
      )}
    </article>
  );
}
