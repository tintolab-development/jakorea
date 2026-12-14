import type { PublicWorldwideLinkResponse } from '../api/types.ts'

/** 푸터 관련 사이트 보기 — 표시 순서·라벨(기존 하드코딩과 동일) */
export const FOOTER_RELATED_SITE_SPECS = [
  { linkCode: 'JA_WORLDWIDE', label: 'JA Worldwide' },
  { linkCode: 'JA_AFRICA', label: 'JA Africa' },
  { linkCode: 'JA_AMERICAS', label: 'JA Americas' },
  { linkCode: 'JA_ASIA_PACIFIC', label: 'JA Asia Pacific' },
  { linkCode: 'JA_EUROPE', label: 'JA Europe' },
  { linkCode: 'JA_MENA', label: 'INJAZ Al-Arab' },
  { linkCode: 'JA_USA', label: 'Junior Achievement USA' },
] as const

export type FooterRelatedSiteItem = {
  linkCode: (typeof FOOTER_RELATED_SITE_SPECS)[number]['linkCode']
  label: string
  href: string | null
}

function asText(value: string | undefined | null): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** linkCode 기준 맵 — 중복 code는 응답 순서상 첫 항목만 사용 */
export function buildWorldwideLinksByCode(
  links: readonly PublicWorldwideLinkResponse[] | undefined,
): Map<string, PublicWorldwideLinkResponse> {
  const byCode = new Map<string, PublicWorldwideLinkResponse>()
  for (const link of links ?? []) {
    const code = asText(link.linkCode).toUpperCase()
    if (!code || byCode.has(code)) continue
    byCode.set(code, link)
  }
  return byCode
}

/** http(s) 절대 URL만 허용 — javascript:, data: 등 차단 */
export function resolveSafeHttpHref(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.href
  } catch {
    return null
  }
}

export function footerRelatedSitesFromSpecs(
  hrefByCode: ReadonlyMap<string, string | null>,
): FooterRelatedSiteItem[] {
  return FOOTER_RELATED_SITE_SPECS.map(spec => ({
    linkCode: spec.linkCode,
    label: spec.label,
    href: hrefByCode.get(spec.linkCode) ?? null,
  }))
}

export function mapWorldwideLinksToFooterRelatedSites(
  links: readonly PublicWorldwideLinkResponse[] | undefined,
): FooterRelatedSiteItem[] {
  const byCode = buildWorldwideLinksByCode(links)
  const hrefByCode = new Map<string, string | null>()
  for (const spec of FOOTER_RELATED_SITE_SPECS) {
    const row = byCode.get(spec.linkCode)
    const raw = asText(row?.externalUrl)
    hrefByCode.set(spec.linkCode, raw ? resolveSafeHttpHref(raw) : null)
  }
  return footerRelatedSitesFromSpecs(hrefByCode)
}

export function footerRelatedSitesPlaceholder(): FooterRelatedSiteItem[] {
  return FOOTER_RELATED_SITE_SPECS.map(spec => ({
    linkCode: spec.linkCode,
    label: spec.label,
    href: null,
  }))
}