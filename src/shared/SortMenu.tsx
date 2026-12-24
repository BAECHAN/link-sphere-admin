import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@baechan/ui/atoms/select';

type SortMenuProps<Sort extends string> = {
  /** 메뉴에 나오는 순서대로 적는다 */
  labels: Record<Sort, string>;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
};

/** 칸이 나뉘지 않아 누를 머리글이 없는 좁은 화면에서 쓴다. */
export function SortMenu<Sort extends string>({ labels, sort, onSortChange }: SortMenuProps<Sort>) {
  return (
    <div className="mb-2 flex justify-end lg:hidden">
      <Select value={sort} onValueChange={(next) => onSortChange(next as Sort)}>
        <SelectTrigger size="sm" aria-label="정렬">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {Object.entries<string>(labels).map(([item, label]) => (
            <SelectItem key={item} value={item}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
