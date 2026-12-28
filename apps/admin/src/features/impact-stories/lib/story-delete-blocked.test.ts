import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  FEATURED_STORY_DELETE_BLOCKED_ALERT,
  isStoryDeleteBlocked,
  isStoryDeleteBlockedError,
  STORY_DELETE_BLOCKED_ALERT,
  storyDeleteFailureAlert,
} from './story-delete-blocked'

function conflict(code: string) {
  return new AxiosError('conflict', undefined, undefined, undefined, {
    status: 409,
    data: { code },
  } as AxiosResponse)
}

describe('게시글 삭제 불가 안내', () => {
  it('상단 고정 게시글만 화면에서 먼저 막는다', () => {
    expect(isStoryDeleteBlocked({ isPinned: true })).toBe(true)
    expect(isStoryDeleteBlocked({ isPinned: false })).toBe(false)
    expect(isStoryDeleteBlocked(null)).toBe(false)
  })

  it('서버가 삭제 불가로 거절하면 같은 안내를, 그 밖의 오류는 삭제 실패를 보여 준다', () => {
    expect(storyDeleteFailureAlert(conflict('IMPACT_STORY_DELETE_BLOCKED'))).toBe(
      STORY_DELETE_BLOCKED_ALERT
    )
    expect(storyDeleteFailureAlert(conflict('OPTIMISTIC_LOCK_CONFLICT')).title).toBe('삭제 실패')
    expect(storyDeleteFailureAlert(new Error('network')).title).toBe('삭제 실패')
  })

  it('메인 대표 게시글은 대표 게시글 변경을 안내하고, 확인창을 닫을 거절로 본다', () => {
    const error = conflict('IMPACT_FEATURED_STORY_CONFLICT')
    expect(storyDeleteFailureAlert(error)).toBe(FEATURED_STORY_DELETE_BLOCKED_ALERT)
    expect(isStoryDeleteBlockedError(error)).toBe(true)
    expect(isStoryDeleteBlockedError(conflict('OPTIMISTIC_LOCK_CONFLICT'))).toBe(false)
  })
})
