import { describe, expect, it } from 'vitest'
import { applyAgreementNoticeSubjectMemberName, hasMemberConsentIncompleteRequiredFields } from '@jakorea/form-schema/consent'
import { AGREEMENT_NOTICE_PARAGRAPH_IDS, AGREEMENT_NOTICE_SUBJECT_ITEM_IDS, createAgreementNoticeDraft, type WritingFormDraft } from '@jakorea/form-schema/writing-form'
import { prepareFrozenNoticeDraft } from '../src/features/mypage/instructor-apply/consent/prepare-frozen-notice-draft'

const subjectId = AGREEMENT_NOTICE_PARAGRAPH_IDS.subject
const ids = AGREEMENT_NOTICE_SUBJECT_ITEM_IDS

function subject(draft: WritingFormDraft) {
  const p = draft.paragraphs.find(paragraph => paragraph.id === subjectId)
  if (!p || p.kind !== 'single_item' || p.variant !== 'short_essay') throw new Error('fixture subject missing')
  return p
}

describe('JA-62 frozen administrative consent', () => {
  it('restores answers by ID without overwriting frozen labels, placeholders or paragraphs', () => {
    const seed = createAgreementNoticeDraft()
    const frozen = { ...seed, paragraphs: seed.paragraphs.filter(p => p.id !== AGREEMENT_NOTICE_PARAGRAPH_IDS.subjectNote).map(p =>
      p.id === subjectId && p.kind === 'single_item' && p.variant === 'short_essay'
        ? { ...p, items: (p.items ?? []).map(item => ({ ...item, placeholder: '서버 원본 안내' })) } : p) }
    const old = { ...seed, paragraphs: seed.paragraphs.map(p =>
      p.id === subjectId && p.kind === 'single_item' && p.variant === 'short_essay'
        ? { ...p, paragraphTitle: '이전 양식', items: (p.items ?? []).map(item => ({
            ...item, label: '이전 라벨', placeholder: '이전 안내',
            bodyText: item.id === ids.birth ? '1990년 5월 20일' : item.id === ids.phone ? '010-0000-0000' : '이전 이름',
          })) } : p) }
    const restored = prepareFrozenNoticeDraft(frozen, old)
    expect(restored).not.toBeNull()
    const result = applyAgreementNoticeSubjectMemberName(restored!, '테스트 회원')
    expect(result.paragraphs.map(p => p.id)).toEqual(frozen.paragraphs.map(p => p.id))
    expect(subject(result).paragraphTitle).toBe(subject(frozen).paragraphTitle)
    expect(subject(result).items?.map(i => [i.id, i.label, i.placeholder])).toEqual(subject(frozen).items?.map(i => [i.id, i.label, i.placeholder]))
    expect(subject(result).items?.find(i => i.id === ids.birth)?.bodyText).toBe('1990년 5월 20일')
    expect(subject(result).items?.find(i => i.id === ids.name)?.bodyText).toBe('테스트 회원')
    expect(subject(result).bodyText).toBe('테스트 회원')
    expect(subject(frozen).items?.find(i => i.id === ids.birth)?.bodyText).not.toBe('1990년 5월 20일')
  })
  it('clears preview answers and rejects missing required subject fields', () => {
    const seed = createAgreementNoticeDraft()
    const empty = prepareFrozenNoticeDraft(seed)
    expect(empty).not.toBeNull()
    expect(subject(empty!).items?.every(i => i.bodyText === '')).toBe(true)
    expect(hasMemberConsentIncompleteRequiredFields(empty!, { templateId: 'agreement-notice' })).toBe(true)
    const malformed = { ...seed, paragraphs: seed.paragraphs.map(p =>
      p.id === subjectId && p.kind === 'single_item' && p.variant === 'short_essay'
        ? { ...p, items: (p.items ?? []).filter(i => i.id !== ids.birth) } : p) }
    expect(prepareFrozenNoticeDraft(malformed)).toBeNull()
  })
})
