import assert from 'node:assert/strict'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  buildChangedGlobalValueTextPatches,
  createGlobalValueEditSession,
  detectEditSessionVersionConflict,
} from './global-value-edit-session.ts'

function row(id: number, version: number, mainText: string, subText = 'SUB'): GlobalValue {
  const key = `value_${id}` as GlobalValue['key']
  return {
    id: String(id),
    key,
    sortOrder: id,
    isActive: true,
    mainText,
    subText,
    iconKey: key,
    updatedAt: '',
    version,
  }
}

const baseline = [row(1, 2, 'A'), row(2, 5, 'B', 'sub-b'), row(3, 1, 'C')]
const session = createGlobalValueEditSession(baseline)

assert.equal(detectEditSessionVersionConflict(session, baseline), false)
assert.equal(
  detectEditSessionVersionConflict(session, baseline.map(r => (r.id === '2' ? { ...r, version: 6 } : r))),
  true,
)

const patches = buildChangedGlobalValueTextPatches(
  session,
  {
    '1': { mainText: 'A2', subText: 'SUB' },
    '2': { mainText: 'B', subText: 'sub-b' },
  },
  baseline,
)
assert.deepEqual(patches, [{ id: '1', mainText: 'A2', subText: 'SUB' }])

const serverMerged = baseline.map(row =>
  row.id === '1' ? { ...row, version: 4, subText: 'SERVER_SUB' } : row,
)
const mergedPatches = buildChangedGlobalValueTextPatches(
  session,
  { '1': { mainText: 'A2', subText: 'SUB' } },
  serverMerged,
)
assert.deepEqual(mergedPatches, [{ id: '1', mainText: 'A2', subText: 'SERVER_SUB' }])

assert.deepEqual(buildChangedGlobalValueTextPatches(session, {}, baseline), [])

console.log('global-value-edit-session selfcheck: ok')