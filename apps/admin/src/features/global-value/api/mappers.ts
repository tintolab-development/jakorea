import type { GlobalValue } from '@/entities/global-value/model/types'
import type { GlobalValueBulkRequest } from '@/shared/api/generated/ja-korea/schemas/globalValueBulkRequest'

export { mapValidatedGlobalValueResponseToDomain as mapGlobalValueResponseToDomain } from './global-value-response-mapper'
export { mapValidatedGlobalValueResponses } from './global-value-response-mapper'

export function toGlobalValueBulkRequest(rows: GlobalValue[]): GlobalValueBulkRequest {
  return {
    items: rows.map(row => ({
      id: Number(row.id),
      mainText: row.mainText.trim() || undefined,
      subText: row.subText.trim() || undefined,
      enabled: row.isActive,
      displayOrder: row.sortOrder,
      version: row.version,
    })),
  }
}