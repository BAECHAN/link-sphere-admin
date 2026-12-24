import { Badge } from '@baechan/ui/atoms/badge';
import { Button } from '@baechan/ui/atoms/button';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { ChevronDown } from 'lucide-react';

import { formatDateTime } from '@/shared/format-date';

import { type AnalysisLog, describeLog, STATUS_INFO, TRIGGER_LABELS } from './status';

type HistoryButtonProps = {
  count: number;
  isOpen: boolean;
  onToggle: () => void;
};

/** 글 아래로 분석 기록을 펼치고 접는다. 기록이 없으면 나오지 않는다. */
export function HistoryButton({ count, isOpen, onToggle }: HistoryButtonProps) {
  if (count === 0) {
    return null;
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      // 줄 전체로 넓힌 라벨 위에 둔다. 눌러도 글이 골라지지 않는다. 넓은 화면에서는 누를 크기(24px)를 지키면서 줄을 높이지 않게
      // 위아래로 2px씩 겹친다. 줄이 높아지면 글 10건이 한 화면에 다 들어가지 않는다
      className="relative z-1 mt-1 -ml-2 flex h-7 w-fit gap-1 px-2 text-xs lg:-my-0.5 lg:mx-auto lg:h-6"
      aria-expanded={isOpen}
      onClick={onToggle}
    >
      기록 {count}건
      <ChevronDown aria-hidden className={cn('size-3.5', isOpen && 'rotate-180')} />
    </Button>
  );
}

/** 최신 기록부터 보인다. */
export function AnalysisHistory({ logs }: { logs: AnalysisLog[] }) {
  return (
    <ol aria-label="분석 기록" className="rounded-lg bg-bg-neutral-weak p-4">
      {logs.map((log, index) => {
        const { label, tone } = STATUS_INFO[log.status];
        const isLatest = index === 0;

        return (
          <li key={log.requestedAt} className="group relative flex gap-3 pb-4 last:pb-0">
            {/* 다음 기록까지 잇는 선 */}
            <span
              aria-hidden
              className="absolute top-4 -bottom-1.5 left-[3.5px] border-l border-stroke-neutral-weak group-last:hidden"
            />
            <span
              aria-hidden
              className={cn(
                'mt-1.5 size-2 shrink-0 rounded-full',
                isLatest ? 'bg-bg-neutral-solid' : 'bg-fg-neutral-muted'
              )}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Badge variant="secondary" tone={tone}>
                  {label}
                </Badge>
                <span>{describeLog(log, isLatest)}</span>
              </div>
              <p className="mt-1 text-xs text-fg-neutral-muted">
                <time dateTime={log.requestedAt}>{formatDateTime(log.requestedAt)}</time> ·{' '}
                {TRIGGER_LABELS[log.trigger]}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
