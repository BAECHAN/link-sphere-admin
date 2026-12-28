import { CenteredSpinner } from '@baechan/ui/elements/CenteredSpinner';
import { toast } from '@baechan/ui/lib/toast/toast';
import { QueryClient } from '@tanstack/react-query';
import { createRouter, type RouterHistory } from '@tanstack/react-router';

import { type SessionEndReason, setSessionEndListener } from '@/api/session';
import { ErrorScreen, NotFoundScreen } from '@/layout/StatusScreen';

import { routeTree } from './routeTree.gen';

// blocked는 로그인 화면이 지금 주소와 함께 알린다
const SESSION_END_MESSAGES: Record<Exclude<SessionEndReason, 'blocked'>, string> = {
  expired: '로그인이 만료됐어요. 다시 로그인해 주세요.',
  changed: '다른 탭에서 다른 계정으로 로그인해 이 탭은 로그아웃했어요.',
  idle: '30분 동안 쓰지 않아 로그아웃했어요.',
};

type AppRouterOptions = {
  /** 테스트에서 주소를 정해 줄 때 넘긴다. 없으면 브라우저 주소를 쓴다. */
  history?: RouterHistory;
};

export function createAppRouter({ history }: AppRouterOptions = {}) {
  const queryClient = new QueryClient({
    // 기본값은 연결이 끊기면 요청을 멈추고 기다려서 화면이 알릴 기회가 없다
    // (https://tanstack.com/query/latest/docs/framework/react/guides/network-mode)
    defaultOptions: { queries: { networkMode: 'always' }, mutations: { networkMode: 'always' } },
  });
  const router = createRouter({
    routeTree,
    history,
    context: { queryClient },
    // 미리 받은 데이터를 얼마나 쓸지는 TanStack Query가 정한다
    // (https://tanstack.com/router/latest/docs/framework/react/guide/data-loading)
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: ErrorScreen,
    defaultNotFoundComponent: NotFoundScreen,
    defaultPendingComponent: PendingScreen,
    scrollRestoration: true,
    // 적지 않으면 화면 안쪽에서 내려 둔 위치를 다음 주소에도 그대로 옮긴다
    scrollToTopSelectors: [
      'window',
      '[data-scroll-restoration-id="post-table"]',
      '[data-scroll-restoration-id="source-table"]',
    ],
  });

  // 라우트를 다시 확인하면 로그인하지 않은 상태라 로그인 화면으로 간다. 보던 주소는 _admin 라우트가 기억한다
  setSessionEndListener((reason) => {
    queryClient.clear();

    if (reason !== 'blocked') {
      toast.info(SESSION_END_MESSAGES[reason]);
    }

    void router.invalidate();
  });

  return router;
}

function PendingScreen() {
  return (
    <div className="h-svh">
      <CenteredSpinner delay={0} />
    </div>
  );
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
