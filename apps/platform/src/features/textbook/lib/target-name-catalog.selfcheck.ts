import assert from 'node:assert/strict'
import type { Query } from '@tanstack/react-query'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { textbookDetailTargetCatalogSourcesFromQueries } from './textbook-detail-catalog-cache.ts'

type DetailQuerySlice = Pick<Query, 'queryKey' | 'state'>
import { buildTargetNameCatalogFromSources } from './target-name-catalog.ts'

const catalog = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '오래된 개요명' }], updatedAt: 1 },
  {
    targets: [{ targetCode: 'ADULT', targetName: '최신 목록명' }],
    updatedAt: 10,
  },
])
assert.equal(catalog.get('ADULT')?.name, '최신 목록명')
assert.equal(catalog.get('ADULT')?.updatedAt, 10)

const overviewNewer = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'HIGH_SCHOOL', targetName: '개요 고등' }], updatedAt: 100 },
  { targets: [{ targetCode: 'HIGH_SCHOOL', targetName: '상세 고등' }], updatedAt: 50 },
])
assert.equal(overviewNewer.get('HIGH_SCHOOL')?.name, '개요 고등')

const directoryLaterQuery = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ELEMENTARY', targetName: 'A분야명' }], updatedAt: 5 },
  { targets: [{ targetCode: 'ELEMENTARY', targetName: 'B분야명' }], updatedAt: 20 },
])
assert.equal(directoryLaterQuery.get('ELEMENTARY')?.name, 'B분야명')

const modalClose = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 10 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 20 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 30 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인1' }], updatedAt: 80 },
])
assert.equal(modalClose.get('ADULT')?.name, '성인1')

const withoutDetailAfterClose = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 10 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 20 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 30 },
])
assert.equal(withoutDetailAfterClose.get('ADULT')?.name, '성인')

const withCachedDetailAfterClose = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 10 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 20 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 30 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인1' }], updatedAt: 80 },
])
assert.equal(withCachedDetailAfterClose.get('ADULT')?.name, '성인1')

const detailKey = platformQueryKeys.education.textbookDetail('42')
const cachedDetailQuery = {
  queryKey: detailKey,
  state: {
    status: 'success',
    data: { targets: [{ id: 1, targetCode: 'ADULT', targetName: '성인1', displayOrder: 1 }] },
    dataUpdatedAt: 80,
  },
} as unknown as DetailQuerySlice
const cachedOnly = textbookDetailTargetCatalogSourcesFromQueries([cachedDetailQuery])
const pageAfterModalClose = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 10 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 20 },
  { targets: [{ targetCode: 'ADULT', targetName: '성인' }], updatedAt: 30 },
  ...cachedOnly,
])
assert.equal(pageAfterModalClose.get('ADULT')?.name, '성인1')

console.log('target-name-catalog selfcheck: ok')
