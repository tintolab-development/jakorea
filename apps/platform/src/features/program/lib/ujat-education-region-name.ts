/** GET /api/portal/public/ujat/education-regions `content[]` 행 (필요한 필드만) */
export type PortalUjatEducationRegion = {
  code?: string | null
  nameKo?: string | null
  displayName?: string | null
}

function normalizeRegionCode(value: string): string {
  return value.trim().toUpperCase().replace(/-/g, '_')
}

function regionName(row: PortalUjatEducationRegion): string {
  return row.displayName?.trim() || row.nameKo?.trim() || ''
}

/** 응답 본문(`{ content: [] }` 또는 배열) → 지역 행 목록 */
export function readPortalUjatEducationRegions(payload: unknown): PortalUjatEducationRegion[] {
  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? (payload as { content?: unknown }).content
      : undefined
  if (!Array.isArray(rows)) return []
  return rows.filter(
    (row): row is PortalUjatEducationRegion => Boolean(row) && typeof row === 'object',
  )
}

/**
 * 신청 답변에 남은 교육 지역 code(`SEOUL`, `CUSTOM_…`)를 지역명으로 바꾼다.
 * 이름은 신청 폼 선택지와 같은 규칙(displayName → nameKo). 목록에 없는 값은 그대로 둔다.
 */
export function resolveUjatEducationRegionName(
  value: string,
  regions: readonly PortalUjatEducationRegion[],
): string {
  const trimmed = value.trim()
  if (!trimmed) return value
  const code = normalizeRegionCode(trimmed)
  const matched = regions.find(row => row.code && normalizeRegionCode(row.code) === code)
  const name = matched ? regionName(matched) : ''
  return name || value
}
