import { QueryClient } from '@tanstack/react-query';
import { createRouter, type RouterHistory } from '@tanstack/react-router';

import { ErrorScreen, NotFoundScreen } from '@/features/layout/StatusScreen';

import { routeTree } from './routeTree.gen';

type AppRouterOptions = {
  /** 테스트에서 주소를 정해 줄 때 넘긴다. 없으면 브라우저 주소를 쓴다. */
  history?: RouterHistory;
};

export function createAppRouter({ history }: AppRouterOptions = {}) {
  return createRouter({
    routeTree,
    history,
    context: { queryClient: new QueryClient() },
    // 미리 받은 데이터를 얼마나 쓸지는 TanStack Query가 정한다
    // (https://tanstack.com/router/latest/docs/framework/react/guide/data-loading)
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: ErrorScreen,
    defaultNotFoundComponent: NotFoundScreen,
    scrollRestoration: true,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
