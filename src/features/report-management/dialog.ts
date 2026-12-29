import type { ContentTarget } from '@/shared/moderation/content';
import type { ContentDialog } from '@/shared/moderation/ContentDialogs';

/** 신고 화면에서 여는 창 */
export type ReportDialog =
  | ContentDialog
  | {
      type: 'dismiss';
      target: ContentTarget;
      reportIds: string[];
      /** 알림을 받을 회원 수. 탈퇴한 회원은 세지 않는다 */
      reporterCount: number;
    }
  | { type: 'reject'; target: ContentTarget; hideId: string };
