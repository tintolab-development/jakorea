import type { GlobalValue, GlobalValueKey } from '@/entities/global-value/model/types'
import type { GlobalValueResponse } from '@/shared/api/generated/ja-korea/schemas/globalValueResponse'
import { assertGlobalValueApiResponses } from './global-value-api-contract.ts'

const ITEM_CODE_TO_KEY: Record<string, GlobalValueKey> = {
  VALUE_1: 'value_1',
  VALUE_2: 'value_2',
  VALUE_3: 'value_3',
  VALUE_4: 'value_4',
  VALUE_5: 'value_5',
  VALUE_6: 'value_6',
}

/** assertGlobalValueApiResponses 통과 후에만 호출 */
export function mapValidatedGlobalValueResponseToDomain(row: GlobalValueResponse): GlobalValue {
  const itemCode = row.itemCode!
  const key = ITEM_CODE_TO_KEY[itemCode]!
  return {
    id: String(row.id),
    key,
    sortOrder: row.displayOrder!,
    isActive: row.enabled!,
    mainText: row.mainText ?? '',
    subText: row.subText ?? '',
    iconKey: key,
    updatedAt: row.updatedAt ?? '',
    version: row.version!,
  }
}

export function mapValidatedGlobalValueResponses(
  rows: readonly GlobalValueResponse[],
): GlobalValue[] {
  assertGlobalValueApiResponses(rows)
  return [...rows]
    .map(mapValidatedGlobalValueResponseToDomain)
    .sort((a, b) => a.sortOrder - b.sortOrder)
}