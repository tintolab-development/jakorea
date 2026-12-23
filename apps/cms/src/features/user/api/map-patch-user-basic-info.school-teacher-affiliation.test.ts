import { describe, expect, it } from 'vitest'
import { mapPatchUserBasicInfoToApiRequest } from './map-patch-user-basic-info'
import { mapInstructorMemberDetailToUser } from './map-member-detail-to-user'
import {
  draftToAdminProvisionedInstructorBasicInfoPatch,
  userToAdminProvisionedBasicDraft,
  type AdminProvisionedMemberBasicInfoDraft,
} from '@/features/user/detail/lib/admin-provisioned-member-basic-info-draft'

const NEIS_SELECTION: Partial<AdminProvisionedMemberBasicInfoDraft> = {
  affiliationInstitution: '부산초등학교',
  schoolProvider: 'NEIS',
  schoolExternalCode: '7150001',
  schoolEducationOfficeCode: 'C10',
  schoolLevel: '초등학교',
  schoolAddress: '부산광역시 중구 예시로 1',
  schoolZipcode: '48900',
  schoolRegionSido: '부산광역시',
  schoolRegionSigungu: '중구',
}

function patchBody(
  roles: string[],
  memberType: string,
  affiliation: object,
  edit: Partial<AdminProvisionedMemberBasicInfoDraft>
) {
  const user = mapInstructorMemberDetailToUser({
    member: { memberId: 1, name: '김강사', roles },
    profile: { memberType, affiliation },
  } as never)
  return mapPatchUserBasicInfoToApiRequest(
    draftToAdminProvisionedInstructorBasicInfoPatch({
      ...userToAdminProvisionedBasicDraft(user),
      ...edit,
    })
  )
}

const dualBody = (edit: Partial<AdminProvisionedMemberBasicInfoDraft>) =>
  patchBody(
    ['SCHOOL_TEACHER', 'INSTRUCTOR'],
    'SCHOOL_TEACHER',
    { organizationId: 5, schoolName: '서울초등학교', employmentStatus: 'ACTIVE' },
    edit
  )

describe('교사 겸 강사 상세 수정 — 소속 학교', () => {
  it('학교를 새로 고르면 schoolSelection으로 보내고 예전 학교명·PK는 싣지 않는다', () => {
    const body = dualBody(NEIS_SELECTION)
    expect(body.schoolSelection).toEqual({
      name: '부산초등학교',
      organizationCategory: 'SCHOOL',
      provider: 'NEIS',
      externalSchoolCode: '7150001',
      educationOfficeCode: 'C10',
      schoolLevel: '초등학교',
      address: '부산광역시 중구 예시로 1',
      zipcode: '48900',
      regionSido: '부산광역시',
      regionSigungu: '중구',
    })
    expect(body.profile?.affiliation).not.toHaveProperty('organizationId')
    expect(body.profile?.affiliation).not.toHaveProperty('schoolName')
    expect(body.profile?.affiliation?.employmentStatus).toBe('ACTIVE')
  })

  it('학교를 바꾸지 않으면 기존 학교명·PK를 그대로 두고 schoolSelection을 보내지 않는다', () => {
    const body = dualBody({ name: '김교사' })
    expect(body).not.toHaveProperty('schoolSelection')
    expect(body.profile?.affiliation).toMatchObject({
      organizationId: 5,
      schoolName: '서울초등학교',
    })
  })

  it('일반 강사는 소속명을 organizationNames로 보낸다', () => {
    const body = patchBody(
      ['INSTRUCTOR'],
      'GENERAL',
      { organizationNames: ['옛소속'] },
      { affiliationInstitution: '새소속' }
    )
    expect(body).not.toHaveProperty('schoolSelection')
    expect(body.profile?.affiliation?.organizationNames).toEqual(['새소속'])
  })
})
