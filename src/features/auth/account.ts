import { queryOptions } from '@tanstack/react-query';

import { api, dataOf } from '@/api/client';
import type { components } from '@/api/openapi.gen';

export type Account = components['schemas']['AccountResponse'];

export const accountQuery = queryOptions({
  queryKey: ['account'],
  queryFn: ({ signal }) => dataOf(api.GET('/auth/account', { signal })),
});
