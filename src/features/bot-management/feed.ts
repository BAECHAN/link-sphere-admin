import { type QueryClient, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';
import type { components } from '@/api/openapi.gen';
import { notifyFailure, notifyStaleList } from '@/shared/failures';

import { describeSourceFailure } from './failures';
import type { FeedSource } from './source-status';

export type Feed = components['schemas']['FeedAdminResponse'];
export type FeedBot = components['schemas']['FeedBotResponse'];
export type SourceValues = components['schemas']['FeedSourceSaveRequest'];

const fetchFeed = (signal?: AbortSignal) => dataOf(api.GET('/admin/feed', { signal }));

/** 봇과 출처 전부. 출처가 수십 곳이라 쪽을 나누지 않는다. */
export const feedQuery = queryOptions({
  queryKey: ['feed'],
  queryFn: ({ signal }) => fetchFeed(signal),
});

/** 바뀐 것을 받은 목록에 바로 적는다. 앞서 보낸 조회가 늦게 와서 되돌리지 않게 한다. */
async function patchFeed(queryClient: QueryClient, patch: (feed: Feed) => Feed) {
  await queryClient.cancelQueries(feedQuery);
  queryClient.setQueryData(feedQuery.queryKey, (feed) => feed && patch(feed));
}

/** 실패하면 보던 목록을 그대로 둔다. */
export function useRefreshFeed({ onSuccess }: { onSuccess: () => void }) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => fetchFeed(),
    onSuccess: async (feed) => {
      onSuccess();
      await patchFeed(queryClient, () => feed);
    },
    onError: (error) => notifyFailure(error, '새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.'),
  });
}

/** 주소에서 피드와 최근 글을 찾아본다. 저장하지 않는다. */
export const useCheckSource = () =>
  useMutation({
    mutationFn: (url: string) => dataOf(api.POST('/admin/feed/source/check', { body: { url } })),
  });

type SaveSourceOptions = {
  onSuccess: () => void;
  onError: (error: Error) => void;
  /** 바뀐 목록까지 받았을 때. 받은 목록에 있는 그 출처를 넘긴다 */
  onListed: (source: FeedSource) => void;
};

/** id가 있으면 고치고, 없으면 추가한다. */
export function useSaveSource({ onSuccess, onError, onListed }: SaveSourceOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...body }: SourceValues & { id?: string }) => {
      if (!id) {
        return (await dataOf(api.POST('/admin/feed/source', { body }))).id;
      }

      await api.PUT('/admin/feed/source/{id}', { params: { path: { id } }, body });

      return id;
    },
    onSuccess: async (id) => {
      onSuccess();

      try {
        await queryClient.invalidateQueries(feedQuery, { throwOnError: true });
      } catch (error) {
        // 여기서 던지면 저장까지 실패했다고 알린다
        notifyStaleList(error, '저장했지만');

        return;
      }

      const saved = queryClient
        .getQueryData(feedQuery.queryKey)
        ?.sources.find((source) => source.id === id);

      if (saved) {
        onListed(saved);
      }
    },
    onError: (error) => {
      onError(error);
      // 실패했어도 서버는 처리했을 수 있다
      void queryClient.invalidateQueries(feedQuery);
    },
  });
}

/** 켜거나 끈다. 줄이 자리를 옮기지 않게 목록을 다시 받지 않는다. */
export function useToggleSource(source: FeedSource, onSuccess: (enabled: boolean) => void) {
  const queryClient = useQueryClient();
  const { id } = source;

  return useMutation({
    mutationFn: (enabled: boolean) =>
      api.PUT('/admin/feed/source/{id}/enabled', { params: { path: { id } }, body: { enabled } }),
    onSuccess: async (_, enabled) => {
      onSuccess(enabled);
      await patchFeed(queryClient, (feed) => ({
        ...feed,
        sources: feed.sources.map((item) => (item.id === id ? { ...item, enabled } : item)),
      }));
    },
    onError: (error, enabled) => {
      notifyFailure(error, describeSourceFailure(error, enabled ? '켜지' : '끄지'));
      void queryClient.invalidateQueries(feedQuery);
    },
  });
}

type RemoveSourceOptions = {
  onSuccess: (source: FeedSource) => void;
  onError: () => void;
};

export function useDeleteSource({ onSuccess, onError }: RemoveSourceOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id }: FeedSource) =>
      api.DELETE('/admin/feed/source/{id}', { params: { path: { id } } }),
    onSuccess: async (_, source) => {
      onSuccess(source);
      await patchFeed(queryClient, (feed) => ({
        ...feed,
        sources: feed.sources.filter(({ id }) => id !== source.id),
      }));
    },
    onError: (error) => {
      onError();
      notifyFailure(error, describeSourceFailure(error, '삭제하지'));
      void queryClient.invalidateQueries(feedQuery);
    },
  });
}

type SaveTopicOptions = {
  onSuccess: () => void;
  onError: (error: Error) => void;
};

export function useSaveTopic(botId: string, { onSuccess, onError }: SaveTopicOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (topic: string) =>
      api.PUT('/admin/feed/bot/{botId}/topic', { params: { path: { botId } }, body: { topic } }),
    onSuccess: async (_, topic) => {
      onSuccess();
      await patchFeed(queryClient, (feed) => ({
        ...feed,
        bots: feed.bots.map((bot) => (bot.id === botId ? { ...bot, topic } : bot)),
      }));
    },
    onError: (error) => {
      onError(error);
      void queryClient.invalidateQueries(feedQuery);
    },
  });
}
