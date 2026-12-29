import { toast } from '@baechan/ui/lib/toast/toast';
import { isCancelledError } from '@tanstack/react-query';

import { ApiError, NetworkError, SessionEndedError } from '@/api/errors';

export const codeOf = (error: Error) => (error instanceof ApiError ? error.code : undefined);

/** @param action "저장하지", "켜지"처럼 "못했어요" 앞에 올 말 */
export const describeFailure = (error: Error, action: string) =>
  error instanceof NetworkError
    ? '서버의 응답을 받지 못했어요. 바뀌었는지 목록에서 확인해 주세요.'
    : `${action} 못했어요. 잠시 뒤 다시 시도해 주세요.`;

/** 로그인이 끝난 안내는 로그인 화면으로 보내는 쪽이 한다. */
export function notifyFailure(error: Error, message: string) {
  if (!(error instanceof SessionEndedError)) {
    toast.error(message);
  }
}

/**
 * 서버는 처리했는데 바뀐 목록을 받지 못했다. 처리까지 실패했다고 읽히지 않게 따로 알린다.
 * @param done "저장했지만"처럼 서버가 한 일
 */
export function notifyStaleList(error: unknown, done: string) {
  if (error instanceof SessionEndedError || isCancelledError(error)) {
    return;
  }

  toast.info(`${done} 바뀐 목록을 불러오지 못했어요. 새로고침해 주세요.`);
}
