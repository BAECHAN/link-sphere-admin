import { type QueryKey, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { api } from '@/api/client';
import type { components } from '@/api/openapi.gen';
import { codeOf, describeFailure, notifyFailure, notifyStaleList } from '@/shared/failures';

import { CONTENT_NAMES, type ContentTarget, type ContentType } from './content';
import { reportCountQuery } from './report-count';

type HideRequest = components['schemas']['ContentHideRequest'];

const REQUESTS = {
  POST: {
    hide: (postId, body) =>
      api.PUT('/admin/post/{postId}/hide', { params: { path: { postId } }, body }),
    restore: (postId) => api.DELETE('/admin/post/{postId}/hide', { params: { path: { postId } } }),
    delete: (postId) => api.DELETE('/admin/post/{postId}', { params: { path: { postId } } }),
  },
  COMMENT: {
    hide: (commentId, body) =>
      api.PUT('/admin/comment/{commentId}/hide', { params: { path: { commentId } }, body }),
    restore: (commentId) =>
      api.DELETE('/admin/comment/{commentId}/hide', { params: { path: { commentId } } }),
    delete: (commentId) =>
      api.DELETE('/admin/comment/{commentId}', { params: { path: { commentId } } }),
  },
} satisfies Record<
  ContentType,
  {
    hide: (id: string, body: HideRequest) => Promise<unknown>;
    restore: (id: string) => Promise<unknown>;
    delete: (id: string) => Promise<unknown>;
  }
>;

export const hideContent = ({ type, id }: ContentTarget, body: HideRequest): Promise<unknown> =>
  REQUESTS[type].hide(id, body);
export const restoreContent = ({ type, id }: ContentTarget): Promise<unknown> =>
  REQUESTS[type].restore(id);
export const deleteContent = ({ type, id }: ContentTarget): Promise<unknown> =>
  REQUESTS[type].delete(id);

/** @param action "숨기지"처럼 "못했어요" 앞에 올 말 */
export function describeModerationFailure(error: Error, type: ContentType, action: string) {
  const code = codeOf(error);

  if (code === 'POST_NOT_FOUND' || code === 'COMMENT_NOT_FOUND') {
    return `이미 지워진 ${CONTENT_NAMES[type]}이에요.`;
  }

  return code === 'APPEAL_NOT_PENDING'
    ? '이미 답한 요청이에요. 새로고침해 주세요.'
    : describeFailure(error, action);
}

type ModerationActionOptions<Variables> = {
  mutationFn: (variables: Variables) => Promise<unknown>;
  /** 처리한 뒤 다시 받을 목록 */
  listKey: QueryKey;
  onSuccess: () => void;
  onError: (error: Error) => void;
};

/** 글이나 댓글, 신고를 처리하고 보던 목록과 메뉴의 숫자를 다시 받는다. */
export function useModerationAction<Variables = void>({
  mutationFn,
  listKey,
  onSuccess,
  onError,
}: ModerationActionOptions<Variables>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      onSuccess();
      void queryClient.invalidateQueries(reportCountQuery);

      try {
        await queryClient.invalidateQueries({ queryKey: listKey }, { throwOnError: true });
      } catch (error) {
        // 여기서 던지면 처리까지 실패했다고 알린다
        notifyStaleList(error, '처리했지만');
      }
    },
    onError: (error) => {
      onError(error);
      // 실패했어도 서버는 처리했을 수 있다
      void queryClient.invalidateQueries(reportCountQuery);
      void queryClient.invalidateQueries({ queryKey: listKey });
    },
  });
}

type ModerationFormOptions<Values> = {
  mutationFn: (values: Values) => Promise<unknown>;
  listKey: QueryKey;
  describeError: (error: Error) => string;
  onDone: () => void;
  onClose: () => void;
};

/** 글자를 적어 보내는 창의 요청. 실패하면 적던 것이 남게 창 안에 이유를 보인다. */
export function useModerationForm<Values>({
  mutationFn,
  listKey,
  describeError,
  onDone,
  onClose,
}: ModerationFormOptions<Values>) {
  const formRef = useRef<HTMLFormElement>(null);
  const [failure, setFailure] = useState<string>();
  const { isPending, mutate } = useModerationAction({
    mutationFn,
    listKey,
    onSuccess: () => {
      onDone();

      if (formRef.current) {
        onClose();
      }
    },
    onError: (error) => {
      // 기다리는 사이 창을 닫았으면 창 안에 보일 수 없다
      if (formRef.current) {
        setFailure(describeError(error));
      } else {
        notifyFailure(error, describeError(error));
      }
    },
  });
  const send = (values: Values) => {
    if (!isPending) {
      setFailure(undefined);
      mutate(values);
    }
  };

  return { formRef, failure, isPending, send };
}
