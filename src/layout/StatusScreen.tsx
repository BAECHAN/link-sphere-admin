import { Button } from '@baechan/ui/atoms/button';
import { useRouter } from '@tanstack/react-router';
import type { ReactNode } from 'react';

type StatusScreenProps = {
  title: string;
  description: string;
  children?: ReactNode;
};

/** 화면 가운데에 제목, 설명, 할 일을 보여 준다. */
export function StatusScreen({ title, description, children }: StatusScreenProps) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-screen-title">{title}</h1>
      <p className="text-fg-neutral-muted">{description}</p>
      {children}
    </main>
  );
}

export function NotFoundScreen() {
  return (
    <StatusScreen title="페이지를 찾을 수 없어요" description="주소가 바뀌었거나 없는 페이지예요.">
      <Button asChild>
        <a href="/">처음으로</a>
      </Button>
    </StatusScreen>
  );
}

export function ErrorScreen() {
  const router = useRouter();

  return (
    <StatusScreen title="문제가 생겼어요" description="잠시 뒤 다시 시도해 주세요.">
      <Button onClick={() => void router.invalidate()}>다시 시도</Button>
    </StatusScreen>
  );
}
