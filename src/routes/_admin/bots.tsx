import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { toBotSearch } from '@/features/bot-management/bot-search';
import { BotManagementScreen } from '@/features/bot-management/BotManagementScreen';

export const Route = createFileRoute('/_admin/bots')({
  validateSearch: toBotSearch,
  component: BotsPage,
});

function BotsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  return (
    <BotManagementScreen
      search={search}
      onSearchChange={(next) => void navigate({ to: '/bots', search: next })}
    />
  );
}
