import assert from 'node:assert/strict'
import {
  readPortalUjatEducationRegions,
  resolveUjatEducationRegionName,
} from './ujat-education-region-name.ts'

const regions = readPortalUjatEducationRegions({
  content: [
    { code: 'SEOUL', nameKo: '서울', displayName: null },
    { code: 'CUSTOM_1795588846939', nameKo: '세종', displayName: '세종(조치원)' },
    { code: 'CUSTOM_1795588846940', nameKo: '울산', displayName: '' },
  ],
})

assert.equal(regions.length, 3)
assert.deepEqual(readPortalUjatEducationRegions(null), [])
assert.equal(readPortalUjatEducationRegions([{ code: 'SEOUL' }]).length, 1)

// CMS에서 추가한 지역 code → 표시명(displayName 우선)
assert.equal(resolveUjatEducationRegionName('CUSTOM_1795588846939', regions), '세종(조치원)')
// displayName이 비면 nameKo
assert.equal(resolveUjatEducationRegionName('CUSTOM_1795588846940', regions), '울산')
// 대소문자·하이픈 차이
assert.equal(resolveUjatEducationRegionName('custom-1795588846939', regions), '세종(조치원)')
// 이미 지역명인 값·목록에 없는 값은 그대로
assert.equal(resolveUjatEducationRegionName('부산', regions), '부산')
assert.equal(resolveUjatEducationRegionName('CUSTOM_0', regions), 'CUSTOM_0')
// 목록 조회 전(빈 목록)
assert.equal(resolveUjatEducationRegionName('CUSTOM_1795588846939', []), 'CUSTOM_1795588846939')

console.log('ujat-education-region-name selfcheck ok')
