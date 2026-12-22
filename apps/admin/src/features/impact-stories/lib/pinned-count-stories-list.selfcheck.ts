import assert from 'node:assert/strict'
import {
  countPinnedFromStoriesListResponse,
  PinnedCountStoriesListError,
} from './pinned-count-stories-list.ts'

const pinned8 = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, pinned: true }))
const pinned9 = Array.from({ length: 9 }, (_, index) => ({ id: index + 1, pinned: true }))

assert.equal(
  countPinnedFromStoriesListResponse({
    items: [
      { id: 1, pinned: true },
      { id: 2, pinned: false },
      { id: 3, pinned: true },
    ],
  }),
  2,
)
assert.equal(countPinnedFromStoriesListResponse({ items: [] }), 0)
assert.equal(countPinnedFromStoriesListResponse({ items: pinned8 }), 8)
assert.equal(countPinnedFromStoriesListResponse({ items: pinned9 }), 9)
assert.equal(
  countPinnedFromStoriesListResponse({
    items: [
      { id: 1, pinned: true },
      { id: 2, pinned: true },
    ],
  }, '1'),
  1,
)

assert.throws(() => countPinnedFromStoriesListResponse({ items: null }), PinnedCountStoriesListError)
assert.throws(() => countPinnedFromStoriesListResponse({}), PinnedCountStoriesListError)
assert.throws(() => countPinnedFromStoriesListResponse({ items: 'bad' }), PinnedCountStoriesListError)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [null] }),
  PinnedCountStoriesListError,
)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [{ pinned: true }] }),
  PinnedCountStoriesListError,
)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [{ id: 1 }] }),
  PinnedCountStoriesListError,
)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [{ id: 0, pinned: true }] }),
  PinnedCountStoriesListError,
)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [{ id: 1.5, pinned: true }] }),
  PinnedCountStoriesListError,
)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [{ id: '1', pinned: true }] }),
  PinnedCountStoriesListError,
)
assert.throws(
  () => countPinnedFromStoriesListResponse({ items: [{ id: 1, pinned: 'true' }] }),
  PinnedCountStoriesListError,
)
assert.equal(
  countPinnedFromStoriesListResponse({
    items: [
      { id: 1, pinned: true },
      { id: 1, pinned: true },
    ],
  }),
  1,
)
assert.throws(
  () =>
    countPinnedFromStoriesListResponse({
      items: [
        { id: 1, pinned: true },
        { id: 1, pinned: false },
      ],
    }),
  PinnedCountStoriesListError,
)

console.log('pinned-count-stories-list selfcheck: ok')
