import { Badge, type BadgeProps } from '@baechan/ui/atoms/badge';
import { Button } from '@baechan/ui/atoms/button';
import { Checkbox } from '@baechan/ui/atoms/checkbox';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { ExternalLink, Lock } from 'lucide-react';
import { useRef, useState } from 'react';

import { type AIStatus, type PostAIStatusItem, STATUS_INFO } from './ai-status';
import { formatDate } from './format-date';
import { useRetryAnalysis } from './retry';
import { isSelectable, MAX_SELECTED, toggleAll, toggleOne } from './selection';

const STATUS_TONES: Record<AIStatus, BadgeProps['tone']> = {
  FAILED: 'critical',
  NONE: undefined,
  STALLED: 'warning',
  PROCESSING: 'informative',
};

type PostTableProps = {
  items: PostAIStatusItem[];
  /** 다른 상태의 글을 받는 동안 앞의 목록을 흐리게 남겨 둘 때 켠다 */
  disabled: boolean;
};

export function PostTable({ items, disabled }: PostTableProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const retry = useRetryAnalysis({ onSuccess: () => setCheckedIds([]) });
  const selectable = items.filter(isSelectable);
  // 목록에서 사라졌거나 처리 중이 된 글은 뺀다. 보이지 않는 글을 함께 맡기지 않는다
  const selectedIds = checkedIds.filter((id) => selectable.some((item) => item.id === id));
  const isLocked = disabled || retry.isPending;
  const isFull = selectedIds.length === MAX_SELECTED;
  const tableRef = useRef<HTMLTableElement>(null);
  // 막대의 버튼은 누르면 막대와 함께 사라진다. 키보드 초점을 잃지 않게 표로 옮긴다
  const focusTable = () => tableRef.current?.focus({ preventScroll: true });

  return (
    <div className={cn('relative transition-opacity', disabled && 'opacity-60')}>
      <p role="status" className="sr-only">
        {selectedIds.length > 0 && `${selectedIds.length}건 골랐어요`}
      </p>
      {selectedIds.length > 0 && (
        // 폰에서는 화면 아래에 붙고, 넓은 화면에서는 머리줄을 덮는다. 높이를 차지하지 않아 고를 때 표가 밀리지 않는다
        <div
          role="group"
          aria-label="고른 글"
          className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-stroke-neutral-weak bg-bg-layer-floating p-3 md:sticky md:top-0 md:bottom-auto md:-mb-12 md:ml-12 md:h-12 md:rounded-tr-lg md:border-r md:bg-bg-neutral-weak md:py-0 md:pr-3 md:pl-0"
        >
          <p className="flex-1 text-sm font-medium">
            {selectedIds.length}건 골랐어요{' '}
            <span className="font-normal text-fg-neutral-muted">(최대 {MAX_SELECTED}건)</span>
          </p>
          <Button
            variant="ghost"
            size="sm"
            disabled={isLocked}
            onClick={() => {
              setCheckedIds([]);
              focusTable();
            }}
          >
            고르기 취소
          </Button>
          <Button
            size="sm"
            disabled={isLocked}
            onClick={() => {
              retry.mutate(selectedIds);
              focusTable();
            }}
          >
            {retry.isPending ? '맡기는 중' : '다시 분석하기'}
          </Button>
        </div>
      )}
      <table
        ref={tableRef}
        tabIndex={-1}
        aria-label="요약이 없는 글"
        className="w-full table-fixed border-separate border-spacing-0 rounded-lg border border-stroke-neutral-weak bg-bg-layer-default text-sm"
      >
        <thead className="text-left text-xs text-fg-neutral-muted md:sticky md:top-0 md:z-10">
          <tr className="[&>th]:h-12 [&>th]:border-b [&>th]:border-stroke-neutral-weak [&>th]:bg-bg-neutral-weak [&>th]:font-normal">
            <th scope="col" className="w-12 rounded-tl-lg pl-4">
              <Checkbox
                aria-label={
                  selectedIds.length > 0 ? '모두 풀기' : `위에서부터 ${MAX_SELECTED}건까지 고르기`
                }
                className="block"
                checked={headerState(selectedIds.length, selectable.length)}
                disabled={isLocked || selectable.length === 0}
                onCheckedChange={() => setCheckedIds(toggleAll(items, selectedIds))}
              />
            </th>
            <th scope="col">글</th>
            <th scope="col" className="w-24 max-md:rounded-tr-lg">
              상태
            </th>
            <th scope="col" className="w-32 rounded-tr-lg max-md:hidden">
              올린 날
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const isSelected = selectedIds.includes(item.id);

            return (
              <PostRow
                key={item.id}
                item={item}
                isSelected={isSelected}
                disabled={isLocked || !isSelectable(item) || (isFull && !isSelected)}
                onToggle={() => setCheckedIds(toggleOne(selectedIds, item.id))}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function headerState(selectedCount: number, selectableCount: number) {
  if (selectedCount === 0) {
    return false;
  }

  return selectedCount === Math.min(selectableCount, MAX_SELECTED) ? true : 'indeterminate';
}

type PostRowProps = {
  item: PostAIStatusItem;
  isSelected: boolean;
  disabled: boolean;
  onToggle: () => void;
};

function PostRow({ item, isSelected, disabled, onToggle }: PostRowProps) {
  const checkboxId = `post-${item.id}`;
  const { label } = STATUS_INFO[item.status];

  return (
    <tr
      className={cn(
        'relative [&>td]:border-stroke-neutral-weak [&>td]:py-3 not-last:[&>td]:border-b',
        // 고른 바탕이 표의 둥근 모서리 밖으로 나오지 않게 한다. 폰에서는 끝에서 두 번째 칸이 마지막이다
        'last:[&>td]:first:rounded-bl-lg last:[&>td]:last:rounded-br-lg max-md:last:[&>td]:nth-last-2:rounded-br-lg',
        // 옅은 글자색은 이 바탕에서 대비가 모자라 본문색으로 바꾼다
        isSelected && '[&>td]:bg-bg-informative-weak [&_.text-fg-neutral-muted]:text-fg-neutral'
      )}
    >
      <td className="pl-4">
        <Checkbox
          id={checkboxId}
          className="relative z-1 block"
          checked={isSelected}
          disabled={disabled}
          onCheckedChange={onToggle}
        />
      </td>
      <td className="pr-3">
        {/* 줄의 어디를 눌러도 골라지게 라벨을 줄 전체로 넓힌다. 체크박스와 링크는 그 위에 둔다 */}
        <label
          htmlFor={checkboxId}
          className={cn(
            'line-clamp-2 font-medium after:absolute after:inset-0 md:line-clamp-1',
            !disabled && 'cursor-pointer'
          )}
        >
          <PostTitle item={item} />
        </label>
        {item.url && <PostLink url={item.url} />}
      </td>
      <td>
        <Badge variant="secondary" tone={STATUS_TONES[item.status]}>
          {label}
        </Badge>
      </td>
      <td className="max-md:hidden">
        <time dateTime={item.createdAt} className="text-fg-neutral-muted">
          {formatDate(item.createdAt)}
        </time>
      </td>
    </tr>
  );
}

function PostTitle({ item }: { item: PostAIStatusItem }) {
  // 서버는 다른 회원의 비공개 글이면 제목과 링크를 주지 않는다
  if (item.isPrivate && !item.url) {
    return (
      <span className="flex items-center gap-1.5 font-normal text-fg-neutral-muted">
        <Lock aria-hidden className="size-3.5 shrink-0" />
        다른 회원의 비공개 글
      </span>
    );
  }

  return item.title || '제목 없음';
}

function PostLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="relative z-1 mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-fg-neutral-muted hover:underline"
    >
      <span className="truncate">{URL.canParse(url) ? new URL(url).host : url}</span>
      <ExternalLink aria-hidden className="size-3 shrink-0" />
      <span className="sr-only">새 탭에서 열기</span>
    </a>
  );
}
