import { FormAlert } from '@baechan/ui/elements/FormAlert';
import { AuthLayout } from '@baechan/ui/layouts/AuthLayout';
import type { ReactNode } from 'react';

import type { LoginFailure } from './login';

type LoginPanelProps = {
  title: string;
  description: string;
  children: ReactNode;
};

/** 비밀번호 다음 단계의 틀. 앞 단계에서 누른 버튼이 사라지므로, 제목으로 초점을 옮겨 화면이 바뀐 것을 알린다. */
export function LoginPanel({ title, description, children }: LoginPanelProps) {
  return (
    <AuthLayout>
      <main className="mx-auto w-full max-w-sm space-y-6 rounded-lg bg-bg-layer-default p-6 shadow-s2 sm:p-8">
        <div className="space-y-1 text-center">
          <h1 ref={focusOnMount} tabIndex={-1} className="text-screen-title outline-none">
            {title}
          </h1>
          <p className="text-fg-neutral-muted">{description}</p>
        </div>
        {children}
      </main>
    </AuthLayout>
  );
}

function focusOnMount(heading: HTMLElement | null) {
  heading?.focus();
}

/** 실패한 이유. 다시 하는 동안에는 지운다. */
export function LoginFailureAlert({
  failure,
  isPending,
}: {
  failure?: LoginFailure;
  isPending: boolean;
}) {
  return failure && !isPending ? <FormAlert>{failure.message}</FormAlert> : null;
}
