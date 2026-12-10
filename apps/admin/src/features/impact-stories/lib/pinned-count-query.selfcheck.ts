import assert from 'node:assert/strict'
import {
  canEnableNewStoryPin,
  resolvePinnedCountExcludingSelf,
} from './pinned-count-query.ts'

const trustedBase = {
  isSuccess: true,
  isFetching: false,
  isError: false,
  isPending: false,
  isPaused: false,
  fetchStatus: 'idle' as const,
}

assert.equal(
  resolvePinnedCountExcludingSelf(
    {
      isSuccess: false,
      isFetching: true,
      isError: false,
      isPending: true,
      isPaused: false,
      fetchStatus: 'fetching',
      data: undefined,
    },
    false,
  ),
  null,
)
assert.equal(
  resolvePinnedCountExcludingSelf(
    {
      isSuccess: false,
      isFetching: false,
      isError: true,
      isPending: false,
      isPaused: false,
      fetchStatus: 'idle',
      data: undefined,
    },
    false,
  ),
  null,
)
assert.equal(
  resolvePinnedCountExcludingSelf(
    { ...trustedBase, isSuccess: true, isFetching: true, data: 5 },
    false,
  ),
  null,
)
assert.equal(
  resolvePinnedCountExcludingSelf(
    { ...trustedBase, isSuccess: true, isFetching: false, isPaused: true, data: 5 },
    false,
  ),
  null,
)
assert.equal(resolvePinnedCountExcludingSelf({ ...trustedBase, data: 5 }, true), 4)
assert.equal(resolvePinnedCountExcludingSelf({ ...trustedBase, data: 0 }, false), 0)
assert.equal(resolvePinnedCountExcludingSelf({ ...trustedBase, data: 9 }, false), 9)

assert.equal(resolvePinnedCountExcludingSelf({ ...trustedBase, data: 9 }, true), 8)
assert.equal(resolvePinnedCountExcludingSelf({ ...trustedBase, data: 8 }, false), 8)

assert.equal(canEnableNewStoryPin(null), false)
assert.equal(canEnableNewStoryPin(8), true)
assert.equal(canEnableNewStoryPin(9), false)

assert.equal(resolvePinnedCountExcludingSelf({ ...trustedBase, data: Number.NaN }, false), null)

console.log('pinned-count-query selfcheck: ok')
