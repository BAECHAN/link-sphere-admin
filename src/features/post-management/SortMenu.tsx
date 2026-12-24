import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@baechan/ui/atoms/select';

import { type PostSort, SORT_LABELS, SORTS } from './post-search';

type SortMenuProps = {
  sort: PostSort;
  onSortChange: (sort: PostSort) => void;
};

/** 날짜가 칸으로 나뉘지 않아 누를 머리글이 없는 좁은 화면에서 쓴다. */
export function SortMenu({ sort, onSortChange }: SortMenuProps) {
  return (
    <div className="mb-2 flex justify-end lg:hidden">
      <Select value={sort} onValueChange={(next) => onSortChange(next as PostSort)}>
        <SelectTrigger size="sm" aria-label="정렬">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {SORTS.map((item) => (
            <SelectItem key={item} value={item}>
              {SORT_LABELS[item]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
