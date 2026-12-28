import { api, dataOf } from '@/api/client';
import { ApiError, NetworkError } from '@/api/errors';
import type { components } from '@/api/openapi.gen';
import { startSession } from '@/api/session';

import { recordActivity } from './idle-logout';
import { createPasskey, isPasskeySupported, signWithPasskey } from './passkey';

type Schemas = components['schemas'];

export type LoginFailure = {
  message: string;
  /** 비밀번호를 새로 정해야 풀리는 실패 */
  needsPasswordReset?: boolean;
};

export type VerifyStage = {
  name: 'verify' | 'recover';
  token: string;
  options: Schemas['PasskeyRequestOptions'];
};

export type RegisterStage = {
  name: 'register';
  token: string;
  options: Schemas['PasskeyCreationOptions'];
};

/** 로그인 화면이 지금 보여 줄 단계. 비밀번호 → 패스키 확인(또는 복구 코드) → 끝, 패스키가 없으면 등록 → 복구 코드 보기 → 끝 */
export type LoginStage = { email: string; failure?: LoginFailure } & (
  | { name: 'password' }
  | VerifyStage
  | RegisterStage
  | { name: 'recoveryCode'; recoveryCode: string }
);

/** 비밀번호를 확인하고, 등록한 패스키가 있으면 바로 이어서 확인한다. 로그인이 끝나면 null을 돌려준다. */
export async function login(formData: FormData): Promise<LoginStage | null> {
  // 맥에서 풀어 쓴 한글을 서버에 저장된 모양과 맞춘다(사용자 사이트와 같다)
  const [email = '', password = ''] = ['email', 'password'].map((name) =>
    String(formData.get(name) ?? '').normalize('NFC')
  );
  const current: LoginStage = { name: 'password', email };

  if (!isPasskeySupported()) {
    return {
      ...current,
      failure: {
        message:
          '이 브라우저에서는 패스키를 쓸 수 없어요. 최신 Chrome이나 Safari로 로그인해 주세요.',
      },
    };
  }

  try {
    const next = toStage(
      email,
      await dataOf(api.POST('/auth/admin/login', { body: { email, password } }))
    );

    return next.name === 'verify' ? await verifyPasskey(next) : next;
  } catch (error) {
    return failAt(current, error);
  }
}

/** 등록한 패스키로 본인인지 확인받고 로그인을 끝낸다. */
export async function verifyPasskey(current: LoginStage & VerifyStage): Promise<LoginStage | null> {
  const stage = { ...current, name: 'verify' as const };

  try {
    const credential = await signWithPasskey(current.options);
    const { accessToken } = await dataOf(
      api.POST('/auth/admin/login/passkey', { body: { token: current.token, credential } })
    );

    finishLogin(accessToken);

    return null;
  } catch (error) {
    return failAt(stage, error);
  }
}

/** 패스키를 새로 만들어 등록한다. 로그인은 여기서 끝나고, 한 번만 볼 수 있는 복구 코드를 보여 준다. */
export async function registerPasskey(current: LoginStage & RegisterStage): Promise<LoginStage> {
  try {
    const credential = await createPasskey(current.options);
    const { accessToken, recoveryCode } = await dataOf(
      api.POST('/auth/admin/login/passkey/registration', {
        body: { token: current.token, credential },
      })
    );

    finishLogin(accessToken);

    return { name: 'recoveryCode', email: current.email, recoveryCode };
  } catch (error) {
    return failAt(current, error);
  }
}

/** 복구 코드가 맞으면 서버가 예전 패스키를 지우고 등록 단계를 준다. */
export async function recover(
  current: LoginStage & VerifyStage,
  formData: FormData
): Promise<LoginStage> {
  const recoveryCode = String(formData.get('recoveryCode') ?? '');

  try {
    return toStage(
      current.email,
      await dataOf(
        api.POST('/auth/admin/login/recovery', { body: { token: current.token, recoveryCode } })
      )
    );
  } catch (error) {
    return failAt(current, error);
  }
}

function toStage(
  email: string,
  { token, requestOptions, creationOptions }: Schemas['AdminLoginStepResponse']
): LoginStage {
  if (requestOptions) {
    return { name: 'verify', email, token, options: requestOptions };
  }

  if (creationOptions) {
    return { name: 'register', email, token, options: creationOptions };
  }

  throw new Error('서버가 패스키 옵션을 주지 않았습니다');
}

function finishLogin(accessToken: string) {
  startSession(accessToken);
  recordActivity();
}

function failAt(stage: LoginStage, error: unknown): LoginStage {
  // 5분이 지났거나 다른 곳에서 비밀번호를 바꿨다. 남은 단계를 이어 갈 수 없다
  if (error instanceof ApiError && error.code === 'INVALID_ACTION_TOKEN') {
    return {
      name: 'password',
      email: stage.email,
      failure: { message: '확인할 시간이 지났어요. 비밀번호부터 다시 입력해 주세요.' },
    };
  }

  return { ...stage, failure: describeFailure(error) };
}

export function describeFailure(error: unknown): LoginFailure {
  if (error instanceof NetworkError) {
    return { message: '서버와 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  }

  // 취소했거나, 시간이 지났거나, 이 기기에 패스키가 없다. 브라우저는 어느 쪽인지 알려 주지 않는다
  if (error instanceof DOMException) {
    return { message: '패스키 확인을 끝내지 못했어요. 다시 시도해 주세요.' };
  }

  if (!(error instanceof ApiError)) {
    throw error;
  }

  const { failedAttempts, maxAttempts, clientNetwork } = error.details;

  if (error.code === 'ADMIN_NETWORK_NOT_ALLOWED') {
    const network = clientNetwork ? ` 지금 주소는 ${clientNetwork}예요.` : '';

    return { message: `허용한 인터넷 주소가 아니라서 들어갈 수 없어요.${network}` };
  }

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

  if (error.code === 'INVALID_PASSKEY') {
    return { message: '패스키가 맞지 않아요. 다시 시도해 주세요.' };
  }

  if (error.code === 'INVALID_RECOVERY_CODE') {
    return { message: '복구 코드가 맞지 않아요.' };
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
