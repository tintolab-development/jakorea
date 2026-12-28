import type { MemberListKind } from '@/shared/config/member-list-kinds'
import type { AdminActionKind } from '@/shared/lib/admin-role-policy'
import type { User } from '@/types/user'

/** 학교 삭제 안내 — 시안 2줄(질문 + 영구 삭제 경고) */
export const SCHOOL_DELETE_IMPACT_LINE =
  '삭제 시 모든 정보가 삭제되며, 삭제된 정보는 되돌릴 수 없습니다.'

/** 회원 삭제 안내 — 단건·일괄·상세 공통 본문(질문 다음 한 단락) */
export const MEMBER_BULK_DELETE_IMPACT_LINE =
  '삭제 시 자동으로 회원 탈퇴 처리되며, 개인정보는 관련 법령 및 당사의 개인정보처리방침에 따라 삭제·처리됩니다. 삭제된 정보는 복구할 수 없습니다.'

const MEMBER_DELETE_IMPACT_LINES = [
  '삭제 시 자동으로 회원 탈퇴 처리되며, 개인정보와 활동 내역을 비롯한 모든 회원 정보가',
  '즉시 삭제됩니다. 삭제된 정보는 복구할 수 없습니다.',
] as const

/** 전체 회원 목록 > 탈퇴 처리 안내 — 질문 다음 본문(시안 3줄) */
export const MEMBER_LIST_WITHDRAW_IMPACT_LINES = [
  '탈퇴 시 개인정보는 관련 법령 및 개인정보처리방침에 따라 삭제·처리되며,',
  '수료증 재발급 등 로그인이 필요한 서비스를 이용할 수 없습니다.',
  '삭제된 정보는 복구할 수 없습니다.',
] as const

/** 회원 상세 > 탈퇴 안내 본문 */
export function buildMemberWithdrawMessageLines(params: { displayName: string } | null): string[] {
  if (!params) return []
  const name = params.displayName.trim()
  if (!name) return []
  return [`**[${name}]** 님을 탈퇴 처리하시겠습니까?`, ...MEMBER_LIST_WITHDRAW_IMPACT_LINES]
}

/** 회원 상세 > 학교 삭제 안내 본문 */
export function buildSchoolDeleteMessageLines(params: { displayName: string } | null): string[] {
  if (!params) return []
  const name = params.displayName.trim()
  if (!name) return []
  return [`**[${name}]**를 삭제하시겠습니까?`, SCHOOL_DELETE_IMPACT_LINE]
}

/** 프로필(내 정보) > 본인 탈퇴 안내 본문 */
export function buildSelfWithdrawMessageLines(): string[] {
  return [
    'JA KOREA 서비스를 탈퇴하시겠습니까?',
    '탈퇴 시 개인정보는 관련 법령 및 개인정보처리방침에 따라 삭제·처리되며,',
    '수료증 재발급 등 로그인이 필요한 서비스를 이용할 수 없습니다.',
    '삭제된 정보는 복구할 수 없습니다. 탈퇴하시려면 계정 비밀번호를 입력해 주세요.',
  ]
}

/** 회원 단건·상세 삭제 안내 본문 */
export function buildMemberSingleDeleteGuideLines(displayName: string): string[] {
  const name = displayName.trim()
  if (!name) return []
  return [`**[${name}] 님**을 삭제하시겠습니까?`, MEMBER_BULK_DELETE_IMPACT_LINE]
}

/**
 * 탈퇴·삭제에 필요한 권한. 안내 팝업을 열기 전에 확인한다.
 * 「전체 회원」 목록에는 관리자 계정이 섞여 있어, 대상에 관리자가 하나라도 있으면 Master 전용이다(권한 설정 V1.2).
 */
export function resolveMemberWithdrawAdminAction(
  targets: readonly Pick<User, 'role'>[]
): AdminActionKind {
  return targets.some(target => target.role === 'ADMIN') ? 'adminAccountManage' : 'delete'
}

/** 회원 목록 > 삭제 안내 본문 (단일·일괄·학교) */
/** 시안: 전체·강사·관리자 회원 목록의 삭제 = 회원 탈퇴 처리 (문구·확인 입력만 다름, API 동일) */
export function isMemberWithdrawListKind(kind: MemberListKind): boolean {
  return kind === 'all' || kind === 'instructors' || kind === 'admins'
}

export function buildMemberListDeleteGuideLines(names: string[], kind: MemberListKind): string[] {
  const normalized = names.map(name => name.trim()).filter(Boolean)
  if (normalized.length === 0) return []
  if (kind === 'institutions' && normalized.length >= 2) {
    const othersCount = normalized.length - 1
    return [
      `**[${normalized[0]}] 외 ${othersCount}개**를 삭제하시겠습니까?`,
      SCHOOL_DELETE_IMPACT_LINE,
    ]
  }
  if (isMemberWithdrawListKind(kind)) {
    if (normalized.length >= 2) {
      return [
        `**[${normalized[0]}] 님 외 ${normalized.length - 1}명**을 탈퇴 처리하시겠습니까?`,
        ...MEMBER_LIST_WITHDRAW_IMPACT_LINES,
      ]
    }
    return [`**[${normalized[0]}]** 님을 탈퇴 처리하시겠습니까?`, ...MEMBER_LIST_WITHDRAW_IMPACT_LINES]
  }
  if (normalized.length >= 2) {
    const othersCount = normalized.length - 1
    const question = `**[${normalized[0]}] 님 외 ${othersCount}명**을 삭제하시겠습니까?`
    if (kind === 'instructors') {
      return [question, ...MEMBER_DELETE_IMPACT_LINES]
    }
    return [question, MEMBER_BULK_DELETE_IMPACT_LINE]
  }
  if (kind === 'institutions') {
    return buildSchoolDeleteMessageLines({ displayName: normalized[0] })
  }
  if (kind === 'instructors') {
    return [`**[${normalized[0]}] 님**을 삭제하시겠습니까?`, ...MEMBER_DELETE_IMPACT_LINES]
  }
  return buildMemberSingleDeleteGuideLines(normalized[0])
}
