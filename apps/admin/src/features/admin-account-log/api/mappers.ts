/**
 * 관리자 계정 처리 이력 — OpenAPI ↔ 도메인 매핑
 */

import type {
  AdminAccountListFilter,
  AdminAccountListResult,
  AdminAccountLog,
} from '@/entities/admin-account-log/model/types'
import { LOG_LIST_PAGE_SIZE } from '@/features/logs/shared/lib/list-page'
import { toNullableNumber, toNullableString, toStringList } from '@/features/logs/shared/lib/nullable'
import type { AdminAccountActionLogItem } from '@/shared/api/generated/logs/schemas/adminAccountActionLogItem'
import type { AdminAccountActionsParams } from '@/shared/api/generated/logs/schemas/adminAccountActionsParams'
import type { ExportAdminAccountActionsParams } from '@/shared/api/generated/logs/schemas/exportAdminAccountActionsParams'
import type { PageResponseAdminAccountActionLogItem } from '@/shared/api/generated/logs/schemas/pageResponseAdminAccountActionLogItem'

export const LIST_PAGE_SIZE = LOG_LIST_PAGE_SIZE

export function toAdminAccountActionsParams(
  filter: AdminAccountListFilter,
): AdminAccountActionsParams {
  const params: AdminAccountActionsParams = {
    page: filter.page ?? 0,
    size: LIST_PAGE_SIZE,
  }
  const name = filter.name?.trim()
  if (name) params.name = name
  const loginId = filter.loginId?.trim()
  if (loginId) params.loginId = loginId
  const targetName = filter.targetName?.trim()
  if (targetName) params.targetName = targetName
  const targetLoginId = filter.targetLoginId?.trim()
  if (targetLoginId) params.targetLoginId = targetLoginId
  if (filter.actionType) params.actionType = filter.actionType
  if (filter.from?.trim()) params.from = filter.from.trim()
  if (filter.to?.trim()) params.to = filter.to.trim()
  return params
}

export function toAdminAccountActionsExportParams(
  filter: AdminAccountListFilter,
): ExportAdminAccountActionsParams {
  const params: ExportAdminAccountActionsParams = {}
  const name = filter.name?.trim()
  if (name) params.name = name
  const loginId = filter.loginId?.trim()
  if (loginId) params.loginId = loginId
  const targetName = filter.targetName?.trim()
  if (targetName) params.targetName = targetName
  const targetLoginId = filter.targetLoginId?.trim()
  if (targetLoginId) params.targetLoginId = targetLoginId
  if (filter.actionType) params.actionType = filter.actionType
  if (filter.from?.trim()) params.from = filter.from.trim()
  if (filter.to?.trim()) params.to = filter.to.trim()
  return params
}

function mapItem(row: AdminAccountActionLogItem): AdminAccountLog {
  return {
    id: String(row.id ?? ''),
    name: row.name ?? '',
    loginId: row.loginId ?? '',
    actionType: row.actionType?.trim() ?? '',
    processedAt: row.processedAt ?? '',
    ip: row.ip ?? '',
    evidenceVersion: toNullableNumber(row.evidenceVersion),
    recordType: toNullableString(row.recordType),
    sourceEventId: toNullableNumber(row.sourceEventId),
    actorAdminId: toNullableNumber(row.actorAdminId),
    targetAdminId: toNullableNumber(row.targetAdminId),
    targetName: toNullableString(row.targetName),
    targetLoginId: toNullableString(row.targetLoginId),
    beforeRoleCode: toNullableString(row.beforeRoleCode),
    afterRoleCode: toNullableString(row.afterRoleCode),
    beforeStatus: toNullableString(row.beforeStatus),
    afterStatus: toNullableString(row.afterStatus),
    beforeHomepagePermissions: toStringList(row.beforeHomepagePermissions),
    afterHomepagePermissions: toStringList(row.afterHomepagePermissions),
    changedFields: toStringList(row.changedFields),
    traceId: toNullableString(row.traceId),
  }
}

export function mapAdminAccountActionsPageToDomain(
  response: PageResponseAdminAccountActionLogItem,
): AdminAccountListResult {
  const rows = (response.items ?? []).map(mapItem)
  return {
    rows,
    total: typeof response.totalCount === 'number' ? response.totalCount : rows.length,
  }
}
