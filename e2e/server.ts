import type { BrowserContext, Page } from '@playwright/test';

import type { components } from '../src/api/openapi.gen';

type Account = components['schemas']['AccountResponse'];
export type Post = components['schemas']['PostAdminResponse'];
type Feed = components['schemas']['FeedAdminResponse'];
export type FeedSource = Feed['sources'][number];
export type ReportCard = components['schemas']['ReportCardResponse'];
export type AppealCard = components['schemas']['AppealCardResponse'];
type Target = components['schemas']['ModerationTargetResponse'];
type HideRequest = components['schemas']['ContentHideRequest'];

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

const botId = (index: number) => `00000000-0000-0000-0002-${String(index).padStart(12, '0')}`;

export const BOTS: Feed['bots'] = [
  { id: botId(1), nickname: '링크봇', topic: '개발과 IT 전반' },
  { id: botId(2), nickname: '프론트봇', topic: '웹 프론트엔드, 브라우저, UI·UX' },
];

/** 이름과 바꿀 값만 적어 출처를 만든다. 적지 않으면 링크봇의 정상 출처다. */
export const makeSources = (sources: Partial<FeedSource>[]): FeedSource[] =>
  sources.map((source, index) => ({
    id: `00000000-0000-0000-0003-${String(index + 1).padStart(12, '0')}`,
    name: `출처 ${index + 1}`,
    url: `https://feed${index + 1}.example.com/rss`,
    botId: botId(1),
    enabled: true,
    createdAt: '2026-09-03T07:28:00Z',
    lastFetchedAt: '2026-12-22T22:00:00Z',
    lastError: null,
    lastErrorAt: null,
    postCount: 0,
    lastPostedAt: null,
    ...source,
  }));

const MINUTE_MS = 60_000;

/** 지금부터 몇 분 전 */
export const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * MINUTE_MS).toISOString();

const targetId = (index: number) => `00000000-0000-0000-0005-${String(index).padStart(12, '0')}`;

/** 누구나 보는 글이나 댓글 */
export const makeTarget = (index: number, changes: Partial<Target> = {}): Target => ({
  type: 'POST',
  id: targetId(index),
  authorNickname: '하늘',
  createdAt: minutesAgo(3_000),
  exists: true,
  isPrivate: false,
  content:
    changes.type === 'COMMENT'
      ? { text: `댓글 ${index}`, imageUrls: [] }
      : { title: `글 ${index}`, url: `https://blog.example.com/${index}`, imageUrls: [] },
  authorHiddenPostCount: 0,
  authorHiddenCommentCount: 0,
  ...changes,
});

/** 신고 한 건이 온 카드. 신고한 뒤에 바뀌지 않았다 */
export function makeReport(
  index: number,
  { target, ...changes }: Partial<Omit<ReportCard, 'target'>> & { target?: Partial<Target> } = {}
): ReportCard {
  const reported = makeTarget(index, target);

  return {
    target: reported,
    reportedContent: reported.content,
    reports: [
      {
        id: `00000000-0000-0000-0006-${String(index).padStart(12, '0')}`,
        reporterNickname: '바람',
        reason: 'SPAM',
        createdAt: minutesAgo(130),
      },
    ],
    ...changes,
  };
}

/** 숨긴 글을 다시 봐 달라는 요청 */
export function makeAppeal(
  index: number,
  { target, ...changes }: Partial<Omit<AppealCard, 'target'>> & { target?: Partial<Target> } = {}
): AppealCard {
  return {
    hideId: `00000000-0000-0000-0007-${String(index).padStart(12, '0')}`,
    target: makeTarget(index, { hide: { reason: 'SPAM' }, ...target }),
    reason: 'SPAM',
    hiddenAt: minutesAgo(2_000),
    message: '써 보고 좋아서 올렸어요.',
    appealedAt: minutesAgo(1_500),
    ...changes,
  };
}

type FakeServerOptions = {
  /** false면 비밀번호가 맞아도 로그인되지 않는다 */
  isAdmin?: boolean;
  /** 이미 로그인한 브라우저(쿠키가 있는 상태)로 시작한다 */
  signedIn?: boolean;
  /** 등록해 둔 패스키의 번호. 없으면 로그인할 때 등록부터 한다 */
  passkeyId?: string;
  /** 최신 글부터 적는다 */
  posts?: Post[];
  sources?: FeedSource[];
  /** 처리한 신고는 resolvedAt이 있다 */
  reports?: ReportCard[];
  appeals?: AppealCard[];
};

