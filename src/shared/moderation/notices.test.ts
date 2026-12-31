import { describe, expect, it } from 'vitest';

import type { ContentTarget } from './content';
import { deletedNotice, hiddenNotice, keptHiddenNotice } from './notices';

const post: ContentTarget = { type: 'POST', id: '1', isUnreachable: false };
const comment: ContentTarget = { type: 'COMMENT', id: '2', isUnreachable: false };

describe('글쓴이에게 갈 알림', () => {
  it('숨긴 이유와 다시 봐 달라고 할 수 있다는 말을 보인다', () => {
    expect(hiddenNotice(post, 'SPAM')).toEqual({
      title: '운영 원칙에 맞지 않아 글을 숨겼어요',
      note: '이유: 광고·도배. 잘못됐다고 생각하면 다시 봐 달라고 할 수 있어요.',
    });
  });

  it('권리 침해면 첫 줄이 이유를 말해 둘째 줄에서 뺀다', () => {
    expect(hiddenNotice(comment, 'RIGHTS')).toEqual({
      title: '권리를 침해했다는 요청을 받아 댓글을 숨겼어요',
      note: '잘못됐다고 생각하면 다시 봐 달라고 할 수 있어요.',
    });
  });

  it('댓글이 달린 글을 열 수 없으면 그 글에서 할 일을 알리지 않는다', () => {
    const unreachable = { ...comment, isUnreachable: true };

    expect(hiddenNotice(unreachable, 'ABUSE').note).toBe('이유: 욕설·괴롭힘·혐오.');
    expect(hiddenNotice(unreachable, 'RIGHTS').note).toBeUndefined();
    expect(keptHiddenNotice(unreachable).note).toBeUndefined();
  });

  it('비공개 글은 글쓴이가 열 수 있어 문장을 빼지 않는다', () => {
    const unreachable = { ...post, isUnreachable: true };

    expect(hiddenNotice(unreachable, 'SPAM').note).toContain('다시 봐 달라고 할 수 있어요.');
    expect(keptHiddenNotice(unreachable).note).toBe('글 위에서 운영자의 답을 볼 수 있어요.');
  });

  it('그대로 두거나 지웠을 때', () => {
    expect(keptHiddenNotice(comment)).toEqual({
      title: '다시 확인했지만 댓글을 그대로 숨겨 두기로 했어요',
      note: '댓글 위에서 운영자의 답을 볼 수 있어요.',
    });
    expect(deletedNotice('POST')).toEqual({
      title: '불법촬영물로 확인돼 글을 완전히 지웠어요',
      note: '되돌릴 수 없어요.',
    });
  });
});
