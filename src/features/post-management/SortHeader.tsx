import { ToggleButton } from '@baechan/ui/elements/ToggleButton';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

import type { PostSort } from './post-search';

type SortHeaderProps = {
  label: string;
  /** 이 칸의 최신순과 오래된순 */
  latest: PostSort;
  oldest: PostSort;
  sort: PostSort;
  onSortChange: (sort: PostSort) => void;
  /** 고른 글의 막대가 머리줄을 덮고 있다. 가려진 버튼에 초점이 가지 않게 글자만 둔다 */
  isCovered: boolean;
  className?: string;
};

/**
 * 누르면 이 칸의 최신순, 이미 최신순이면 오래된순으로 바꾸는 표 머리글.
 * W3C 예제의 방식이다(https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/).
 */
export function SortHeader({
  label,
  latest,
  oldest,
  sort,
  onSortChange,
  isCovered,
  className,
}: SortHeaderProps) {
  const isSorted = sort === latest || sort === oldest;
  const Arrow = sort === latest ? ArrowDown : sort === oldest ? ArrowUp : ChevronsUpDown;

  return (
    <th
      scope="col"
      aria-sort={isSorted ? (sort === latest ? 'descending' : 'ascending') : undefined}
      className={cn('text-center', className)}
    >
      {isCovered ? (
        label
      ) : (
        <ToggleButton
          variant="none"
          className={cn(
            'h-8 gap-1 px-2 text-xs hover:text-fg-neutral',
            isSorted ? 'font-semibold text-fg-neutral' : 'font-normal'
          )}
          onClick={() => onSortChange(sort === latest ? oldest : latest)}
        >
          {label}
          <Arrow aria-hidden className="size-3.5" />
        </ToggleButton>
      )}
    </th>
  );
}
