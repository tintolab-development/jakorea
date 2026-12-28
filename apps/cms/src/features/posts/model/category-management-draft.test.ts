import { describe, expect, it } from 'vitest'
import {
  buildCategoryManagementDraftChanges,
  CATEGORY_NAME_INVALID_CHARACTERS_MESSAGE,
  CATEGORY_NAME_REQUIRED_MESSAGE,
  categoryNameFieldError,
  hasCategoryManagementDraftChanges,
  validateCategoryName,
} from './category-management-draft'
import { hasDuplicateCategoryName } from './notice-category-domain'

describe('category-management-draft', () => {
  it.each(['한글', 'Notice_01', '공지-01', '카테고리 이름'])('allows %s', value => {
    expect(validateCategoryName(value)).toBe('valid')
  })

  it.each(['', '   '])('rejects empty category names: %j', value => {
    expect(validateCategoryName(value)).toBe('empty')
  })

  it.each(['공지사항!', '공지/FAQ'])('rejects unsupported characters: %j', value => {
    expect(validateCategoryName(value)).toBe('invalid_characters')
  })

  it('matches the backend case-insensitive duplicate rule', () => {
    expect(hasDuplicateCategoryName([{ id: '1', name: 'Notice' }], 'notice')).toBe(true)
    expect(hasDuplicateCategoryName([{ id: '1', name: 'Notice' }], 'notices')).toBe(false)
  })

  it('builds create, update, and delete changes without mutating the server baseline', () => {
    const base = [
      {
        id: '1',
        name: '공지',
        updatedAt: '2026-10-25T06:00:00Z',
        useYn: true,
        displayOrder: 3,
      },
      { id: '2', name: 'FAQ', updatedAt: '2026-10-25T06:01:00Z' },
    ]
    const draft = [
      { id: '1', name: '공지사항' },
      { id: 'temp-1', name: '새 카테고리' },
    ]

    expect(buildCategoryManagementDraftChanges(base, draft)).toEqual({
      creates: [
        {
          clientKey: 'temp-1',
          name: '새 카테고리',
          status: 'enabled',
          displayOrder: null,
        },
      ],
      updates: [
        {
          id: '1',
          name: '공지사항',
          status: 'enabled',
          displayOrder: 3,
          expectedUpdatedAt: '2026-10-25T06:00:00Z',
        },
      ],
      deleteItems: [{ id: '2', expectedUpdatedAt: '2026-10-25T06:01:00Z' }],
    })
  })

  it('recognizes a no-op draft', () => {
    const changes = buildCategoryManagementDraftChanges(
      [{ id: '1', name: '공지' }],
      [{ id: '1', name: '공지' }]
    )
    expect(hasCategoryManagementDraftChanges(changes)).toBe(false)
  })
})

describe('categoryNameFieldError (QA-0272)', () => {
  it('빈 이름·공백만 있으면 필수 입력 문구', () => {
    expect(categoryNameFieldError('')).toBe(CATEGORY_NAME_REQUIRED_MESSAGE)
    expect(categoryNameFieldError('   ')).toBe(CATEGORY_NAME_REQUIRED_MESSAGE)
  })

  it('허용하지 않는 문자는 문자 안내, 유효하면 null', () => {
    expect(categoryNameFieldError('공지!')).toBe(CATEGORY_NAME_INVALID_CHARACTERS_MESSAGE)
    expect(categoryNameFieldError('일반_공지-1')).toBeNull()
  })

  it('띄어쓰기가 있는 이름을 허용한다', () => {
    expect(categoryNameFieldError('최종 합격 발표')).toBeNull()
    expect(categoryNameFieldError('서류 심사 결과')).toBeNull()
  })
})
