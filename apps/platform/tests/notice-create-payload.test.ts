import { describe, expect, it } from 'vitest'
import { buildNoticeCreatePayload } from '../src/features/mypage/education/notices/lib/notice-create-payload'

const input = { title: ' 안내 ', content: '<p>교육 안내</p>', visibilityType: 'ALL' }

describe('JA-63 notice create scope', () => {
  it('uses the instructor route without treating its ID as an organization application', () => {
    const payload = buildNoticeCreatePayload('INSTRUCTOR', '187447', input)
    expect(payload).toEqual({ title: '안내', content: input.content, visibilityType: 'ALL' })
    expect(JSON.parse(JSON.stringify(payload))).not.toHaveProperty('organizationApplicationId')
  })
  it('preserves the organization application scope for teacher participation', () => {
    expect(buildNoticeCreatePayload('ORGANIZATION', '187448', input)).toEqual({
      title: '안내', content: input.content, visibilityType: 'ALL', organizationApplicationId: 187448,
    })
  })
  it('does not invent an institution for individual or volunteer applications', () => {
    for (const role of ['INDIVIDUAL', 'VOLUNTEER'] as const) {
      expect(buildNoticeCreatePayload(role, '187447', input)).not.toHaveProperty('organizationApplicationId')
    }
  })
  it('does not silently convert malformed or unsafe IDs into a program-wide post', () => {
    for (const id of ['', '0', '-1', '1.5', 'abc', '1e3', ' 123 ', '9007199254740992']) {
      expect(() => buildNoticeCreatePayload('ORGANIZATION', id, input)).toThrow('INVALID_IDENTIFIER')
      expect(() => buildNoticeCreatePayload('INSTRUCTOR', id, input)).toThrow('INVALID_IDENTIFIER')
    }
  })
  it('keeps body and audience intact and never copies unrelated input fields', () => {
    const other = { content: '<p>내용</p>', visibilityType: 'TEACHER', organizationApplicationId: 999 }
    expect(buildNoticeCreatePayload('INSTRUCTOR', '187447', other)).toEqual({
      title: '', content: other.content, visibilityType: 'TEACHER',
    })
  })
})
