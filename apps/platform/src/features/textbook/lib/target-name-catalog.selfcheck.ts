import assert from 'node:assert/strict'
import { buildTargetNameCatalogFromSources } from './target-name-catalog.ts'

const catalog = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ADULT', targetName: '오래된 개요명' }], updatedAt: 1 },
  {
    targets: [{ targetCode: 'ADULT', targetName: '최신 목록명' }],
    updatedAt: 10,
  },
])
assert.equal(catalog.get('ADULT'), '최신 목록명')

const detailWins = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'HIGH_SCHOOL', targetName: '개요 고등' }], updatedAt: 100 },
  { targets: [{ targetCode: 'HIGH_SCHOOL', targetName: '상세 고등' }], updatedAt: 50 },
])
assert.equal(detailWins.get('HIGH_SCHOOL'), '개요 고등')

const overviewMissing = buildTargetNameCatalogFromSources([
  { targets: [{ targetCode: 'ELEMENTARY', targetName: '초등 표시' }], updatedAt: 3 },
])
assert.equal(overviewMissing.get('ELEMENTARY'), '초등 표시')

console.log('target-name-catalog selfcheck: ok')
