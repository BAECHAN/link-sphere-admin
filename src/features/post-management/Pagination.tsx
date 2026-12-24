import { Button } from '@baechan/ui/atoms/button';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { pageNumbers } from './page-numbers';

// 정부 디자인 시스템(KRDS)이 정한 최대 칸 수다(https://www.krds.go.kr/html/site/component/component_03_06.html)
const WIDE_SLOTS = 11;
const NARROW_SLOTS = 7;

type PaginationProps = {
  current: number;
  last: number;
  onSelect: (page: number) => void;
};

export function Pagination({ current, last, onSelect }: PaginationProps) {
  return (
    // 폭 320px에서는 간격이 있으면 넘친다
    <nav
      aria-label="쪽 이동"
      className="mt-4 flex items-center justify-center gap-1 max-[22rem]:gap-0 md:mt-3 lg:mt-2"
    >
      <StepButton label="이전 쪽" target={current - 1} last={last} onSelect={onSelect} />
      {/* 둘 중 하나만 보인다 */}
      <PageButtons
        pages={pageNumbers(current, last, WIDE_SLOTS)}
        current={current}
        onSelect={onSelect}
        className="max-lg:hidden"
      />
      <PageButtons
        pages={pageNumbers(current, last, NARROW_SLOTS)}
        current={current}
        onSelect={onSelect}
        className="lg:hidden"
      />
      <StepButton label="다음 쪽" target={current + 1} last={last} onSelect={onSelect} />
    </nav>
  );
}

type PageButtonsProps = {
  pages: (number | '…')[];
  current: number;
  onSelect: (page: number) => void;
  className: string;
};

function PageButtons({ pages, current, onSelect, className }: PageButtonsProps) {
  return (
    <div className={cn('flex items-center gap-1 max-[22rem]:gap-0', className)}>
      {pages.map((page, index) =>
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
    </div>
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
