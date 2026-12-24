import { type HistoryLocation, useLocation, useNavigate, useRouter } from '@tanstack/react-router';
import { useRef } from 'react';

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** 이 칸에 열려 있는 메뉴나 창 */
    overlay?: string;
  }
}

/**
 * 폰의 뒤로 가기로 닫히게, 같은 주소의 히스토리 칸 하나로 메뉴나 창을 연다.
 * 사용자 사이트의 `useBackClosableOverlay`와 같은 방식이다.
 */
export function useOverlayEntry(name: string) {
  const { history } = useRouter();
  const navigate = useNavigate();
  const isOpen = useLocation({ select: ({ state }) => state.overlay === name });
  const closingEntry = useRef<HistoryLocation>(null);

  const open = () => {
    // 창을 연 채 새로고침하면 창은 사라지고 칸만 남는다. 그 칸을 다시 쓴다
    if (history.location.state.overlay === name) {
      return;
    }

    void navigate({
      to: '.',
      search: true,
      hash: true,
      state: { overlay: name },
      resetScroll: false,
    });
  };

  const close = () => {
    const entry = history.location;

    // 뒤로 가기는 늦게 반영된다. 그 사이 또 닫으면 보던 화면까지 떠난다
    if (entry.state.overlay !== name || closingEntry.current === entry) {
      return;
    }

    closingEntry.current = entry;
    history.back();
  };

  return { isOpen, open, close };
}
