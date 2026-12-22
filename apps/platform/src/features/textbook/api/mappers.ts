import {
  EDUCATION_LEVEL_LABELS,
  isEducationLevelKey,
  type EducationLevelKey,
} from '../../../shared/lib/education-level-colors.ts'
import type {
  TextbookContent,
  TextbookLevelEntry,
  TextbookThemeKey,
  TextbookThemeSection,
} from '../model/types'
import { mapPublicTextbookListThumbnail } from '../lib/list-thumbnail.ts'
import { buildDirectoryRows } from '../lib/build-directory-rows.ts'
import type { TargetNameCatalog } from '../lib/target-name-catalog.ts'
import type { PublicTextbookBusinessField, PublicTextbookDetail, PublicTextbookListItem } from './types'

const FIELD_CODE_TO_THEME: Record<string, TextbookThemeKey> = {
  CAREER_EMPLOYMENT: 'career',
  ECONOMICS_FINANCE: 'economy',
  ENTREPRENEURSHIP: 'entrepreneurship',
  DIGITAL_LITERACY: 'digital',
}

const TARGET_CODE_TO_LEVEL: Record<string, EducationLevelKey> = {
  PRESCHOOL: 'preschool',
  ELEMENTARY: 'elementary',
  MIDDLE_SCHOOL: 'middle',
  HIGH_SCHOOL: 'high',
  ADULT: 'adult',
  NOTICE: 'notice',
}

const NOTICE_LEVEL_LABEL = EDUCATION_LEVEL_LABELS.notice

function themeFromField(code: string | undefined): TextbookThemeKey | null {
  if (!code) return null
  return FIELD_CODE_TO_THEME[code] ?? null
}

function levelFromTargetCode(code: string | undefined): EducationLevelKey | null {
  const trimmed = code?.trim()
  if (!trimmed) return null
  if (TARGET_CODE_TO_LEVEL[trimmed]) return TARGET_CODE_TO_LEVEL[trimmed]
  const lower = trimmed.toLowerCase()
  return isEducationLevelKey(lower) ? lower : null
}

function resolveTargetDisplayName(
  target: NonNullable<PublicTextbookListItem['targets']>[number],
  level: EducationLevelKey,
  targetNameCatalog: TargetNameCatalog | undefined,
  rowUpdatedAt: number,
): string {
  const code = target.targetCode?.trim()
  const responseName = target.targetName?.trim()
  const catalogEntry = code ? targetNameCatalog?.get(code) : undefined
  if (catalogEntry && catalogEntry.updatedAt > rowUpdatedAt) {
    return catalogEntry.name
  }
  if (responseName) return responseName
  if (catalogEntry) return catalogEntry.name
  return EDUCATION_LEVEL_LABELS[level]
}

/** 서버 displayOrder 순, 중복 제거. 없으면 안내사항 */
function levelEntriesFromTargets(
  targets: PublicTextbookListItem['targets'],
  targetNameCatalog: TargetNameCatalog | undefined,
  rowUpdatedAt: number,
): TextbookLevelEntry[] {
  const ordered = (targets ?? [])
    .map((target, index) => ({ target, index }))
    .sort((a, b) => {
      const order =
        (a.target.displayOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.target.displayOrder ?? Number.MAX_SAFE_INTEGER)
      return order !== 0 ? order : a.index - b.index
    })
  const entries: TextbookLevelEntry[] = []
  for (const { target } of ordered) {
    const level = levelFromTargetCode(target.targetCode)
    if (!level || entries.some(entry => entry.key === level)) continue
    entries.push({
      key: level,
      displayName: resolveTargetDisplayName(target, level, targetNameCatalog, rowUpdatedAt),
    })
  }
  return entries.length > 0
    ? entries
    : [{ key: 'notice', displayName: NOTICE_LEVEL_LABEL }]
}

function sessionSummary(unitCount: number, sessionDescription: string): string {
  if (unitCount > 0 && sessionDescription) {
    return `총 ${unitCount}단원 (${sessionDescription})`
  }
  if (unitCount > 0) return `총 ${unitCount}단원`
  return sessionDescription
}

function normalizeBusinessFieldDescription(description: string | undefined): string | undefined {
  const normalized = description?.trim()
  if (!normalized) return undefined
  return normalized.replaceAll('창엽 역량', '창업 역량')
}

function targetTagsFromRow(
  row: PublicTextbookListItem,
  targetNameCatalog: TargetNameCatalog | undefined,
  rowUpdatedAt: number,
): { tags: string[]; modalTags: TextbookContent['modalTags'] } {
  const entries = levelEntriesFromTargets(row.targets, targetNameCatalog, rowUpdatedAt)
  const targetNames = entries
    .filter(entry => entry.key !== 'notice')
    .map(entry => entry.displayName)
  const fieldName = row.businessField?.displayName?.trim()
  const effect = row.educationEffect?.trim()
  const tags = [
    ...(targetNames.length > 0 ? [targetNames.join(', ')] : []),
    ...(fieldName ? [fieldName] : []),
  ]
  const modalTags = [
    ...targetNames.map(label => ({ label, icon: 'target' as const })),
    ...(fieldName ? [{ label: fieldName, icon: 'category' as const }] : []),
    ...(effect ? [{ label: effect, icon: 'skill' as const }] : []),
  ]
  return { tags, modalTags }
}

