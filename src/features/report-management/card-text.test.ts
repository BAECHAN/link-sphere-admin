import { describe, expect, it } from 'vitest';

import {
  describeAuthor,
  describeReported,
  describeWait,
  isMasked,
  toContentTarget,
} from './card-text';
import type { ReportCardData } from './reports';

const NOW = Date.parse('2027-03-01T00:00:00Z');
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

type Target = ReportCardData['target'];
type Content = NonNullable<Target['content']>;

const content = (changes: Partial<Content> = {}): Content => ({
  title: '제목',
  url: 'https://blog.example.com/1',
  imageUrls: [],
  ...changes,
});

const makeTarget = (changes: Partial<Target> = {}): Target => ({
  type: 'POST',
  id: '1',
  exists: true,
  isPrivate: false,
  content: content(),
  authorHiddenPostCount: 0,
  authorHiddenCommentCount: 0,
  ...changes,
});

type CardChanges = Partial<Omit<ReportCardData, 'target'>> & {
  target?: Partial<Target>;
  reportedDaysAgo?: number;
};

function makeCard({ target, reportedDaysAgo = 1, ...changes }: CardChanges = {}): ReportCardData {
  return {
    target: makeTarget(target),
    reportedContent: content(),
    reports: [{ id: 'r', reason: 'SPAM', createdAt: daysAgo(reportedDaysAgo) }],
    ...changes,
  };
}

const gone = { exists: false, content: null };
const comment = (text: string, imageUrls: string[] = []): Content => ({ text, imageUrls });

describe('신고 카드의 글자', () => {
  it('바뀌지 않았으면 신고할 때의 글자만 보인다', () => {
    const reported = content({ text: '신고할 때 설명' });

    expect(
      describeReported(
        makeCard({
          reportedContent: reported,
          target: { content: content({ text: '새로 읽은 설명' }) },
        }),
        NOW
      )
    ).toEqual({ contents: [reported] });
  });

  it.each([
    { name: '제목', changes: { title: '새 제목' } },
    { name: '링크', changes: { url: 'https://blog.example.com/2' } },
  ])('글의 $name이 바뀌었으면 신고할 때와 지금을 함께 보인다', ({ changes }) => {
    const current = content(changes);

    expect(describeReported(makeCard({ target: { content: current } }), NOW)).toEqual({
      note: '신고한 뒤에 바뀌었어요',
      contents: [content(), current],
    });
  });

  it('저장하지 않은 유튜브 제목은 견주지 않고 지금 제목을 보인다', () => {
    const url = 'https://www.youtube.com/watch?v=1';
    const current = content({ url, title: '영상 제목' });

    expect(
      describeReported(
        makeCard({
          reportedContent: content({ url, title: null }),
          target: { content: current },
        }),
        NOW
      )
    ).toEqual({ contents: [current] });
  });

  it('댓글은 사진만 바뀌어도 바뀐 것으로 본다', () => {
    const reported = comment('같은 글자', ['https://img.example.com/1.webp']);
    const current = comment('같은 글자');

    expect(
      describeReported(
        makeCard({ reportedContent: reported, target: { type: 'COMMENT', content: current } }),
        NOW
      ).contents
    ).toEqual([reported, current]);
  });

  it('90일이 지나 저장한 글자가 없으면 지금 글자를 보인다', () => {
    expect(
      describeReported(makeCard({ reportedContent: null, reportedDaysAgo: 100 }), NOW)
    ).toEqual({
      note: '신고한 지 90일이 지나 저장한 글자를 지웠어요.',
      contents: [content()],
    });
  });

  it.each<{ name: string; card: CardChanges; note: string }>([
    {
      name: '처리하기 전에 지워진 글',
      card: { target: gone },
      note: '글쓴이가 먼저 지운 글이에요. 신고할 때 저장한 글자만 남아 있어요.',
    },
    {
      name: '처리하기 전에 지워진 댓글',
      card: { target: { ...gone, type: 'COMMENT' } },
      note: '이미 지워진 댓글이에요. 신고할 때 저장한 글자만 남아 있어요.',
    },
    {
      name: '처리한 뒤에 지워진 글',
      card: { target: gone, resolvedAt: daysAgo(0), badge: 'GONE_AFTER_HIDDEN' },
      note: '이미 지워진 글이에요. 신고할 때 저장한 글자만 남아 있어요.',
    },
    {
      name: '저장한 글자도 없는 지워진 글',
      card: { target: gone, reportedContent: null, reportedDaysAgo: 100 },
      note: '글쓴이가 먼저 지운 글이에요. 신고한 지 90일이 지나 저장한 글자를 지웠어요.',
    },
    {
      name: '지워진 유튜브 글',
      card: { target: gone, reportedContent: { url: 'https://youtu.be/1', imageUrls: [] } },
      note: '글쓴이가 먼저 지운 글이에요. 신고할 때 저장한 글자만 남아 있어요. 유튜브 영상이라 유튜브의 제목과 설명은 저장하지 않았어요.',
    },
    {
      name: '완전히 지운 글',
      card: { target: gone, reportedContent: null, badge: 'DELETED', reportedDaysAgo: 100 },
      note: '완전히 지운 글이에요. 신고할 때 저장한 글자도 함께 지웠어요.',
    },
    {
      name: '다른 결과로 닫힌 뒤 완전히 지운 글',
      card: { target: gone, reportedContent: null, badge: 'ALREADY_GONE' },
      note: '완전히 지운 글이에요. 신고할 때 저장한 글자도 함께 지웠어요.',
    },
    {
      name: '비공개로 바뀐 글',
      card: { target: { isPrivate: true, content: null } },
      note: '신고한 뒤에 글쓴이가 비공개로 바꿨어요. 신고할 때 저장한 글자만 보여요.',
    },
    {
      name: '비공개로 바뀐 글에 단 댓글',
      card: {
        target: { type: 'COMMENT', isPrivate: true, content: null, post: null },
        reportedContent: null,
        reportedDaysAgo: 100,
      },
      note: '댓글이 달린 글이 비공개로 바뀌었어요. 신고한 지 90일이 지나 저장한 글자를 지웠어요.',
    },
  ])('$name', ({ card, note }) => {
    const made = makeCard(card);

    expect(describeReported(made, NOW)).toEqual({
      note,
      contents: made.reportedContent ? [made.reportedContent] : [],
    });
  });
});

