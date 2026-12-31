import { Button } from '@baechan/ui/atoms/button';
import { CenteredSpinner } from '@baechan/ui/elements/CenteredSpinner';
import { EmptyState } from '@baechan/ui/elements/EmptyState';
import { ErrorState } from '@baechan/ui/elements/ErrorState';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { RotateCw } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { type ContentDialog, ContentDialogs } from '@/shared/moderation/ContentDialogs';
import { Pagination } from '@/shared/Pagination';
import { SearchForm } from '@/shared/SearchForm';
import { SortMenu } from '@/shared/SortMenu';
import { useDialog } from '@/shared/use-dialog';

import { type PageSize, PAGE_SIZES, pageAfterResize, usePageSize } from './page-size';
import { PageSizeSelect } from './PageSizeSelect';
import { type PostSearch, type PostSort, SORT_LABELS, sortOf, TABS } from './post-search';
import { PostFilter } from './PostFilter';
import { POSTS_KEY, usePosts, useRefreshPosts } from './posts';
import { PostTable } from './PostTable';
import { STATUS_INFO } from './status';

type PostManagementScreenProps = {
  search: PostSearch;
  /** replace가 true면 지금 히스토리 칸을 바꾼다 */
  onSearchChange: (search: PostSearch, options?: { replace: boolean }) => void;
};

