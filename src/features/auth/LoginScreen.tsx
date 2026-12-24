import { Button } from '@baechan/ui/atoms/button';
import { Input } from '@baechan/ui/atoms/input';
import { Label } from '@baechan/ui/atoms/label';
import { SentenceText } from '@baechan/ui/atoms/sentence-text';
import { FormAlert } from '@baechan/ui/elements/FormAlert';
import { PasswordInput } from '@baechan/ui/elements/PasswordInput';
import { AuthLayout } from '@baechan/ui/layouts/AuthLayout';
import { type KeyboardEvent, type SubmitEvent, useActionState, useRef, useState } from 'react';

import { login, type LoginState } from './login';

const PASSWORD_RESET_URL = 'https://linksphere.click/auth/forgot-password';

/** 비밀번호에 쓸 수 있는 문자. 서버가 새 비밀번호를 이 문자로만 받아, 다른 글자가 섞이면 늘 틀린 비밀번호다 */
const PASSWORD_PATTERN = /^[\x20-\x7E]*$/;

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
  const passwordRef = useRef<HTMLInputElement>(null);
  const [hasInvalidCharacter, setHasInvalidCharacter] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  // Mac의 Chrome·Safari는 Caps Lock을 켤 때 keydown만, 끌 때 keyup만 보내 둘 다 읽는다. 칸을 벗어나도 지우지 않는다 -
  // 로그인 버튼을 누르는 순간 안내가 사라지면 버튼이 움직여 클릭이 빗나간다
  const readCapsLock = (event: KeyboardEvent) => {
    setIsCapsLockOn(event.getModifierState('CapsLock'));
  };

  // 틀릴 것이 분명한 비밀번호를 보내면 틀린 횟수만 는다. 여기서 막으면 폼 액션이 돌지 않아 적은 값도 남는다
  const blockInvalidPassword = (event: SubmitEvent) => {
    if (hasInvalidCharacter) {
      event.preventDefault();
      passwordRef.current?.focus();
    }
  };

  return (
    <AuthLayout>
      <main className="mx-auto w-full max-w-sm space-y-6 rounded-lg bg-bg-layer-default p-6 shadow-s2 sm:p-8">
        <div className="space-y-1 text-center">
          <h1 className="text-screen-title">LinkSphere 관리자</h1>
          <p className="text-fg-neutral-muted">관리자 계정으로 로그인해 주세요.</p>
        </div>
        <form
          action={submit}
          onSubmit={blockInvalidPassword}
          // 실패해 칸이 비워질 때는 onChange가 불리지 않는다
          onReset={() => setHasInvalidCharacter(false)}
          className="space-y-4"
        >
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
            <PasswordInput
              ref={passwordRef}
              id="password"
              name="password"
              autoComplete="current-password"
              required
              aria-describedby="password-notice"
              aria-invalid={hasInvalidCharacter}
              onChange={(event) =>
                setHasInvalidCharacter(!PASSWORD_PATTERN.test(event.target.value))
              }
              onKeyDown={readCapsLock}
              onKeyUp={readCapsLock}
            />
            {/* 화면 읽기 프로그램이 바뀐 글을 읽도록 비어 있어도 그려 둔다 */}
            <div
              id="password-notice"
              aria-live="polite"
              className="pl-0.5 text-sm font-medium empty:sr-only"
            >
              {hasInvalidCharacter ? (
                <p className="text-fg-critical">
                  <SentenceText>
                    비밀번호에는 한글이나 이모지를 사용할 수 없어요. 영문 자판인지 확인해 주세요.
                  </SentenceText>
                </p>
              ) : (
                isCapsLockOn && <p className="text-fg-neutral-muted">Caps Lock이 켜져 있어요.</p>
              )}
            </div>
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
