import { useState } from 'react';

import { useOverlayEntry } from './use-overlay-entry';

/** 폰의 뒤로 가기로 닫히는 창 하나와 그 창이 다루는 것. 다 닫힐 때까지는 내용을 남겨 닫히는 움직임이 보이게 한다. */
export function useDialog<Dialog>(name: string) {
  const [dialog, setDialog] = useState<Dialog>();
  const { isOpen, open, close } = useOverlayEntry(name);

  return {
    dialog,
    isOpen,
    open: (next: Dialog) => {
      setDialog(next);
      open();
    },
    close,
    /** 다 닫히면 부른다. 앞으로 가기로 지난 창이 다시 열리지 않는다 */
    forget: () => setDialog(undefined),
  };
}
