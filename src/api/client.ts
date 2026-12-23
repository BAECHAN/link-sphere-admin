import createClient from 'openapi-fetch';

import { ApiError } from './errors';
import type { paths } from './openapi.gen';
import { API_BASE_URL, authorizedFetch } from './session';

/** 서버 스펙의 경로로 부른다. 서버가 거절하면 ApiError를 던진다. */
export const api = createClient<paths>({ baseUrl: API_BASE_URL, fetch: authorizedFetch });

api.use({
  async onResponse({ response }) {
    if (!response.ok) {
      throw await ApiError.from(response);
    }
  },
});

/** 응답에서 `data`만 꺼낸다. 실패는 위에서 이미 던졌으니 여기까지 오면 본문이 있다. */
export async function dataOf<T>(request: Promise<{ data?: { data: T } }>): Promise<T> {
  const { data: body } = await request;

  if (!body) {
    throw new Error('응답 본문이 비어 있습니다');
  }

  return body.data;
}