it('내 비공개 글은 가려지지 않는다', () => {
  expect(isMasked(makeTarget({ isPrivate: true }))).toBe(false);
  expect(isMasked(makeTarget({ isPrivate: true, content: null }))).toBe(true);
});

it.each([
  { name: '공개 글', target: {}, expected: false },
  { name: '비공개 글', target: { isPrivate: true }, expected: true },
  {
    name: '보이는 글에 단 댓글',
    target: { type: 'COMMENT', post: { id: 'p', title: '글', isHidden: false } },
    expected: false,
  },
  {
    name: '숨긴 글에 단 댓글',
    target: { type: 'COMMENT', post: { title: '글', isHidden: true } },
    expected: true,
  },
  {
    name: '비공개 글에 단 댓글',
    target: { type: 'COMMENT', isPrivate: true, post: null },
    expected: true,
  },
] satisfies { name: string; target: Partial<Target>; expected: boolean }[])(
  '되돌려도 다른 회원이 열 수 없는지: $name',
  ({ target, expected }) => {
    expect(toContentTarget(makeTarget(target)).isUnreachable).toBe(expected);
  }
);

it.each([
  { minutes: 0, expected: '1분째 기다리는 중' },
  { minutes: 59, expected: '59분째 기다리는 중' },
  { minutes: 60, expected: '1시간째 기다리는 중' },
  { minutes: 24 * 60 - 1, expected: '23시간째 기다리는 중' },
  { minutes: 3 * 24 * 60 + 5, expected: '3일째 기다리는 중' },
])('기다린 시간이 $minutes 분이면 "$expected"', ({ minutes, expected }) => {
  expect(describeWait(new Date(NOW - minutes * 60_000).toISOString(), NOW)).toBe(expected);
});

it('글쓴이가 전에 숨겨진 적이 있는지 적는다', () => {
  const target = makeTarget({ type: 'COMMENT', authorHiddenPostCount: 2 });

  expect(describeAuthor(makeTarget())).toBe('글쓴이: 숨긴 적 없음');
  expect(describeAuthor({ ...target, authorHiddenCommentCount: 1 })).toBe(
    '글쓴이: 글 2개, 댓글 1개 숨긴 적 있음'
  );
  expect(describeAuthor(target, true)).toBe('글쓴이: 이 댓글 말고 글 2개 숨긴 적 있음');
});
