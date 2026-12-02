import {
  AGREEMENT_NOTICE_PARAGRAPH_IDS,
  AGREEMENT_NOTICE_SUBJECT_ITEM_IDS,
  type WritingFormDraft,
} from '@jakorea/form-schema/writing-form'
import { getBirthDateRangeMessage } from '@/features/auth/sign-up/lib/utils'

/** 자유 입력은 그대로 보존하고, 연·월·일이 명확한 날짜만 공통 KST 범위 정책으로 검사한다.
 * 6자리 생년월일은 세기를 추정하지 않는다. 회원가입 입력 정책 자체도 변경하지 않는다.
 */
export function getNoticeSubjectBirthValueRangeMessage(value: string, now: Date = new Date()): string | null {
  const raw = value.trim()
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(raw)
  const separated = /^(\d{4})([.\/-])(\d{1,2})\2(\d{1,2})$/.exec(raw)
  const korean = /^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일$/.exec(raw)
  const parts = compact ? [compact[1], compact[2], compact[3]]
    : separated ? [separated[1], separated[3], separated[4]]
    : korean ? [korean[1], korean[2], korean[3]] : null
  if (!parts) return null
  const [year, month, day] = parts
  if (!year || !month || !day) return null
  return getBirthDateRangeMessage(`${year}.${month.padStart(2, '0')}.${day.padStart(2, '0')}`, now)
}

/** 작성 중 안내와 제출 직전 검사에 같은 함수를 사용한다. */
export function getNoticeSubjectBirthRangeMessage(
  draft: WritingFormDraft,
  now: Date = new Date()
): string | null {
  const subject = draft.paragraphs.find(
    paragraph => paragraph.id === AGREEMENT_NOTICE_PARAGRAPH_IDS.subject
  )
  if (subject == null || subject.kind !== 'single_item' || subject.variant !== 'short_essay') {
    return null
  }
  const birth =
    subject.items?.find(item => item.id === AGREEMENT_NOTICE_SUBJECT_ITEM_IDS.birth)?.bodyText ?? ''
  return getNoticeSubjectBirthValueRangeMessage(birth, now)
}
