import { Badge } from '@baechan/ui/atoms/badge';
import { Button } from '@baechan/ui/atoms/button';
import { Checkbox } from '@baechan/ui/atoms/checkbox';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { EyeOff, Lock } from 'lucide-react';
import { Fragment, useRef, useState } from 'react';

import { formatDateTime } from '@/shared/format-date';
import { HostLink } from '@/shared/HostLink';
import { HIDE_REASON_LABELS } from '@/shared/moderation/content';
import type { ContentDialog } from '@/shared/moderation/ContentDialogs';
import { SortHeader } from '@/shared/SortHeader';

import { AnalysisHistory, HistoryButton } from './AnalysisHistory';
import type { PageSize } from './page-size';
import type { PostSort } from './post-search';
import { PostMenu } from './PostMenu';
import { useRetryAnalysis } from './retry';
import { toggleAll, toggleOne } from './selection';
import { describeReason, isMasked, isRetryable, NO_RECORD, type Post, STATUS_INFO } from './status';

type PostTableProps = {
  posts: Post[];
  page: number;
  pageSize: PageSize;
  sort: PostSort;
  onSortChange: (sort: PostSort) => void;
  /** 다른 목록을 받는 동안 앞의 목록을 흐리게 남겨 둘 때 켠다 */
  disabled: boolean;
  /** 글을 숨기거나 되돌리거나 지우는 창을 연다 */
  onDialogOpen: (dialog: ContentDialog) => void;
};

