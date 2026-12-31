import { Toaster } from '@baechan/ui/atoms/sonner';
import { toast } from '@baechan/ui/lib/toast/toast';
import { KO_UI_TEXTS } from '@baechan/ui/texts/ko-ui-texts';
import { UiTextsProvider } from '@baechan/ui/texts/UiTextsProvider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { startSession } from '@/api/session';

import type { PostSearch } from './post-search';
import { PostManagementScreen } from './PostManagementScreen';
import type { PostPage } from './posts';
import type { Post } from './status';

const makePost = (id: number, changes: Partial<Post> = {}): Post => ({
  id: String(id),
  title: `글 ${id}`,
  url: `https://blog.example.com/${id}`,
  nickname: '회원',
  isPrivate: false,
  status: 'FAILED',
  hasSummary: false,
  createdAt: '2026-12-01T00:00:00Z',
  analysisLogs: [],
  ...changes,
});

const pageOf = (content: Post[], totalCount = content.length): PostPage => ({
  content,
  totalCount,
  counts: {
    failed: totalCount,
    summaryMissing: 0,
    notAnalyzed: 0,
    unreachable: 0,
    stalled: 0,
    processing: 0,
    insufficientContent: 0,
    completed: 0,
  },
  openedAt: '2026-12-24T00:00:00Z',
});

const listOf = (count: number) =>
  pageOf(Array.from({ length: count }, (_, index) => makePost(index + 1)));

const ok = (data: unknown) => new Response(JSON.stringify({ data }));

type Reply = () => Response | Promise<Response>;
type Options = { list?: Reply; retry?: Reply; search?: PostSearch };

const noReply = () => new Promise<Response>(() => {});

function renderScreen({ list = () => ok(listOf(2)), retry = () => ok({}), search = {} }: Options) {
  const onSearchChange = vi.fn();
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async (request) =>
    request.method === 'POST' ? retry() : list()
  );

  startSession('token');
  vi.stubGlobal('fetch', fetchMock);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // 숨기는 창이 히스토리를 쓴다
  const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
  const screenWith = (current: PostSearch) => (
    <UiTextsProvider texts={KO_UI_TEXTS}>
      <QueryClientProvider client={queryClient}>
        <RouterContextProvider router={router as never}>
          <PostManagementScreen search={current} onSearchChange={onSearchChange} />
        </RouterContextProvider>
        <Toaster />
      </QueryClientProvider>
    </UiTextsProvider>
  );
  const { rerender } = render(screenWith(search));

  return {
    fetchMock,
    onSearchChange,
    changeSearch: (next: PostSearch) => rerender(screenWith(next)),
    user: userEvent.setup(),
  };
}

afterEach(() => {
  toast.dismiss();
});

it.each([
  {
    name: '일부를 건너뛰면',
    result: { requestedIds: ['1'], skippedIds: ['2'] },
    message:
      '1건을 다시 분석하고 있어요. 1건은 이미 분석 중이거나 끝났거나 지워진 글이라 건너뛰었어요.',
  },
  {
    name: '모두 건너뛰면',
    result: { requestedIds: [], skippedIds: ['1', '2'] },
    message: '2건은 이미 분석 중이거나 끝났거나 지워진 글이라 건너뛰었어요.',
  },
])('$name 몇 건인지 알린다', async ({ result, message }) => {
  const { user } = renderScreen({ retry: () => ok(result) });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  await user.click(screen.getByRole('checkbox', { name: '글 2' }));
  await user.click(screen.getByRole('button', { name: '다시 분석하기' }));

  await vi.waitFor(() => expect(document.body).toHaveTextContent(message));
  expect(screen.queryByRole('group', { name: '고른 글' })).not.toBeInTheDocument();
  expect(document.body).not.toHaveTextContent('0건을');
});

it.each([
  {
    name: '서버가 거절하면',
    retry: () => new Response('{}', { status: 500 }),
    message: '다시 분석하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
  },
  {
    name: '응답을 받지 못하면',
    retry: () => {
      throw new TypeError('Failed to fetch');
    },
    message: '서버의 응답을 받지 못했어요. 상태가 "처리 중"으로 바뀌었는지 확인해 주세요.',
  },
])('$name 알리고, 고른 글을 남긴 채 다시 보내지 않는다', async ({ retry, message }) => {
  const { fetchMock, user } = renderScreen({ retry });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  await user.click(screen.getByRole('button', { name: '다시 분석하기' }));

  await vi.waitFor(() => expect(document.body).toHaveTextContent(message));
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: '다시 분석하기' })).toBeEnabled()
  );
  expect(screen.getByRole('checkbox', { name: '글 1' })).toBeChecked();
  expect(fetchMock.mock.calls.filter(([{ method }]) => method === 'POST')).toHaveLength(1);
});

it('미리 고른 글을 이어서 맡기지 못하면 앞서 맡긴 수를 읽어 주지 않는다', async () => {
  const posts = [makePost(1), makePost(2)];
  let respond: (response: Response) => void = () => {};
  const { user } = renderScreen({
    list: () => ok(pageOf(posts)),
    retry: () =>
      new Promise((resolve) => {
        respond = resolve;
      }),
  });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  await user.click(screen.getByRole('button', { name: '다시 분석하기' }));
  await user.click(screen.getByRole('checkbox', { name: '글 2' }));
  posts[0] = makePost(1, { status: 'PROCESSING' });
  respond(ok({ requestedIds: ['1'], skippedIds: [] }));
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: '다시 분석하기' })).toBeEnabled()
  );
  expect(document.body).toHaveTextContent('1건을 다시 분석하고 있어요. 1건 골랐어요');

  await user.click(screen.getByRole('button', { name: '다시 분석하기' }));
  respond(new Response('{}', { status: 500 }));
  await vi.waitFor(() => expect(document.body).toHaveTextContent('다시 분석하지 못했어요'));
  expect(document.body).not.toHaveTextContent('1건을 다시 분석하고 있어요');
  expect(screen.getByRole('checkbox', { name: '글 2' })).toBeChecked();
});

