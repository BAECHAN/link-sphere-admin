import { Button } from '@baechan/ui/atoms/button';
import { Input } from '@baechan/ui/atoms/input';
import { Label } from '@baechan/ui/atoms/label';
import { useState } from 'react';

import type { LoginFailure } from './login';
import { LoginFailureAlert, LoginPanel } from './LoginPanel';

type RecoveryCodeFormProps = {
  failure?: LoginFailure;
  isPending: boolean;
  onSubmit: (formData: FormData) => void;
  onCancel: () => void;
};

export function RecoveryCodeForm({
  failure,
  isPending,
  onSubmit,
  onCancel,
}: RecoveryCodeFormProps) {
  // 폼 액션이 끝나면 React가 입력칸을 처음 값으로 되돌린다. 상태로 들고 있으면 실패해도 적은 코드가 남는다
  const [recoveryCode, setRecoveryCode] = useState('');

  return (
    <LoginPanel
      title="복구 코드 입력"
      description="코드가 맞으면 예전 패스키를 지우고 새로 등록해요."
    >
      <form action={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="recovery-code">복구 코드</Label>
          <Input
            id="recovery-code"
            name="recoveryCode"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={recoveryCode}
            onChange={(event) => setRecoveryCode(event.target.value)}
            required
          />
        </div>
        <LoginFailureAlert failure={failure} isPending={isPending} />
        <div className="space-y-2">
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? '확인하는 중' : '확인'}
          </Button>
          <Button variant="ghost" className="w-full" disabled={isPending} onClick={onCancel}>
            패스키로 확인하기
          </Button>
        </div>
      </form>
    </LoginPanel>
  );
}

type RecoveryCodeNoticeProps = {
  recoveryCode: string;
  isPending: boolean;
  onConfirm: () => void;
};

/** 서버에는 해시만 있어 이 화면을 벗어나면 다시 볼 수 없다. */
export function RecoveryCodeNotice({
  recoveryCode,
  isPending,
  onConfirm,
}: RecoveryCodeNoticeProps) {
  const [copyResult, setCopyResult] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCode);
      setCopyResult('복사했어요.');
    } catch {
      setCopyResult('복사하지 못했어요. 코드를 직접 골라 복사해 주세요.');
    }
  };

  return (
    <LoginPanel
      title="복구 코드를 저장해 주세요"
      description="기기를 잃어버렸을 때 이 코드로 들어와 패스키를 새로 등록해요. 지금 한 번만 보여 드려요."
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <code className="block rounded-md bg-bg-neutral-weak p-3 text-center break-all select-all">
            {recoveryCode}
          </code>
          <Button variant="outline" className="w-full" onClick={() => void copy()}>
            복사
          </Button>
          <p role="status" className="text-center text-sm text-fg-neutral-muted empty:sr-only">
            {copyResult}
          </p>
        </div>
        <Button className="w-full" disabled={isPending} onClick={onConfirm}>
          저장했어요
        </Button>
      </div>
    </LoginPanel>
  );
}
