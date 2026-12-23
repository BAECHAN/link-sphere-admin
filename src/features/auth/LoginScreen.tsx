import { Button } from '@baechan/ui/atoms/button';
import { Input } from '@baechan/ui/atoms/input';
import { Label } from '@baechan/ui/atoms/label';
import { FormAlert } from '@baechan/ui/elements/FormAlert';
import { PasswordInput } from '@baechan/ui/elements/PasswordInput';
import { AuthLayout } from '@baechan/ui/layouts/AuthLayout';
import { useActionState } from 'react';

import { login, type LoginState } from './login';

const PASSWORD_RESET_URL = 'https://linksphere.click/auth/forgot-password';

type LoginScreenProps = {
  /** 다음 화면으로 옮긴다. 끝날 때까지 로그인 버튼을 막아 둔다. */
  onSuccess: () => Promise<void>;
};

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [{ email, failure }, submit, isPending] = useActionState(
    async (_previous: LoginState, formData: FormData) => {
      const next = await login(formData);

      if (!next.failure) {
        await onSuccess();
      }

      return next;
    },
    { email: '' }
  );

  return (
    <AuthLayout>
      <main className="mx-auto w-full max-w-sm space-y-6 rounded-lg bg-bg-layer-default p-6 shadow-s2 sm:p-8">
        <div className="space-y-1 text-center">
          <h1 className="text-screen-title">LinkSphere 관리자</h1>
          <p className="text-fg-neutral-muted">관리자 계정으로 로그인해 주세요.</p>
        </div>
        <form action={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">이메일</Label>
            {/* 폼 액션이 끝나면 React가 입력칸을 처음 값으로 되돌린다. 처음 값을 방금 적은 이메일로 바꿔 남긴다
                (https://react.dev/reference/react-dom/components/form) */}
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              defaultValue={email}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">비밀번호</Label>
            <PasswordInput id="password" name="password" autoComplete="current-password" required />
          </div>
          {failure && !isPending && (
            <FormAlert>
              {failure.needsPasswordReset ? (
                <>
                  {failure.message}{' '}
                  <a href={PASSWORD_RESET_URL} className="underline underline-offset-2">
                    비밀번호 새로 정하기
                  </a>
                </>
              ) : (
                failure.message
              )}
            </FormAlert>
          )}
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? '로그인하는 중' : '로그인'}
          </Button>
        </form>
      </main>
    </AuthLayout>
  );
}
