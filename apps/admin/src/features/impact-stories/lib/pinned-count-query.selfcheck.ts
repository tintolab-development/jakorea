import assert from 'node:assert/strict'
import { resolvePinnedCountExcludingSelf } from './pinned-count-query.ts'

assert.equal(
  resolvePinnedCountExcludingSelf({ isSuccess: false, isFetching: true, isError: false, data: undefined }, false),
  null,
)
assert.equal(
  resolvePinnedCountExcludingSelf({ isSuccess: false, isFetching: false, isError: true, data: undefined }, false),
  null,
)
assert.equal(
  resolvePinnedCountExcludingSelf({ isSuccess: true, isFetching: false, isError: false, data: 5 }, true),
  4,
)
assert.equal(
  resolvePinnedCountExcludingSelf({ isSuccess: true, isFetching: false, isError: false, data: 0 }, false),
  0,
)

console.log('pinned-count-query selfcheck: ok')