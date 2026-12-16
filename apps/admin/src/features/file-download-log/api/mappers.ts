/**
 * 파일 다운로드 이력 — OpenAPI ↔ 도메인 매핑
 */

import {
  formatLogContainedPiiLabel,
  parseLogContainedPiiTypes,
} from '@/entities/file-download-log/lib/format-contained-pii'
import type {
  FileDownloadListFilter,
  FileDownloadListResult,
  FileDownloadLog,
} from '@/entities/file-download-log/model/types'
import { LOG_LIST_PAGE_SIZE } from '@/features/logs/shared/lib/list-page'
import { toNullableNumber, toNullableString } from '@/features/logs/shared/lib/nullable'
import type { ExportFileDownloadsParams } from '@/shared/api/generated/logs/schemas/exportFileDownloadsParams'
import type { FileDownloadLogItem } from '@/shared/api/generated/logs/schemas/fileDownloadLogItem'
import type { FileDownloadsParams } from '@/shared/api/generated/logs/schemas/fileDownloadsParams'
import type { PageResponseFileDownloadLogItem } from '@/shared/api/generated/logs/schemas/pageResponseFileDownloadLogItem'
import { localizeServerExportFileName } from './export-file-name'

export const LIST_PAGE_SIZE = LOG_LIST_PAGE_SIZE

export function toFileDownloadsParams(filter: FileDownloadListFilter): FileDownloadsParams {
  const params: FileDownloadsParams = {
    page: filter.page ?? 0,
    size: LIST_PAGE_SIZE,
  }
  const adminName = filter.userName?.trim()
  if (adminName) params.adminName = adminName
  const fileName = filter.fileName?.trim()
  if (fileName) params.fileName = fileName
  if (filter.from?.trim()) params.from = filter.from.trim()
  if (filter.to?.trim()) params.to = filter.to.trim()
  return params
}

export function toFileDownloadsExportParams(
  filter: FileDownloadListFilter,
): ExportFileDownloadsParams {
  const params: ExportFileDownloadsParams = {}
  const adminName = filter.userName?.trim()
  if (adminName) params.adminName = adminName
  const fileName = filter.fileName?.trim()
  if (fileName) params.fileName = fileName
  if (filter.from?.trim()) params.from = filter.from.trim()
  if (filter.to?.trim()) params.to = filter.to.trim()
  return params
}

function mapItem(row: FileDownloadLogItem): FileDownloadLog {
  const classificationStatus = toNullableString(row.classificationStatus)
  const containedPiiTypes = parseLogContainedPiiTypes(row.containedPiiTypes)
  return {
    id: String(row.id ?? ''),
    fileName: localizeServerExportFileName(row.originalName ?? ''),
    userName: row.adminName ?? '',
    downloadedAt: row.createdAt ?? '',
    ip: row.clientIp ?? '',
    downloadKind: row.downloadKind?.trim() ?? '',
    containedPiiTypes,
    containedPiiLabel: formatLogContainedPiiLabel(containedPiiTypes, classificationStatus),
    classificationStatus,
    deliveryStage: toNullableString(row.deliveryStage),
    exportedRowCount: toNullableNumber(row.exportedRowCount),
    subjectCount: toNullableNumber(row.subjectCount),
    reviewRequired: row.reviewRequired === true,
    sourceType: toNullableString(row.sourceType),
    sourceId: toNullableString(row.sourceId),
    traceId: toNullableString(row.traceId),
  }
}

export function mapFileDownloadsPageToDomain(
  response: PageResponseFileDownloadLogItem,
): FileDownloadListResult {
  const rows = (response.items ?? []).map(mapItem)
  return {
    rows,
    total: typeof response.totalCount === 'number' ? response.totalCount : rows.length,
  }
}
