import assert from 'node:assert/strict'
import {
  countPinnedFromStoriesListResponse,
  PinnedCountStoriesListError,
} from './pinned-count-stories-list.ts'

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
assert.throws(() => countPinnedFromStoriesListResponse({ items: null }), PinnedCountStoriesListError)
assert.throws(() => countPinnedFromStoriesListResponse({}), PinnedCountStoriesListError)

console.log('pinned-count-stories-list selfcheck: ok')
