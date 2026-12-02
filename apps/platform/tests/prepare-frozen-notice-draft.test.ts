import { describe, expect, it, vi } from 'vitest'
import { recoverPortalConsentVersion } from '../src/features/mypage/instructor-apply/consent/portal-consent-version-recovery'
import { hasMemberConsentIncompleteRequiredFields } from '@jakorea/form-schema/consent'
import { AGREEMENT_NOTICE_PARAGRAPH_IDS, AGREEMENT_NOTICE_SUBJECT_ITEM_IDS, createAgreementNoticeDraft, type WritingFormDraft } from '@jakorea/form-schema/writing-form'
import { applyFrozenNoticeSubjectMemberName, prepareFrozenNoticeDraft } from '../src/features/mypage/instructor-apply/consent/prepare-frozen-notice-draft'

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
    const result = applyFrozenNoticeSubjectMemberName(restored!, '테스트 회원')
    expect(result.paragraphs.map(p => p.id)).toEqual(frozen.paragraphs.map(p => p.id))
    expect(subject(result).paragraphTitle).toBe(subject(frozen).paragraphTitle)
    expect(subject(result).items?.map(i => [i.id, i.label, i.placeholder])).toEqual(subject(frozen).items?.map(i => [i.id, i.label, i.placeholder]))
    expect(subject(result).items?.find(i => i.id === ids.birth)?.bodyText).toBe('1990년 5월 20일')
    expect(subject(result).items?.find(i => i.id === ids.name)?.bodyText).toBe('테스트 회원')
    expect(subject(result).bodyText).toBe(subject(frozen).bodyText)
    expect(subject(frozen).items?.find(i => i.id === ids.birth)?.bodyText).not.toBe('1990년 5월 20일')
  })
  it('preserves nonempty frozen paragraph content and does not restore the old member name', () => {
    const seed = createAgreementNoticeDraft()
    const frozen = { ...seed, paragraphs: seed.paragraphs.map(p =>
      p.id === subjectId && p.kind === 'single_item' && p.variant === 'short_essay'
        ? { ...p, bodyText: '서버 고정 문구' } : p) }
    const previous = applyFrozenNoticeSubjectMemberName(seed, '이전 회원')
    const restored = prepareFrozenNoticeDraft(frozen, previous)!
    expect(subject(restored).items?.find(i => i.id === ids.name)?.bodyText).toBe('')
    const filled = applyFrozenNoticeSubjectMemberName(restored, '현재 회원')
    expect(subject(filled).bodyText).toBe('서버 고정 문구')
    expect(subject(filled).items?.find(i => i.id === ids.name)?.bodyText).toBe('현재 회원')
    expect(applyFrozenNoticeSubjectMemberName(filled, '현재 회원')).toBe(filled)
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

describe('JA-62 portal consent version recovery', () => {
  it('keeps the returned promise pending until the new document has loaded', async () => {
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    let finished = false
    const refreshExisting = vi.fn(async () => {})
    const createLatest = vi.fn(() => pending)
    const recovery = recoverPortalConsentVersion({
      code: 'PORTAL_CONSENT_TEMPLATE_VERSION_CHANGED',
      documentId: 62,
      refreshExisting,
      createLatest,
    }).then(() => { finished = true })
    await Promise.resolve()
    expect(finished).toBe(false)
    expect(createLatest).toHaveBeenCalledTimes(1)
    expect(refreshExisting).not.toHaveBeenCalled()
    release()
    await recovery
    expect(finished).toBe(true)
  })

  it('refreshes a mismatched existing document without creating another', async () => {
    const refreshExisting = vi.fn(async () => {})
    const createLatest = vi.fn(async () => {})
    await recoverPortalConsentVersion({
      code: 'PORTAL_CONSENT_TEMPLATE_VERSION_MISMATCH',
      documentId: 62,
      refreshExisting,
      createLatest,
    })
    expect(refreshExisting).toHaveBeenCalledTimes(1)
    expect(refreshExisting).toHaveBeenCalledWith(62)
    expect(createLatest).not.toHaveBeenCalled()
  })

  it('falls back once when refreshing the existing document fails', async () => {
    const refreshExisting = vi.fn(async () => { throw new Error('stale') })
    const createLatest = vi.fn(async () => {})
    await recoverPortalConsentVersion({
      code: 'PORTAL_CONSENT_TEMPLATE_VERSION_MISMATCH',
      documentId: 62,
      refreshExisting,
      createLatest,
    })
    expect(refreshExisting).toHaveBeenCalledTimes(1)
    expect(createLatest).toHaveBeenCalledTimes(1)
  })

  it('does not repeat a failed create without a document ID and propagates failure', async () => {
    const refreshExisting = vi.fn(async () => {})
    const createLatest = vi.fn(async () => { throw new Error('unavailable') })
    await expect(recoverPortalConsentVersion({
      code: 'PORTAL_CONSENT_TEMPLATE_VERSION_MISMATCH',
      documentId: null,
      refreshExisting,
      createLatest,
    })).rejects.toThrow('unavailable')
    expect(refreshExisting).not.toHaveBeenCalled()
    expect(createLatest).toHaveBeenCalledTimes(1)
  })
})
