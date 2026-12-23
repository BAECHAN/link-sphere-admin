const TIME_ZONE = 'Asia/Seoul';
const monthDay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  month: 'long',
  day: 'numeric',
});
const yearMonthDay = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const year = new Intl.DateTimeFormat('en', { timeZone: TIME_ZONE, year: 'numeric' });

/** 올해면 "12월 2일", 다른 해면 "2025년 12월 2일" */
export function formatDate(iso: string, now = new Date()) {
  const date = new Date(iso);

  return (year.format(date) === year.format(now) ? monthDay : yearMonthDay).format(date);
}
