import { beforeEach, expect, it, vi } from 'vitest';

type Reply = { status?: number; body?: unknown; headers?: Record<string, string> };

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const token = (accessToken: string): Reply => ({ body: { data: { accessToken } } });
const failure = (status: number, code: string): Reply => ({ status, body: { status, code } });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

/** 서버를 흉내 낸다. 요청마다 handler가 답을 정하고, 받은 요청을 모아 둔다. */
function serve(handler: (path: string, accessToken: string | null) => Reply | Promise<Reply>) {
  const requests: Request[] = [];

  vi.stubGlobal('fetch', async (request: Request) => {
    requests.push(request);

    const {
      status = 200,
      body = {},
      headers,
    } = await handler(new URL(request.url).pathname, request.headers.get('X-Access-Token'));

    return new Response(JSON.stringify(body), { status, headers });
  });

  return {
    requests,
    countOf: (path: string) => requests.filter(({ url }) => new URL(url).pathname === path).length,
  };
}

// 토큰을 모듈 안에 두므로 테스트마다 새로 읽는다
async function load() {
  const session = await import('./session');
  const { api } = await import('./client');
  const onEnd = vi.fn();

  session.setSessionEndListener(onEnd);

  return { ...session, api, onEnd };
}

beforeEach(() => {
  vi.useRealTimers();
  vi.resetModules();
  vi.unstubAllGlobals();
});

it('토큰은 X-Access-Token으로, 본문이 있는 요청은 해시와 함께 보낸다', async () => {
  const server = serve(() => token('t1'));
  const { api, startSession } = await load();

  startSession('t1');
  await api.GET('/auth/account');
  await api.POST('/auth/admin/logout');

  const [get, post] = server.requests;

  expect(get?.headers.get('X-Access-Token')).toBe('t1');
  expect(get?.headers.get('x-amz-content-sha256')).toBeNull();
  expect(post?.headers.get('x-amz-content-sha256')).toBe(EMPTY_SHA256);
});

it('여러 요청이 함께 만료돼도 토큰은 한 번만 새로 받고, 모두 새 토큰으로 다시 보낸다', async () => {
  const server = serve((path, accessToken) => {
    if (path === '/api/auth/admin/refresh') {
      return token('t2');
    }

    return accessToken === 't2' ? { body: { data: {} } } : failure(401, 'TOKEN_EXPIRED');
  });
  const { api, startSession, onEnd } = await load();

  startSession('t1');
  await Promise.all([1, 2, 3].map(() => api.GET('/auth/account')));

  expect(server.countOf('/api/auth/admin/refresh')).toBe(1);
  expect(onEnd).not.toHaveBeenCalled();
});

it('늦게 온 만료 응답은 이미 받은 새 토큰으로 다시 보낸다', async () => {
  const slow = deferred<Reply>();
  let accountCalls = 0;
  const server = serve((path, accessToken) => {
    if (path === '/api/auth/admin/refresh') {
      return token('t2');
    }

    if (accessToken === 't2') {
      return { body: { data: {} } };
    }

    accountCalls += 1;

    return accountCalls === 1 ? slow.promise : failure(401, 'TOKEN_EXPIRED');
  });
  const { api, startSession } = await load();

  startSession('t1');

  const late = api.GET('/auth/account');

  await api.GET('/auth/account');
  slow.resolve(failure(401, 'TOKEN_EXPIRED'));
  await late;

  expect(server.countOf('/api/auth/admin/refresh')).toBe(1);
});

it.each([
  [401, 'INVALID_REFRESH_TOKEN', 'expired'],
  [409, 'SESSION_MISMATCH', 'changed'],
])('새 토큰을 %i로 거절당하면 로그인을 끝낸다', async (status, code, reason) => {
  serve((path) =>
    path === '/api/auth/admin/refresh' ? failure(status, code) : failure(401, 'TOKEN_EXPIRED')
  );

  const { api, startSession, hasSession, onEnd } = await load();

  startSession('t1');

  await expect(api.GET('/auth/account')).rejects.toMatchObject({ name: 'SessionEndedError' });
  expect(onEnd).toHaveBeenCalledExactlyOnceWith(reason);
  expect(await hasSession()).toBe(false);
});

