import { cmsAlertModal } from '@/shared/ui/cms-alert-modal-api'

// TODO(기획): 아래 문구는 시안이 없어 임시로 쓴다. 확정되면 이 파일만 바꾼다.

/** 본인인증 토큰 만료(발급 후 최대 15분)·이미 사용됨 */
export const IDENTITY_REVERIFY_REQUIRED_ALERT = {
  title: '본인인증 만료 안내',
  content:
    '본인인증 유효 시간이 지났거나 이미 사용된 인증입니다.\n본인인증을 다시 진행해 주세요.',
} as const

/** 이메일 단계 사전확인 — 같은 사람이 다른 이메일로 이미 승인 대기 중 */
export const SIGNUP_PENDING_ALERT = {
  title: '가입 신청 안내',
  content: '이미 승인 대기 중인 가입 신청이 있습니다.\n관리자 승인이 완료된 후 이용할 수 있습니다.',
} as const

/** 가입 제출 — 서버가 기존 계정과 승인 대기 신청을 구분해 주지 않는다 */
export const SIGNUP_IDENTITY_REGISTERED_ALERT = {
  title: '가입 신청 안내',
  content: '같은 본인인증 정보로 등록된 관리자 계정 또는\n승인 대기 중인 가입 신청이 있습니다.',
} as const

export function showIdentityReverifyRequiredAlert(): void {
  cmsAlertModal.show({ ...IDENTITY_REVERIFY_REQUIRED_ALERT })
}

export function showSignupPendingAlert(): void {
  cmsAlertModal.show({ ...SIGNUP_PENDING_ALERT })
}

export function showSignupIdentityRegisteredAlert(): void {
  cmsAlertModal.show({ ...SIGNUP_IDENTITY_REGISTERED_ALERT })
}