it('맡긴 뒤 바뀐 상태를 받지 못하면 맡기기는 됐다고 알린다', async () => {
  let failing = false;
  const { user } = renderScreen({
    list: () => (failing ? new Response('{}', { status: 500 }) : ok(listOf(2))),
    retry: () => {
      failing = true;

      return ok({ requestedIds: ['1'], skippedIds: [] });
    },
  });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  await user.click(screen.getByRole('button', { name: '다시 분석하기' }));

  await vi.waitFor(() =>
    expect(document.body).toHaveTextContent(
      '요청은 처리됐지만 바뀐 상태를 불러오지 못했어요. 새로고침해 주세요.'
    )
  );
  expect(document.body).not.toHaveTextContent('다시 분석하지 못했어요');
});

it('목록을 받지 못하면 알리고 다시 시도하게 한다', async () => {
  let failing = true;
  const { user } = renderScreen({
    list: () => (failing ? new Response('{}', { status: 500 }) : ok(listOf(1))),
  });

  expect(await screen.findByText('목록을 불러오지 못했어요.')).toBeInTheDocument();

  failing = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('checkbox', { name: '글 1' })).toBeInTheDocument();
});

it('새로고침하다 사라진 글은 고른 수에서 뺀다', async () => {
  let count = 2;
  const { user } = renderScreen({ list: () => ok(listOf(count)) });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  await user.click(screen.getByRole('checkbox', { name: '글 2' }));
  expect(screen.getByRole('group', { name: '고른 글' })).toHaveTextContent('2건 골랐어요');

  count = 1;
  await user.click(screen.getByRole('button', { name: '새로고침' }));
  await vi.waitFor(() =>
    expect(screen.getByRole('group', { name: '고른 글' })).toHaveTextContent('1건 골랐어요')
  );
});

it('실패하면 목록을 다 받기 전에도 다시 맡길 수 있다', async () => {
  let list: Reply = () => ok(listOf(1));
  const { user } = renderScreen({
    list: () => list(),
    retry: () => new Response('{}', { status: 500 }),
  });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  list = noReply;
  await user.click(screen.getByRole('button', { name: '다시 분석하기' }));
  await vi.waitFor(() => expect(document.body).toHaveTextContent('다시 분석하지 못했어요.'));

  expect(await screen.findByRole('button', { name: '다시 분석하기' })).toBeEnabled();
});

it('새로고침에 실패하면 알리고 보던 목록과 고른 글을 남긴다', async () => {
  let failing = false;
  const { user } = renderScreen({
    list: () => (failing ? new Response('{}', { status: 500 }) : ok(listOf(2))),
  });

  await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
  failing = true;
  await user.click(screen.getByRole('button', { name: '새로고침' }));

  await vi.waitFor(() =>
    expect(document.body).toHaveTextContent('새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  );
  expect(screen.getByRole('checkbox', { name: '글 1' })).toBeChecked();
});

it('빈 목록에서 다른 탭으로 옮기면 다 받기 전에는 글이 없다고 하지 않는다', async () => {
  let list: Reply = () => ok(pageOf([]));
  const { changeSearch } = renderScreen({ list: () => list(), search: { tab: 'done' } });

  expect(await screen.findByText('‘분석 완료’에 해당하는 글이 없어요.')).toBeInTheDocument();

  list = noReply;
  changeSearch({ tab: 'retryable' });
  expect(document.body).not.toHaveTextContent('글이 없어요');
});

it('빈 검색칸에서 Enter를 눌러도 보던 탭을 떠나지 않는다', async () => {
  const { onSearchChange, user } = renderScreen({ search: { tab: 'retryable' } });

  await user.type(await screen.findByRole('textbox', { name: '글 검색' }), '{Enter}');
  expect(onSearchChange).not.toHaveBeenCalled();
});

it('없는 쪽을 열면 마지막 쪽으로 옮긴다', async () => {
  const { onSearchChange } = renderScreen({
    list: () => ok(pageOf([], 12)),
    search: { tab: 'retryable', page: 9 },
  });

  await vi.waitFor(() =>
    expect(onSearchChange).toHaveBeenCalledWith({ tab: 'retryable', page: 2 }, { replace: true })
  );
  expect(document.body).not.toHaveTextContent('글이 없어요');
});

it.each(['고르기 취소', '다시 분석하기'])(
  '키보드로 "%s"를 눌러도 초점이 표에 남고, 고른 수를 읽어 준다',
  async (name) => {
    const { user } = renderScreen({
      retry: () => ok({ requestedIds: ['1'], skippedIds: [] }),
    });

    await user.click(await screen.findByRole('checkbox', { name: '글 1' }));
    expect(screen.getByRole('status')).toHaveTextContent('1건 골랐어요');

    screen.getByRole('button', { name }).focus();
    await user.keyboard('{Enter}');

    await vi.waitFor(() =>
      expect(screen.queryByRole('group', { name: '고른 글' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('table')).toHaveFocus();
  }
);
