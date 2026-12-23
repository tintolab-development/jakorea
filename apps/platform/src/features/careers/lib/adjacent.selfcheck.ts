import assert from 'node:assert/strict'
import type { CareerJobListItem } from '../model/types'
import { getAdjacentCareerPostings, shouldUseFullCareerPostings } from './adjacent.ts'

const job = (id: string) => ({ id, title: id }) as CareerJobListItem
const all = ['5', '4', '3', '2', '1'].map(job)
const searched = ['5', '3', '1'].map(job)

// 보던 검색 결과 안에서만 이동한다
assert.equal(shouldUseFullCareerPostings(searched, '3'), false)
const inSearch = getAdjacentCareerPostings(searched, '3')
assert.equal(inSearch.next?.id, '5')
assert.equal(inSearch.previous?.id, '1')
assert.equal(getAdjacentCareerPostings(searched, '5').next, null)
assert.equal(getAdjacentCareerPostings(searched, '1').previous, null)

// 검색 결과에 없는 글이면 전체 목록 기준
assert.equal(shouldUseFullCareerPostings(searched, '4'), true)
assert.equal(getAdjacentCareerPostings(all, '4').previous?.id, '3')

console.log('careers adjacent selfcheck ok')
