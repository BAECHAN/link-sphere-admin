import type { PostAIStatusItem } from './ai-status';

/** 서버가 한 번에 받는 최대 수(PostAIRetryRequest.postIds) */
export const MAX_SELECTED = 10;

/** 처리 중인 글은 서버가 건너뛰므로 고르지 못하게 한다. */
export const isSelectable = ({ status }: PostAIStatusItem) => status !== 'PROCESSING';

/** 하나라도 골랐으면 모두 풀고, 아니면 위에서부터 고를 수 있는 만큼 고른다. */
export function toggleAll(items: PostAIStatusItem[], selectedIds: string[]) {
  return selectedIds.length > 0
    ? []
    : items
        .filter(isSelectable)
        .slice(0, MAX_SELECTED)
        .map(({ id }) => id);
}

export function toggleOne(selectedIds: string[], id: string) {
  return selectedIds.includes(id)
    ? selectedIds.filter((selectedId) => selectedId !== id)
    : [...selectedIds, id];
}
