import assert from 'node:assert/strict'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  assertGlobalValueVersionSnapshot,
  createGlobalValueVersionSnapshot,
  GlobalValueVersionConflictError,
} from './global-value-version-snapshot.ts'

function row(id: number, version: number): GlobalValue {
  const key = `value_${id}` as GlobalValue['key']
  return {
    id: String(id),
    key,
    sortOrder: id,
    isActive: true,
    mainText: 'M',
    subText: 'S',
    iconKey: key,
    updatedAt: '',
    version,
  }
}

const six = Array.from({ length: 6 }, (_, i) => row(i + 1, 2))
const snapshot = createGlobalValueVersionSnapshot(six)

assert.doesNotThrow(() => assertGlobalValueVersionSnapshot(snapshot, six))
assert.throws(
  () => assertGlobalValueVersionSnapshot(snapshot, six.map(r => (r.id === '1' ? { ...r, version: 9 } : r))),
  GlobalValueVersionConflictError,
)

console.log('global-value-version-snapshot selfcheck: ok')