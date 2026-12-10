import assert from 'node:assert/strict'
import { buildDirectoryRows } from './build-directory-rows.ts'

assert.deepEqual(buildDirectoryRows([]), [])
const source = [
  {
    id: '42',
    title: 'Economic Life',
    levelEntries: [
      { key: 'elementary' as const, displayName: '초등학교' },
      { key: 'middle' as const, displayName: '중학교' },
      { key: 'high' as const, displayName: '고등학교' },
    ],
  },
  {
    id: '43',
    title: 'Career',
    levelEntries: [{ key: 'adult' as const, displayName: '성인1' }],
  },
]
const rows = buildDirectoryRows(source)
assert.equal(rows.length, 4)
assert.deepEqual(rows.map(x => x.id), ['42-elementary', '42-middle', '42-high', '43-adult'])
assert.deepEqual(rows.slice(0, 3).map(x => x.contentId), ['42', '42', '42'])
assert.deepEqual(rows.slice(0, 3).map(x => x.levelDisplayNames), [['초등학교'], ['중학교'], ['고등학교']])
assert.deepEqual(rows[3]?.levelDisplayNames, ['성인1'])

// 교급 순 정렬: 유아 → 초등 → 중 → 고 → 성인 → 안내사항, 같은 교급은 서버 순서 유지
const mixed = buildDirectoryRows([
  {
    id: '1',
    title: '2323',
    levelEntries: [
      { key: 'elementary', displayName: '초등' },
      { key: 'middle', displayName: '중' },
      { key: 'high', displayName: '고' },
    ],
  },
  { id: '2', title: '우리들의 경제생활', levelEntries: [{ key: 'preschool', displayName: '유아' }] },
  { id: '3', title: '경제 탐험대', levelEntries: [{ key: 'elementary', displayName: '초등' }] },
  { id: '4', title: '교육 콘텐츠 이용 안내', levelEntries: [{ key: 'notice', displayName: '안내사항' }] },
  { id: '5', title: '성인을 위한 금융 리터러시', levelEntries: [{ key: 'adult', displayName: '성인' }] },
  { id: '6', title: '우주여행', levelEntries: [{ key: 'middle', displayName: '중' }] },
])
assert.deepEqual(
  mixed.map(x => x.id),
  ['2-preschool', '1-elementary', '3-elementary', '1-middle', '6-middle', '1-high', '5-adult', '4-notice'],
)
console.log('build-directory-rows.selfcheck: ok')