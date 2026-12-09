import assert from 'node:assert/strict'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  assertGlobalValuesBulkContract,
  GLOBAL_VALUE_FIXED_ROW_COUNT,
} from './global-value-bulk-contract.ts'

function sampleRow(id: number, sortOrder: number, version = 1): GlobalValue {
  const key = `value_${id}` as GlobalValue['key']
  return {
    id: String(id),
    key,
    sortOrder,
    isActive: true,
    mainText: 'MAIN',
    subText: 'SUB',
    iconKey: key,
    updatedAt: '',
    version,
  }
}

const sixRows = Array.from({ length: GLOBAL_VALUE_FIXED_ROW_COUNT }, (_, i) =>
  sampleRow(i + 1, i + 1),
)

assert.doesNotThrow(() => assertGlobalValuesBulkContract(sixRows))
assert.doesNotThrow(() =>
  assertGlobalValuesBulkContract(sixRows.map(row => ({ ...row, version: 0 }))),
)

assert.throws(() => assertGlobalValuesBulkContract(sixRows.slice(0, 5)), /6개 항목/)
assert.throws(
  () => assertGlobalValuesBulkContract([...sixRows.slice(0, 5), { ...sixRows[5]!, sortOrder: 3 }]),
  /중복/,
)
assert.throws(
  () => assertGlobalValuesBulkContract(sixRows.map((row, i) => (i === 0 ? { ...row, version: NaN } : row))),
  /version/,
)
assert.throws(
  () => assertGlobalValuesBulkContract(sixRows.map(row => ({ ...row, id: 'bad' }))),
  /ID/,
)

console.log('global-value-bulk-contract selfcheck: ok')