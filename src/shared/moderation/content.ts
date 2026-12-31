import type { components } from '@/api/openapi.gen';

export type HideReason = components['schemas']['ContentHideRequest']['reason'];
export type ReportReason = components['schemas']['ReportResponse']['reason'];
export type ContentType = components['schemas']['ModerationTargetResponse']['type'];

/** 숨기거나 되돌리거나 지울 글이나 댓글 */
export type ContentTarget = {
  type: ContentType;
  id: string;
  /** 숨기지 않아도 다른 회원이 열 수 없는지. 비공개 글이거나, 비공개이거나 숨긴 글에 단 댓글이다 */
  isUnreachable: boolean;
};

export const CONTENT_NAMES: Record<ContentType, string> = { POST: '글', COMMENT: '댓글' };

export const HIDE_REASON_LABELS: Record<HideReason, string> = {
  SPAM: '광고·도배',
  ABUSE: '욕설·괴롭힘·혐오',
  SEXUAL: '음란물',
  PRIVACY: '개인정보 노출',
  FRAUD: '사기·불법 정보',
  SELF_HARM: '자살·자해',
  RIGHTS: '권리 침해 요청',
};

/** 신고하는 회원이 고른 이름 */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  ...HIDE_REASON_LABELS,
  NONCONSENSUAL_IMAGE: '불법촬영물',
  RIGHTS: '내 권리 침해',
  OTHER: '기타',
};
