import assert from 'node:assert/strict'
import {
  buildThemeSections,
  mapPublicTextbookListItem,
  mergePublicTextbookDetail,
  withBusinessFieldTabLabels,
} from './mappers.ts'
import type { PublicTextbookBusinessField, PublicTextbookListItem } from './types.ts'
import { buildTargetNameCatalogFromSources } from '../lib/target-name-catalog.ts'
import { buildDirectoryRows } from '../lib/build-directory-rows.ts'

const row: PublicTextbookListItem = {
  id: 10,
  textbookName: '테스트 교재',
  businessField: { fieldCode: 'CAREER_EMPLOYMENT', displayName: '진로·취업' },
  targets: [{ targetCode: 'ADULT', targetName: '행 응답명', displayOrder: 5 }],
}

const catalogNewerOverview = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '최신 개요명' }], updatedAt: 100 },
])
const fromOlderList = mapPublicTextbookListItem(row, catalogNewerOverview, 10)
assert.equal(fromOlderList?.levelEntries[0]?.displayName, '최신 개요명')
assert.equal(fromOlderList?.tags[0], '최신 개요명')

const catalogNewerList = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '오래된 개요명' }], updatedAt: 1 },
  { targets: [{ targetCode: 'ADULT', targetName: '최신 목록명' }], updatedAt: 10 },
])
const fromNewerList = mapPublicTextbookListItem(
  { ...row, targets: [{ targetCode: 'ADULT', targetName: '행 응답명', displayOrder: 5 }] },
  catalogNewerList,
  10,
)
assert.equal(fromNewerList?.levelEntries[0]?.displayName, '행 응답명')

const sameMomentCatalog = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '카탈로그명' }], updatedAt: 5 },
])
const sameMomentRow = mapPublicTextbookListItem(
  { ...row, targets: [{ targetCode: 'ADULT', targetName: '동시점 행명', displayOrder: 5 }] },
  sameMomentCatalog,
  5,
)
assert.equal(sameMomentRow?.levelEntries[0]?.displayName, '동시점 행명')

const overviewFailedCatalog = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '교재 응답명' }], updatedAt: 8 },
])
const withoutOverview = mapPublicTextbookListItem(
  { ...row, targets: [{ targetCode: 'ADULT', targetName: '교재 응답명', displayOrder: 5 }] },
  overviewFailedCatalog,
  8,
)
assert.equal(withoutOverview?.levelEntries[0]?.displayName, '교재 응답명')
assert.equal(mapPublicTextbookListItem(row, undefined, 8)?.levelEntries[0]?.displayName, '행 응답명')

const mapped = fromNewerList!
const directoryRows = buildDirectoryRows([mapped])
assert.equal(directoryRows[0]?.levelDisplayNames[0], '행 응답명')
assert.equal(directoryRows[0]?.contentId, '10')

const items = [
  mapped,
  {
    ...mapped,
    id: '11',
    theme: 'economy' as const,
    title: '경제 교재',
  },
  {
    ...mapped,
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
assert.equal(emptyBookSections[0]?.description, '분야 소개만')
assert.equal(emptyBookSections[0]?.notice, '안내 문구')
assert.deepEqual(buildThemeSections([mapped], []).map(section => section.key), [])

const base = mapped
const withEmptyTargets = mergePublicTextbookDetail(
  base,
  { ...row, targets: [] },
  catalogNewerList,
  10,
)
assert.equal(withEmptyTargets.levelEntries[0]?.key, 'notice')

const keptWhenMissing = mergePublicTextbookDetail(
  base,
  { ...row, targets: undefined },
  catalogNewerList,
  10,
)
assert.equal(keptWhenMissing.levelEntries[0]?.displayName, '행 응답명')

const detailAtSameMoment = mergePublicTextbookDetail(
  base,
  { ...row, targets: [{ targetCode: 'ADULT', targetName: '상세 동시점명', displayOrder: 1 }] },
  sameMomentCatalog,
  5,
)
assert.equal(detailAtSameMoment.levelEntries[0]?.displayName, '상세 동시점명')
assert.equal(detailAtSameMoment.modalTags[0]?.label, '상세 동시점명')

const detailWithNewerOverview = mergePublicTextbookDetail(base, row, catalogNewerOverview, 10)
assert.equal(detailWithNewerOverview.levelEntries[0]?.displayName, '최신 개요명')
assert.equal(detailWithNewerOverview.modalTags[0]?.label, '최신 개요명')



const pageCatalogMixed = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '성인', displayOrder: 1 }], updatedAt: 10 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인', displayOrder: 1 }], updatedAt: 20 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인1', displayOrder: 1 }], updatedAt: 80 },
])
const detailOlderThanList = mergePublicTextbookDetail(
  fromNewerList!,
  { ...row, targets: [{ targetCode: 'ADULT', targetName: '성인', displayOrder: 1 }] },
  pageCatalogMixed,
  20,
)
assert.equal(detailOlderThanList.levelEntries[0]?.displayName, '성인1')

const sharedListDir = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '성인', displayOrder: 1 }], updatedAt: 20 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인1', displayOrder: 1 }], updatedAt: 80 },
])
assert.equal(
  mapPublicTextbookListItem(
    { ...row, targets: [{ targetCode: 'ADULT', targetName: '성인', displayOrder: 1 }] },
    sharedListDir,
    20,
  )?.levelEntries[0]?.displayName,
  '성인1',
)
assert.equal(
  mapPublicTextbookListItem(
    { ...row, targets: [{ targetCode: 'ADULT', targetName: '성인1', displayOrder: 1 }] },
    sharedListDir,
    80,
  )?.levelEntries[0]?.displayName,
  '성인1',
)

const renamedTabs = withBusinessFieldTabLabels(
  [
    { key: 'all', label: '전체' },
    { key: 'career', label: '진로·취업' },
    { key: 'economy', label: '경제·금융' },
  ],
  [
    { fieldCode: 'CAREER_EMPLOYMENT', displayName: ' 진로·직업 ' },
    { fieldCode: 'ECONOMICS_FINANCE', displayName: '  ' },
  ],
)
assert.deepEqual(
  renamedTabs.map(tab => tab.label),
  ['전체', '진로·직업', '경제·금융'],
)
assert.deepEqual(
  withBusinessFieldTabLabels([{ key: 'career', label: '진로·취업' }], undefined).map(tab => tab.label),
  ['진로·취업'],
)

console.log('textbook mappers.selfcheck: ok')