it('서버가 바빠 새 토큰을 못 받으면 로그인은 그대로 둔다', async () => {
  serve((path) =>
    path === '/api/auth/admin/refresh' ? failure(503, 'BUSY') : failure(401, 'TOKEN_EXPIRED')
  );

  const { api, startSession, hasSession, onEnd } = await load();

  startSession('t1');

  await expect(api.GET('/auth/account')).rejects.toMatchObject({ name: 'ApiError', status: 503 });
  expect(onEnd).not.toHaveBeenCalled();
  expect(await hasSession()).toBe(true);
});

it('새 토큰으로 다시 보내도 만료라면 또 받지 않고 끝낸다', async () => {
  const server = serve((path) =>
    path === '/api/auth/admin/refresh' ? token('t2') : failure(401, 'TOKEN_EXPIRED')
  );
  const { api, startSession } = await load();

  startSession('t1');

  await expect(api.GET('/auth/account')).rejects.toMatchObject({ name: 'SessionEndedError' });
  expect(server.countOf('/api/auth/admin/refresh')).toBe(1);
});

it('만료 응답을 기다리는 사이 다른 계정으로 로그인했으면 그 계정으로 다시 보내지 않는다', async () => {
  const slow = deferred<Reply>();
  const server = serve(() => slow.promise);
  const { api, startSession } = await load();

  startSession('t1');

  const request = api.POST('/auth/admin/logout');

  startSession('other-account');
  slow.resolve(failure(401, 'TOKEN_EXPIRED'));

  await expect(request).rejects.toMatchObject({ name: 'SessionEndedError' });
  expect(server.requests).toHaveLength(1);
});

it('새로고침한 뒤에는 쿠키로 로그인을 되살린다. 함께 물어도 한 번만 묻는다', async () => {
  const server = serve(() => token('t1'));
  const { hasSession } = await load();

  expect(await Promise.all([hasSession(), hasSession()])).toEqual([true, true]);
  expect(server.countOf('/api/auth/admin/refresh')).toBe(1);
});

it('쿠키가 없으면 로그인하지 않은 것으로 보고 다시 묻지 않는다', async () => {
  const server = serve(() => failure(401, 'MISSING_REFRESH_TOKEN'));
  const { hasSession } = await load();

  expect(await hasSession()).toBe(false);
  expect(await hasSession()).toBe(false);
  expect(server.requests).toHaveLength(1);
});

it('거절당하면 서버가 준 코드와 다시 할 수 있는 시간을 담아 던진다', async () => {
  serve(() => ({ ...failure(429, 'RATE_LIMIT_EXCEEDED'), headers: { 'Retry-After': '60' } }));

  const { api } = await load();

  await expect(
    api.POST('/auth/admin/login', { body: { email: 'a@example.com', password: 'x' } })
  ).rejects.toMatchObject({ status: 429, code: 'RATE_LIMIT_EXCEEDED', retryAfterSeconds: 60 });
});

it('쓰는 동안 5분에 한 번만 토큰을 새로 받는다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });

  const server = serve(() => token('t2'));
  const { startSession, extendSession } = await load();

  startSession('t1');
  vi.advanceTimersByTime(4 * 60_000 + 59_000);
  await extendSession();
  expect(server.requests).toHaveLength(0);

  vi.advanceTimersByTime(1_000);
  await Promise.all([extendSession(), extendSession()]);
  await extendSession();
  expect(server.countOf('/api/auth/admin/refresh')).toBe(1);
});

it('로그인을 이어 가려는데 8시간이 지났으면 만료로 끝낸다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  serve(() => failure(401, 'INVALID_REFRESH_TOKEN'));

  const { startSession, extendSession, hasSession, onEnd } = await load();

  startSession('t1');
  vi.advanceTimersByTime(5 * 60_000);
  await extendSession();

  expect(onEnd).toHaveBeenCalledExactlyOnceWith('expired');
  expect(await hasSession()).toBe(false);
});

