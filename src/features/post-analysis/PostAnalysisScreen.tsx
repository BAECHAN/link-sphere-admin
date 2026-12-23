import { Button } from '@baechan/ui/atoms/button';
import { CenteredSpinner } from '@baechan/ui/elements/CenteredSpinner';
import { EmptyState } from '@baechan/ui/elements/EmptyState';
import { ErrorState } from '@baechan/ui/elements/ErrorState';
import { FilterChip } from '@baechan/ui/elements/FilterChip';
import { LoadMoreError } from '@baechan/ui/elements/LoadMoreError';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { toast } from '@baechan/ui/lib/toast/toast';
import { useInfiniteQuery } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';

import {
  AI_STATUSES,
  type AIStatus,
  aiStatusesQuery,
  type PostAIStatusPage,
  STATUS_INFO,
} from './ai-status';
import { PostTable } from './PostTable';

type PostAnalysisScreenProps = {
  /** 없으면 모든 상태를 보여 준다 */
  status?: AIStatus;
  onStatusChange: (status?: AIStatus) => void;
};

export function PostAnalysisScreen({ status, onStatusChange }: PostAnalysisScreenProps) {
  const {
    data,
    isError,
    isFetching,
    isFetchNextPageError,
    isFetchingNextPage,
    isPlaceholderData,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery(aiStatusesQuery(status));
  const items = data?.pages.flatMap(({ content }) => content);

  const refresh = async () => {
    const result = await refetch();

    if (result.isError && data) {
      toast.error('새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
  };

  return (
    // 폰에서는 고른 글의 막대가 화면 아래에 붙는다. 목록 끝이 가리지 않게 그만큼 비워 둔다
    <div className="mx-auto max-w-5xl max-md:pb-20">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-screen-title">AI 요약</h1>
          <p className="mt-1 text-sm text-fg-neutral-muted">
            요약이 만들어지지 않은 글이에요. 골라서 다시 분석할 수 있어요.
          </p>
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="새로고침"
          onClick={() => void refresh()}
        >
          <RotateCw aria-hidden className={cn(isFetching && 'motion-safe:animate-spin')} />
        </Button>
      </div>
      <StatusFilter counts={data?.pages[0]?.counts} selected={status} onSelect={onStatusChange} />
      {!items && isError && (
        <ErrorState>
          <p>목록을 불러오지 못했어요.</p>
          <Button variant="outline" className="mt-4" onClick={() => void refetch()}>
            다시 시도
          </Button>
        </ErrorState>
      )}
      {!items && !isError && (
        <div className="h-60">
          <CenteredSpinner />
        </div>
      )}
      {items?.length === 0 && (
        <EmptyState className="rounded-lg border border-stroke-neutral-weak bg-bg-layer-default">
          {status ? `${STATUS_INFO[status].label} 상태인 글이 없어요.` : '다시 분석할 글이 없어요.'}
        </EmptyState>
      )}
      {items && items.length > 0 && (
        // key: 상태를 바꾸면 골라 둔 것을 비운다
        <PostTable key={status ?? 'ALL'} items={items} disabled={isPlaceholderData} />
      )}
      {isFetchNextPageError ? (
        <LoadMoreError onRetry={() => void fetchNextPage({ cancelRefetch: false })} />
      ) : (
        hasNextPage && (
          <div className="mt-4 text-center">
            <Button
              variant="outline"
              // 새로 받는 중에 누르면 그 요청이 취소되고 앞쪽이 옛 내용으로 남는다
              disabled={isFetching}
              onClick={() => void fetchNextPage()}
            >
              {isFetchingNextPage ? '불러오는 중' : '더 보기'}
            </Button>
          </div>
        )
      )}
    </div>
  );
}

type StatusFilterProps = {
  counts?: PostAIStatusPage['counts'];
  selected?: AIStatus;
  onSelect: (status?: AIStatus) => void;
};

function StatusFilter({ counts, selected, onSelect }: StatusFilterProps) {
  const total = counts && Object.values(counts).reduce((sum, count) => sum + count, 0);
  const chips = [
    { status: undefined, label: '전체', count: total },
    ...AI_STATUSES.map((status) => ({
      status,
      label: STATUS_INFO[status].label,
      count: counts?.[STATUS_INFO[status].countKey],
    })),
  ];

  return (
    <div className="my-4">
      <div role="group" aria-label="상태" className="flex flex-wrap gap-2">
        {chips.map(({ status, label, count }) => (
          <FilterChip
            key={label}
            label={count === undefined ? label : `${label} ${count}`}
            isActive={status === selected}
            onClick={() => onSelect(status)}
            activeClassName="bg-bg-neutral-solid text-fg-on-neutral-solid"
          />
        ))}
      </div>
      {selected && (
        <p className="mt-3 text-sm text-fg-neutral-muted">{STATUS_INFO[selected].description}</p>
      )}
    </div>
  );
}
