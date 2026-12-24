import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import type { Account } from '@/features/auth/account';

import { AccountRow, MenuLinks } from './menu';
import { PhoneMenu } from './PhoneMenu';

type AdminLayoutProps = {
  account: Account;
  children: ReactNode;
};

/** 넓은 화면에서는 메뉴가 왼쪽에 늘 있고, 폰에서는 위쪽 줄의 버튼으로 연다. */
export function AdminLayout({ account, children }: AdminLayoutProps) {
  return (
    <div className="min-h-svh md:flex">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-stroke-neutral-weak bg-bg-layer-basement px-3 md:hidden">
        <PhoneMenu account={account} />
        <Link to="/" className="text-xl font-bold tracking-tight">
          LinkSphere 관리자
        </Link>
      </header>
      <header className="sticky top-0 z-10 hidden h-svh w-60 shrink-0 flex-col gap-6 border-r border-stroke-neutral-weak bg-bg-layer-basement p-4 md:flex">
        <Link to="/" className="px-4 py-1 font-bold">
          LinkSphere 관리자
        </Link>
        <MenuLinks />
        <div className="mt-auto px-4">
          <AccountRow account={account} />
        </div>
      </header>
      <main className="min-w-0 flex-1 p-4 md:px-8 md:pt-6">{children}</main>
    </div>
  );
}
