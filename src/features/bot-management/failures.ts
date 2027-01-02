import { type ErrorCode, NetworkError } from '@/api/errors';
import { codeOf, describeFailure } from '@/shared/failures';

/** 관리자가 주소를 고쳐서 풀 수 있는 실패 */
const URL_FAILURES: Partial<Record<ErrorCode, string>> = {
  FEED_UNREACHABLE:
    '사이트에 접속하지 못했어요. 주소가 맞는지 확인하거나 잠시 뒤 다시 시도해 주세요.',
  FEED_NOT_DETECTED: '여기서는 피드를 찾지 못했어요. 피드(RSS) 주소를 직접 넣어 주세요.',
  FEED_EMPTY: '가져올 글이 없어요. 유튜브 채널은 3분 넘는 최근 영상이 있어야 해요.',
  INVALID_URL: '주소 형식이 맞지 않아요. https://로 시작하는 주소를 넣어 주세요.',
  URL_UNRESOLVABLE: '없는 주소예요. 철자를 확인해 주세요.',
  URL_NOT_ALLOWED: '쓸 수 없는 주소예요. 누구나 열 수 있는 주소를 넣어 주세요.',
  DUPLICATE_FEED_SOURCE: '이미 있는 출처예요.',
};

/** 주소가 문제면 주소 칸에 보일 이유. 아니면 undefined다. */
export function describeUrlFailure(error: Error) {
  const code = codeOf(error);

  return code && URL_FAILURES[code];
}

export function describeCheckFailure(error: Error) {
  return (
    describeUrlFailure(error) ??
    (error instanceof NetworkError
      ? '서버의 응답을 받지 못했어요. 다시 확인해 주세요.'
      : '확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  );
}

/** @param action "저장하지", "켜지"처럼 "못했어요" 앞에 올 말 */
export const describeSourceFailure = (error: Error, action: string) =>
  codeOf(error) === 'FEED_SOURCE_NOT_FOUND'
    ? '이미 지워진 출처예요.'
    : describeFailure(error, action);
