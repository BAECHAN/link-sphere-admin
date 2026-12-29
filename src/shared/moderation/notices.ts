import {
  CONTENT_NAMES,
  type ContentTarget,
  type ContentType,
  HIDE_REASON_LABELS,
  type HideReason,
} from './content';

/** 글쓴이의 알림함에 뜨는 두 줄. 문구는 사용자 사이트의 `moderation-notification.util.ts`와 같아야 한다. */
export type Notice = { title: string; note?: string };

/** 댓글이 달린 글을 열 수 없으면 글 화면에서 할 일을 알리는 문장이 빠진다. */
const canOpenPost = ({ type, isUnreachable }: ContentTarget) => type === 'POST' || !isUnreachable;

export function hiddenNotice(target: ContentTarget, reason: HideReason): Notice {
  const name = CONTENT_NAMES[target.type];
  const isForRights = reason === 'RIGHTS';
  // 권리 침해는 첫 줄이 이유를 말한다
  const note = [
    !isForRights && `이유: ${HIDE_REASON_LABELS[reason]}.`,
    canOpenPost(target) && '잘못됐다고 생각하면 다시 봐 달라고 할 수 있어요.',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    title: isForRights
      ? `권리를 침해했다는 요청을 받아 ${name}을 숨겼어요`
      : `운영 원칙에 맞지 않아 ${name}을 숨겼어요`,
    note: note || undefined,
  };
}

export const deletedNotice = (type: ContentType): Notice => ({
  title: `불법촬영물로 확인돼 ${CONTENT_NAMES[type]}을 완전히 지웠어요`,
  note: '되돌릴 수 없어요.',
});

export const keptHiddenNotice = (target: ContentTarget): Notice => ({
  title: `다시 확인했지만 ${CONTENT_NAMES[target.type]}을 그대로 숨겨 두기로 했어요`,
  note: canOpenPost(target)
    ? `${CONTENT_NAMES[target.type]} 위에서 운영자의 답을 볼 수 있어요.`
    : undefined,
});
