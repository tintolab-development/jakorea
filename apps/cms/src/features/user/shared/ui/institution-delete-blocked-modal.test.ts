import { describe, expect, it } from 'vitest'
import {
  INSTITUTION_DELETE_BLOCKED_DESCRIPTION,
  resolveInstitutionDeleteBlockedDescription,
} from './institution-delete-blocked-modal'

describe('resolveInstitutionDeleteBlockedDescription', () => {
  it('한 개만 삭제하면 사유 한 줄만 보여 준다', () => {
    expect(resolveInstitutionDeleteBlockedDescription(1)).toBe(INSTITUTION_DELETE_BLOCKED_DESCRIPTION)
  })

  it('여러 개를 골라 삭제하면 선택 개수 안내를 앞에 붙인다', () => {
    expect(resolveInstitutionDeleteBlockedDescription(2)).toBe(
      `**선택한 2개의 항목** 중 삭제가 불가한 항목이 포함되어 있습니다.\n${INSTITUTION_DELETE_BLOCKED_DESCRIPTION}`
    )
  })
})