export function PostTable({
  posts,
  page,
  pageSize,
  sort,
  onSortChange,
  disabled,
  onDialogOpen,
}: PostTableProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  /** 분석 기록을 펼친 글 */
  const [openIds, setOpenIds] = useState<string[]>([]);
  /** 건너뛴 글 없이 맡긴 수. 화면 읽기 프로그램에 읽어 준다 */
  const [retriedCount, setRetriedCount] = useState(0);
  const [shown, setShown] = useState({ page, pageSize, sort });
  const retry = useRetryAnalysis({
    onSuccess: ({ requestedIds, skippedIds }) => {
      // 기다리는 동안 새로 고른 글은 남긴다
      setCheckedIds((ids) =>
        ids.filter((id) => !requestedIds.includes(id) && !skippedIds.includes(id))
      );
      // 건너뛴 글이 있으면 알림이 읽어 준다
      setRetriedCount(skippedIds.length === 0 ? requestedIds.length : 0);
    },
  });

  // 쪽이나 보기 개수나 정렬을 바꾸면 고른 글과 펼친 기록을 비운다
  // (https://react.dev/reference/react/useState#storing-information-from-previous-renders)
  if (shown.page !== page || shown.pageSize !== pageSize || shown.sort !== sort) {
    setShown({ page, pageSize, sort });
    setCheckedIds([]);
    setOpenIds([]);
    setRetriedCount(0);
  }

  const selectable = posts.filter(isRetryable);
  // 목록에서 사라졌거나 돌릴 수 없게 된 글은 뺀다. 보이지 않는 글을 함께 맡기지 않는다
  const selectedIds = checkedIds.filter((id) => selectable.some((post) => post.id === id));
  /** 맡겼고 아직 바뀐 상태를 받지 못한 글. 이 글만 잠그고, 나머지는 미리 고르게 둔다 */
  const sentIds = retry.isPending ? retry.variables : [];
  const isSent = (id: string) => sentIds.includes(id);
  const freePosts = selectable.filter(({ id }) => !isSent(id));
  const freeSelectedIds = selectedIds.filter((id) => !isSent(id));
  const select = (ids: string[]) => {
    // 맡긴 글은 풀지 않는다. 맡기지 못하면 그대로 다시 맡긴다
    setCheckedIds([...selectedIds.filter(isSent), ...ids]);
    // 새로 고르기 시작하면 앞서 한 일의 결과는 다시 읽어 주지 않는다
    setRetriedCount(0);
  };
  const tableRef = useRef<HTMLTableElement>(null);
  // 막대의 버튼은 누르면 막대와 함께 사라진다. 키보드 초점을 잃지 않게 표로 옮긴다
  const focusTable = () => tableRef.current?.focus({ preventScroll: true });

  return (
    <div
      // 쪽을 옮기면 첫 줄부터 보이게 src/router.tsx가 이 이름으로 찾는다
      data-scroll-restoration-id="post-table"
      className={cn(
        'relative rounded-lg border border-stroke-neutral-weak bg-bg-layer-default transition-opacity',
        // 창에 다 들어가지 않으면 이 안에서만 스크롤한다. 초점이 옮겨 간 줄이 머리줄에 가리지 않게 그 높이를 비운다
        'fit-height:min-h-0 fit-height:scroll-pt-12 fit-height:overflow-y-auto lg:fit-height:scroll-pt-10',
        disabled && 'opacity-60'
      )}
    >
      <p role="status" className="sr-only">
        {/* 줄이 바뀐 것을 볼 수 없는 사람에게 읽어 준다 */}
        {retriedCount > 0 && `${retriedCount}건을 다시 분석하고 있어요. `}
        {selectedIds.length > 0 && `${selectedIds.length}건 골랐어요`}
      </p>
      {selectedIds.length > 0 && (
        // 폰에서는 화면 아래에 붙고, 넓은 화면에서는 머리줄을 덮는다. 높이를 차지하지 않아 고를 때 표가 밀리지 않는다
        <div
          role="group"
          aria-label="고른 글"
          className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-stroke-neutral-weak bg-bg-layer-floating p-3 md:sticky md:top-0 md:bottom-auto md:-mb-12 md:ml-12 md:h-12 md:rounded-tr-lg md:bg-bg-neutral-weak md:py-0 md:pr-3 md:pl-0 lg:-mb-10 lg:h-10"
        >
          <p className="flex-1 text-sm font-medium">{selectedIds.length}건 골랐어요</p>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled || freeSelectedIds.length === 0}
            onClick={() => {
              select([]);
              focusTable();
            }}
          >
            고르기 취소
          </Button>
          <Button
            size="sm"
            // 요청이 겹치지 않게 앞의 요청이 끝날 때까지 기다린다
            disabled={disabled || retry.isPending}
            onClick={() => {
              retry.mutate(selectedIds);
              setRetriedCount(0);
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
        aria-label="글 목록"
        className="w-full table-fixed border-separate border-spacing-0 text-sm"
      >
        <thead className="text-left text-xs text-fg-neutral-muted md:sticky md:top-0 md:z-10">
          <tr className="[&>th]:h-12 lg:[&>th]:h-10 [&>th]:border-b [&>th]:border-stroke-neutral-weak [&>th]:bg-bg-neutral-weak [&>th]:font-normal">
            <th scope="col" className="w-12 rounded-tl-lg pl-4">
              {selectable.length > 0 ? (
                <Checkbox
                  aria-label={freeSelectedIds.length > 0 ? '모두 풀기' : '이 쪽의 글 모두 고르기'}
                  className="block"
                  checked={headerState(selectedIds.length, selectable.length)}
                  disabled={disabled || freePosts.length === 0}
                  onCheckedChange={() => select(toggleAll(freePosts, freeSelectedIds))}
                />
              ) : (
                <span className="sr-only">고르기</span>
              )}
            </th>
            {/* 창이 넓으면(xl) 상태에서 이유를, 마지막 분석에서 기록을 떼어 칸을 나눈다 */}
            <th scope="col" className="lg:text-center">
              글
            </th>
            <th scope="col" className="w-60 text-center max-lg:hidden xl:w-24">
              <span className="xl:hidden">AI 요약 </span>상태
            </th>
            <th scope="col" className="w-56 text-center max-xl:hidden">
              이유
            </th>
            <SortHeader
              label="올린 날"
              first="LATEST"
              reversed="OLDEST"
              sort={sort}
              onSortChange={onSortChange}
              isCovered={selectedIds.length > 0}
              className="w-28 max-lg:hidden xl:w-36"
            />
            <SortHeader
              label="마지막 분석"
              first="ANALYSIS_LATEST"
              reversed="ANALYSIS_OLDEST"
              sort={sort}
              onSortChange={onSortChange}
              isCovered={selectedIds.length > 0}
              className="w-36 max-lg:hidden"
            />
            <th scope="col" className="w-24 text-center max-xl:hidden">
              기록
            </th>
            <th scope="col" className="w-12 rounded-tr-lg text-center xl:w-16">
              <span className="sr-only">메뉴</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {posts.map((post) => {
            const isSelected = selectedIds.includes(post.id);
            const isHistoryOpen = openIds.includes(post.id);

            return (
              <Fragment key={post.id}>
                <PostRow
                  post={post}
                  isSelected={isSelected}
                  isHistoryOpen={isHistoryOpen}
                  disabled={disabled || isSent(post.id)}
                  onToggle={() => select(toggleOne(freeSelectedIds, post.id))}
                  onHistoryToggle={() => setOpenIds(toggleOne(openIds, post.id))}
                  onDialogOpen={onDialogOpen}
                />
                {isHistoryOpen && (
                  <tr className="[&>td]:border-stroke-neutral-weak [&>td]:pb-4 not-last:[&>td]:border-b">
                    <td />
                    {/* 글 칸부터 끝까지 쓴다. 폭마다 칸 수가 달라 셋 중 하나만 보인다 */}
                    <td colSpan={2} className="pr-3 lg:hidden">
                      <AnalysisHistory logs={post.analysisLogs} />
                    </td>
                    <td colSpan={5} className="pr-4 max-lg:hidden xl:hidden">
                      <AnalysisHistory logs={post.analysisLogs} />
                    </td>
                    <td colSpan={7} className="pr-4 max-xl:hidden">
                      <AnalysisHistory logs={post.analysisLogs} />
                    </td>
                  </tr>
                )}
              </Fragment>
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

  return selectedCount === selectableCount ? true : 'indeterminate';
}

type PostRowProps = {
  post: Post;
  isSelected: boolean;
  isHistoryOpen: boolean;
  disabled: boolean;
  onToggle: () => void;
  onHistoryToggle: () => void;
  onDialogOpen: (dialog: ContentDialog) => void;
};

function PostRow({
  post,
  isSelected,
  isHistoryOpen,
  disabled,
  onToggle,
  onHistoryToggle,
  onDialogOpen,
}: PostRowProps) {
  const checkboxId = `post-${post.id}`;
  const titleClassName = 'line-clamp-2 font-medium lg:line-clamp-1';
  const uploadedAt = <time dateTime={post.createdAt}>{formatDateTime(post.createdAt)}</time>;
  // 지금 링크의 본문을 못 읽어 분석을 맡기지 못했다. 못 읽었다는 기록은 있고, 링크를 바꾸기 전의 분석도 기록에 남아 있을 수 있다
  const isNotAnalyzed = !post.requestedAt && post.analysisLogs.length > 0;
  const analyzedAt = post.requestedAt ? (
    <time dateTime={post.requestedAt}>{formatDateTime(post.requestedAt)}</time>
  ) : (
    NO_RECORD
  );
  const historyButton = (
    <HistoryButton
      count={post.analysisLogs.length}
      isOpen={isHistoryOpen}
      onToggle={onHistoryToggle}
    />
  );

  return (
    <tr
      className={cn(
        'relative align-top lg:align-middle [&>td]:border-stroke-neutral-weak [&>td]:py-3 lg:[&>td]:py-1.5',
        // 펼친 기록은 글과 한 덩어리로 보이게 줄을 긋지 않는다
        !isHistoryOpen && 'not-last:[&>td]:border-b',
        // 고른 바탕이 표의 둥근 모서리 밖으로 나오지 않게 한다
        'last:[&>td]:first:rounded-bl-lg last:[&>td]:last:rounded-br-lg',
        // 옅은 글자색은 이 바탕에서 대비가 모자라 본문색으로 바꾼다
        isSelected && '[&>td]:bg-bg-informative-weak [&_.text-fg-neutral-muted]:text-fg-neutral'
      )}
    >
      <td className="pl-4">
        {isRetryable(post) && (
          <Checkbox
            id={checkboxId}
            className="relative z-1 mt-0.5 block lg:mt-0"
            checked={isSelected}
            disabled={disabled}
            onCheckedChange={onToggle}
          />
        )}
      </td>
      <td className="pr-3">
        {isRetryable(post) ? (
          // 줄의 어디를 눌러도 골라지게 라벨을 줄 전체로 넓힌다. 체크박스와 링크는 그 위에 둔다
          <label
            htmlFor={checkboxId}
            className={cn(
              titleClassName,
              'after:absolute after:inset-0',
              !disabled && 'cursor-pointer'
            )}
          >
            <PostTitle post={post} />
          </label>
        ) : (
          <p className={titleClassName}>
            <PostTitle post={post} />
          </p>
        )}
        {(post.hiddenReason || !isMasked(post)) && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-fg-neutral-muted lg:flex-nowrap">
            {post.hiddenReason && (
              // 좁은 화면에서는 닉네임 위에 따로 한 줄을 쓴다
              <span className="flex shrink-0 items-center gap-1 text-fg-neutral max-lg:basis-full">
                <EyeOff aria-hidden className="size-3.5 text-fg-warning" />
                <span>
                  <span className="font-medium">숨긴 글</span>(
                  {HIDE_REASON_LABELS[post.hiddenReason]})
                </span>
              </span>
            )}
            {!isMasked(post) && (
              <>
                {post.hiddenReason && (
                  <span aria-hidden className="max-lg:hidden">
                    ·
                  </span>
                )}
                <span className="max-w-1/2 shrink-0 truncate">
                  {post.nickname ?? '탈퇴한 회원'}
                </span>
                {post.url && (
                  <>
                    <span aria-hidden>·</span>
                    <HostLink url={post.url} />
                  </>
                )}
              </>
            )}
          </div>
        )}
        {/* 좁은 화면에서는 나머지 칸을 글 아래로 모은다. 위쪽 메뉴가 나오는 폭(md)에서 칸을 나누면 제목이 너무 좁아져 lg로 가른다 */}
        <div className="mt-2 lg:hidden">
          <PostStatus post={post} />
          <p className="mt-1 text-xs text-fg-neutral-muted">
            올린 날 {uploadedAt} · 마지막 분석 {isNotAnalyzed ? '없음' : analyzedAt}
          </p>
          {historyButton}
        </div>
      </td>
      <td className="px-2 text-center max-lg:hidden">
        <PostStatus post={post} reasonClassName="xl:hidden" />
      </td>
      <td className="px-3 text-xs text-fg-neutral-muted max-xl:hidden">{describeReason(post)}</td>
      <td className="text-center text-fg-neutral-muted tabular-nums max-lg:hidden">{uploadedAt}</td>
      <td className="text-center text-fg-neutral-muted tabular-nums max-lg:hidden">
        {isNotAnalyzed ? '분석 안 됨' : analyzedAt}
        <div className="xl:hidden">{historyButton}</div>
      </td>
      <td className="max-xl:hidden">{historyButton}</td>
      <td className="text-center">
        <PostMenu post={post} onOpen={onDialogOpen} />
      </td>
    </tr>
  );
}

type PostStatusProps = {
  post: Post;
  reasonClassName?: string;
};

function PostStatus({ post, reasonClassName }: PostStatusProps) {
  const { label, tone } = STATUS_INFO[post.status];

  return (
    <>
      <Badge variant="secondary" tone={tone}>
        {label}
      </Badge>
      <p className={cn('mt-1 text-xs text-fg-neutral-muted lg:mt-0.5', reasonClassName)}>
        {describeReason(post)}
      </p>
    </>
  );
}

function PostTitle({ post }: { post: Post }) {
  if (isMasked(post)) {
    return (
      <span className="flex items-center gap-1.5 font-normal text-fg-neutral-muted">
        <Lock aria-hidden className="size-3.5 shrink-0" />
        다른 회원의 비공개 글
      </span>
    );
  }

  return post.title || '제목 없음';
}
