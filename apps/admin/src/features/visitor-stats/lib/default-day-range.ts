import dayjs from 'dayjs'

/** 기획 기준: 서울 달력 기준 한 달 전 같은 날부터 오늘까지. */
export function defaultVisitorDayRange(now: Date = new Date()): { from: string; to: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(value => value.type === type)?.value ?? ''
  const to = [part('year'), part('month'), part('day')].join('-')
  return { from: dayjs(to).subtract(1, 'month').format('YYYY-MM-DD'), to }
}
