import { expect, it } from 'vitest';

import {
  type AnalysisLog,
  describeLog,
  describeReason,
  isRetryable,
  type Post,
  type PostStatus,
} from './status';

const describe = (post: Partial<Post> & Pick<Post, 'status'>) =>
  describeReason({
    id: '1',
    isPrivate: false,
    hasSummary: false,
    createdAt: '2026-12-01T00:00:00Z',
    analysisLogs: [],
    ...post,
  });

it('다시 돌릴 수 있는 상태는 다섯 가지다', () => {
  const statuses: PostStatus[] = [
    'FAILED',
    'SUMMARY_MISSING',
    'NOT_ANALYZED',
    'UNREACHABLE',
    'STALLED',
    'PROCESSING',
    'INSUFFICIENT_CONTENT',
    'COMPLETED',
    'SUMMARIZED_ON_UPLOAD',
  ];

  expect(statuses.filter((status) => isRetryable({ status }))).toEqual(statuses.slice(0, 5));
});

it.each<[string, Partial<Post> & Pick<Post, 'status'>]>([
  ['AI 사용량 한도에 걸렸어요', { status: 'FAILED', reason: 'AI_QUOTA_EXCEEDED' }],
  ['AI가 답하기를 거부했어요', { status: 'FAILED', reason: 'AI_REFUSED' }],
  ['AI의 답이 중간에 끊겼어요', { status: 'FAILED', reason: 'AI_TRUNCATED' }],
  ['AI 분석 중 오류가 났어요', { status: 'FAILED', reason: 'AI_ERROR' }],
  ['AI가 요약을 비워 두고 끝냈어요', { status: 'SUMMARY_MISSING' }],
  ['글을 올릴 때 본문을 못 읽었어요', { status: 'NOT_ANALYZED' }],
  ['사이트가 접속을 막았어요', { status: 'NOT_ANALYZED', reason: 'SITE_BLOCKED' }],
  ['사이트가 접속을 막았어요', { status: 'UNREACHABLE', reason: 'SITE_BLOCKED' }],
  ['사이트가 제때 응답하지 않았어요', { status: 'UNREACHABLE', reason: 'SITE_TIMEOUT' }],
  ['없는 주소예요', { status: 'UNREACHABLE', reason: 'PAGE_NOT_FOUND' }],
  ['링크를 열지 못했어요', { status: 'UNREACHABLE', reason: 'SITE_ERROR' }],
  ['1시간 넘게 끝나지 않았어요', { status: 'STALLED' }],
  ['지금 분석하고 있어요', { status: 'PROCESSING' }],
  [
    '링크는 열렸지만 글자가 26자뿐이에요',
    { status: 'INSUFFICIENT_CONTENT', reason: 'CONTENT_TOO_SHORT', contentLength: 26 },
  ],
  [
    '링크는 열렸지만 글자가 거의 없어요',
    { status: 'INSUFFICIENT_CONTENT', reason: 'CONTENT_TOO_SHORT' },
  ],
  ['AI가 요약할 내용을 찾지 못했어요', { status: 'INSUFFICIENT_CONTENT', reason: 'SUMMARY_EMPTY' }],
  ['이 화면에서 분석했어요', { status: 'COMPLETED', hasSummary: true }],
  [
    '새 요약이 비어 예전 요약을 남겼어요',
    { status: 'COMPLETED', reason: 'SUMMARY_EMPTY', hasSummary: true },
  ],
  ['글을 올릴 때 요약됐어요', { status: 'SUMMARIZED_ON_UPLOAD', hasSummary: true }],
  ['기록 없음', { status: 'FAILED' }],
  ['기록 없음 · 요약은 있음', { status: 'FAILED', hasSummary: true }],
  [
    '사이트가 접속을 막았어요 · 요약은 있음',
    { status: 'UNREACHABLE', reason: 'SITE_BLOCKED', hasSummary: true },
  ],
])('이유를 "%s"로 알린다: %j', (expected, post) => {
  expect(describe(post)).toBe(expected);
});

it.each<[string, Partial<AnalysisLog> & Pick<AnalysisLog, 'status'>, { isLatest: boolean }]>([
  ['요약을 만들었어요', { status: 'COMPLETED' }, { isLatest: true }],
  ['지금 분석하고 있어요', { status: 'PROCESSING' }, { isLatest: true }],
  ['1시간 넘게 끝나지 않았어요', { status: 'STALLED' }, { isLatest: true }],
  ['끝나기 전에 다시 맡겼어요', { status: 'STALLED' }, { isLatest: false }],
  ['본문을 못 읽었어요', { status: 'NOT_ANALYZED' }, { isLatest: true }],
  [
    '사이트가 접속을 막았어요',
    { status: 'NOT_ANALYZED', reason: 'SITE_BLOCKED' },
    { isLatest: true },
  ],
  ['AI가 요약을 비워 두고 끝냈어요', { status: 'SUMMARY_MISSING' }, { isLatest: false }],
  [
    'AI가 요약할 내용을 찾지 못했어요',
    { status: 'INSUFFICIENT_CONTENT', reason: 'SUMMARY_EMPTY' },
    { isLatest: true },
  ],
  [
    '링크는 열렸지만 글자가 26자뿐이에요',
    { status: 'INSUFFICIENT_CONTENT', reason: 'CONTENT_TOO_SHORT', contentLength: 26 },
    { isLatest: false },
  ],
  [
    'AI 사용량 한도에 걸렸어요',
    { status: 'FAILED', reason: 'AI_QUOTA_EXCEEDED' },
    { isLatest: false },
  ],
])('분석 한 번의 결과를 "%s"로 알린다: %j %j', (expected, log, { isLatest }) => {
  expect(
    describeLog({ trigger: 'ADMIN', requestedAt: '2026-12-24T00:00:00Z', ...log }, isLatest)
  ).toBe(expected);
});
