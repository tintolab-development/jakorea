import type { PublicTextbookTarget } from '../api/types'

/** overview.targets + 목록/상세 응답 targets로 targetCode → 표시명 카탈로그 구성 */
export function buildTargetNameCatalog(
  primaryTargets: PublicTextbookTarget[] | undefined,
  extraTargets?: readonly PublicTextbookTarget[],
): Map<string, string> {
  const catalog = new Map<string, string>()
  for (const target of primaryTargets ?? []) {
    const code = target.targetCode?.trim()
    const name = target.targetName?.trim()
    if (code && name) catalog.set(code, name)
  }
  for (const target of extraTargets ?? []) {
    const code = target.targetCode?.trim()
    const name = target.targetName?.trim()
    if (!code || !name || catalog.has(code)) continue
    catalog.set(code, name)
  }
  return catalog
}