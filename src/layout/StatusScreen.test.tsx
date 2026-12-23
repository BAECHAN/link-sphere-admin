import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { ErrorScreen } from './StatusScreen';

it('화면을 그리다 오류가 나면 알리고, 다시 시도하면 화면을 되살린다', async () => {
  // React가 잡은 오류를 콘솔에 다시 적는다
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let broken = true;
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => {
        if (broken) {
          throw new Error('broken');
        }

        return <p>되살아난 화면</p>;
      },
    }),
    history: createMemoryHistory(),
    defaultErrorComponent: ErrorScreen,
  });

  render(<RouterProvider router={router as never} />);
  expect(await screen.findByRole('heading', { name: '문제가 생겼어요' })).toBeInTheDocument();

  broken = false;
  await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));

  expect(await screen.findByText('되살아난 화면')).toBeInTheDocument();
});
