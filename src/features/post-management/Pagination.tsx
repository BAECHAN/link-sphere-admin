import { Button } from '@baechan/ui/atoms/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { pageNumbers } from './page-numbers';

type PaginationProps = {
  current: number;
  last: number;
  onSelect: (page: number) => void;
};

export function Pagination({ current, last, onSelect }: PaginationProps) {
  return (
    <nav aria-label="쪽 이동" className="mt-4 flex items-center justify-center gap-1">
      <StepButton label="이전 쪽" target={current - 1} last={last} onSelect={onSelect} />
      {pageNumbers(current, last).map((page, index) =>
        page === '…' ? (
          <span key={`gap-${index}`} aria-hidden className="w-8 text-center text-fg-neutral-muted">
            …
          </span>
        ) : (
          <Button
            key={page}
            variant={page === current ? 'default' : 'ghost'}
            size="icon-sm"
            aria-current={page === current ? 'page' : undefined}
            onClick={() => onSelect(page)}
          >
            {page}
            <span className="sr-only">쪽</span>
          </Button>
        )
      )}
      <StepButton label="다음 쪽" target={current + 1} last={last} onSelect={onSelect} />
    </nav>
  );
}

type StepButtonProps = {
  label: string;
  target: number;
  last: number;
  onSelect: (page: number) => void;
};

function StepButton({ label, target, last, onSelect }: StepButtonProps) {
  const canMove = target >= 1 && target <= last;
  const Icon = label === '이전 쪽' ? ChevronLeft : ChevronRight;

  return (
    // 끝에 닿은 순간 disabled가 되면 키보드 초점을 잃는다
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      aria-disabled={!canMove}
      className="aria-disabled:cursor-default aria-disabled:opacity-40"
      onClick={() => {
        if (canMove) {
          onSelect(target);
        }
      }}
    >
      <Icon aria-hidden />
    </Button>
  );
}
