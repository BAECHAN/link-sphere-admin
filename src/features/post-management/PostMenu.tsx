import { DropdownMenuItem } from '@baechan/ui/atoms/dropdown-menu';
import { KebabMenu } from '@baechan/ui/elements/KebabMenu';

import type { ContentTarget } from '@/shared/moderation/content';
import type { ContentDialog } from '@/shared/moderation/ContentDialogs';

import { isMasked, type Post } from './status';

type PostMenuProps = {
  post: Post;
  onOpen: (dialog: ContentDialog) => void;
};

/** 글을 숨기거나 되돌리거나 지우는 메뉴. */
export function PostMenu({ post, onOpen }: PostMenuProps) {
  const target: ContentTarget = { type: 'POST', id: post.id, isUnreachable: post.isPrivate };
  const canSee = !isMasked(post);

  // 다른 회원의 비공개 글은 내용을 볼 수 없어 숨길지 정할 수 없다. 이미 숨긴 글은 되돌릴 수만 있다
  if (!canSee && !post.hiddenReason) {
    return null;
  }

  return (
    <KebabMenu
      aria-label={`${canSee ? post.title || '제목 없음' : '비공개 글'} 메뉴`}
      // 줄 전체로 넓힌 라벨 위에 둔다. 눌러도 글이 골라지지 않는다
      className="relative z-1 size-9 max-lg:-mt-2"
    >
      {post.hiddenReason ? (
        <DropdownMenuItem onSelect={() => onOpen({ type: 'restore', target })}>
          다시 보이게 하기
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem onSelect={() => onOpen({ type: 'hide', target })}>
          숨기기
        </DropdownMenuItem>
      )}
      {post.hiddenReason && canSee && (
        <DropdownMenuItem variant="destructive" onSelect={() => onOpen({ type: 'delete', target })}>
          완전히 지우기
        </DropdownMenuItem>
      )}
    </KebabMenu>
  );
}
