import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { App } from './App';
import { createAppRouter } from './router';

function renderAt(path: string) {
  const router = createAppRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  render(<App router={router} />);
}

it('처음 화면을 보여 준다', async () => {
  renderAt('/');

  expect(await screen.findByRole('heading', { name: 'LinkSphere 관리자' })).toBeInTheDocument();
});

it('없는 주소면 찾을 수 없다고 알린다', async () => {
  renderAt('/no-such-page');

  expect(
    await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
});
