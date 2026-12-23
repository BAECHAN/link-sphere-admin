import { Link } from '@tanstack/react-router';
import { PenLine } from 'lucide-react';
import type { ReactNode } from 'react';

import type { Account } from '@/features/auth/account';
import { LogoutButton } from '@/features/auth/LogoutButton';

type AdminLayoutProps = {
  account: Account;
  children: ReactNode;
};

/** 넓은 화면에서는 메뉴가 왼쪽에, 폰에서는 위쪽에 있다. */
export function AdminLayout({ account, children }: AdminLayoutProps) {
  return (
    <div className="min-h-svh md:flex">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-stroke-neutral-weak bg-bg-layer-basement px-4 py-3 md:h-svh md:w-60 md:shrink-0 md:flex-col md:flex-nowrap md:items-stretch md:gap-6 md:border-r md:border-b-0 md:p-4">
        <Link to="/" className="font-bold md:px-4 md:py-1">
          LinkSphere 관리자
        </Link>
        <nav aria-label="주 메뉴" className="order-last w-full md:order-none">
          <ul className="flex gap-1 md:flex-col">
            <li>
              <Link
                to="/posts"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-fg-neutral-muted hover:bg-bg-transparent-pressed aria-[current=page]:bg-bg-transparent-pressed aria-[current=page]:text-fg-brand"
              >
                <PenLine aria-hidden className="size-5 shrink-0" />
                AI 요약
              </Link>
            </li>
          </ul>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3 md:mt-auto md:ml-0 md:justify-between md:px-4">
          <span className="truncate text-sm text-fg-neutral-muted">
            {account.nickname ?? account.email}
          </span>
          <LogoutButton />
        </div>
      </header>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
