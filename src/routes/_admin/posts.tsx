import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { toPostSearch } from '@/features/post-management/post-search';
import { PostManagementScreen } from '@/features/post-management/PostManagementScreen';

export const Route = createFileRoute('/_admin/posts')({
  validateSearch: toPostSearch,
  component: PostsPage,
});

function PostsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  return (
    <PostManagementScreen
      search={search}
      onSearchChange={(next, options) => void navigate({ to: '/posts', search: next, ...options })}
    />
  );
}
