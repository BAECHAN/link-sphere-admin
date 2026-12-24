import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@baechan/ui/atoms/select';

import { PAGE_SIZES, type PageSize } from './page-size';

type PageSizeSelectProps = {
  pageSize: PageSize;
  onPageSizeChange: (pageSize: PageSize) => void;
};

export function PageSizeSelect({ pageSize, onPageSizeChange }: PageSizeSelectProps) {
  return (
    <Select
      value={String(pageSize)}
      onValueChange={(next) => onPageSizeChange(Number(next) as PageSize)}
    >
      <SelectTrigger size="sm" aria-label="한 쪽에 볼 글 수">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {PAGE_SIZES.map((size) => (
          <SelectItem key={size} value={String(size)}>
            {size}개씩 보기
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
