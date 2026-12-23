import { api, dataOf } from '@/api/client';
import { ApiError, NetworkError } from '@/api/errors';
import { startSession } from '@/api/session';

import { recordActivity } from './idle-logout';

export type LoginFailure = {
  message: string;
  /** 비밀번호를 새로 정해야 풀리는 실패 */
  needsPasswordReset?: boolean;
};

export type LoginState = {
  email: string;
  failure?: LoginFailure;
};

/** 로그인하고, 실패하면 화면에 보여 줄 안내를 돌려준다. */
export async function login(formData: FormData): Promise<LoginState> {
  // 맥에서 풀어 쓴 한글을 서버에 저장된 모양과 맞춘다(사용자 사이트와 같다)
  const [email = '', password = ''] = ['email', 'password'].map((name) =>
    String(formData.get(name) ?? '').normalize('NFC')
  );

  try {
    const { accessToken } = await dataOf(
      api.POST('/auth/admin/login', { body: { email, password } })
    );

    startSession(accessToken);
    recordActivity();

    return { email };
  } catch (error) {
    return { email, failure: describeFailure(error) };
  }
}

function describeFailure(error: unknown): LoginFailure {
  if (error instanceof NetworkError) {
    return { message: '서버와 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  }

  if (!(error instanceof ApiError)) {
    throw error;
  }

  const { failedAttempts, maxAttempts } = error.details;

  if (error.code === 'INVALID_CREDENTIALS') {
    const attempts =
      failedAttempts && maxAttempts
        ? ` ${maxAttempts}회 실패 시 로그인이 잠겨요. (${failedAttempts}/${maxAttempts})`
        : '';

    // 서버가 관리자가 아닌 계정을 따로 알려 주지 않는다. 알려 주면 그 비밀번호가 맞다는 것이 드러난다
    return {
      message: `이메일이나 비밀번호가 맞지 않거나, 관리자 계정이 아니에요.${attempts}`,
    };
  }

  if (error.code === 'PASSWORD_LOCKED') {
    return {
      message: '로그인에 여러 번 실패해 잠겼어요. 비밀번호를 새로 정하면 바로 풀려요.',
      needsPasswordReset: true,
    };
  }

  if (error.status === 429 && error.retryAfterSeconds) {
    return {
      message: `로그인 시도가 많아 잠시 막혔어요. ${formatRetryTime(error.retryAfterSeconds)} 이후에 다시 시도해 주세요.`,
    };
  }

  return { message: '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
}

// 초를 버리면 안내한 시각에 다시 해도 막힐 수 있어 다음 분으로 올린다
function formatRetryTime(seconds: number) {
  const minute = 60_000;
  const time = Math.ceil((Date.now() + seconds * 1000) / minute) * minute;

  return new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' }).format(time);
}
