import { Button } from '@baechan/ui/atoms/button';
import { CenteredSpinner } from '@baechan/ui/elements/CenteredSpinner';
import { EmptyState } from '@baechan/ui/elements/EmptyState';
import { ErrorState } from '@baechan/ui/elements/ErrorState';
import { toast } from '@baechan/ui/lib/toast/toast';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import { useQuery } from '@tanstack/react-query';
import { Plus, RotateCw } from 'lucide-react';
import { useRef, useState } from 'react';

import { FormDialog } from '@/shared/FormDialog';
import { SearchForm } from '@/shared/SearchForm';
import { SortMenu } from '@/shared/SortMenu';
import { TabBar } from '@/shared/TabBar';
import { useOverlayEntry } from '@/shared/use-overlay-entry';

import { type BotSearch, SORT_LABELS, sortOf, type SourceSort } from './bot-search';
import { DeleteSourceDialog } from './DeleteSourceDialog';
import {
  type FeedBot,
  feedQuery,
  type SourceValues,
  useDeleteSource,
  useRefreshFeed,
} from './feed';
import {
  type FeedSource,
  matchesQuery,
  sortSources,
  type SourceStatus,
  statusOf,
} from './source-status';
import { SourceForm } from './SourceForm';
import { SourceTable } from './SourceTable';
import { TopicForm } from './TopicForm';

type BotManagementScreenProps = {
  search: BotSearch;
  onSearchChange: (search: BotSearch) => void;
};

type OpenDialog =
  | { type: 'source'; source?: FeedSource }
  | { type: 'delete'; source: FeedSource }
  | { type: 'topic'; bot: FeedBot };

