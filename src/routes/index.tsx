import { createFileRoute } from '@tanstack/react-router';

import { StatusScreen } from '@/features/layout/StatusScreen';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  return <StatusScreen title="LinkSphere 관리자" description="로그인 기능을 준비하고 있어요." />;
}
