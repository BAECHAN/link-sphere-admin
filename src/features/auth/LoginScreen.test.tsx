import { KO_UI_TEXTS } from '@baechan/ui/texts/ko-ui-texts';
import { UiTextsProvider } from '@baechan/ui/texts/UiTextsProvider';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { LoginScreen } from './LoginScreen';

afterEach(() => {
  vi.useRealTimers();
});

async function submitWith(reply: () => Response) {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () => reply());
  const onSuccess = vi.fn();
  const user = userEvent.setup();

  vi.stubGlobal('fetch', fetchMock);
  render(
    <UiTextsProvider texts={KO_UI_TEXTS}>
      <LoginScreen onSuccess={onSuccess} />
    </UiTextsProvider>
  );

  await user.type(screen.getByLabelText('이메일'), 'admin@example.com');
  await user.type(screen.getByLabelText('비밀번호'), 'wrong-password');
  await user.click(screen.getByRole('button', { name: '로그인' }));

  return { fetchMock, onSuccess };
}

const rejected = (status: number, body: object, headers?: HeadersInit) => () =>
  new Response(JSON.stringify(body), { status, headers });

it('적은 이메일과 비밀번호를 보내고 성공을 알린다', async () => {
  const { fetchMock, onSuccess } = await submitWith(
    () => new Response(JSON.stringify({ data: { accessToken: 't1' } }))
  );

  await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());

  const [request] = fetchMock.mock.calls[0] ?? [];

  expect(request?.url).toMatch(/\/api\/auth\/admin\/login$/);
  expect(await request?.json()).toEqual({
    email: 'admin@example.com',
    password: 'wrong-password',
  });
});

it('비밀번호가 틀리면 남은 횟수를 알리고, 이메일은 남기고 비밀번호만 비운다', async () => {
  const { onSuccess } = await submitWith(
    rejected(401, { code: 'INVALID_CREDENTIALS', failedAttempts: 2, maxAttempts: 5 })
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(
    '이메일이나 비밀번호가 맞지 않거나, 관리자 계정이 아니에요. 5회 실패 시 로그인이 잠겨요. (2/5)'
  );
  expect(screen.getByLabelText('이메일')).toHaveValue('admin@example.com');
  expect(screen.getByLabelText('비밀번호')).toHaveValue('');
  expect(onSuccess).not.toHaveBeenCalled();
});

it('잠겼으면 비밀번호를 새로 정하는 곳으로 안내한다', async () => {
  await submitWith(rejected(429, { code: 'PASSWORD_LOCKED', maxAttempts: 5 }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    '로그인에 여러 번 실패해 잠겼어요. 비밀번호를 새로 정하면 바로 풀려요.'
  );
  expect(await screen.findByRole('link', { name: '비밀번호 새로 정하기' })).toHaveAttribute(
    'href',
    'https://linksphere.click/auth/forgot-password'
  );
});

it('시도가 많아 막히면 다시 할 수 있는 시각을 알린다', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 1, 15, 0, 30) });
  await submitWith(rejected(429, { code: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '60' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('오후 3:02 이후에');
});

it('서버에 닿지 못하면 연결 문제라고 알린다', async () => {
  await submitWith(() => {
    throw new TypeError('Failed to fetch');
  });

  expect(await screen.findByRole('alert')).toHaveTextContent('서버와 연결하지 못했어요');
});
