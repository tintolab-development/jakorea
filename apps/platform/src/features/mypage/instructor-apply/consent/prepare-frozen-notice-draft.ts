import {
  AGREEMENT_NOTICE_PARAGRAPH_IDS,
  AGREEMENT_NOTICE_SUBJECT_ITEM_IDS,
  clearWritingFormParagraphFillPreviewAnswers,
  type WritingFormDraft,
} from '@jakorea/form-schema/writing-form'

/**
 * Portal ADMINISTRATIVE_INFO_CONSENT uses a frozen server template.
 * Keep authored paragraphs, labels, placeholders and legal text exactly as published.
 * Do not inject newer seed paragraphs or restore old template content.
 * On version recovery only the three compatible subject answers are retained;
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
  const restorable = new Set<string>(Object.values(AGREEMENT_NOTICE_SUBJECT_ITEM_IDS))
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
      // The backend explicitly permits the name-answer mirror when frozen bodyText is empty.
      return { ...cleared, items, bodyText: cleared.bodyText === '' ?
        items.find(item => item.id === AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.name)?.bodyText ?? '' : cleared.bodyText }
    }),
  }
}
