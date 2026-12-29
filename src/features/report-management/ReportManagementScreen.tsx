import { Button } from '@baechan/ui/atoms/button';
import { CenteredSpinner } from '@baechan/ui/elements/CenteredSpinner';
import { EmptyState } from '@baechan/ui/elements/EmptyState';
import { ErrorState } from '@baechan/ui/elements/ErrorState';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { notifyFailure } from '@/shared/failures';
import { reportCountQuery } from '@/shared/moderation/report-count';
import { Pagination } from '@/shared/Pagination';
import { TabBar } from '@/shared/TabBar';
import { useDialog } from '@/shared/use-dialog';

import { AppealCard } from './AppealCard';
import type { ReportDialog } from './dialog';
import type { ReportSearch, ReportTab } from './report-search';
import { ReportCard } from './ReportCard';
import { ReportDialogs } from './ReportDialogs';
import { PAGE_SIZE, useReports } from './reports';

type TabInfo = { label: string; description: string; empty: string };

const TAB_INFO: Record<ReportTab | 'open', TabInfo> = {
  open: {
    label: '처리할 신고',
    description:
      '회원이 신고한 글과 댓글이에요. 급한 이유부터, 그다음은 오래 기다린 순서로 보여요.',
    empty: '처리할 신고가 없어요.',
  },
  appeals: {
    label: '다시 봐 달라는 요청',
    description: '글쓴이가 다시 봐 달라고 한 글과 댓글이에요. 오래 기다린 것부터 보여요.',
    empty: '다시 봐 달라는 요청이 없어요.',
  },
  done: {
    label: '처리한 신고',
    description: '처리한 신고예요. 최근에 처리한 것부터 보여요.',
    empty: '처리한 신고가 없어요.',
  },
};

type ReportManagementScreenProps = {
  search: ReportSearch;
  /** replace가 true면 지금 히스토리 칸을 바꾼다 */
  onSearchChange: (search: ReportSearch, options?: { replace: boolean }) => void;
};

export function ReportManagementScreen({ search, onSearchChange }: ReportManagementScreenProps) {
  const { tab, page = 1 } = search;
  const { data, dataUpdatedAt, isError, isFetching, isPending, isPlaceholderData, refetch } =
    useReports(search);
  const { data: counts } = useQuery(reportCountQuery);
  const queryClient = useQueryClient();
  const dialog = useDialog<ReportDialog>('report-dialog');
  /** 카드가 사라진 것을 볼 수 없는 사람에게 읽어 줄 결과 */
  const [notice, setNotice] = useState('');
  const listRef = useRef<HTMLElement>(null);
  const isDone = useRef(false);
  const info = TAB_INFO[tab ?? 'open'];
  const lastPage = Math.max(1, Math.ceil((data?.totalCount ?? 0) / PAGE_SIZE));
  // 마지막 쪽의 카드를 모두 처리했거나 주소를 고쳐 없는 쪽을 열었다
  const isPastEnd = data !== undefined && !isPlaceholderData && page > lastPage;
  // 옮겨 갈 쪽을 받는 동안 보여 줄 카드가 없다
  const hasNothingToShow = isPastEnd || (isPlaceholderData && data?.content.length === 0);
  const goToLastPage = useEffectEvent(() =>
    onSearchChange({ tab, page: lastPage > 1 ? lastPage : undefined }, { replace: true })
  );

  useEffect(() => {
    if (isPastEnd) {
      goToLastPage();
    }
  }, [isPastEnd]);

  // 누른 버튼이 카드와 함께 사라진다. 키보드 초점을 잃지 않게 목록으로 옮긴다
  const focusList = () => listRef.current?.focus({ preventScroll: true });
  // 같은 결과가 이어져도 다시 읽히게 비운다
  const clearNotice = () => setNotice('');
  const openDialog = (next: ReportDialog) => {
    clearNotice();
    isDone.current = false;
    dialog.open(next);
  };
  const cardProps = {
    now: dataUpdatedAt,
    onOpen: openDialog,
    onStart: clearNotice,
    onDone: (done: string) => {
      setNotice(done);
      focusList();
    },
  };
  const refresh = async () => {
    void queryClient.invalidateQueries(reportCountQuery);

    const { error } = await refetch();

    // 받은 목록이 없으면 화면이 알린다
    if (error && data) {
      notifyFailure(error, '새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h1 className="text-screen-title">신고</h1>
          <p className="mt-1 text-sm text-fg-neutral-muted">{info.description}</p>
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
      <p role="status" className="sr-only">
        {notice}
      </p>
      <div className="my-4 md:my-3">
        <TabBar
          label="신고 상태"
          tabs={[
            { label: withCount(TAB_INFO.open.label, counts?.openCount) },
            { id: 'appeals', label: withCount(TAB_INFO.appeals.label, counts?.appealCount) },
            { id: 'done', label: withCount(TAB_INFO.done.label, counts?.resolvedCount) },
          ]}
          selected={tab}
          onSelect={(next) => onSearchChange({ tab: next })}
        />
      </div>
      {!data && isError && (
        <ErrorState>
          <p>목록을 불러오지 못했어요.</p>
          <Button variant="outline" className="mt-4" onClick={() => void refresh()}>
            다시 시도
          </Button>
        </ErrorState>
      )}
      {isPending && <Loading />}
      {data && (
        <section ref={listRef} tabIndex={-1} aria-label={info.label} className="rounded-lg">
          {hasNothingToShow ? (
            <Loading />
          ) : (
            <div
              // 다른 쪽을 받는 동안 앞의 카드를 처리하지 않게 한다
              inert={isPlaceholderData}
              className={cn('space-y-3 transition-opacity', isPlaceholderData && 'opacity-60')}
            >
              {data.content.length === 0 && (
                <EmptyState className="rounded-lg border border-stroke-neutral-weak bg-bg-layer-default">
                  {info.empty}
                </EmptyState>
              )}
              {data.content.map((card) =>
                'hideId' in card ? (
                  <AppealCard key={card.hideId} card={card} {...cardProps} />
                ) : (
                  <ReportCard key={card.reports[0]?.id} card={card} {...cardProps} />
                )
              )}
            </div>
          )}
        </section>
      )}
      {data && data.totalCount > PAGE_SIZE && !isPastEnd && (
        <div className="mt-4">
          <Pagination
            // 다음 쪽을 받는 동안에는 앞 목록의 쪽 수다. 지금 쪽이 그보다 뒤면 거기까지는 있는 것으로 보인다
            last={Math.max(lastPage, page)}
            current={page}
            onSelect={(next) => onSearchChange({ tab, page: next })}
          />
        </div>
      )}
      {dialog.dialog && (
        <ReportDialogs
          dialog={dialog.dialog}
          isOpen={dialog.isOpen}
          onClose={dialog.close}
          onDone={(done) => {
            isDone.current = true;
            setNotice(done);
          }}
          onClosed={(event) => {
            dialog.forget();

            if (isDone.current) {
              isDone.current = false;
              event.preventDefault();
              focusList();
            }
          }}
        />
      )}
    </div>
  );
}

const Loading = () => (
  <div className="h-60">
    <CenteredSpinner />
  </div>
);

const withCount = (label: string, count?: number) =>
  count === undefined ? label : `${label} ${count}`;
