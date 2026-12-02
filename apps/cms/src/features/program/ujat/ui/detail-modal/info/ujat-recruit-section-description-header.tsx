import { FormParagraphSectionHeader } from '@/features/template/ui/shared/form-paragraph-section-header'

/** UJAT 모집 단락 — 내부 DetailInfoForm이 hideHeader일 때 단락 title만 DetailInfoForm 헤더 스타일로 노출 */
export function UjatRecruitSectionDescriptionHeader({
  title,
  highlightParagraphId,
  required = false,
}: {
  title?: string
  highlightParagraphId?: string
  /** 수정 모드 — 단락 전 항목 필수일 때 제목 옆 `*` (등록 양식과 동일) */
  required?: boolean
}) {
  if (!title?.trim()) return null
  return (
    <FormParagraphSectionHeader
      title={title.trim()}
      surface="responseEntry"
      titleAligned
      required={required}
      highlightParagraphId={highlightParagraphId}
    />
  )
}
