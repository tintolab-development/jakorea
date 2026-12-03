import type { UjatVolunteerApplicationListItem } from './ujat-applications-contract'

const NOT_SCREENED_DOCUMENT_STATUSES = new Set(['', 'DRAFT', 'SUBMITTED'])

function normalizeStatus(value: string | null | undefined): string {
  return (value ?? '').trim().toUpperCase()
}

/**
 * 「교육 진행 > 참여 봉사자 > 추가 등록」으로 CMS가 직접 넣은 봉사자.
 *
 * BE `CmsVolunteerProgressRegistrationService.registerUjat`는 신청 행을 만들면서
 * 서류 상태를 SUBMITTED로 둔 채 신청 APPROVED·최종 PASS로 바로 올린다.
 * 정상 심사 흐름은 서류 합격(PASS) 없이 최종 합격이 될 수 없으므로
 * 「서류 미심사 + 최종 합격」 조합은 추가 등록 행에서만 나온다.
 *
 * BE 목록 응답에 등록 경로 필드가 없어서 쓰는 임시 판정이다.
 * BE가 1차 서류 목록에서 제외하거나 등록 경로를 내려 주면 그 값으로 바꾼다.
 */
export function isUjatProgressAddedVolunteerApplication(
  dto: Pick<UjatVolunteerApplicationListItem, 'applicationStatus' | 'documentStatus' | 'finalResultStatus'>
): boolean {
  return (
    normalizeStatus(dto.applicationStatus) === 'APPROVED' &&
    normalizeStatus(dto.finalResultStatus) === 'PASS' &&
    NOT_SCREENED_DOCUMENT_STATUSES.has(normalizeStatus(dto.documentStatus))
  )
}