export function PostManagementScreen({ search, onSearchChange }: PostManagementScreenProps) {
  const [pageSize, setPageSize] = usePageSize();
  const { data, isError, isPending, isPlaceholderData, refetch } = usePosts(search, pageSize);
  const refresh = useRefreshPosts();
  const dialog = useDialog<ContentDialog>('post-dialog');
  /** 숨기거나 되돌리거나 지운 결과. 줄이 바뀐 것을 볼 수 없는 사람에게 읽어 준다 */
  const [notice, setNotice] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isDeleted = useRef(false);
  const { tab, status, q, page = 1 } = search;
  const sort = sortOf(search);
  // 순서가 바뀌면 보던 쪽은 뜻이 없어 첫 쪽부터 본다
  const changeSort = (next: PostSort) => onSearchChange({ tab, status, q, sort: next });
  // 개수는 주소에 없어, 히스토리에 칸을 더하면 뒤로 가기가 다른 글을 보여 준다
  const changePageSize = (next: PageSize) => {
    setPageSize(next);
    onSearchChange({ ...search, page: pageAfterResize(page, pageSize, next) }, { replace: true });
  };
  const openDialog = (next: ContentDialog) => {
    // 같은 결과가 이어져도 다시 읽히게 비운다
    setNotice('');
    isDeleted.current = false;
    dialog.open(next);
  };
  const lastPage = Math.max(1, Math.ceil((data?.totalCount ?? 0) / pageSize));
  // 글이 줄었거나 주소를 고쳐 없는 쪽을 열었다
  const isPastEnd = data !== undefined && !isPlaceholderData && page > lastPage;
  // 옮겨 갈 목록을 받는 동안 보여 줄 앞 목록이 없다
  const hasNothingToShow =
    isPending || isPastEnd || (isPlaceholderData && data?.content.length === 0);
  const goToLastPage = useEffectEvent(() =>
    onSearchChange({ ...search, page: lastPage }, { replace: true })
  );

  useEffect(() => {
    if (isPastEnd) {
      goToLastPage();
    }
  }, [isPastEnd]);

  return (
    // 폰에서는 고른 글의 막대가 화면 아래에 붙는다. 목록 끝이 가리지 않게 그만큼 비워 둔다.
    // PC에서는 창 높이에서 틀(AdminLayout)의 위쪽 메뉴와 위아래 여백 5rem을 뺀 만큼만 쓰고, 넘치면 표가 줄어든다
    <div className="mx-auto max-w-6xl max-md:pb-20 fit-height:flex fit-height:h-[calc(100svh-5rem)] fit-height:flex-col">
      <div className="flex flex-wrap items-start gap-x-3">
        <div className="flex-1">
          <h1 ref={headingRef} tabIndex={-1} className="text-screen-title">
            글 관리
          </h1>
          <p className="mt-1 text-sm text-fg-neutral-muted">
            AI 요약에 문제가 있는 글이에요. 다른 글은 검색해서 찾을 수 있어요.
          </p>
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="새로고침"
          className="lg:order-last"
          // 아직 받은 목록이 없으면 그 요청을 다시 보낸다
          onClick={() =>
            data && !isPlaceholderData ? refresh.mutate({ search, pageSize }) : void refetch()
          }
        >
          <RotateCw
            aria-hidden
            className={cn(
              (isPending || isPlaceholderData || refresh.isPending) && 'motion-safe:animate-spin'
            )}
          />
        </Button>
        <SearchForm
          label="글 검색"
          placeholder="제목, 닉네임, 글 주소, 원문 링크"
          query={q}
          onSearch={(next) => onSearchChange({ q: next })}
        />
      </div>
      {/* 표 안의 결과 칸은 마지막 글을 지우면 표와 함께 사라져 읽히지 않는다 */}
      <p aria-live="polite" className="sr-only">
        {notice}
      </p>
      {q ? (
        <p role="status" className="my-4 text-sm md:my-3">
          <b className="break-all">‘{q}’</b>{' '}
          {data && !isPlaceholderData ? (
            <>
              검색 결과 {data.totalCount}건{' '}
              <span className="text-fg-neutral-muted">· 요약이 잘된 글도 함께 나와요</span>
            </>
          ) : (
            !isError && '찾는 중이에요'
          )}
        </p>
      ) : (
        <PostFilter selected={search} counts={data?.counts} onSelect={onSearchChange} />
      )}
      {!data && isError && (
        <ErrorState>
          <p>목록을 불러오지 못했어요.</p>
          <Button variant="outline" className="mt-4" onClick={() => void refetch()}>
            다시 시도
          </Button>
        </ErrorState>
      )}
      {hasNothingToShow && (
        <div className="h-60">
          <CenteredSpinner />
        </div>
      )}
      {data?.content.length === 0 && !hasNothingToShow && (
        <EmptyState className="rounded-lg border border-stroke-neutral-weak bg-bg-layer-default">
          {emptyMessage(search)}
        </EmptyState>
      )}
      {data && data.content.length > 0 && (
        <>
          <SortMenu labels={SORT_LABELS} sort={sort} onSortChange={changeSort} />
          <PostTable
            // 다른 목록으로 옮기면 새 표다. 정렬과 쪽과 보기 개수는 넣지 않는다. 새로 그리면 방금 누른 머리글이 초점을
            // 잃고, 맡기는 중인 글의 잠금이 풀린다
            key={JSON.stringify([tab, status, q])}
            posts={data.content}
            page={page}
            pageSize={pageSize}
            sort={sort}
            onSortChange={changeSort}
            disabled={isPlaceholderData}
            onDialogOpen={openDialog}
          />
        </>
      )}
      {data && data.totalCount > 0 && !isPastEnd && (
        // 양옆 칸의 폭이 같아 쪽 번호가 가운데에 온다. 폰에서는 폭이 모자라 두 줄로 놓는다
        <div className="mt-4 flex flex-col items-center gap-2 md:mt-3 md:grid md:grid-cols-[1fr_auto_1fr] lg:mt-2">
          <div className="md:col-start-2">
            <Pagination
              // 다음 쪽을 받는 동안에는 앞 목록의 쪽 수다. 지금 쪽이 그보다 뒤면 거기까지는 있는 것으로 보인다
              last={Math.max(lastPage, page)}
              current={page}
              onSelect={(next) => onSearchChange({ ...search, page: next })}
            />
          </div>
          {/* 가장 적게 보는 개수로도 한 쪽이면 바꿔도 달라지는 것이 없다 */}
          {data.totalCount > PAGE_SIZES[0] && (
            <div className="md:justify-self-end">
              <PageSizeSelect pageSize={pageSize} onPageSizeChange={changePageSize} />
            </div>
          )}
        </div>
      )}
      {dialog.dialog && (
        <ContentDialogs
          dialog={dialog.dialog}
          listKey={POSTS_KEY}
          isOpen={dialog.isOpen}
          onClose={dialog.close}
          onDone={(done, hasDeleted = false) => {
            isDeleted.current = hasDeleted;
            setNotice(done);
          }}
          onClosed={(event) => {
            dialog.forget();

            // 창을 연 메뉴 버튼이 줄과 함께 사라지고, 마지막 글이면 표도 사라진다. 키보드 초점을 잃지 않게 제목으로 옮긴다
            if (isDeleted.current) {
              isDeleted.current = false;
              event.preventDefault();
              headingRef.current?.focus({ preventScroll: true });
            }
          }}
        />
      )}
    </div>
  );
}

function emptyMessage({ q, tab, status }: PostSearch) {
  if (q) {
    return '찾는 글이 없어요.';
  }

  if (status) {
    return `${STATUS_INFO[status].label} 상태인 글이 없어요.`;
  }

  return tab
    ? `‘${TABS[tab].label}’에 해당하는 글이 없어요.`
    : 'AI 요약에 문제가 있는 글이 없어요.';
}
