import { ToggleButton } from '@baechan/ui/elements/ToggleButton';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

type SortHeaderProps<Sort extends string> = {
  label: string;
  /** 처음 눌렀을 때의 순서와 그 거꾸로 */
  first: Sort;
  reversed: Sort;
  /** 처음 눌렀을 때 작은 값부터 놓이는지. 가나다순이 그렇고, 최신순은 큰 값부터다 */
  startsAscending?: boolean;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
  /** 고른 글의 막대가 머리줄을 덮고 있다. 가려진 버튼에 초점이 가지 않게 글자만 둔다 */
  isCovered?: boolean;
  className?: string;
};

/**
 * 누르면 이 칸으로 줄 세우고, 이미 그 순서면 거꾸로 바꾸는 표 머리글.
 * W3C 예제의 방식이다(https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/).
 */
export function SortHeader<Sort extends string>({
  label,
  first,
  reversed,
  startsAscending = false,
  sort,
  onSortChange,
  isCovered = false,
  className,
}: SortHeaderProps<Sort>) {
  const isSorted = sort === first || sort === reversed;
  const isAscending = (sort === first) === startsAscending;
  const Arrow = !isSorted ? ChevronsUpDown : isAscending ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={isSorted ? (isAscending ? 'ascending' : 'descending') : undefined}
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
          onClick={() => onSortChange(sort === first ? reversed : first)}
        >
          {label}
          <Arrow aria-hidden className="size-3.5" />
        </ToggleButton>
      )}
    </th>
  );
}
