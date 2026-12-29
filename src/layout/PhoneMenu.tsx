import { Button } from '@baechan/ui/atoms/button';
import {
  Dialog,
  DialogClose,
  DialogContentPanel,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@baechan/ui/atoms/dialog';
import { Menu, X } from 'lucide-react';
import { type MouseEvent, useEffect, useEffectEvent } from 'react';

import type { Account } from '@/features/auth/account';
import { useTodoCount } from '@/shared/moderation/report-count';
import { useOverlayEntry } from '@/shared/use-overlay-entry';

import { AccountRow, MenuLinks } from './menu';

/** 위쪽 메뉴가 보이기 시작하는 너비. Tailwind의 `md`와 같다. */
const WIDE_SCREEN = '(width >= 48rem)';

type PhoneMenuProps = {
  account: Account;
};

/** 폰의 메뉴 버튼과 왼쪽에서 나오는 서랍. */
export function PhoneMenu({ account }: PhoneMenuProps) {
  const { isOpen, open, close } = useOverlayEntry('menu');
  const todoCount = useTodoCount();
  const closeOnWideScreen = useEffectEvent(close);

  // 위쪽 메뉴가 나오면 서랍은 필요 없다. 숨기기만 하면 뒤 화면을 누를 수 없다
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const wideScreen = window.matchMedia(WIDE_SCREEN);
    const closeIfWide = () => {
      if (wideScreen.matches) {
        closeOnWideScreen();
      }
    };

    closeIfWide();
    wideScreen.addEventListener('change', closeIfWide);

    return () => wideScreen.removeEventListener('change', closeIfWide);
  }, [isOpen]);

  const closeIfCurrent = (event: MouseEvent<HTMLAnchorElement>) => {
    // 같은 주소로 바꾸면 똑같은 칸이 둘이 되어 뒤로 가기를 한 번 헛누른다
    if (event.currentTarget.href === window.location.href) {
      event.preventDefault();
      close();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(next) => (next ? open() : close())}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={todoCount > 0 ? `메뉴 열기, 처리할 일 ${todoCount}` : '메뉴 열기'}
        >
          <span className="relative inline-flex">
            <Menu aria-hidden className="size-6" />
            {todoCount > 0 && (
              <span className="absolute -top-1.5 left-3.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bg-critical-solid px-1 text-xs leading-none font-semibold text-fg-on-critical-solid">
                {todoCount}
              </span>
            )}
          </span>
        </Button>
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="bg-bg-overlay/50" />
        <DialogContentPanel
          showCloseButton={false}
          aria-describedby={undefined}
          className="top-0 left-0 flex h-dvh w-64 translate-x-0 translate-y-0 flex-col gap-0 border-y-0 border-l-0 border-stroke-neutral-weak bg-bg-layer-basement p-0 shadow-none duration-d4 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left sm:rounded-none"
        >
          <div className="flex h-16 shrink-0 items-center gap-2 px-3">
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="메뉴 닫기">
                <X aria-hidden className="size-6" />
              </Button>
            </DialogClose>
            <DialogTitle className="text-xl font-bold">LinkSphere 관리자</DialogTitle>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-4">
            <MenuLinks replace onClick={closeIfCurrent} />
          </div>
          <div className="shrink-0 border-t border-stroke-neutral-weak px-6 py-4">
            <AccountRow account={account} replace />
          </div>
        </DialogContentPanel>
      </DialogPortal>
    </Dialog>
  );
}
