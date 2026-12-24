import { useSyncExternalStore } from 'react';

/** 화면이 조건에 맞는지. 창 크기가 바뀌면 따라 바뀐다. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);

      list.addEventListener('change', onChange);

      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches
  );
}
