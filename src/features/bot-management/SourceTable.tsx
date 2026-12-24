import { Badge } from '@baechan/ui/atoms/badge';
import { DropdownMenuItem } from '@baechan/ui/atoms/dropdown-menu';
import { Switch } from '@baechan/ui/atoms/switch';
import { KebabMenu } from '@baechan/ui/elements/KebabMenu';
import { cn } from '@baechan/ui/lib/tailwind/utils';
import type { Ref } from 'react';

import { formatDate } from '@/shared/format-date';
import { HostLink } from '@/shared/HostLink';

import { type FeedBot, useToggleSource } from './feed';
import { describeLastCrawl, type FeedSource, STATUS_INFO, statusOf } from './source-status';

type RowActions = {
  /** 켜거나 끈 뒤. source는 바뀌기 전의 출처다 */
  onToggled: (source: FeedSource, enabled: boolean) => void;
  onEdit: (source: FeedSource) => void;
  onDelete: (source: FeedSource) => void;
};

type SourceTableProps = RowActions & {
  ref: Ref<HTMLTableElement>;
  sources: FeedSource[];
  /** 봇 이름을 보일 때 넘긴다 */
  bots?: FeedBot[];
  /** 방금 저장해 화면에 보여 줄 출처 */
  savedId?: string;
};

export function SourceTable({ ref, sources, bots, savedId, ...actions }: SourceTableProps) {
  return (
    <div
      // 탭을 옮기면 첫 줄부터 보이게 src/router.tsx가 이 이름으로 찾는다
      data-scroll-restoration-id="source-table"
      // 창에 다 들어가지 않으면 이 안에서만 스크롤한다. 초점이 옮겨 간 줄이 머리줄에 가리지 않게 그 높이를 비운다
      className="relative rounded-lg border border-stroke-neutral-weak bg-bg-layer-default fit-height:min-h-0 fit-height:scroll-pt-10 fit-height:overflow-y-auto"
    >
      <table
        ref={ref}
        tabIndex={-1}
        aria-label="출처 목록"
        className="w-full table-fixed border-separate border-spacing-0 text-sm"
      >
        <thead className="text-left text-xs text-fg-neutral-muted md:sticky md:top-0 md:z-10">
          <tr className="[&>th]:h-10 [&>th]:border-b [&>th]:border-stroke-neutral-weak [&>th]:bg-bg-neutral-weak [&>th]:font-normal">
            <th scope="col" className="rounded-tl-lg pl-4 lg:text-center">
              출처
            </th>
            {bots && (
              <th scope="col" className="w-24 text-center max-lg:hidden">
                봇
              </th>
            )}
            <th scope="col" className="w-48 text-center max-lg:hidden">
              상태
            </th>
            <th scope="col" className="w-36 text-center max-lg:hidden">
              마지막 수집
            </th>
            <th scope="col" className="w-28 text-center max-lg:hidden">
              올린 글
            </th>
            <th scope="col" className="w-14 text-center lg:w-20">
              켜짐
            </th>
            <th scope="col" className="w-12 rounded-tr-lg lg:w-16">
              <span className="sr-only">메뉴</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sources.map((source) => (
            <SourceRow
              key={source.id}
              source={source}
              botName={bots && (bots.find(({ id }) => id === source.botId)?.nickname ?? '')}
              isJustSaved={source.id === savedId}
              {...actions}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

type SourceRowProps = RowActions & {
  source: FeedSource;
  botName?: string;
  isJustSaved: boolean;
};

const scrollIntoView = (row: HTMLTableRowElement | null) =>
  row?.scrollIntoView({ block: 'nearest' });

function SourceRow({ source, botName, isJustSaved, onToggled, onEdit, onDelete }: SourceRowProps) {
  const toggle = useToggleSource(source, (enabled) => onToggled(source, enabled));
  const { name, url, postCount, lastPostedAt } = source;
  const lastPosted = lastPostedAt && (
    <>
      마지막 <time dateTime={lastPostedAt}>{formatDate(lastPostedAt)}</time>
    </>
  );
  const [lastCrawl, lastSuccess] = describeLastCrawl(source);

  return (
    <tr
      ref={isJustSaved ? scrollIntoView : undefined}
      className="align-top not-last:[&>td]:border-b lg:align-middle [&>td]:border-stroke-neutral-weak [&>td]:py-3 lg:[&>td]:py-1.5"
    >
      <td className="pr-3 pl-4">
        <p className="line-clamp-2 font-medium wrap-anywhere lg:line-clamp-1">{name}</p>
        <div className="mt-0.5 flex text-xs text-fg-neutral-muted">
          <HostLink url={url} />
        </div>
        {/* 좁은 화면에서는 나머지 칸을 이름 아래로 모은다 */}
        <div className="mt-2 lg:hidden">
          <SourceStatus source={source} />
          <div className="mt-1 text-xs text-fg-neutral-muted">
            {lastCrawl && (
              <p>
                마지막 수집 {lastCrawl}
                {lastSuccess && ` · ${lastSuccess}`}
              </p>
            )}
            <p>
              {botName !== undefined && `${botName} · `}
              올린 글 {postCount}건{lastPosted && <> · {lastPosted}</>}
            </p>
          </div>
        </div>
      </td>
      {botName !== undefined && <td className="truncate text-center max-lg:hidden">{botName}</td>}
      <td className="px-2 text-center max-lg:hidden">
        <SourceStatus source={source} />
      </td>
      <td className="text-center max-lg:hidden">
        {lastCrawl ?? '–'}
        {lastSuccess && <p className="mt-0.5 text-xs text-fg-neutral-muted">{lastSuccess}</p>}
      </td>
      <td className="text-center tabular-nums max-lg:hidden">
        {postCount}건
        {lastPosted && <p className="mt-0.5 text-xs text-fg-neutral-muted">{lastPosted}</p>}
      </td>
      <td className="text-center">
        <Switch
          aria-label={`${name} 켜짐`}
          checked={toggle.isPending ? toggle.variables : source.enabled}
          onCheckedChange={(enabled) => {
            if (!toggle.isPending) {
              toggle.mutate(enabled);
            }
          }}
        />
      </td>
      <td className="text-center">
        <KebabMenu aria-label={`${name} 메뉴`} className={cn('size-9 max-lg:-mt-2')}>
          <DropdownMenuItem onSelect={() => onEdit(source)}>고치기</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(source)}>
            삭제
          </DropdownMenuItem>
        </KebabMenu>
      </td>
    </tr>
  );
}

function SourceStatus({ source }: { source: FeedSource }) {
  const status = statusOf(source);
  const { label, tone } = STATUS_INFO[status];

  return (
    <>
      <Badge variant="secondary" tone={tone}>
        {label}
      </Badge>
      {status === 'FAILED' && (
        <p className="mt-1 line-clamp-2 text-xs wrap-anywhere text-fg-neutral-muted lg:mt-0.5">
          {source.lastError}
        </p>
      )}
    </>
  );
}
