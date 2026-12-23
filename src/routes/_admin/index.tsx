import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_admin/')({
  component: HomePage,
});

function HomePage() {
  return (
    <>
      <h1 className="text-screen-title">홈</h1>
      <p className="mt-2 text-fg-neutral-muted">
        아직 쓸 수 있는 기능이 없어요. 멈춘 AI 요약을 다시 돌리는 기능을 먼저 만들고 있어요.
      </p>
    </>
  );
}