it('로그인을 이어 가지 못해도 서버가 잠깐 바쁜 것이면 그대로 둔다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  serve(() => failure(503, 'BUSY'));

  const { startSession, extendSession, hasSession, onEnd } = await load();

  startSession('t1');
  vi.advanceTimersByTime(5 * 60_000);
  await extendSession();

  expect(onEnd).not.toHaveBeenCalled();
  expect(await hasSession()).toBe(true);
});

it('로그인을 이어 가지 못했으면 5분을 기다리지 않고 다시 시도한다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });

  let failing = true;
  const server = serve(() => (failing ? failure(503, 'BUSY') : token('t2')));
  const { startSession, extendSession } = await load();

  startSession('t1');
  vi.advanceTimersByTime(5 * 60_000);
  await extendSession();
  failing = false;

  // 키를 누를 때마다 다시 보내지는 않는다
  await extendSession();
  expect(server.requests).toHaveLength(1);

  vi.advanceTimersByTime(30_000);
  await extendSession();
  await extendSession();
  expect(server.requests).toHaveLength(2);
});

it('토큰을 새로 받는 중에 로그아웃하면 다 받은 뒤에 보낸다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });

  const renewed = deferred<Reply>();
  const server = serve((path) => (path === '/api/auth/admin/refresh' ? renewed.promise : {}));
  const { api, startSession, extendSession } = await load();

  startSession('t1');
  vi.advanceTimersByTime(5 * 60_000);

  const extending = extendSession();
  const logout = api.POST('/auth/admin/logout');

  await vi.waitFor(() => expect(server.requests).toHaveLength(1));
  renewed.resolve(token('t2'));
  await Promise.all([extending, logout]);

  expect(server.requests.at(-1)?.url).toMatch(/logout$/);
  expect(server.requests.at(-1)?.headers.get('X-Access-Token')).toBe('t2');
});

it('토큰을 기다리는 동안 컴퓨터가 잠들었으면 깨어난 뒤 바로 다시 받는다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });

  const renewed = deferred<Reply>();
  const server = serve(() => renewed.promise);
  const { startSession, extendSession } = await load();

  startSession('t1');
  vi.advanceTimersByTime(5 * 60_000);

  const extending = extendSession();

  vi.advanceTimersByTime(20 * 60_000);
  renewed.resolve(token('t2'));
  await extending;
  await extendSession();

  expect(server.requests).toHaveLength(2);
});

const blocked = {
  ...failure(403, 'ADMIN_NETWORK_NOT_ALLOWED'),
  body: { code: 'ADMIN_NETWORK_NOT_ALLOWED', clientNetwork: '203.0.113.7/32' },
};

it('쓰는 도중 허용하지 않은 주소로 바뀌면 로그인을 끝내고 지금 주소를 남긴다', async () => {
  serve((path) => (path === '/api/auth/admin/refresh' ? blocked : failure(401, 'TOKEN_EXPIRED')));

  const { api, startSession, hasSession, getBlockedError, onEnd } = await load();

  startSession('t1');

  await expect(api.GET('/auth/account')).rejects.toMatchObject({ name: 'SessionEndedError' });
  expect(onEnd).toHaveBeenCalledExactlyOnceWith('blocked');
  expect(await hasSession()).toBe(false);
  expect(getBlockedError()?.details.clientNetwork).toBe('203.0.113.7/32');

  startSession('t2');
  expect(getBlockedError()).toBeNull();
});

it('새로고침했을 때 허용하지 않은 주소면 로그인하지 않은 것으로 보고 지금 주소를 남긴다', async () => {
  serve(() => blocked);

  const { hasSession, getBlockedError } = await load();

  expect(await hasSession()).toBe(false);
  expect(getBlockedError()?.details.clientNetwork).toBe('203.0.113.7/32');
});

it('방화벽이 막은 403으로는 로그인을 끝내지 않는다', async () => {
  serve((path) =>
    path === '/api/auth/admin/refresh' ? { status: 403 } : failure(401, 'TOKEN_EXPIRED')
  );

  const { api, startSession, hasSession, onEnd } = await load();

  startSession('t1');

  await expect(api.GET('/auth/account')).rejects.toMatchObject({ name: 'ApiError', status: 403 });
  expect(onEnd).not.toHaveBeenCalled();
  expect(await hasSession()).toBe(true);
});
