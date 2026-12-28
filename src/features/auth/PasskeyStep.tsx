import { Button } from '@baechan/ui/atoms/button';

import type { LoginFailure } from './login';
import { LoginFailureAlert, LoginPanel } from './LoginPanel';

type StepProps = {
  failure?: LoginFailure;
  isPending: boolean;
  onSubmit: () => void;
};

/** 비밀번호를 확인하면 브라우저의 패스키 창이 바로 뜬다. 그 창을 끝내지 못했을 때만 보인다. */
export function PasskeyVerifyStep({
  failure,
  isPending,
  onSubmit,
  onRecover,
}: StepProps & { onRecover: () => void }) {
  return (
    <LoginPanel title="패스키 확인" description="지문이나 기기 잠금 해제로 본인인지 확인해 주세요.">
      <div className="space-y-4">
        <LoginFailureAlert failure={failure} isPending={isPending} />
        <div className="space-y-2">
          <Button className="w-full" disabled={isPending} onClick={onSubmit}>
            {isPending ? '확인하는 중' : '다시 확인'}
          </Button>
          <Button variant="ghost" className="w-full" disabled={isPending} onClick={onRecover}>
            복구 코드로 들어가기
          </Button>
        </div>
      </div>
    </LoginPanel>
  );
}

export function PasskeyRegisterStep({ failure, isPending, onSubmit }: StepProps) {
  return (
    <LoginPanel
      title="패스키 등록"
      description="다음부터는 비밀번호를 넣은 뒤 지문이나 기기 잠금 해제로 한 번 더 확인해요."
    >
      <div className="space-y-4">
        <LoginFailureAlert failure={failure} isPending={isPending} />
        <Button className="w-full" disabled={isPending} onClick={onSubmit}>
          {isPending ? '등록하는 중' : '패스키 만들기'}
        </Button>
      </div>
    </LoginPanel>
  );
}
