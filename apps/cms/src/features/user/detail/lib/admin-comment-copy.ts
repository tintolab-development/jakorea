/**
 * 관리자 코멘트 — 섹션 설명·작성 팝업 placeholder 공통 안내 (시안)
 * 전체 회원·학교(교사)·교사·관리자 상세 시안(4427:22524 외) 문구.
 */
export const ADMIN_COMMENT_SENSITIVE_INFO_NOTICE =
  '주민등록번호, 건강정보 등 민감한 개인정보는 입력하지 않도록 주의해 주세요.'

/**
 * 강사 회원 상세(4427:53835)·권한 승인 신청 상세(4427:121150, 4427:127007) 섹션 설명 — 시안이 다른 문구를 쓴다.
 * (QA 2026-11-15, 사용자 결정: 화면별 시안대로)
 */
export const ADMIN_COMMENT_SENSITIVE_INFO_NOTICE_INSTRUCTOR_AND_PERMISSION =
  '주민등록번호, 건강정보 등 민감한 개인정보가 포함되지 않도록 주의해 주세요.'

/** 코멘트 버튼명 — 저장된 코멘트가 있으면 「코멘트 수정」, 없으면 「코멘트 작성」 */
export function resolveAdminCommentButtonLabel(savedComment: string | null | undefined): string {
  return savedComment?.trim() ? '코멘트 수정' : '코멘트 작성'
}