export function mapPublicTextbookListItem(
  row: PublicTextbookListItem,
  targetNameCatalog?: TargetNameCatalog,
  rowUpdatedAt = 0,
): TextbookContent | null {
  if (row.id == null) return null
  const title = row.textbookName?.trim()
  if (!title) return null
  const theme = themeFromField(row.businessField?.fieldCode)
  if (!theme) return null
  const unitCount = row.unitCount && row.unitCount > 0 ? row.unitCount : 0
  const unitSessionText = row.sessionDescription?.trim() || undefined
  const levelEntries = levelEntriesFromTargets(row.targets, targetNameCatalog, rowUpdatedAt)
  const { tags, modalTags } = targetTagsFromRow(row, targetNameCatalog, rowUpdatedAt)
  return {
    id: String(row.id),
    title,
    description: row.description?.trim() || '',
    thumbnailUrl: row.thumbnailUrl?.trim() || undefined,
    listThumbnail: mapPublicTextbookListThumbnail(row),
    theme,
    levelEntries,
    tags,
    modalTags,
    sessionSummary: sessionSummary(unitCount, unitSessionText ?? ''),
    unitCount,
    unitSessionText,
    fieldDescription: normalizeBusinessFieldDescription(row.businessField?.description),
    units: [],
  }
}

export function mapPublicTextbookList(
  items: PublicTextbookListItem[] | undefined,
  targetNameCatalog?: TargetNameCatalog,
  rowUpdatedAt = 0,
): TextbookContent[] {
  return (items ?? [])
    .map(item => mapPublicTextbookListItem(item, targetNameCatalog, rowUpdatedAt))
    .filter((row): row is TextbookContent => row != null)
}

export function mergePublicTextbookDetail(
  base: TextbookContent,
  detail: PublicTextbookDetail | undefined,
  targetNameCatalog?: TargetNameCatalog,
  rowUpdatedAt = 0,
): TextbookContent {
  if (!detail) return base
  const unitCount = detail.unitCount && detail.unitCount > 0 ? detail.unitCount : base.unitCount
  const unitSessionText = detail.sessionDescription?.trim() || base.unitSessionText
  const unitIntroHtml = detail.unitIntroHtml?.trim() || base.unitIntroHtml
  const detailTargetsProvided = detail.targets !== undefined && detail.targets !== null
  const levelEntries = detailTargetsProvided
    ? levelEntriesFromTargets(detail.targets, targetNameCatalog, rowUpdatedAt)
    : base.levelEntries
  const { tags, modalTags } = detailTargetsProvided
    ? targetTagsFromRow(
        { ...detail, targets: detail.targets ?? [] },
        targetNameCatalog,
        rowUpdatedAt,
      )
    : { tags: base.tags, modalTags: base.modalTags }
  return {
    ...base,
    description: detail.description?.trim() || base.description,
    thumbnailUrl: detail.thumbnailUrl?.trim() || base.thumbnailUrl,
    unitCount,
    unitSessionText,
    unitIntroHtml,
    levelEntries,
    tags,
    modalTags,
    sessionSummary: sessionSummary(unitCount, unitSessionText ?? ''),
  }
}

/** 딥링크 등 목록 row 없이 상세만 있을 때 */
export function mapPublicTextbookDetail(
  detail: PublicTextbookDetail,
  targetNameCatalog?: TargetNameCatalog,
  rowUpdatedAt = 0,
): TextbookContent | null {
  const base = mapPublicTextbookListItem(detail, targetNameCatalog, rowUpdatedAt)
  if (!base) return null
  return mergePublicTextbookDetail(base, detail, targetNameCatalog, rowUpdatedAt)
}

function sortedOverviewBusinessFields(
  fields: PublicTextbookBusinessField[] | undefined,
): PublicTextbookBusinessField[] {
  return (fields ?? [])
    .map((field, index) => ({ field, index }))
    .sort((a, b) => {
      const order =
        (a.field.displayOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.field.displayOrder ?? Number.MAX_SAFE_INTEGER)
      return order !== 0 ? order : a.index - b.index
    })
    .map(({ field }) => field)
}

/**
 * 목록 탭 이름을 공개 개요의 사업분야명(displayName)으로 바꾼다. Admin에서 이름을 바꾸면 탭에도 보인다.
 * 탭 키·순서는 그대로 두고, 구분은 fieldCode로 한다. 개요가 없거나 이름이 비면 기본 이름을 쓴다.
 */
export function withBusinessFieldTabLabels<T extends { key: string; label: string }>(
  tabs: readonly T[],
  businessFields: PublicTextbookBusinessField[] | undefined,
): T[] {
  const labelByTheme = new Map<string, string>()
  for (const field of businessFields ?? []) {
    const theme = themeFromField(field.fieldCode)
    const name = field.displayName?.trim()
    if (theme && name) labelByTheme.set(theme, name)
  }
  return tabs.map(tab => {
    const label = labelByTheme.get(tab.key)
    return label ? { ...tab, label } : tab
  })
}

export function buildThemeSections(
  items: TextbookContent[],
  businessFields: PublicTextbookBusinessField[] | undefined,
): TextbookThemeSection[] {
  const fields = sortedOverviewBusinessFields(businessFields)
  if (fields.length === 0) {
    return []
  }
  return fields.flatMap(field => {
    const theme = themeFromField(field.fieldCode)
    if (!theme) return []
    const rows = items.filter(item => item.theme === theme)
    const description = normalizeBusinessFieldDescription(field.description) ?? ''
    const notice = field.notice?.trim() || undefined
    const hasOverviewContent = Boolean(description || notice)
    if (rows.length === 0 && !hasOverviewContent) return []
    const title = field.displayName?.trim() || theme
    return [
      {
        key: theme,
        title,
        description,
        notice,
        rows: buildDirectoryRows(rows),
      },
    ]
  })
}
