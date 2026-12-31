import { cn } from '@baechan/ui/lib/tailwind/utils';
import { Link, linkOptions } from '@tanstack/react-router';
import { Bot, Flag, PenLine } from 'lucide-react';
import type { MouseEventHandler } from 'react';

import type { Account } from '@/features/auth/account';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { useTodoCount } from '@/shared/moderation/report-count';

const MENU = linkOptions([
  { to: '/posts', label: '글 관리', Icon: PenLine },
  { to: '/bots', label: '봇 관리', Icon: Bot },
  { to: '/reports', label: '신고', Icon: Flag },
]);

type MenuLinksProps = {
  /** true면 메뉴를 옆으로 늘어놓는다 */
  horizontal?: boolean;
  /** true면 지금 히스토리 칸을 고른 화면으로 바꾼다 */
  replace?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

/** 메뉴 목록. 데스크톱의 위쪽 메뉴와 폰의 서랍이 함께 쓴다. */
export function MenuLinks({ horizontal, replace, onClick }: MenuLinksProps) {
  const todoCount = useTodoCount();

  return (
    <nav aria-label="주 메뉴" className={cn('shrink-0', horizontal && '-mb-px')}>
      <ul className={cn('flex gap-1', !horizontal && 'flex-col')}>
        {MENU.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              replace={replace}
              onClick={onClick}
              className={cn(
                'flex items-center text-sm text-fg-neutral-muted aria-[current=page]:text-fg-brand',
                horizontal
                  ? // 밑줄이 메뉴 줄의 아래 선에 겹친다. 글자가 가운데 오게 위에도 같은 두께를 둔다
                    'h-12 gap-2 border-y-3 border-transparent px-2 font-semibold hover:text-fg-neutral aria-[current=page]:border-b-fg-neutral'
                  : 'gap-3 rounded-xl px-4 py-3 font-medium hover:bg-bg-transparent-pressed aria-[current=page]:bg-bg-transparent-pressed'
              )}
            >
              <Icon aria-hidden className="size-5 shrink-0" />
              {to === '/reports' && todoCount > 0 ? (
                <>
                  {/* 이름표와 숫자를 따로 읽히면 쉼표 앞이 벌어진다. 읽히는 글은 한 덩어리로 둔다 */}
                  <span className="sr-only">
                    {label}, 처리할 일 {todoCount}
                  </span>
                  <span aria-hidden>{label}</span>
                  <span
                    aria-hidden
                    className={cn(
                      'rounded-full bg-bg-critical-solid px-1.5 text-xs font-medium text-fg-on-critical-solid tabular-nums',
                      !horizontal && 'ml-auto'
                    )}
                  >
                    {todoCount}
                  </span>
                </>
              ) : (
                label
              )}
            </Link>
          </li>
        ))}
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
