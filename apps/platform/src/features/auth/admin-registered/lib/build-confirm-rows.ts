import { isRequiredAddressIncomplete } from '@jakorea/domain/shared/required-address'
import { buildConfirmationRows } from '@/features/auth/sign-up'
import type { AdminRegisteredWizardState } from '../model/wizard-state'
import { getAdminRegisteredProfileFields } from '../model/wizard-state'

export function buildAdminRegisteredConfirmationRows(state: AdminRegisteredWizardState) {
  const profile = getAdminRegisteredProfileFields(state)
  const memberType = state.memberType ?? 'general'

  const rows = buildConfirmationRows({
    selectedType: memberType,
    birthDate: state.birthDate ?? '',
    gender: state.gender ?? null,
    schoolStatus: profile.schoolStatus,
    address: profile.address,
    addressDetail: profile.addressDetail,
    email: state.email,
    volunteerId: profile.volunteerId,
    name: state.verifiedName,
    phone: state.verifiedPhone,
    schoolName: profile.schoolName || state.schoolName,
    schoolAddress: state.schoolAddress,
    grade: profile.grade,
    employmentStatus: state.employmentStatus ?? null,
  })

  if (memberType !== 'teacher') return rows

  // 교사 — 시안(8614-79340): 첫 줄 「회원 유형」, 이메일 ID는 회원 유형 바로 다음
  const [memberTypeRow, ...restRows] = rows
  const emailRow = restRows.find(row => row.label === '이메일 ID')
  return [
    { ...memberTypeRow, label: '회원 유형' },
    ...(emailRow ? [emailRow] : []),
    ...restRows.filter(row => row !== emailRow),
  ]
}

export function isAdminRegisteredEditValid(state: {
  schoolStatus: 'enrolled' | 'none'
  schoolName: string
  grade: string
  address: string
  addressDetail: string
}) {
  if (
    isRequiredAddressIncomplete({
      address: state.address,
      addressDetail: state.addressDetail,
      subject: 'person',
    })
  ) {
    return false
  }

  if (state.schoolStatus === 'enrolled') {
    return Boolean(state.schoolName.trim() && state.grade.trim())
  }

  return true
}
