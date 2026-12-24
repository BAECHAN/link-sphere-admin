const TIME_ZONE = 'Asia/Seoul';
const monthDay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  month: 'long',
  day: 'numeric',
});
// 표의 날짜 칸을 넘지 않게 짧게 적는다
const yearMonthDay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
const year = new Intl.DateTimeFormat('en', { timeZone: TIME_ZONE, year: 'numeric' });
const time = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 올해면 "12월 2일", 다른 해면 "2025. 12. 2." */
export function formatDate(iso: string, now = new Date()) {
  const date = new Date(iso);

  return (year.format(date) === year.format(now) ? monthDay : yearMonthDay).format(date);
}

/** "12월 2일 09:05" */
export const formatDateTime = (iso: string, now = new Date()) =>
  `${formatDate(iso, now)} ${time.format(new Date(iso))}`;
