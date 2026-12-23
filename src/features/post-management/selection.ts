import { isRetryable, type Post } from './status';

/** 하나라도 골랐으면 모두 풀고, 아니면 돌릴 수 있는 글을 모두 고른다. */
export function toggleAll(posts: Post[], selectedIds: string[]) {
  return selectedIds.length > 0 ? [] : posts.filter(isRetryable).map(({ id }) => id);
}

export function toggleOne(selectedIds: string[], id: string) {
  return selectedIds.includes(id)
    ? selectedIds.filter((selectedId) => selectedId !== id)
    : [...selectedIds, id];
}
