import assert from 'node:assert/strict'
import { mapInquiryDetail, mapInquiryListItem } from './mappers.ts'
import {
  INQUIRY_CATEGORY_NONE_OPTION,
  resolveInquiryCategoryOptions,
  resolveInquiryCategorySelect,
  isInquiryCategorySelectable,
} from '../lib/category-options.ts'

const listed = mapInquiryListItem(
  {
    inquiryId: 7,
    category: '프로그램',
    title: '문의 제목',
    status: 'ANSWERED',
    inquiredAt: '2026-10-25T10:30:00+09:00',
    answeredAt: '2026-10-26T02:45:00+09:00',
    programName: '테스트 프로그램',
  },
  0
)

assert(listed)
assert.equal(listed.createdAt, '2026년 10월 25일(일) 10:30')
assert.equal(listed.answeredAt, '2026년 10월 26일(월) 02:45')
assert.equal(listed.status, 'answered')

const detail = mapInquiryDetail({
  inquiryId: 7,
  inquiredAt: '2026-10-25T10:30:00+09:00',
  answeredAt: '2026-10-26T02:00:00+09:00',
  answers: [
    { content: '첫 답변', answeredAt: '2026-10-26T02:30:00+09:00' },
    { content: '최신 답변', answeredAt: '2026-10-26T02:45:00+09:00' },
  ],
})

assert.equal(detail.question, '')
assert.equal(detail.answer, '첫 답변\n\n최신 답변')
assert.equal(detail.answeredAt, '2026년 10월 26일(월) 02:45')

const missingInquiryDate = mapInquiryListItem(
  { inquiryId: 8, answeredAt: '2026-10-26T02:45:00+09:00' },
  1
)
assert(missingInquiryDate)
assert.equal(missingInquiryDate.createdAt, '')
assert.equal(missingInquiryDate.answeredAt, '2026년 10월 26일(월) 02:45')

// Remote category options may be empty or fail. Never replace them with preview/FAQ labels.
const serverOptions = [{ value: '고객 문의', label: '고객 문의' }]
assert.deepEqual(resolveInquiryCategoryOptions(true, []), [])
assert.deepEqual(resolveInquiryCategoryOptions(true, serverOptions), serverOptions)
assert.equal(resolveInquiryCategoryOptions(false, []), undefined)
assert.equal(isInquiryCategorySelectable('프로그램', serverOptions), false)
assert.equal(isInquiryCategorySelectable('고객 문의', serverOptions), true)
assert.equal(isInquiryCategorySelectable('', serverOptions), false)
assert.equal(resolveInquiryCategorySelect(true, false, false, serverOptions).status, 'loading')
assert.equal(resolveInquiryCategorySelect(false, true, false, []).status, 'loading')
assert.equal(resolveInquiryCategorySelect(false, false, true, serverOptions).status, 'error')
assert.deepEqual(resolveInquiryCategorySelect(false, false, false, serverOptions), {
  status: 'ready',
  options: serverOptions,
})
// CMS에 카테고리가 없으면 [해당 없음]만 두고 선택·등록을 막지 않는다
assert.deepEqual(resolveInquiryCategorySelect(false, false, false, []), {
  status: 'ready',
  options: [INQUIRY_CATEGORY_NONE_OPTION],
})
assert.equal(isInquiryCategorySelectable('none', [INQUIRY_CATEGORY_NONE_OPTION]), true)
// 카테고리가 새로 생기면 이전에 고른 [해당 없음]은 더 이상 고를 수 없는 값
assert.equal(isInquiryCategorySelectable('none', serverOptions), false)

console.log('inquiry mappers selfcheck: ok')
