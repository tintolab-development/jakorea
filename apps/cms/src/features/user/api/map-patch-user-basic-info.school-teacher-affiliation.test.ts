import { describe, expect, it } from 'vitest'
import { mapPatchUserBasicInfoToApiRequest } from './map-patch-user-basic-info'
import { mapInstructorMemberDetailToUser, mapTeacherMemberDetailToUser } from './map-member-detail-to-user'
import { mergeListUserWithFetchedDetail } from './merge-list-user-with-detail'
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
  it('학교를 새로 고르면 schoolSelection으로 보내고 예전 학교명·PK·재직 상태는 싣지 않는다', () => {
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
    expect(body.profile?.affiliation).not.toHaveProperty('employmentStatus')
  })

  it('학교를 바꾸지 않으면 기존 학교명·PK를 그대로 두고 schoolSelection을 보내지 않는다', () => {
    const body = dualBody({ name: '김교사' })
    expect(body).not.toHaveProperty('schoolSelection')
    expect(body.profile?.affiliation).toMatchObject({
      organizationId: 5,
      schoolName: '서울초등학교',
      employmentStatus: 'ACTIVE',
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

describe('교사 겸 강사 상세 조회 — 소속 학교 PK', () => {
  const member = { memberId: 1, name: '김강사', roles: ['SCHOOL_TEACHER', 'INSTRUCTOR'] }

  it('재직 현황 저장으로 남은 예전 학교 PK를 학교 변경 뒤 상세 결과가 지운다', () => {
    const afterStatusChange = mapTeacherMemberDetailToUser({
      member,
      organizationId: 5,
      organizationName: '서울초등학교',
      employmentStatus: 'ON_LEAVE',
    } as never)
    expect(afterStatusChange.organizationId).toBe(5)

    const afterSchoolChange = mapInstructorMemberDetailToUser({
      member,
      profile: {
        memberType: 'SCHOOL_TEACHER',
        affiliation: { organizationId: 9, schoolName: '부산초등학교', employmentStatus: 'ON_LEAVE' },
      },
    } as never)
    const merged = mergeListUserWithFetchedDetail(afterStatusChange, afterSchoolChange)
    expect(merged.organizationId).toBeUndefined()
    expect(merged.affiliatedSchoolName).toBe('부산초등학교')
  })
})
