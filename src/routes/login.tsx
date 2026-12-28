import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';

import { getBlockedError, hasSession } from '@/api/session';
import { describeFailure } from '@/features/auth/login';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { toRedirectPath } from '@/features/auth/redirect-path';

export const Route = createFileRoute('/login')({
  validateSearch: (search): { redirect?: string } => ({
    redirect: toRedirectPath(search.redirect),
  }),
  beforeLoad: async ({ search }) => {
    if (await hasSession()) {
      throw redirect({ href: search.redirect ?? '/' });
    }

    return { blockedError: getBlockedError() };
  },
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { redirect: redirectPath = '/' } = Route.useSearch();
  const { blockedError } = Route.useRouteContext();

  return (
    <LoginScreen
      initialFailure={blockedError ? describeFailure(blockedError) : undefined}
      onSuccess={() => navigate({ href: redirectPath, replace: true })}
    />
  );
}
