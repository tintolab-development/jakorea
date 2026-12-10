import type { PublicEducationOverviewResponse } from './types.ts'

export class PublicEducationOverviewParseError extends Error {
  override name = 'PublicEducationOverviewParseError'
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
  return {
    introText:
      introRaw === null ? null : typeof introRaw === 'string' ? introRaw : undefined,
    businessFields: record.businessFields,
    targets: record.targets,
  }
}
