import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { type AIStatus, toAIStatus } from '@/features/post-analysis/ai-status';
import { PostAnalysisScreen } from '@/features/post-analysis/PostAnalysisScreen';

export const Route = createFileRoute('/_admin/posts')({
  validateSearch: (search): { status?: AIStatus } => ({ status: toAIStatus(search.status) }),
  component: PostsPage,
});

function PostsPage() {
  const { status } = Route.useSearch();
  const navigate = useNavigate();

  return (
    <PostAnalysisScreen
      status={status}
      onStatusChange={(next) => void navigate({ to: '/posts', search: { status: next } })}
    />
  );
}
