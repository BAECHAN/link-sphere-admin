import type { components } from './openapi.gen';

/** 서버가 정한 오류 코드. 여기 없는 코드와 비교하면 타입 오류가 난다. */
export type ErrorCode = components['schemas']['ErrorCode'];

type ErrorDetails = {
  /** 405처럼 서버 프레임워크가 정하는 오류는 목록에 없는 값이 온다. 비교하지 않으니 적지 않는다 */
  code?: ErrorCode;
  message?: string;
  failedAttempts?: number;
  maxAttempts?: number;
  /** 허용 목록에 없는 주소. 서버가 목록에 넣을 모양 그대로 준다(203.0.113.7/32) */
  clientNetwork?: string;
};

/** 서버가 거절한 요청. 방화벽이 막으면 본문이 JSON이 아니라서, 쓰는 값만 골라 모두 선택으로 적는다. */
export class ApiError extends Error {
  override name = 'ApiError';

  constructor(
    readonly status: number,
    readonly details: ErrorDetails,
    readonly retryAfterSeconds?: number
  ) {
    super(details.message ?? `HTTP ${status}`);
  }

  get code() {
    return this.details.code;
  }

  static async from(response: Response) {
    const retryAfter = Number(response.headers.get('Retry-After'));

    return new ApiError(response.status, await readDetails(response), retryAfter || undefined);
  }
}

/** 응답을 받지 못한 요청. 서버가 처리했는지 알 수 없다. */
export class NetworkError extends Error {
  override name = 'NetworkError';
}

/** 로그인이 끝나 처리하지 못한 요청. 안내는 로그인 화면으로 보내는 쪽이 한다. */
export class SessionEndedError extends Error {
  override name = 'SessionEndedError';
}

// 방화벽이 막으면 본문이 JSON이 아니다
async function readDetails(response: Response): Promise<ErrorDetails> {
  try {
    return (await response.json()) ?? {};
  } catch {
    return {};
  }
}
