import { toast } from '@baechan/ui/lib/toast/toast';
import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';

import { api, dataOf } from '@/api/client';
import { SessionEndedError } from '@/api/errors';
import type { components, paths } from '@/api/openapi.gen';

import type { PageSize } from './page-size';
import { type PostSearch, sortOf, TABS } from './post-search';

export type PostPage = components['schemas']['PostAdminPageResponse'];

const CHECK_INTERVAL_MS = 5_000;

/** id는 주소에 싣는데, 방화벽이 2,048바이트를 넘는 조건을 막는다. 하나에 41바이트라 50개면 넘는다 */
const MAX_IDS_PER_REQUEST = 40;

export const POSTS_KEY = ['posts'];

/**
 * 글 한 쪽을 읽고, 이 목록을 연 시각을 기억해 다른 쪽을 읽을 때 돌려보낸다. 그래야 그사이 다시 맡긴 글이 목록에 남아 다음 쪽에서
 * 글을 건너뛰지 않는다. 정렬이나 보기 개수만 바꾸면 같은 목록이라 맡긴 글이 남는다. 탭이나 검색어를 바꾸거나 새로고침하면 새 목록이다.
 */
export function usePosts(search: PostSearch, pageSize: PageSize) {
  const list = JSON.stringify([search.tab, search.status, search.q]);
  const [opened, setOpened] = useState<{ list: string; at?: string }>({ list });
  const openedAt = opened.list === list ? opened.at : undefined;
  const query = useQuery(postsQuery(search, pageSize, openedAt));
  const latest = query.data && !query.isPlaceholderData ? query.data.openedAt : openedAt;

  // 렌더 중에 고쳐 다음 요청 전에 반영한다(https://react.dev/reference/react/useState#storing-information-from-previous-renders)
  if (opened.list !== list || opened.at !== latest) {
    setOpened({ list, at: latest });
  }

  return query;
}

/**
 * 조건에 맞는 글 한 쪽. 처음 받은 뒤로는 그 글들의 상태만 새로 받는다. 다시 맡긴 글이 조건에서 벗어나도 그 자리에서 결과를
 * 보여 주기 위해서다. 목록을 처음부터 다시 받는 것은 [useRefreshPosts]가 한다.
 */
const postsQuery = (search: PostSearch, pageSize: PageSize, openedAt?: string) =>
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- openedAt은 첫 응답에서 정해진다. 키에 넣으면 받은 목록을 바로 다시 받는다
  queryOptions({
    queryKey: [...POSTS_KEY, search, pageSize],
    queryFn: async ({ client, queryKey, signal }): Promise<PostPage> => {
      const shown = client.getQueryData<PostPage>(queryKey);

      if (!shown || shown.content.length === 0) {
        return fetchPage(search, pageSize, { openedAt, signal });
      }

      const { content, counts } = await fetchPostsByIds(
        shown.content.map(({ id }) => id),
        signal
      );

      // 보던 글이 모두 지워졌다. 남은 글이 있는지 다시 받는다
      if (content.length === 0) {
        return fetchPage(search, pageSize, { openedAt, signal });
      }

      // 서버는 ids로 찾으면 늘 올린 날 최신순으로 준다. 보던 순서에 놓고, 그사이 지워진 글은 뺀다
      return {
        ...shown,
        content: shown.content.flatMap(({ id }) => content.find((post) => post.id === id) ?? []),
        totalCount: shown.totalCount - (shown.content.length - content.length),
        counts,
      };
    },
    refetchInterval: ({ state }) =>
      state.data?.content.some(({ status }) => status === 'PROCESSING') ? CHECK_INTERVAL_MS : false,
    // 쪽을 바꾸는 동안 표가 비었다가 다시 차지 않게 한다
    placeholderData: keepPreviousData,
    // 다른 쪽에 갔다 오면 목록을 처음부터 다시 받는다
    gcTime: 0,
  });

/** 지금 조건에 맞는 글을 처음부터 다시 받는다. 실패하면 보던 목록을 그대로 둔다. */
export function useRefreshPosts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ search, pageSize }: { search: PostSearch; pageSize: PageSize }) =>
      fetchPage(search, pageSize),
    onSuccess: async (page, { search, pageSize }) => {
      const { queryKey } = postsQuery(search, pageSize);

      // 받는 사이 다른 쪽으로 옮겼으면 버린다
      if (!queryClient.getQueryData(queryKey)) {
        return;
      }

      // 앞서 보낸 상태 확인이 늦게 와서 새 목록을 옛 목록으로 되돌리지 않게 한다
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<PostPage>(queryKey, page);
    },
    onError: (error) => {
      // 로그인이 끝난 안내는 로그인 화면으로 보내는 쪽이 한다
      if (!(error instanceof SessionEndedError)) {
        toast.error('새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
    },
  });
}

function fetchPage(
  search: PostSearch,
  pageSize: PageSize,
  { openedAt, signal }: { openedAt?: string; signal?: AbortSignal } = {}
) {
  const { tab, status, q, page } = search;
  const statuses = status ? [status] : tab && TABS[tab].statuses;

  return fetchPosts(
    { status: statuses, query: q, sort: sortOf(search), page, size: pageSize, openedAt },
    signal
  );
}

type PostsParams = NonNullable<paths['/admin/post']['get']['parameters']['query']>;

const fetchPosts = (query: PostsParams, signal?: AbortSignal) =>
  dataOf(api.GET('/admin/post', { params: { query }, signal }));

async function fetchPostsByIds(ids: string[], signal?: AbortSignal) {
  const rest = ids.slice(MAX_IDS_PER_REQUEST);
  // 한 쪽이 많아야 50건이라 두 번이면 된다
  const [first, second] = await Promise.all([
    fetchPosts({ ids: ids.slice(0, MAX_IDS_PER_REQUEST) }, signal),
    rest.length > 0 ? fetchPosts({ ids: rest }, signal) : undefined,
  ]);

  return { content: [...first.content, ...(second?.content ?? [])], counts: first.counts };
}
