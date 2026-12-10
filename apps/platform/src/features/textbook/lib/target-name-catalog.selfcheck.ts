import assert from 'node:assert/strict'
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

console.log('target-name-catalog selfcheck: ok')
