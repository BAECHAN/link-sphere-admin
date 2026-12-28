import { startTransition, useActionState } from 'react';

import {
  login,
  type LoginFailure,
  type LoginStage,
  recover,
  registerPasskey,
  verifyPasskey,
} from './login';
import { PasskeyRegisterStep, PasskeyVerifyStep } from './PasskeyStep';
import { PasswordForm } from './PasswordForm';
import { RecoveryCodeForm, RecoveryCodeNotice } from './RecoveryStep';

type LoginScreenProps = {
  /** 처음부터 보여 줄 안내(로그인이 끊긴 이유) */
  initialFailure?: LoginFailure;
  /** 다음 화면으로 옮긴다. 끝날 때까지 로그인 버튼을 막아 둔다. */
  onSuccess: () => Promise<void>;
};

/** 다음 단계를 돌려준다. null이면 로그인이 끝났다. */
type Step = () => LoginStage | null | Promise<LoginStage | null>;

export function LoginScreen({ initialFailure, onSuccess }: LoginScreenProps) {
  const [stage, dispatch, isPending] = useActionState(
    async (current: LoginStage, step: Step) => {
      const next = await step();

      if (!next) {
        await onSuccess();
      }

      return next ?? current;
    },
    { name: 'password', email: '', failure: initialFailure }
  );
  const run = (step: Step) => startTransition(() => dispatch(step));
  const { failure } = stage;

  switch (stage.name) {
    case 'password':
      return (
        <PasswordForm
          email={stage.email}
          failure={failure}
          isPending={isPending}
          onSubmit={(formData) => run(() => login(formData))}
        />
      );
    case 'verify':
      return (
        <PasskeyVerifyStep
          failure={failure}
          isPending={isPending}
          onSubmit={() => run(() => verifyPasskey(stage))}
          onRecover={() => run(() => ({ ...stage, name: 'recover', failure: undefined }))}
        />
      );
    case 'recover':
      return (
        <RecoveryCodeForm
          failure={failure}
          isPending={isPending}
          onSubmit={(formData) => run(() => recover(stage, formData))}
          onCancel={() => run(() => verifyPasskey(stage))}
        />
      );
    case 'register':
      return (
        <PasskeyRegisterStep
          failure={failure}
          isPending={isPending}
          onSubmit={() => run(() => registerPasskey(stage))}
        />
      );
    case 'recoveryCode':
      return (
        <RecoveryCodeNotice
          recoveryCode={stage.recoveryCode}
          isPending={isPending}
          onConfirm={() => run(() => null)}
        />
      );
  }
}
