import type { components } from '@/api/openapi.gen';
import { CONTENT_NAMES, type ContentTarget } from '@/shared/moderation/content';

import type { ReportCardData } from './reports';

type Target = components['schemas']['ModerationTargetResponse'];
type Content = components['schemas']['ModerationContentResponse'];

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** 서버가 신고할 때의 글자를 두는 기간 */
const COPY_LIFETIME_MS = 90 * DAY_MS;

const COPY_EXPIRED = '신고한 지 90일이 지나 저장한 글자를 지웠어요.';

/** 카드에 보일 글자. contents가 둘이면 신고할 때와 지금이다. */
export type CardBody = { note?: string; contents: Content[] };

/** 다른 회원의 비공개 글이나 거기 단 댓글이라 서버가 지금 글자를 주지 않았는지 */
export const isMasked = ({ type, exists, isPrivate, content, post }: Target) =>
  exists && isPrivate && (type === 'POST' ? !content : !post);

export function describeReported(card: ReportCardData, now: number): CardBody {
  const { target, reportedContent: reported } = card;
  const name = CONTENT_NAMES[target.type];

  if (isErased(card, now)) {
    return {
      note: `완전히 지운 ${name}이에요. 신고할 때 저장한 글자도 함께 지웠어요.`,
      contents: [],
    };
  }

  if (!target.exists) {
    const isGoneFirst = !card.resolvedAt && target.type === 'POST';
    const sentences = [
      isGoneFirst ? '글쓴이가 먼저 지운 글이에요.' : `이미 지워진 ${name}이에요.`,
      reported ? '신고할 때 저장한 글자만 남아 있어요.' : COPY_EXPIRED,
      isYouTube(reported?.url) && '유튜브 영상이라 유튜브의 제목과 설명은 저장하지 않았어요.',
    ];

    return { note: sentences.filter(Boolean).join(' '), contents: reported ? [reported] : [] };
  }

  if (isMasked(target)) {
    const change =
      target.type === 'POST'
        ? '신고한 뒤에 글쓴이가 비공개로 바꿨어요.'
        : '댓글이 달린 글이 비공개로 바뀌었어요.';

    return {
      note: `${change} ${reported ? '신고할 때 저장한 글자만 보여요.' : COPY_EXPIRED}`,
      contents: reported ? [reported] : [],
    };
  }

  const current = target.content;

  if (!current) {
    return { contents: reported ? [reported] : [] };
  }

  if (!reported) {
    return { note: COPY_EXPIRED, contents: [current] };
  }

  if (isChanged(target, reported, current)) {
    return { note: '신고한 뒤에 바뀌었어요', contents: [reported, current] };
  }

  // 유튜브의 제목은 저장하지 않아 지금 제목을 보인다
  return { contents: [reported.title || target.type === 'COMMENT' ? reported : current] };
}

/** 완전히 지우면 저장한 글자도 바로 지운다. 90일이 안 됐는데 글자가 없는 것도 완전히 지운 것이다. */
export function isErased({ badge, target, reportedContent, reports }: ReportCardData, now: number) {
  const lastReportedAt = Math.max(...reports.map(({ createdAt }) => Date.parse(createdAt)));

  return (
    badge === 'DELETED' ||
    (!target.exists && !reportedContent && now - lastReportedAt < COPY_LIFETIME_MS)
  );
}

function isChanged({ type }: Target, reported: Content, current: Content) {
  if (type === 'COMMENT') {
    // 사진도 댓글 본문에 들어 있던 것이다
    return (
      reported.text !== current.text ||
      reported.imageUrls.join('\n') !== current.imageUrls.join('\n')
    );
  }

  // 신고할 때 저장하지 않은 칸은 견줄 수 없다. 링크에서 읽은 설명은 글쓴이가 쓴 것이 아니라 보지 않는다
  return (['url', 'title'] as const).some((key) => reported[key] && reported[key] !== current[key]);
}

function isYouTube(url?: string | null) {
  if (!url || !URL.canParse(url)) {
    return false;
  }

  return /(^|\.)(youtube\.com|youtu\.be)$/.test(new URL(url).hostname);
}

/** 가장 큰 단위 하나로 적는다. "2시간째 기다리는 중" */
export function describeWait(since: string, now: number) {
  const waited = now - Date.parse(since);

  if (waited >= DAY_MS) {
    return `${Math.floor(waited / DAY_MS)}일째 기다리는 중`;
  }

  if (waited >= HOUR_MS) {
    return `${Math.floor(waited / HOUR_MS)}시간째 기다리는 중`;
  }

  // 방금 온 것과 이 기기의 시계가 조금 늦은 것
  return `${Math.max(1, Math.floor(waited / MINUTE_MS))}분째 기다리는 중`;
}

/** @param isAppeal 다시 봐 달라는 요청이면 이미 숨긴 이 대상은 빼고 센다고 알린다 */
export function describeAuthor(target: Target, isAppeal = false) {
  const { type, authorHiddenPostCount: posts, authorHiddenCommentCount: comments } = target;
  const counts = [posts > 0 && `글 ${posts}개`, comments > 0 && `댓글 ${comments}개`].filter(
    Boolean
  );
  const except = isAppeal ? `이 ${CONTENT_NAMES[type]} 말고 ` : '';

  return `글쓴이: ${except}${counts.length > 0 ? `${counts.join(', ')} 숨긴 적 있음` : '숨긴 적 없음'}`;
}

export const toContentTarget = ({ type, id, isPrivate, post }: Target): ContentTarget => ({
  type,
  id,
  isUnreachable: isPrivate || (type === 'COMMENT' && (!post || post.isHidden)),
});
