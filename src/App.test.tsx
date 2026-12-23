import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { App } from './App';
import { clearSession } from './api/session';
import { createAppRouter } from './router';

function renderAt(path: string) {
  const router = createAppRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  render(<App router={router} />);

  return router;
}

beforeEach(() => {
  clearSession();
  vi.stubGlobal('fetch', () => {
    throw new Error('로그인하지 않았으면 서버를 부르지 않는다');
  });
});

it('로그인하지 않았으면 로그인 화면으로 보낸다', async () => {
  const router = renderAt('/');

  expect(await screen.findByRole('button', { name: '로그인' })).toBeInTheDocument();
  expect(router.state.location.href).toBe('/login');
});

it('없는 주소면 찾을 수 없다고 알린다', async () => {
  renderAt('/no-such-page');

  expect(
    await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
});
