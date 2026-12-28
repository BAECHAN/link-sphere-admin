import { ApiError, NetworkError, SessionEndedError } from './errors';
import type { components } from './openapi.gen';

type Session = {
  accessToken: string;
  /** 쓰는 동안 로그인을 이어 가려고 토큰을 새로 받을 시각 */
  renewAt: number;
};

/** expired: 로그인이 만료됨, changed: 다른 탭에서 다른 계정으로 로그인함, idle: 오래 쓰지 않음, blocked: 허용한 인터넷 주소가 아님 */
export type SessionEndReason = 'expired' | 'changed' | 'idle' | 'blocked';

const RENEW_INTERVAL_MS = 5 * 60_000;
const RENEW_RETRY_MS = 30_000;

export const API_BASE_URL = new URL('/api', window.location.origin).href;

// 토큰은 메모리에만 둔다. undefined는 이 탭을 연 뒤 아직 확인하지 않은 상태, null은 로그인하지 않은 상태다.
let session: Session | null | undefined;
let restoring: Promise<void> | null = null;
let refreshing: Promise<void> | null = null;
/** 허용한 인터넷 주소가 아니라 로그인이 끊겼으면 서버가 거절한 답 */
let blockedError: ApiError | null = null;
let notifySessionEnd: (reason: SessionEndReason) => void = () => {};

export function setSessionEndListener(listener: typeof notifySessionEnd) {
  notifySessionEnd = listener;
}

export function startSession(accessToken: string) {
  session = { accessToken, renewAt: Date.now() + RENEW_INTERVAL_MS };
  blockedError = null;
}

/** 로그인 화면이 로그인이 끊긴 이유와 지금 주소를 보여 줄 때 쓴다. */
export function getBlockedError() {
  return blockedError;
}

export function clearSession() {
  session = null;
}

/** 로그인돼 있는지 알려 준다. 새로고침으로 토큰이 사라졌으면 쿠키로 한 번 되살려 본다. */
export async function hasSession() {
  if (session === undefined) {
    restoring ??= restore().finally(() => {
      restoring = null;
    });
    await restoring;
  }

  return Boolean(session);
}

async function restore() {
  const response = await requestRefresh();
  const blocked = await readBlockedError(response);

  // 기다리는 사이 로그인했으면 그쪽이 맞다
  if (session !== undefined) {
    return;
  }

  if (response.status === 401 || blocked) {
    session = null;
    blockedError = blocked;

    return;
  }

  startSession(await readAccessToken(response));
}

/**
 * 쓰는 동안 로그인이 끊기지 않게 토큰을 미리 새로 받는다. 5분에 한 번만 받고, 실패하면 30초 뒤부터 다시 받는다.
 * 로그인이 끝났으면 refresh가 알린다.
 */
export async function extendSession() {
  const current = session;

  if (!current || Date.now() < current.renewAt) {
    return;
  }

  await refreshOnce(current).catch(() => {});
}

/**
 * 토큰을 실어 보내고, 만료됐으면 새로 받아 한 번만 다시 보낸다.
 * 다시 보내기 전에 세션이 바뀌었는지 본다. 바뀐 뒤에 보내면 다른 계정으로 처리될 수 있다.
 */
export async function authorizedFetch(request: Request): Promise<Response> {
  const current = session;

  // 토큰을 새로 받는 중이면 기다린다. 먼저 보내면 옛 토큰이라 거절되고, 로그아웃이 앞지르면 만료로 잘못 알린다
  if (refreshing) {
    await refreshing.catch(() => {});

    if (session !== current) {
      throw new SessionEndedError();
    }
  }

  const sentToken = current?.accessToken;
  const response = await send(request.clone(), sentToken);

  if (!current || response.status !== 401) {
    return response;
  }

  const { code } = await ApiError.from(response.clone());

  if (code !== 'TOKEN_EXPIRED' && code !== 'INVALID_TOKEN') {
    return response;
  }

  if (session !== current) {
    throw new SessionEndedError();
  }

  if (code === 'INVALID_TOKEN') {
    throw endSession('expired');
  }

  // 다른 요청이 이미 새 토큰을 받았으면 또 받지 않는다. 옛 쿠키를 다시 쓰면 서버가 로그인을 통째로 끊는다
  if (current.accessToken === sentToken) {
    await refreshOnce(current);
  }

  const retried = await send(request, current.accessToken);

  if (retried.status === 401 && session === current) {
    throw endSession('expired');
  }

  return retried;
}

function refreshOnce(current: Session) {
  refreshing ??= refresh(current).finally(() => {
    refreshing = null;
  });

  return refreshing;
}

async function refresh(current: Session) {
  const startedAt = Date.now();

  current.renewAt = startedAt + RENEW_RETRY_MS;

  const response = await requestRefresh(current.accessToken);
  const blocked = await readBlockedError(response);

  if (session !== current) {
    throw new SessionEndedError();
  }

  // 만료로 보는 것은 401뿐이다. 연결이 끊기거나 서버가 바쁜 것으로 로그아웃시키지 않는다
  if (response.status === 401) {
    throw endSession('expired');
  }

  if (response.status === 409) {
    throw endSession('changed');
  }

  // 쿠키는 남아 있어 허용한 주소로 돌아와 새로고침하면 다시 이어진다
  if (blocked) {
    blockedError = blocked;
    throw endSession('blocked');
  }

  current.accessToken = await readAccessToken(response);
  // 기다리는 동안 컴퓨터가 잠들 수 있어 응답이 온 때가 아니라 보낸 때부터 센다
  current.renewAt = startedAt + RENEW_INTERVAL_MS;
}

/** 이 탭의 로그인을 끝내고 알린다. 이미 끝났으면 또 알리지 않는다. */
export function endSession(reason: SessionEndReason) {
  if (session) {
    session = null;
    notifySessionEnd(reason);
  }

  return new SessionEndedError();
}

// 원래 토큰을 함께 보내면 서버가 쿠키와 같은 회원인지 확인한다
// keepalive가 없으면 받는 도중에 탭을 닫았을 때 새 쿠키를 저장하지 못한다. 남은 옛 쿠키를 다시 쓰면 서버가 로그인을 끊는다
function requestRefresh(accessToken?: string) {
  return send(
    new Request(`${API_BASE_URL}/auth/admin/refresh`, { method: 'POST', keepalive: true }),
    accessToken
  );
}

async function readBlockedError(response: Response) {
  // 방화벽도 403을 준다. 그때는 로그인을 끊지 않는다
  if (response.status !== 403) {
    return null;
  }

  const error = await ApiError.from(response.clone());

  return error.code === 'ADMIN_NETWORK_NOT_ALLOWED' ? error : null;
}

async function readAccessToken(response: Response) {
  if (!response.ok) {
    throw await ApiError.from(response);
  }

  const body = (await response.json()) as components['schemas']['ApiResponseAdminTokenResponse'];

  return body.data.accessToken;
}

async function send(request: Request, accessToken?: string) {
  // CloudFront가 Authorization을 자기 서명으로 덮어써서 다른 이름으로 보낸다
  if (accessToken) {
    request.headers.set('X-Access-Token', accessToken);
  }

  // CloudFront는 본문을 해시해 주지 않는다. 없으면 Lambda가 거절한다. 본문이 없어도 빈 문자열의 해시를 보낸다
  if (request.method !== 'GET') {
    request.headers.set('x-amz-content-sha256', await sha256(await request.clone().text()));
  }

  try {
    return await fetch(request);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw error;
    }

    throw new NetworkError('서버의 응답을 받지 못했습니다', { cause: error });
  }
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
