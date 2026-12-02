import assert from 'node:assert/strict'
import {
  groupScheduleLabelsByDate,
  groupScheduleLinesByDate,
} from './volunteer-application-extras-from-answers.ts'

// 같은 날짜는 한 줄로 묶고, 문구 버전은 기존과 같다.
const lines = [
  '2026년 3월 9일(월) 15:00 ~ 15:30',
  '2026년 3월 23일(월) 09:00 ~ 09:30',
  '2026년 3월 9일(월) 09:00 ~ 09:30',
]
assert.deepEqual(groupScheduleLinesByDate(lines), [
  '2026년 3월 9일(월), 15:00 ~ 15:30, 09:00 ~ 09:30',
  '2026년 3월 23일(월), 09:00 ~ 09:30',
])

// 배정된 면접 줄: 그 날짜와 그 시간만 강조
const groups = groupScheduleLabelsByDate(lines, '2026년 3월 9일(월) 09:00 ~ 09:30')
assert.equal(groups.length, 2)
assert.equal(groups[0]?.highlighted, true)
assert.deepEqual(
  groups[0]?.times.map(time => [time.text, time.highlighted]),
  [
    ['15:00 ~ 15:30', false],
    ['09:00 ~ 09:30', true],
  ],
)
assert.equal(groups[1]?.highlighted, false)
assert.equal(groups[1]?.times[0]?.highlighted, false)

// 강조 대상 없음 / 해석 못 하는 줄은 그대로
const plain = groupScheduleLabelsByDate(['일정 미정'])
assert.deepEqual(plain, [{ key: 'line-0', dateText: '일정 미정', highlighted: false, times: [] }])

console.log('volunteer-application-extras-from-answers.selfcheck: ok')
