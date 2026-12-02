import { applyAgreementNoticeSubjectMemberName } from '@jakorea/form-schema/consent'
import {
  AGREEMENT_NOTICE_PARAGRAPH_IDS,
  AGREEMENT_NOTICE_SUBJECT_ITEM_IDS,
  clearWritingFormParagraphFillPreviewAnswers,
  type WritingFormDraft,
} from '@jakorea/form-schema/writing-form'

/** Overlay the member name only in the editable item; the paragraph body itself is frozen. */
export function applyFrozenNoticeSubjectMemberName(draft: WritingFormDraft, memberName: string): WritingFormDraft {
  const next = applyAgreementNoticeSubjectMemberName(draft, memberName)
  if (next === draft) return draft
  return { ...next, paragraphs: next.paragraphs.map((paragraph, index) => {
    const fixed = draft.paragraphs[index]
    if (fixed?.id !== AGREEMENT_NOTICE_PARAGRAPH_IDS.subject || fixed.kind !== 'single_item' ||
        fixed.variant !== 'short_essay' || !fixed.items?.length || paragraph.kind !== 'single_item' ||
        paragraph.variant !== 'short_essay') return paragraph
    return { ...paragraph, bodyText: fixed.bodyText }
  }) }
}

/**
 * Portal ADMINISTRATIVE_INFO_CONSENT uses a frozen server template.
 * Keep authored paragraphs, labels, placeholders and legal text exactly as published.
 * Do not inject newer seed paragraphs or restore old template content.
 * On version recovery only compatible birth/phone answers are retained; the name is read from the current member;
 * consent choices and optional identification number must be entered again.
 */
export function prepareFrozenNoticeDraft(
  frozen: WritingFormDraft,
  previous?: WritingFormDraft | null,
): WritingFormDraft | null {
  const subjectId = AGREEMENT_NOTICE_PARAGRAPH_IDS.subject
  const subjects = frozen.paragraphs.filter(paragraph => paragraph.id === subjectId)
  const subject = subjects[0]
  if (subjects.length !== 1 || !subject || subject.kind !== 'single_item' ||
      subject.variant !== 'short_essay' || !Array.isArray(subject.items)) return null
  const ids = new Set(subject.items.map(item => item.id))
  if (ids.size !== subject.items.length ||
      ![AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.name, AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.birth,
        AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.phone].every(id => ids.has(id))) return null
  const old = previous?.paragraphs.find(paragraph => paragraph.id === subjectId)
  const oldItems = old?.kind === 'single_item' && old.variant === 'short_essay' ? old.items ?? [] : []
  const restorable = new Set<string>([AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.birth, AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.phone])
  return {
    ...frozen,
    paragraphs: frozen.paragraphs.map(paragraph => {
      const cleared = clearWritingFormParagraphFillPreviewAnswers(paragraph)
      if (cleared.id !== subjectId || cleared.kind !== 'single_item' || cleared.variant !== 'short_essay') return cleared
      const items = (cleared.items ?? []).map(item => {
        const matches = oldItems.filter(oldItem => oldItem.id === item.id)
        const value = restorable.has(item.id) && matches.length === 1 && typeof matches[0]?.bodyText === 'string'
          ? matches[0].bodyText : ''
        return { ...item, bodyText: value }
      })
      return { ...cleared, items }
    }),
  }
}
