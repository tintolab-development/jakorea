/**
 * 게시글 삭제 불가 안내 (시안 3511:47743) — 상단 고정·직무 인터뷰 연결·메인 대표 게시글
 */

import type { ImpactStory } from '@/entities/impact-stories/model/types'
import { readApiErrorCode, type AdminMutationAlert } from '@/shared/lib/api-error-message'

/** 서버가 상단 고정·직무 인터뷰 연결로 삭제를 거절할 때의 코드 (BE 요청 2026-12-24) */
const STORY_DELETE_BLOCKED_CODE = 'IMPACT_STORY_DELETE_BLOCKED'
/** 메인 화면 대표 게시글이라 삭제를 거절할 때의 코드 */
const FEATURED_STORY_CONFLICT_CODE = 'IMPACT_FEATURED_STORY_CONFLICT'

export const STORY_DELETE_BLOCKED_ALERT: AdminMutationAlert = {
  title: '게시글 삭제 불가 안내',
  content:
    '상단 고정 또는 직무 인터뷰에 연결된 게시글은 삭제할 수 없습니다.\n게시글을 삭제하려면 상단 고정 또는 인터뷰 연결을 해제한 후 다시 시도해 주세요.',
}

/** 시안에 없는 문구 (2026-12-28 확인) — 고정·인터뷰 해제로는 풀리지 않아 해결 방법을 따로 안내한다 */
export const FEATURED_STORY_DELETE_BLOCKED_ALERT: AdminMutationAlert = {
  title: '게시글 삭제 불가 안내',
  content:
    '메인 화면에 노출 중인 대표 게시글은 삭제할 수 없습니다.\n게시글을 삭제하려면 메인 콘텐츠 관리에서 다른 게시글로 변경한 후 다시 시도해 주세요.',
}

/** 화면이 아는 조건은 상단 고정뿐이다. 인터뷰 연결은 응답에 없어 서버 거절로 판별한다. */
export function isStoryDeleteBlocked(story: Pick<ImpactStory, 'isPinned'> | null | undefined) {
  return story?.isPinned === true
}

function storyDeleteBlockedAlert(error: unknown): AdminMutationAlert | null {
  const code = readApiErrorCode(error)
  if (code === STORY_DELETE_BLOCKED_CODE) return STORY_DELETE_BLOCKED_ALERT
  if (code === FEATURED_STORY_CONFLICT_CODE) return FEATURED_STORY_DELETE_BLOCKED_ALERT
  return null
}

export function isStoryDeleteBlockedError(error: unknown): boolean {
  return storyDeleteBlockedAlert(error) != null
}

export function storyDeleteFailureAlert(error: unknown): AdminMutationAlert {
  const blocked = storyDeleteBlockedAlert(error)
  if (blocked) return blocked
  return {
    title: '삭제 실패',
    content: '게시글 삭제에 실패했습니다. 다시 시도해 주세요.',
  }
}
