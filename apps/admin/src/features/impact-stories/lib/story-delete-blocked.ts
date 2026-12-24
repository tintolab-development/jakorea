/**
 * 게시글 삭제 불가 안내 (시안 3511:47743) — 상단 고정·직무 인터뷰 연결 게시글
 */

import type { ImpactStory } from '@/entities/impact-stories/model/types'
import { readApiErrorCode, type AdminMutationAlert } from '@/shared/lib/api-error-message'

/** 서버가 상단 고정·직무 인터뷰 연결로 삭제를 거절할 때의 코드 (BE 요청 2026-12-24) */
const STORY_DELETE_BLOCKED_CODE = 'IMPACT_STORY_DELETE_BLOCKED'

export const STORY_DELETE_BLOCKED_ALERT: AdminMutationAlert = {
  title: '게시글 삭제 불가 안내',
  content:
    '상단 고정 또는 직무 인터뷰에 연결된 게시글은 삭제할 수 없습니다.\n게시글을 삭제하려면 상단 고정 또는 인터뷰 연결을 해제한 후 다시 시도해 주세요.',
}

/** 화면이 아는 조건은 상단 고정뿐이다. 인터뷰 연결은 응답에 없어 서버 거절로 판별한다. */
export function isStoryDeleteBlocked(story: Pick<ImpactStory, 'isPinned'> | null | undefined) {
  return story?.isPinned === true
}

export function isStoryDeleteBlockedError(error: unknown): boolean {
  return readApiErrorCode(error) === STORY_DELETE_BLOCKED_CODE
}

export function storyDeleteFailureAlert(error: unknown): AdminMutationAlert {
  if (isStoryDeleteBlockedError(error)) return STORY_DELETE_BLOCKED_ALERT
  return {
    title: '삭제 실패',
    content: '게시글 삭제에 실패했습니다. 다시 시도해 주세요.',
  }
}