/** 서버의 인증을 흉내 낸다. 토큰을 만료시키거나 로그인을 끊어 볼 수 있다. 탭을 여러 개 쓰면 context를 넘긴다. */
export async function fakeServer(
  target: Page | BrowserContext,
  {
    isAdmin = true,
    signedIn = false,
    passkeyId,
    posts = makePosts(3),
    sources = makeSources([{}]),
    reports = [],
    appeals = [],
  }: FakeServerOptions = {}
) {
  const state = {
    cookie: signedIn,
    passkeyId,
    recoveryCode: 'recovery-code-1',
    /** 지금 받아 주는 로그인 단계의 토큰. 패스키가 서명할 값이기도 하다 */
    stepToken: '',
    /** 허용한 인터넷 주소가 아니면 서버가 주는 주소 */
    blockedNetwork: '',
    issued: 0,
    /** 지금 받아 주는 토큰 */
    validToken: '',
    refreshCount: 0,
    posts,
    /** 글 목록을 받아 간 요청마다 보낸 조건 */
    listed: [] as URLSearchParams[],
    /** 다시 맡긴 요청마다 보낸 글 */
    retried: [] as string[][],
    feed: { bots: BOTS, sources } as Feed,
    /** 봇 관리에서 보낸 요청. "PUT /admin/feed/source/…" */
    feedRequests: [] as string[],
    reports,
    appeals,
    /** 신고 목록과 요청 목록을 받아 간 횟수. 서버는 그때마다 기록을 남긴다 */
    reportViews: 0,
    /** 숨기기, 되돌리기, 지우기, 신고와 요청 처리로 보낸 것 */
    moderated: [] as { request: string; body?: unknown }[],
    /** 이 code로 처리를 거절한다 */
    moderationFailure: '',
  };

  /** 서버처럼 패스키가 있으면 확인, 없으면 등록 단계를 준다 */
  const issueStep = () => {
    const token = Buffer.from(`step-${Date.now()}-${Math.random()}`).toString('base64url');

    state.stepToken = token;

    return state.passkeyId
      ? {
          step: 'VERIFY',
          token,
          requestOptions: {
            challenge: token,
            timeout: 300_000,
            rpId: 'localhost',
            allowCredentials: [{ type: 'public-key', id: state.passkeyId }],
            userVerification: 'required',
          },
        }
      : {
          step: 'REGISTER',
          token,
          creationOptions: {
            rp: { id: 'localhost', name: 'LinkSphere 관리자' },
            user: { id: 'YWRtaW4', name: ADMIN.email, displayName: ADMIN.email },
            challenge: token,
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
            timeout: 300_000,
            authenticatorSelection: {
              residentKey: 'required',
              requireResidentKey: true,
              userVerification: 'required',
            },
            attestation: 'none',
          },
        };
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

    if (state.blockedNetwork && /^\/auth\/admin\/(login|refresh)/.test(path)) {
      return fail(403, 'ADMIN_NETWORK_NOT_ALLOWED', { clientNetwork: state.blockedNetwork });
    }

    if (path === '/auth/admin/login') {
      if (request.postDataJSON().password !== 'correct' || !isAdmin) {
        return fail(401, 'INVALID_CREDENTIALS', { failedAttempts: 1, maxAttempts: 5 });
      }

      return ok(issueStep());
    }

    if (path.startsWith('/auth/admin/login/')) {
      const { token, credential, recoveryCode } = request.postDataJSON() as Record<string, string>;

      if (token !== state.stepToken) {
        return fail(401, 'INVALID_ACTION_TOKEN');
      }

      if (path === '/auth/admin/login/recovery') {
        if (recoveryCode !== state.recoveryCode) {
          return fail(401, 'INVALID_RECOVERY_CODE');
        }

        state.passkeyId = undefined;

        return ok(issueStep());
      }

      // 서명은 진짜 서버의 테스트가 본다. 여기서는 브라우저가 이 요청에 맞춰 만든 응답인지만 본다
      const { id, response } = JSON.parse(credential ?? '');
      const { challenge } = JSON.parse(
        Buffer.from(response.clientDataJSON, 'base64url').toString()
      );
      const isRegistration = path.endsWith('/registration');

      if (challenge !== token || (!isRegistration && id !== state.passkeyId)) {
        return fail(401, 'INVALID_PASSKEY');
      }

      state.stepToken = '';
      state.cookie = true;

      if (!isRegistration) {
        return ok(issueToken());
      }

      state.passkeyId = id;

      return ok({ ...issueToken(), recoveryCode: state.recoveryCode });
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

    if (path === '/admin/report/count') {
      return ok({
        openCount: state.reports.filter(({ resolvedAt }) => !resolvedAt).length,
        resolvedCount: state.reports.filter(({ resolvedAt }) => resolvedAt).length,
        appealCount: state.appeals.length,
      });
    }

    if (path === '/admin/report' || path === '/admin/appeal') {
      const params = new URL(request.url()).searchParams;
      const isResolved = params.get('status') === 'RESOLVED';
      const found =
        path === '/admin/appeal'
          ? state.appeals
          : state.reports.filter(({ resolvedAt }) => Boolean(resolvedAt) === isResolved);
      const size = Number(params.get('size'));
      const start = (Number(params.get('page')) - 1) * size;

      state.reportViews += 1;

      return ok({ content: found.slice(start, start + size), totalCount: found.length });
    }

    if (/^\/admin\/(report|appeal|post|comment)\//.test(path)) {
      return handleModeration(request.method(), path, request.postDataJSON());
    }

    if (path.startsWith('/admin/feed')) {
      return handleFeed(request.method(), path, request.postDataJSON());
    }

    return fail(404, 'NOT_FOUND');

    /** 처리하면 신고는 처리한 신고로 옮기고 요청은 목록에서 뺀다 */
    function handleModeration(method: string, path: string, body?: unknown) {
      const id = path.split('/')[3];

      state.moderated.push(
        body ? { request: `${method} ${path}`, body } : { request: `${method} ${path}` }
      );

      if (state.moderationFailure) {
        return fail(
          state.moderationFailure.endsWith('_NOT_FOUND') ? 404 : 409,
          state.moderationFailure
        );
      }

      const isRestored = method === 'DELETE' && path.endsWith('/hide');
      const isDeleted = method === 'DELETE' && !isRestored;
      const { reason, note } = (body ?? {}) as Partial<HideRequest>;
      const { reportIds = [] } = (body ?? {}) as { reportIds?: string[] };
      const resolve = (card: ReportCard, badge: ReportCard['badge']): ReportCard => ({
        ...card,
        badge,
        resolvedAt: card.resolvedAt ?? new Date().toISOString(),
      });

      state.appeals = state.appeals.filter(
        ({ hideId, target }) => hideId !== id && target.id !== id
      );
      state.reports = state.reports.map((card) => {
        if (card.reports.some((report) => reportIds.includes(report.id))) {
          return resolve(card, card.target.exists ? 'NO_VIOLATION' : 'ALREADY_GONE');
        }

        if (card.target.id !== id) {
          return card;
        }

        if (isDeleted) {
          return {
            ...resolve(card, 'DELETED'),
            reportedContent: null,
            target: { ...card.target, exists: false, content: null, hide: null },
          };
        }

        return {
          ...resolve(card, isRestored ? 'RESTORED' : 'HIDDEN'),
          target: { ...card.target, hide: isRestored || !reason ? null : { reason, note } },
        };
      });
      state.posts = state.posts.flatMap((post) => {
        if (post.id !== id) {
          return [post];
        }

        return isDeleted ? [] : [{ ...post, hiddenReason: isRestored ? null : reason }];
      });

      return ok();
    }

    /** 주소에 실패 code를 적으면(https://blog.example.com/FEED_EMPTY) 그 이유로 거절한다 */
    function handleFeed(method: string, path: string, body: Record<string, string>) {
      const { feed } = state;
      const id = path.split('/')[4];
      const source = feed.sources.find((item) => item.id === id);
      const failure = body?.url?.match(/[A-Z]+(_[A-Z]+)+$/)?.[0];
      const replaceSource = (changes: Partial<FeedSource>) => {
        feed.sources = feed.sources.map((item) =>
          item.id === id ? { ...item, ...changes } : item
        );

        return ok();
      };

      state.feedRequests.push(`${method} ${path}`);

      if (path === '/admin/feed') {
        return ok(feed);
      }

      if (path.startsWith('/admin/feed/bot/')) {
        state.feed = {
          ...feed,
          bots: feed.bots.map((bot) => (bot.id === id ? { ...bot, topic: body.topic ?? '' } : bot)),
        };

        return ok();
      }

      if (failure) {
        return fail(failure === 'DUPLICATE_FEED_SOURCE' ? 409 : 400, failure);
      }

      const url = `${body?.url}/feed.xml`;

      if (path === '/admin/feed/source/check') {
        return ok({ url, name: '예시 블로그', recentTitles: ['첫째 글', '둘째 글'] });
      }

      if (method === 'POST') {
        const [created] = makeSources([
          {
            ...body,
            url,
            id: `00000000-0000-0000-0004-${String(Date.now()).slice(-12)}`,
            createdAt: new Date().toISOString(),
            lastFetchedAt: null,
          },
        ]);

        if (created) {
          feed.sources = [...feed.sources, created];
        }

        return route.fulfill({
          status: 201,
          json: { status: 201, message: 'Created', data: { id: created?.id } },
        });
      }

      if (!source) {
        return fail(404, 'FEED_SOURCE_NOT_FOUND');
      }

      if (method === 'DELETE') {
        feed.sources = feed.sources.filter((item) => item !== source);

        return ok();
      }

      if (path.endsWith('/enabled')) {
        return replaceSource({ enabled: Boolean(body.enabled) });
      }

      return replaceSource(
        body.url === source.url
          ? { name: body.name, botId: body.botId }
          : {
              name: body.name,
              botId: body.botId,
              url,
              lastFetchedAt: null,
              lastError: null,
              lastErrorAt: null,
            }
      );
    }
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
