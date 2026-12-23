import { Toaster } from '@baechan/ui/atoms/sonner';
import { toast } from '@baechan/ui/lib/toast/toast';
import { KO_UI_TEXTS } from '@baechan/ui/texts/ko-ui-texts';
import { UiTextsProvider } from '@baechan/ui/texts/UiTextsProvider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { startSession } from '@/api/session';

import type { PostAIStatusPage } from './ai-status';
import { PostAnalysisScreen } from './PostAnalysisScreen';

const post = (id: number): PostAIStatusPage['content'][number] => ({
  id: String(id),
  title: `글 ${id}`,
  url: `https://blog.example.com/${id}`,
  isPrivate: false,
  status: 'FAILED',
  createdAt: '2026-12-01T00:00:00Z',
});

const listOf = (count: number, nextCursor: string | null = null): PostAIStatusPage => ({
  content: Array.from({ length: count }, (_, index) => post(index + 1)),
  nextCursor,
  counts: { failed: count, none: 0, stalled: 0, processing: 0 },
});

const ok = (data: unknown) => new Response(JSON.stringify({ data }));

type Reply = () => Response | Promise<Response>;
type Replies = { list?: Reply; retry?: Reply };

const noReply = () => new Promise<Response>(() => {});

function renderScreen({ list = () => ok(listOf(2)), retry = () => ok({}) }: Replies) {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async (request) =>
    request.method === 'POST' ? retry() : list()
  );

  startSession('token');
  vi.stubGlobal('fetch', fetchMock);
  render(
    <UiTextsProvider texts={KO_UI_TEXTS}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <PostAnalysisScreen onStatusChange={() => {}} />
        <Toaster />
      </QueryClientProvider>
    </UiTextsProvider>
  );

  return { fetchMock, user: userEvent.setup() };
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

it('목록을 새로 받는 동안에는 더 보기를 누를 수 없다', async () => {
  let list: Reply = () => ok(listOf(1, 'next'));
  const { user } = renderScreen({ list: () => list() });

  expect(await screen.findByRole('button', { name: '더 보기' })).toBeEnabled();

  // 이때 다음 쪽을 받으면 새로 받던 것이 취소되고 앞쪽은 옛 내용으로 남는다
  list = noReply;
  await user.click(screen.getByRole('button', { name: '새로고침' }));
  expect(screen.getByRole('button', { name: '더 보기' })).toBeDisabled();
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
