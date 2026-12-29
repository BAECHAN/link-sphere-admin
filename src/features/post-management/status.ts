import type { BadgeProps } from '@baechan/ui/atoms/badge';

import type { components } from '@/api/openapi.gen';

export type Post = components['schemas']['PostAdminResponse'];
export type PostStatus = Post['status'];
export type AnalysisLog = Post['analysisLogs'][number];
export type PostCounts = components['schemas']['PostAdminStatusCounts'];
/** 목록에 나오는 상태. 글을 올릴 때 요약된 글은 검색했을 때만 나온다 */
export type ListedStatus = Exclude<PostStatus, 'SUMMARIZED_ON_UPLOAD'>;

/** 서버는 다른 회원의 비공개 글이면 제목, 링크, 닉네임을 주지 않는다. */
export const isMasked = ({ isPrivate, url }: Post) => isPrivate && !url;

type StatusInfo = {
  label: string;
  tone?: BadgeProps['tone'];
};

export const STATUS_INFO: Record<PostStatus, StatusInfo> = {
  FAILED: { label: '분석 실패', tone: 'critical' },
  SUMMARY_MISSING: { label: '요약 누락', tone: 'warning' },
  NOT_ANALYZED: { label: '미분석' },
  UNREACHABLE: { label: '접속 실패', tone: 'critical' },
  STALLED: { label: '멈춤', tone: 'warning' },
  PROCESSING: { label: '처리 중', tone: 'informative' },
  INSUFFICIENT_CONTENT: { label: '내용 부족' },
  COMPLETED: { label: '완료', tone: 'positive' },
  SUMMARIZED_ON_UPLOAD: { label: '완료', tone: 'positive' },
};

export const COUNT_KEYS: Record<ListedStatus, keyof PostCounts> = {
  FAILED: 'failed',
  SUMMARY_MISSING: 'summaryMissing',
  NOT_ANALYZED: 'notAnalyzed',
  UNREACHABLE: 'unreachable',
  STALLED: 'stalled',
  PROCESSING: 'processing',
  INSUFFICIENT_CONTENT: 'insufficientContent',
  COMPLETED: 'completed',
};

const RETRYABLE: PostStatus[] = [
  'FAILED',
  'SUMMARY_MISSING',
  'NOT_ANALYZED',
  'UNREACHABLE',
  'STALLED',
];

/** 다시 맡길 수 있는 글인지. 나머지는 맡겨도 서버가 건너뛴다. */
export const isRetryable = ({ status }: Pick<Post, 'status'>) => RETRYABLE.includes(status);

/** 이유를 남기기 전에 끝난 글 */
export const NO_RECORD = '기록 없음';

/** 왜 그 상태인지 한 줄로 알린다. */
export function describeReason(post: Post) {
  const reason = reasonOf(post);

  // 완료가 아닌데 요약이 남아 있으면, 회원에게는 그 요약이 보인다
  return post.hasSummary && ['FAILED', 'UNREACHABLE', 'INSUFFICIENT_CONTENT'].includes(post.status)
    ? `${reason} · 요약은 있음`
    : reason;
}

/** 무엇 때문에 분석했는지 */
export const TRIGGER_LABELS: Record<AnalysisLog['trigger'], string> = {
  UPLOAD: '글을 올릴 때',
  EDIT: '회원이 글을 고침',
  ADMIN: '관리자가 다시 돌림',
};

/** 분석 한 번이 어떻게 끝났는지 한 줄로 알린다. 글이 아니라 그 분석의 결과다. */
export function describeLog(log: AnalysisLog, isLatest: boolean) {
  switch (log.status) {
    case 'COMPLETED':
      return '요약을 만들었어요';
    case 'NOT_ANALYZED':
      return savedReason(log) ?? '본문을 못 읽었어요';
    case 'STALLED':
      return isLatest ? reasonOf(log) : '끝나기 전에 다시 맡겼어요';
    default:
      return reasonOf(log);
  }
}

type Outcome = Pick<Post, 'status' | 'reason' | 'contentLength'>;

function reasonOf(post: Outcome) {
  switch (post.status) {
    case 'SUMMARY_MISSING':
      return 'AI가 요약을 비워 두고 끝냈어요';
    case 'NOT_ANALYZED':
      return savedReason(post) ?? '글을 올릴 때 본문을 못 읽었어요';
    case 'STALLED':
      return '1시간 넘게 끝나지 않았어요';
    case 'PROCESSING':
      return '지금 분석하고 있어요';
    case 'COMPLETED':
      return post.reason === 'SUMMARY_EMPTY'
        ? '새 요약이 비어 예전 요약을 남겼어요'
        : '이 화면에서 분석했어요';
    case 'SUMMARIZED_ON_UPLOAD':
      return '글을 올릴 때 요약됐어요';
    default:
      return savedReason(post) ?? NO_RECORD;
  }
}

function savedReason({ reason, contentLength }: Outcome) {
  switch (reason) {
    case 'SITE_BLOCKED':
      return '사이트가 접속을 막았어요';
    case 'SITE_TIMEOUT':
      return '사이트가 제때 응답하지 않았어요';
    case 'PAGE_NOT_FOUND':
      return '없는 주소예요';
    case 'SITE_ERROR':
      return '링크를 열지 못했어요';
    case 'CONTENT_TOO_SHORT':
      return contentLength
        ? `링크는 열렸지만 글자가 ${contentLength.toLocaleString('ko-KR')}자뿐이에요`
        : '링크는 열렸지만 글자가 거의 없어요';
    case 'SUMMARY_EMPTY':
      return 'AI가 요약할 내용을 찾지 못했어요';
    case 'AI_QUOTA_EXCEEDED':
      return 'AI 사용량 한도에 걸렸어요';
    case 'AI_REFUSED':
      return 'AI가 답하기를 거부했어요';
    case 'AI_TRUNCATED':
      return 'AI의 답이 중간에 끊겼어요';
    case 'AI_ERROR':
      return 'AI 분석 중 오류가 났어요';
    default:
      return undefined;
  }
}
