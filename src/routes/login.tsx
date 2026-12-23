import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';

import { hasSession } from '@/api/session';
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
  },
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { redirect: redirectPath = '/' } = Route.useSearch();

  return <LoginScreen onSuccess={() => navigate({ href: redirectPath, replace: true })} />;
}
