/**
 * 공개 게시글 이전글·다음글 — 상세 응답 previous·next 변환
 */
import assert from 'node:assert/strict'
import { mapPublicPostAdjacent, mapPublicPostNeighbor } from './public-post-adjacent.ts'

assert.deepEqual(
  mapPublicPostAdjacent({
    previous: { id: 101, title: ' 이전 글 ' },
    next: { id: 103, title: '[JA 소셜크리에이터] 5기 발표' },
  }),
  {
    previous: { id: '101', title: '이전 글' },
    next: { id: '103', title: '[JA 소셜크리에이터] 5기 발표' },
  },
)

// 맨 마지막 글·맨 위 글: 서버가 null 을 준다
assert.deepEqual(mapPublicPostAdjacent({ previous: null, next: { id: 5, title: '위 글' } }), {
  previous: null,
  next: { id: '5', title: '위 글' },
})

// 필드가 아예 없는 옛 응답
assert.deepEqual(mapPublicPostAdjacent({}), { previous: null, next: null })

// 이동할 수 없는 값은 없는 글로 본다
assert.equal(mapPublicPostNeighbor({ id: 0, title: '제목' }), null)
assert.equal(mapPublicPostNeighbor({ id: 1.5, title: '제목' }), null)
assert.equal(mapPublicPostNeighbor({ id: 7, title: '   ' }), null)
assert.equal(mapPublicPostNeighbor({ title: '제목' }), null)
assert.equal(mapPublicPostNeighbor('7'), null)
assert.deepEqual(mapPublicPostNeighbor({ id: '7', title: '문자 id' }), { id: '7', title: '문자 id' })

console.log('public-post-adjacent selfcheck ok')
