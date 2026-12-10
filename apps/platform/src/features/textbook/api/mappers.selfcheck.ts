import assert from 'node:assert/strict'
import { buildThemeSections, mapPublicTextbookListItem } from './mappers.ts'
import type { PublicTextbookBusinessField, PublicTextbookListItem } from './types.ts'
import { buildTargetNameCatalog } from '../lib/target-name-catalog.ts'

const catalog = buildTargetNameCatalog([
  { targetCode: 'ADULT', targetName: '성인1', displayOrder: 5 },
])

const row: PublicTextbookListItem = {
  id: 10,
  textbookName: '테스트 교재',
  businessField: { fieldCode: 'CAREER_EMPLOYMENT', displayName: '진로·취업' },
  targets: [{ targetCode: 'ADULT', targetName: '성인1', displayOrder: 5 }],
}

const mapped = mapPublicTextbookListItem(row, catalog)
assert.ok(mapped)
assert.equal(mapped?.levelEntries[0]?.displayName, '성인1')

const items = [
  mapped!,
  {
    ...mapped!,
    id: '11',
    theme: 'economy' as const,
    title: '경제 교재',
  },
  {
    ...mapped!,
    id: '12',
    theme: 'entrepreneurship' as const,
    title: '기업가 교재',
  },
]

const fields: PublicTextbookBusinessField[] = [
  {
    fieldCode: 'ENTREPRENEURSHIP',
    displayName: '기업가 정신',
    description: '기업가 설명',
    notice: '기업가 안내',
    displayOrder: 1,
  },
  {
    fieldCode: 'CAREER_EMPLOYMENT',
    displayName: '진로·취업(관리자)',
    description: '진로 설명',
    displayOrder: 2,
  },
]

const sections = buildThemeSections(items, fields)
assert.deepEqual(
  sections.map(section => section.key),
  ['entrepreneurship', 'career'],
)
assert.equal(sections[0]?.title, '기업가 정신')
assert.equal(sections[0]?.notice, '기업가 안내')
assert.equal(sections[1]?.description, '진로 설명')

const emptyBookSections = buildThemeSections([], [
  {
    fieldCode: 'DIGITAL_LITERACY',
    displayName: '디지털',
    description: '분야 소개만',
    notice: '안내 문구',
    displayOrder: 1,
  },
])
assert.equal(emptyBookSections.length, 1)
assert.deepEqual(emptyBookSections[0]?.rows, [])
assert.equal(emptyBookSections[0]?.notice, '안내 문구')



import { mergePublicTextbookDetail } from './mappers.ts'

const base = mapped!
const withEmptyTargets = mergePublicTextbookDetail(base, { ...row, targets: [] }, catalog)
assert.equal(withEmptyTargets.levelEntries[0]?.key, 'notice')

const keptWhenMissing = mergePublicTextbookDetail(base, { ...row, targets: undefined }, catalog)
assert.equal(keptWhenMissing.levelEntries[0]?.displayName, '성인1')

const detailName = mergePublicTextbookDetail(
  base,
  { ...row, targets: [{ targetCode: 'ADULT', targetName: '상세 직접명', displayOrder: 1 }] },
  catalog,
)
assert.equal(detailName.levelEntries[0]?.displayName, '상세 직접명')

console.log('textbook mappers.selfcheck: ok')