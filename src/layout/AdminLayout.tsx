import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import type { Account } from '@/features/auth/account';

import { AccountRow, MenuLinks } from './menu';
import { PhoneMenu } from './PhoneMenu';

type AdminLayoutProps = {
  account: Account;
  children: ReactNode;
};

/** 넓은 화면에서는 메뉴가 위쪽 줄에 늘 있고, 폰에서는 위쪽 줄의 버튼으로 연다. */
export function AdminLayout({ account, children }: AdminLayoutProps) {
  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-stroke-neutral-weak bg-bg-layer-basement px-3 md:hidden">
        <PhoneMenu account={account} />
        <Link to="/" className="text-xl font-bold tracking-tight">
          LinkSphere 관리자
        </Link>
      </header>
      {/* 붙박이로 두지 않는다. 창이 낮아 페이지가 스크롤될 때 위에 붙는 표의 머리줄을 덮는다 */}
      <header className="h-12 border-b border-stroke-neutral-weak px-8 max-md:hidden">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-6">
          <Link to="/" className="shrink-0 text-lg font-bold">
            LinkSphere 관리자
          </Link>
          <MenuLinks horizontal />
          <div className="ml-auto min-w-0">
            <AccountRow account={account} />
          </div>
        </div>
      </header>
      <main className="p-4 md:px-8">{children}</main>
    </div>
  );
}
