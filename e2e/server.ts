import type { BrowserContext, Page } from '@playwright/test';

import type { components } from '../src/api/openapi.gen';

type Account = components['schemas']['AccountResponse'];

const ADMIN: Account = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'admin@example.com',
  nickname: '관리자',
  role: 'ADMIN',
  emailVerified: true,
  image: null,
};

type FakeServerOptions = {
  /** false면 비밀번호가 맞아도 로그인되지 않는다 */
  isAdmin?: boolean;
  /** 이미 로그인한 브라우저(쿠키가 있는 상태)로 시작한다 */
  signedIn?: boolean;
};

/** 서버의 인증을 흉내 낸다. 토큰을 만료시키거나 로그인을 끊어 볼 수 있다. 탭을 여러 개 쓰면 context를 넘긴다. */
export async function fakeServer(
  target: Page | BrowserContext,
  { isAdmin = true, signedIn = false }: FakeServerOptions = {}
) {
  const state = {
    cookie: signedIn,
    issued: 0,
    /** 지금 받아 주는 토큰 */
    validToken: '',
    refreshCount: 0,
  };

  const issueToken = () => {
    state.issued += 1;
    state.validToken = `token-${state.issued}`;

    return { accessToken: state.validToken };
  };

  if (signedIn) {
    // 로그인한 브라우저에는 마지막으로 쓴 시각이 남아 있다
    await target.addInitScript(() => {
      localStorage.setItem(
        'last-activity-at',
        localStorage.getItem('last-activity-at') ?? String(Date.now())
      );
    });
  }

  await target.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api', '');
    const ok = (data?: unknown) => route.fulfill({ json: { status: 200, message: 'OK', data } });
    const fail = (status: number, code: string, details = {}) =>
      route.fulfill({ status, json: { status, code, message: code, ...details } });

    if (path === '/auth/admin/login') {
      if (request.postDataJSON().password !== 'correct' || !isAdmin) {
        return fail(401, 'INVALID_CREDENTIALS', { failedAttempts: 1, maxAttempts: 5 });
      }

      state.cookie = true;

      return ok(issueToken());
    }

    if (path === '/auth/admin/refresh') {
      state.refreshCount += 1;

      return state.cookie ? ok(issueToken()) : fail(401, 'MISSING_REFRESH_TOKEN');
    }

    if (path === '/auth/admin/logout') {
      state.cookie = false;

      return ok();
    }

    if (request.headers()['x-access-token'] !== state.validToken) {
      return fail(401, 'TOKEN_EXPIRED');
    }

    if (path === '/auth/account') {
      return ok(ADMIN);
    }

    return fail(404, 'NOT_FOUND');
  });

  return {
    state,
    expireToken: () => {
      state.validToken = '';
    },
  };
}