export function BotManagementScreen({ search, onSearchChange }: BotManagementScreenProps) {
  const { data, isError, isPending, refetch } = useQuery(feedQuery);
  const bot = data?.bots.find(({ id }) => id === search.bot);
  const { q } = search;
  const sort = sortOf(search);
  const changeSort = (next: SourceSort) => onSearchChange({ ...search, sort: next });
  const { held, hold, release } = useHeldStatuses(JSON.stringify(search));
  const refresh = useRefreshFeed({ onSuccess: release });
  /** 표만 봐서는 바뀐 것을 알 수 없는 사람에게 읽어 줄 글 */
  const [notice, setNotice] = useState('');
  const [savedId, setSavedId] = useState<string>();
  const [dialog, setDialog] = useState<OpenDialog>();
  const overlay = useOverlayEntry('bot-dialog');
  const tableRef = useRef<HTMLTableElement>(null);
  const isDeleted = useRef(false);
  const deletion = useDeleteSource({
    onSuccess: ({ name }) => {
      isDeleted.current = true;
      setNotice(`${name} 출처를 삭제했어요.`);
      overlay.close();
    },
    onError: overlay.close,
  });
  /** 지금 보는 목록에 드는 출처인지 */
  const isInList = (source: FeedSource) =>
    q ? matchesQuery(source, q) : !bot || source.botId === bot.id;
  const sources = sortSources(data?.sources.filter(isInList) ?? [], sort, held);

  const openDialog = (next: OpenDialog) => {
    setDialog(next);
    overlay.open();
  };
  const isDialogOpen = (type: OpenDialog['type']) => overlay.isOpen && dialog?.type === type;
  // 앞으로 가기로 지난 창이 다시 열리지 않게 다 닫히면 지운다
  const forgetDialog = () => setDialog(undefined);

  const handleSaved = ({ name, botId }: SourceValues, isNew: boolean) => {
    setNotice(`${name} 출처를 ${isNew ? '추가했어요' : '고쳤어요'}.`);

    // 다른 봇의 탭에 있어 이 표에는 나오지 않는다
    if (bot && bot.id !== botId) {
      const owner = data?.bots.find(({ id }) => id === botId)?.nickname;

      toast.info(`${name} 출처는 ${owner} 탭에서 볼 수 있어요.`);
    }
  };
  const handleListed = (source: FeedSource) => {
    setSavedId(source.id);

    // 서버가 찾은 주소로 저장되므로 검색 결과에 드는지는 받은 목록으로 안다
    if (!isInList(source) && q) {
      toast.info(`${source.name} 출처는 전체 탭에서 볼 수 있어요.`);
    }
  };

  return (
    // PC에서는 창 높이에서 틀(AdminLayout)의 위쪽 메뉴와 위아래 여백 5rem을 뺀 만큼만 쓰고, 넘치면 표가 줄어든다
    <div className="mx-auto max-w-6xl fit-height:flex fit-height:h-[calc(100svh-5rem)] fit-height:flex-col">
      <div className="flex flex-wrap items-start gap-x-3">
        <div className="flex-1">
          <h1 className="text-screen-title">봇 관리</h1>
          <p className="mt-1 text-sm text-fg-neutral-muted">
            봇이 글을 가져오는 출처와 봇의 관심사를 관리해요.
          </p>
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="새로고침"
          className="lg:order-last"
          // 아직 받은 목록이 없으면 그 요청을 다시 보낸다
          onClick={() => (data ? refresh.mutate() : void refetch())}
        >
          <RotateCw
            aria-hidden
            className={cn((isPending || refresh.isPending) && 'motion-safe:animate-spin')}
          />
        </Button>
        {data && (
          <Button
            size="sm"
            className="lg:order-last"
            onClick={() => openDialog({ type: 'source' })}
          >
            <Plus aria-hidden className="size-4" />
            출처 추가
          </Button>
        )}
        <SearchForm
          label="출처 검색"
          placeholder="이름, 주소"
          query={q}
          onSearch={(next) => onSearchChange({ q: next })}
        />
      </div>
      <p role="status" className="sr-only">
        {notice}
      </p>
      {isPending && (
        <div className="h-60">
          <CenteredSpinner />
        </div>
      )}
      {!data && isError && (
        <ErrorState>
          <p>목록을 불러오지 못했어요.</p>
          <Button variant="outline" className="mt-4" onClick={() => void refetch()}>
            다시 시도
          </Button>
        </ErrorState>
      )}
      {data && (
        <>
          {q ? (
            <p role="status" className="my-4 text-sm md:my-3">
              <b className="break-all">‘{q}’</b> 검색 결과 {sources.length}곳
            </p>
          ) : (
            <div className="my-4 md:my-3">
              <TabBar
                label="봇"
                tabs={[
                  { label: `전체 ${data.sources.length}` },
                  ...data.bots.map(({ id, nickname }) => ({
                    id,
                    label: `${nickname} ${data.sources.filter(({ botId }) => botId === id).length}`,
                  })),
                ]}
                selected={bot?.id}
                onSelect={(id) => onSearchChange({ bot: id })}
              />
              {bot && (
                <section
                  aria-label="관심사"
                  className="mt-3 flex items-start gap-3 rounded-lg bg-bg-neutral-weak py-2 pr-2 pl-4 text-sm"
                >
                  <h2 className="shrink-0 py-1.5 text-fg-neutral-muted">관심사</h2>
                  <p className="min-w-0 flex-1 py-1.5 wrap-anywhere">{bot.topic}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="관심사 고치기"
                    onClick={() => openDialog({ type: 'topic', bot })}
                  >
                    고치기
                  </Button>
                </section>
              )}
            </div>
          )}
          {sources.length === 0 ? (
            <EmptyState className="rounded-lg border border-stroke-neutral-weak bg-bg-layer-default">
              {q ? '찾는 출처가 없어요.' : '아직 출처가 없어요.'}
            </EmptyState>
          ) : (
            <>
              <SortMenu labels={SORT_LABELS} sort={sort} onSortChange={changeSort} />
              <SourceTable
                ref={tableRef}
                sources={sources}
                bots={bot ? undefined : data.bots}
                savedId={savedId}
                sort={sort}
                onSortChange={changeSort}
                onToggled={(source, enabled) => {
                  hold(source);
                  setNotice(`${source.name} 출처를 ${enabled ? '켰어요' : '껐어요'}.`);
                }}
                onEdit={(source) => openDialog({ type: 'source', source })}
                onDelete={(source) => openDialog({ type: 'delete', source })}
              />
            </>
          )}
          <FormDialog
            title={dialog?.type === 'source' && dialog.source ? '출처 고치기' : '출처 추가'}
            isOpen={isDialogOpen('source')}
            onClose={overlay.close}
            onClosed={forgetDialog}
          >
            {dialog?.type === 'source' && (
              <SourceForm
                source={dialog.source}
                bots={data.bots}
                defaultBotId={bot?.id}
                onClose={overlay.close}
                onSaved={(values) => handleSaved(values, !dialog.source)}
                onListed={handleListed}
              />
            )}
          </FormDialog>
          <FormDialog
            title={dialog?.type === 'topic' ? `${dialog.bot.nickname}의 관심사` : ''}
            isOpen={isDialogOpen('topic')}
            onClose={overlay.close}
            onClosed={forgetDialog}
          >
            {dialog?.type === 'topic' && (
              <TopicForm
                bot={dialog.bot}
                onClose={overlay.close}
                onSaved={() => setNotice(`${dialog.bot.nickname}의 관심사를 고쳤어요.`)}
              />
            )}
          </FormDialog>
          <DeleteSourceDialog
            name={dialog?.type === 'delete' ? dialog.source.name : undefined}
            isOpen={isDialogOpen('delete')}
            isDeleting={deletion.isPending}
            onDelete={() => {
              if (dialog?.type === 'delete' && !deletion.isPending) {
                deletion.mutate(dialog.source);
              }
            }}
            onClose={overlay.close}
            onClosed={(event) => {
              forgetDialog();

              // 창을 연 버튼이 줄과 함께 사라졌다. 키보드 초점을 잃지 않게 표로 옮긴다
              if (isDeleted.current) {
                isDeleted.current = false;
                event.preventDefault();
                tableRef.current?.focus({ preventScroll: true });
              }
            }}
          />
        </>
      )}
    </div>
  );
}

/** 켜거나 끈 출처의 바뀌기 전 상태. 다른 목록(list)이나 정렬로 바꾸거나 새로고침하면 잊는다. */
function useHeldStatuses(list: string) {
  const [kept, setKept] = useState<{ list: string; held: Record<string, SourceStatus> }>({
    list,
    held: {},
  });

  // 렌더 중에 고쳐 새 목록을 옛 순서로 그리지 않는다(https://react.dev/reference/react/useState#storing-information-from-previous-renders)
  if (kept.list !== list) {
    setKept({ list, held: {} });
  }

  return {
    held: kept.held,
    hold: (source: FeedSource) =>
      setKept(({ held }) => ({
        list,
        held: { ...held, [source.id]: held[source.id] ?? statusOf(source) },
      })),
    release: () => setKept({ list, held: {} }),
  };
}
