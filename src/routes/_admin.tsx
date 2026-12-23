import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';

import { hasSession } from '@/api/session';
import { accountQuery } from '@/features/auth/account';
import { logoutIfIdle, useIdleLogout } from '@/features/auth/idle-logout';
import { AdminLayout } from '@/features/layout/AdminLayout';

export const Route = createFileRoute('/_admin')({
  beforeLoad: async ({ context, location }) => {
    if (!(await hasSession()) || logoutIfIdle()) {
      throw redirect({
        to: '/login',
        search: { redirect: location.href === '/' ? undefined : location.href },
      });
    }

    // 관리자인지는 서버가 로그인할 때와 요청마다 확인한다
    return { account: await context.queryClient.query({ ...accountQuery, staleTime: 'static' }) };
  },
  component: AdminPage,
});

function AdminPage() {
  const { account } = Route.useRouteContext();

  useIdleLogout();

  return (
    <AdminLayout account={account}>
      <Outlet />
    </AdminLayout>
  );
}
