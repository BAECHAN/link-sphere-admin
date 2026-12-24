import { KO_UI_TEXTS } from '@baechan/ui/texts/ko-ui-texts';
import { UiTextsProvider } from '@baechan/ui/texts/UiTextsProvider';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { LoginScreen } from './LoginScreen';

afterEach(() => {
  vi.useRealTimers();
});

function renderLogin(reply: () => Response) {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () => reply());
  const onSuccess = vi.fn();
  const user = userEvent.setup();

  vi.stubGlobal('fetch', fetchMock);
  render(
    <UiTextsProvider texts={KO_UI_TEXTS}>
      <LoginScreen onSuccess={onSuccess} />
    </UiTextsProvider>
  );

  return { fetchMock, onSuccess, user };
}

async function submitWith(reply: () => Response) {
  const { fetchMock, onSuccess, user } = renderLogin(reply);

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

const NON_ASCII_NOTICE =
  '비밀번호에는 한글이나 이모지를 사용할 수 없어요. 영문 자판인지 확인해 주세요.';
const CAPS_LOCK_NOTICE = 'Caps Lock이 켜져 있어요.';

it('비밀번호에 한글이 섞이면 바로 알리고, 고칠 때까지 보내지 않는다', async () => {
  const { fetchMock, onSuccess, user } = renderLogin(
    () => new Response(JSON.stringify({ data: { accessToken: 't1' } }))
  );
  const password = screen.getByLabelText('비밀번호');

  await user.type(screen.getByLabelText('이메일'), 'admin@example.com');
  await user.type(password, 'ㅂlalf');
  await user.click(screen.getByRole('button', { name: '로그인' }));

  expect(fetchMock).not.toHaveBeenCalled();
  expect(password).toHaveAccessibleDescription(NON_ASCII_NOTICE);
  expect(password).toBeInvalid();
  expect(password).toHaveValue('ㅂlalf');
  expect(password).toHaveFocus();

  await user.clear(password);
  await user.type(password, 'qlalf');
  expect(password).not.toHaveAccessibleDescription();
  expect(password).toBeValid();

  await user.click(screen.getByRole('button', { name: '로그인' }));
  await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  expect(fetchMock).toHaveBeenCalledOnce();
});

it('Caps Lock이 켜져 있으면 알리기만 하고 로그인은 막지 않는다', async () => {
  const { onSuccess, user } = renderLogin(
    () => new Response(JSON.stringify({ data: { accessToken: 't1' } }))
  );
  const password = screen.getByLabelText('비밀번호');

  await user.type(screen.getByLabelText('이메일'), 'admin@example.com');
  await user.type(password, 'a');
  expect(password).not.toHaveAccessibleDescription();

  await user.keyboard('{CapsLock}B');
  expect(password).toHaveAccessibleDescription(CAPS_LOCK_NOTICE);
  expect(password).toBeValid();

  await user.click(screen.getByRole('button', { name: '로그인' }));
  await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
});

// Mac의 Chrome·Safari는 켤 때 keydown만, 끌 때 keyup만 보낸다
it('글자를 치지 않아도 Caps Lock을 끄는 순간 안내가 사라진다', () => {
  renderLogin(() => new Response());

  const password = screen.getByLabelText('비밀번호');

  fireEvent.keyDown(password, { key: 'CapsLock', modifierCapsLock: true });
  expect(password).toHaveAccessibleDescription(CAPS_LOCK_NOTICE);

  fireEvent.keyUp(password, { key: 'CapsLock', modifierCapsLock: false });
  expect(password).not.toHaveAccessibleDescription();
});

it('한글이 섞여 있으면 Caps Lock 안내는 숨긴다', async () => {
  const { user } = renderLogin(() => new Response());
  const password = screen.getByLabelText('비밀번호');

  await user.click(password);
  await user.keyboard('{CapsLock}Qㅣ');

  expect(password).toHaveAccessibleDescription(NON_ASCII_NOTICE);
});

it('기다리는 동안 친 한글이 실패 뒤 지워지면 한글 안내도 사라진다', async () => {
  let answer: (response: Response) => void = () => {};
  const { user } = renderLogin(() => new Response());
  const password = screen.getByLabelText('비밀번호');

  vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => (answer = resolve)));
  await user.type(screen.getByLabelText('이메일'), 'admin@example.com');
  await user.type(password, 'wrong{Enter}');
  await user.type(password, 'ㅂ');
  expect(password).toHaveAccessibleDescription(NON_ASCII_NOTICE);

  answer(rejected(401, { code: 'INVALID_CREDENTIALS', failedAttempts: 1, maxAttempts: 5 })());
  await screen.findByRole('alert');

  expect(password).toHaveValue('');
  expect(password).not.toHaveAccessibleDescription();
});
