import { showRegisterCompletedAlert } from '@/shared/ui/show-register-completed-alert'
import { showUpdateCompletedAlert } from '@/shared/ui/show-update-completed-alert'

/**
 * 관리자 코멘트 저장 완료 안내 — 신규 작성은 「등록 완료」, 수정(비워 저장 포함)은 「수정 완료」.
 * @param previousComment 저장하기 전에 있던 코멘트
 */
export function showAdminCommentSavedAlert(previousComment: string | null | undefined): void {
  if (previousComment?.trim()) showUpdateCompletedAlert()
  else showRegisterCompletedAlert()
}
