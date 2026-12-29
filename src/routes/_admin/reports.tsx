import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { toReportSearch } from '@/features/report-management/report-search';
import { ReportManagementScreen } from '@/features/report-management/ReportManagementScreen';

export const Route = createFileRoute('/_admin/reports')({
  validateSearch: toReportSearch,
  component: ReportsPage,
});

function ReportsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  return (
    <ReportManagementScreen
      search={search}
      onSearchChange={(next, options) =>
        void navigate({ to: '/reports', search: next, ...options })
      }
    />
  );
}
