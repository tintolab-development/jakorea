import { cmsAlertModal } from '@/shared/ui/cms-alert-modal-api'

/** 본인인증 토큰 만료(발급 후 최대 15분)·이미 사용됨. TODO(기획): 시안이 없어 임시 문구다 */
export const IDENTITY_REVERIFY_REQUIRED_ALERT = {
  title: '본인인증 만료 안내',
  content:
    '본인인증 유효 시간이 지났거나 이미 사용된 인증입니다.\n본인인증을 다시 진행해 주세요.',
} as const

/**
 * 이메일 단계 사전확인(`alreadyRegistered: true`)과 가입 제출(409) 공통.
 * 서버가 가입된 계정과 다른 이메일의 승인 대기 신청을 구분해 주지 않으므로 한쪽으로 단정하지 않는다.
 * 본문은 확정 문구다(2026-12-29). 관리자가 등록한 계정(`registeredByAdmin: true`)에는 쓰지 않는다.
 */
export const SIGNUP_IDENTITY_REGISTERED_ALERT = {
  title: '가입 신청 안내',
  content: '이미 가입된 관리자 계정이 있거나 승인 대기 중인 신청이 있습니다.',
} as const

export function showIdentityReverifyRequiredAlert(): void {
  cmsAlertModal.show({ ...IDENTITY_REVERIFY_REQUIRED_ALERT })
}

export function showSignupIdentityRegisteredAlert(): void {
  cmsAlertModal.show({ ...SIGNUP_IDENTITY_REGISTERED_ALERT })
}
