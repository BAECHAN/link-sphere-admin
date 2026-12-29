import type { QueryKey } from '@tanstack/react-query';

/** 글이나 댓글, 신고를 처리하는 창이 함께 받는 것 */
export type ModerationDialogProps = {
  /** 처리한 뒤 다시 받을 목록 */
  listKey: QueryKey;
  isOpen: boolean;
  onClose: () => void;
  /** 닫히는 움직임까지 끝났을 때 */
  onClosed: (event: Event) => void;
  /**
   * @param notice 화면 읽기 프로그램에 읽어 줄 결과
   * @param isDeleted 완전히 지웠는지
   */
  onDone: (notice: string, isDeleted?: boolean) => void;
};
