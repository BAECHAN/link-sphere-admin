import type { BrowserContext, Page } from '@playwright/test';

import type { components } from '../src/api/openapi.gen';

type Account = components['schemas']['AccountResponse'];
type Post = components['schemas']['PostAIStatusResponse'];

const ADMIN: Account = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'admin@example.com',
  nickname: '관리자',
  role: 'ADMIN',
  emailVerified: true,
  image: null,
};

const PAGE_SIZE = 10;
const COUNT_KEYS = {
  FAILED: 'failed',
  NONE: 'none',
  STALLED: 'stalled',
  PROCESSING: 'processing',
} as const;

/** 최신 글부터 번호가 붙은 글을 만든다. 상태는 번갈아 준다. */
export function makePosts(count: number, statuses: Post['status'][] = ['FAILED']): Post[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `00000000-0000-0000-0001-${String(index + 1).padStart(12, '0')}`,
    title: `글 ${index + 1}`,
    url: `https://blog.example.com/${index + 1}`,
    isPrivate: false,
    status: statuses[index % statuses.length] ?? 'FAILED',
    createdAt: new Date(Date.UTC(2026, 11, 20) - index * 86_400_000).toISOString(),
    requestedAt: null,
  }));
}

type FakeServerOptions = {
  /** false면 비밀번호가 맞아도 로그인되지 않는다 */
  isAdmin?: boolean;
  /** 이미 로그인한 브라우저(쿠키가 있는 상태)로 시작한다 */
  signedIn?: boolean;
  /** AI 요약이 없는 글. 최신 글부터 적는다 */
  posts?: Post[];
};

/** 서버의 인증을 흉내 낸다. 토큰을 만료시키거나 로그인을 끊어 볼 수 있다. 탭을 여러 개 쓰면 context를 넘긴다. */
export async function fakeServer(
  target: Page | BrowserContext,
  { isAdmin = true, signedIn = false, posts = makePosts(3) }: FakeServerOptions = {}
) {
  const state = {
    cookie: signedIn,
    issued: 0,
    /** 지금 받아 주는 토큰 */
    validToken: '',
    refreshCount: 0,
    posts,
    /** 다시 맡긴 요청마다 보낸 글 */
    retried: [] as string[][],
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

    if (path === '/admin/post/ai-status') {
      const params = new URL(request.url()).searchParams;
      const status = params.get('status');
      const start = Number(params.get('cursor') ?? 0);
      const matched = state.posts.filter((post) => !status || post.status === status);
      const counts = { failed: 0, none: 0, stalled: 0, processing: 0 };

      state.posts.forEach((post) => (counts[COUNT_KEYS[post.status]] += 1));

      return ok({
        content: matched.slice(start, start + PAGE_SIZE),
        nextCursor: start + PAGE_SIZE < matched.length ? String(start + PAGE_SIZE) : null,
        counts,
      });
    }

    if (path === '/admin/post/ai-analysis') {
      const { postIds } = request.postDataJSON() as { postIds: string[] };
      const requestedIds = postIds.filter((id) =>
        state.posts.some((post) => post.id === id && post.status !== 'PROCESSING')
      );

      state.retried.push(postIds);
      state.posts = state.posts.map((post) =>
        requestedIds.includes(post.id) ? { ...post, status: 'PROCESSING' } : post
      );

      return ok({ requestedIds, skippedIds: postIds.filter((id) => !requestedIds.includes(id)) });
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
