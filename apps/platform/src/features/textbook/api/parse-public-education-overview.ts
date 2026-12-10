import type {
  PublicEducationOverviewResponse,
  PublicTextbookBusinessField,
  PublicTextbookTarget,
} from './types.ts'

export class PublicEducationOverviewParseError extends Error {
  override name = 'PublicEducationOverviewParseError'
}

function assertRecord(value: unknown, label: string): Record<string, unknown> {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    throw new PublicEducationOverviewParseError(`${label}은(는) 객체여야 합니다.`)
  }
  return value as Record<string, unknown>
}

function readNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new PublicEducationOverviewParseError(`${field}은(는) 비어 있지 않은 문자열이어야 합니다.`)
  }
  return value
}

function readOptionalStringOrNull(
  value: unknown,
  field: string,
): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== 'string') {
    throw new PublicEducationOverviewParseError(`${field}은(는) 문자열 또는 null이어야 합니다.`)
  }
  return value
}

function readOptionalInteger(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new PublicEducationOverviewParseError(`${field}은(는) 정수여야 합니다.`)
  }
  return value
}

function readOptionalPositiveId(value: unknown, field: string): number | undefined {
  const parsed = readOptionalInteger(value, field)
  if (parsed === undefined) return undefined
  return parsed
}

function parseBusinessField(value: unknown, index: number): PublicTextbookBusinessField {
  const row = assertRecord(value, `businessFields[${index}]`)
  const fieldCode = readNonEmptyString(row.fieldCode, `businessFields[${index}].fieldCode`)
  const displayName = readNonEmptyString(row.displayName, `businessFields[${index}].displayName`)
  const displayOrder = readOptionalInteger(row.displayOrder, `businessFields[${index}].displayOrder`)
  const description = readOptionalStringOrNull(row.description, `businessFields[${index}].description`)
  const notice = readOptionalStringOrNull(row.notice, `businessFields[${index}].notice`)
  const id = readOptionalPositiveId(row.id, `businessFields[${index}].id`)
  return {
    ...(id !== undefined ? { id } : {}),
    fieldCode,
    displayName,
    ...(displayOrder !== undefined ? { displayOrder } : {}),
    ...(description !== undefined ? { description: description ?? undefined } : {}),
    ...(notice !== undefined ? { notice: notice ?? undefined } : {}),
  }
}

function parseTarget(value: unknown, index: number): PublicTextbookTarget {
  const row = assertRecord(value, `targets[${index}]`)
  const targetCode = readNonEmptyString(row.targetCode, `targets[${index}].targetCode`)
  const targetName = readNonEmptyString(row.targetName, `targets[${index}].targetName`)
  const displayOrder = readOptionalInteger(row.displayOrder, `targets[${index}].displayOrder`)
  const colorHex = readOptionalStringOrNull(row.colorHex, `targets[${index}].colorHex`)
  const id = readOptionalPositiveId(row.id, `targets[${index}].id`)
  return {
    ...(id !== undefined ? { id } : {}),
    targetCode,
    targetName,
    ...(displayOrder !== undefined ? { displayOrder } : {}),
    ...(colorHex !== undefined && colorHex != null ? { colorHex } : {}),
  }
}

export function parsePublicEducationOverviewPayload(
  payload: unknown,
): PublicEducationOverviewResponse {
  if (payload == null || typeof payload !== 'object') {
    throw new PublicEducationOverviewParseError('교육 개요 응답 형식이 올바르지 않습니다.')
  }
  const record = payload as Record<string, unknown>
  if (!('businessFields' in record) || !Array.isArray(record.businessFields)) {
    throw new PublicEducationOverviewParseError('businessFields는 배열이어야 합니다.')
  }
  if (!('targets' in record) || !Array.isArray(record.targets)) {
    throw new PublicEducationOverviewParseError('targets는 배열이어야 합니다.')
  }
  if ('introText' in record) {
    const introText = record.introText
    if (introText !== null && introText !== undefined && typeof introText !== 'string') {
      throw new PublicEducationOverviewParseError('introText는 문자열 또는 null이어야 합니다.')
    }
  }
  const introRaw = record.introText
  const businessFields = record.businessFields.map((row, index) => parseBusinessField(row, index))
  const targets = record.targets.map((row, index) => parseTarget(row, index))
  return {
    introText:
      introRaw === null ? null : typeof introRaw === 'string' ? introRaw : undefined,
    businessFields,
    targets,
  }
}
