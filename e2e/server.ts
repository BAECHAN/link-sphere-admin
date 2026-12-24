import type { BrowserContext, Page } from '@playwright/test';

import type { components } from '../src/api/openapi.gen';

type Account = components['schemas']['AccountResponse'];
export type Post = components['schemas']['PostAdminResponse'];

const ADMIN: Account = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'admin@example.com',
  nickname: '관리자',
  role: 'ADMIN',
  emailVerified: true,
  image: null,
};

const COUNT_KEYS = {
  FAILED: 'failed',
  SUMMARY_MISSING: 'summaryMissing',
  NOT_ANALYZED: 'notAnalyzed',
  UNREACHABLE: 'unreachable',
  STALLED: 'stalled',
  PROCESSING: 'processing',
  INSUFFICIENT_CONTENT: 'insufficientContent',
  COMPLETED: 'completed',
} as const;
/** 운영의 방화벽(WAF)은 주소의 조건이 이보다 길면 막는다(AWS 기본 규칙 SizeRestrictions_QUERYSTRING) */
const MAX_QUERY_BYTES = 2_048;

/** 서버가 한 번에 다시 맡아 주는 최대 수 */
const MAX_RETRY = 50;

const RETRYABLE: Post['status'][] = [
  'FAILED',
  'SUMMARY_MISSING',
  'NOT_ANALYZED',
  'UNREACHABLE',
  'STALLED',
];

/** 최신 글부터 번호가 붙은 글을 만든다. 상태는 번갈아 준다. */
export function makePosts(count: number, statuses: Post['status'][] = ['FAILED']): Post[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `00000000-0000-0000-0001-${String(index + 1).padStart(12, '0')}`,
    title: `글 ${index + 1}`,
    url: `https://blog.example.com/${index + 1}`,
    nickname: '회원',
    isPrivate: false,
    status: statuses[index % statuses.length] ?? 'FAILED',
    reason: null,
    contentLength: null,
    hasSummary: false,
    createdAt: new Date(Date.UTC(2026, 11, 20) - index * 86_400_000).toISOString(),
    requestedAt: null,
    analysisLogs: [],
  }));
}

/** 서버의 목록 조건. ids가 있으면 다른 조건은 보지 않는다. */
function findPosts(posts: Post[], params: URLSearchParams) {
  const ids = params.getAll('ids');
  const statuses = params.getAll('status');
  const query = params.get('query');
  const openedAt = params.get('openedAt');

  if (ids.length > 0) {
    return posts.filter(({ id }) => ids.includes(id));
  }

  return posts.filter(
    ({ status, title, nickname, url, id, requestedAt }) =>
      (query || status !== 'SUMMARIZED_ON_UPLOAD') &&
      (statuses.length === 0 ||
        statuses.includes(status) ||
        // 목록을 연 뒤에 다시 맡긴 글은 남긴다
        Boolean(!query && openedAt && requestedAt && requestedAt >= openedAt)) &&
      (!query ||
        query.endsWith(`/post/${id}`) ||
        [title, nickname, url].some((value) => value?.includes(query)))
  );
}

/** 서버의 정렬. 받은 글은 올린 날 최신순이다. 분석한 적 없는 글은 어느 방향이든 맨 뒤다. */
function sortPosts(posts: Post[], params: URLSearchParams) {
  const sort = params.get('sort') ?? 'LATEST';

  // ids로 찾으면 정렬을 보지 않는다
  if (sort === 'LATEST' || params.has('ids')) {
    return posts;
  }

  if (sort === 'OLDEST') {
    return posts.toReversed();
  }

  const openedAt = Date.parse(params.get('openedAt') ?? '');
  const rank = ({ requestedAt }: Post) => {
    if (!requestedAt) {
      return Infinity;
    }

    const at = Date.parse(requestedAt);

    // 목록을 연 뒤에 다시 맡긴 글은 맨 앞에 둔다
    if (at >= openedAt) {
      return -Infinity;
    }

    return sort === 'ANALYSIS_LATEST' ? -at : at;
  };

  return posts.toSorted((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}

function countByStatus(posts: Post[]) {
  const counts = Object.fromEntries(Object.values(COUNT_KEYS).map((key) => [key, 0]));

  for (const { status } of posts) {
    if (status !== 'SUMMARIZED_ON_UPLOAD') {
      counts[COUNT_KEYS[status]] = (counts[COUNT_KEYS[status]] ?? 0) + 1;
    }
  }

  return counts;
}

type FakeServerOptions = {
  /** false면 비밀번호가 맞아도 로그인되지 않는다 */
  isAdmin?: boolean;
  /** 이미 로그인한 브라우저(쿠키가 있는 상태)로 시작한다 */
  signedIn?: boolean;
  /** 최신 글부터 적는다 */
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
    /** 글 목록을 받아 간 요청마다 보낸 조건 */
    listed: [] as URLSearchParams[],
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
    const { pathname, search } = new URL(request.url());
    const path = pathname.replace('/api', '');
    const ok = (data?: unknown) => route.fulfill({ json: { status: 200, message: 'OK', data } });
    const fail = (status: number, code: string, details = {}) =>
      route.fulfill({ status, json: { status, code, message: code, ...details } });

    if (search.length - 1 > MAX_QUERY_BYTES) {
      return route.fulfill({ status: 403, contentType: 'text/html', body: '<html></html>' });
    }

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

    if (path === '/admin/post') {
      const params = new URL(request.url()).searchParams;
      const found = sortPosts(findPosts(state.posts, params), params);
      // ids로 찾으면 개수와 상관없이 모두 준다
      const size = params.has('ids') ? found.length : Number(params.get('size') ?? 10);
      const start = (Number(params.get('page') ?? 1) - 1) * size;

      state.listed.push(params);

      return ok({
        content: found.slice(start, start + size),
        totalCount: found.length,
        counts: countByStatus(state.posts),
        openedAt: params.get('openedAt') ?? new Date().toISOString(),
      });
    }

    if (path === '/admin/post/ai-analysis') {
      const { postIds } = request.postDataJSON() as { postIds: string[] };

      if (postIds.length > MAX_RETRY) {
        return fail(400, 'INVALID_INPUT');
      }

      const requestedIds = postIds.filter((id) =>
        state.posts.some((post) => post.id === id && RETRYABLE.includes(post.status))
      );

      const requestedAt = new Date().toISOString();
      const log: Post['analysisLogs'][number] = {
        status: 'PROCESSING',
        trigger: 'ADMIN',
        requestedAt,
      };

      state.retried.push(postIds);
      state.posts = state.posts.map((post) =>
        requestedIds.includes(post.id)
          ? {
              ...post,
              status: 'PROCESSING',
              requestedAt,
              analysisLogs: [log, ...post.analysisLogs],
            }
          : post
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
    /** 맡긴 분석이 끝난 것처럼 글을 바꾼다 */
    updatePost: (title: string, changes: Partial<Post>) => {
      state.posts = state.posts.map((post) =>
        post.title === title ? { ...post, ...changes } : post
      );
    },
  };
}
