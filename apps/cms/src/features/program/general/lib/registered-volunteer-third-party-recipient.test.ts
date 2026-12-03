import { describe, expect, it } from 'vitest'
import type { ProgramFormBindingResponse } from '@/shared/api/generated/forms-surveys/schemas/programFormBindingResponse'
import {
  readRegisteredThirdPartyRecipient,
  selectVolunteerApplicationBindings,
} from './registered-volunteer-third-party-recipient'

function binding(partial: Partial<ProgramFormBindingResponse>): ProgramFormBindingResponse {
  return {
    formType: 'APPLICATION',
    targetType: 'VOLUNTEER',
    active: true,
    templateVersionId: 1,
    ...partial,
  } as ProgramFormBindingResponse
}

describe('selectVolunteerApplicationBindings', () => {
  const bindings = [
    binding({ bindingId: 11, templateVersionId: 101, targetScope: 'RECRUITMENT', targetScopeId: 1, displayOrder: 2 }),
    binding({ bindingId: 12, templateVersionId: 102, targetScope: 'RECRUITMENT', targetScopeId: 2, displayOrder: 1 }),
    binding({ bindingId: 13, templateVersionId: 103, targetType: 'INSTRUCTOR' }),
    binding({ bindingId: 14, templateVersionId: 104, formType: 'SURVEY' }),
    binding({ bindingId: 15, templateVersionId: 105, active: false }),
    binding({ bindingId: 16, templateVersionId: null as unknown as number }),
    binding({ bindingId: 17, templateVersionId: 107, targetType: 'COLLEGE_STUDENT', displayOrder: 3 }),
  ]

  it('모집 행을 모르면 봉사자 신청 양식만 표시 순서대로 고른다', () => {
    expect(selectVolunteerApplicationBindings(bindings).map(b => b.bindingId)).toEqual([12, 11, 17])
  })

  it('모집 행의 신청 양식 바인딩 id가 있으면 그 바인딩만 고른다', () => {
    expect(
      selectVolunteerApplicationBindings(bindings, { id: 2, applicationFormBindingId: 11 }).map(
        b => b.bindingId
      )
    ).toEqual([11])
  })

  it('바인딩 id가 없으면 같은 모집 scope 바인딩만 고른다', () => {
    expect(
      selectVolunteerApplicationBindings(bindings, { id: 2 }).map(b => b.bindingId)
    ).toEqual([12])
    expect(selectVolunteerApplicationBindings(bindings, { id: 9 })).toEqual([])
  })
})

describe('readRegisteredThirdPartyRecipient', () => {
  it('draft가 없으면 null', () => {
    expect(readRegisteredThirdPartyRecipient(null)).toBeNull()
    expect(readRegisteredThirdPartyRecipient(undefined)).toBeNull()
  })
})
