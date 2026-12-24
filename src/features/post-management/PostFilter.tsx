import { FilterChip } from '@baechan/ui/elements/FilterChip';
import { ToggleButton } from '@baechan/ui/elements/ToggleButton';
import { cn } from '@baechan/ui/lib/tailwind/utils';

import { type PostSearch, TAB_IDS, TABS } from './post-search';
import { COUNT_KEYS, type ListedStatus, type PostCounts, STATUS_INFO } from './status';

type PostFilterProps = {
  selected: PostSearch;
  counts?: PostCounts;
  onSelect: (search: PostSearch) => void;
};

/** 묶음을 탭으로 고르고, 상태가 여럿인 묶음에서는 상태 하나만 볼 수도 있다. */
export function PostFilter({ selected, counts, onSelect }: PostFilterProps) {
  const labelOf = (label: string, statuses: ListedStatus[]) =>
    counts
      ? `${label} ${statuses.reduce((sum, status) => sum + counts[COUNT_KEYS[status]], 0)}`
      : label;
  const tabs = [
    { id: undefined, label: '전체', statuses: TAB_IDS.flatMap((id) => TABS[id].statuses) },
    ...TAB_IDS.map((id) => ({ id, ...TABS[id] })),
  ];
  const statuses = selected.tab ? TABS[selected.tab].statuses : [];

  return (
    <div className="my-4 md:my-3">
      <div
        role="group"
        aria-label="묶음"
        className="flex flex-wrap border-b border-stroke-neutral-weak"
      >
        {tabs.map(({ id, label, statuses: tabStatuses }) => (
          <ToggleButton
            key={label}
            variant="none"
            aria-pressed={id === selected.tab}
            className={cn(
              '-mb-px h-auto rounded-none border-b-2 px-2 py-2.5 text-sm md:px-4',
              id === selected.tab
                ? 'border-fg-neutral font-semibold'
                : 'border-transparent font-normal text-fg-neutral-muted'
            )}
            onClick={() => onSelect({ tab: id })}
          >
            {labelOf(label, tabStatuses)}
          </ToggleButton>
        ))}
      </div>
      {statuses.length > 1 && (
        <div role="group" aria-label="상태" className="mt-3 flex flex-wrap gap-2 md:mt-2">
          {statuses.map((status) => (
            <FilterChip
              key={status}
              label={labelOf(STATUS_INFO[status].label, [status])}
              isActive={status === selected.status}
              // 켜진 칩을 다시 누르면 그 탭의 모든 상태를 보여 준다
              onClick={() =>
                onSelect({
                  tab: selected.tab,
                  status: status === selected.status ? undefined : status,
                  // 같은 탭 안이라 고른 정렬을 이어 쓴다. 탭을 옮기면 그 탭의 기본으로 돌아간다
                  sort: selected.sort,
                })
              }
              activeClassName="bg-bg-neutral-solid text-fg-on-neutral-solid"
            />
          ))}
        </div>
      )}
    </div>
  );
}
