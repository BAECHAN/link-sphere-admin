import { Link } from '@tanstack/react-router';
import { PenLine } from 'lucide-react';
import type { MouseEventHandler } from 'react';

import type { Account } from '@/features/auth/account';
import { LogoutButton } from '@/features/auth/LogoutButton';

type MenuLinksProps = {
  /** true면 지금 히스토리 칸을 고른 화면으로 바꾼다 */
  replace?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

/** 메뉴 목록. 데스크톱의 옆 메뉴와 폰의 서랍이 함께 쓴다. */
export function MenuLinks({ replace, onClick }: MenuLinksProps) {
  return (
    <nav aria-label="주 메뉴">
      <ul className="flex flex-col gap-1">
        <li>
          <Link
            to="/posts"
            replace={replace}
            onClick={onClick}
            className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-fg-neutral-muted hover:bg-bg-transparent-pressed aria-[current=page]:bg-bg-transparent-pressed aria-[current=page]:text-fg-brand"
          >
            <PenLine aria-hidden className="size-5 shrink-0" />
            AI 요약
          </Link>
        </li>
      </ul>
    </nav>
  );
}

type AccountRowProps = {
  account: Account;
  /** true면 로그아웃할 때 지금 히스토리 칸을 로그인 화면으로 바꾼다 */
  replace?: boolean;
};

export function AccountRow({ account, replace }: AccountRowProps) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <span className="truncate text-sm text-fg-neutral-muted">
        {account.nickname ?? account.email}
      </span>
      <LogoutButton replace={replace} />
    </div>
  );
}
