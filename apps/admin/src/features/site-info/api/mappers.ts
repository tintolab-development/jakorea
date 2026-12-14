import type { SiteInfo, SiteInfoSaveInput } from '@/entities/site-info/model/types'
import type { SiteSettingsResponse } from '@/shared/api/generated/site/schemas/siteSettingsResponse'
import type { SiteSettingsUpdateRequest } from '@/shared/api/generated/site/schemas/siteSettingsUpdateRequest'

export function mapSiteSettingsResponseToDomain(row: SiteSettingsResponse): SiteInfo {
  const og = row.ogImage
  const favicon = row.favicon
  return {
    siteName: row.siteName ?? '',
    siteDescription: row.seoMetaDescription ?? '',
    ogImageUrl: og?.publicUrl ?? '',
    ogImageFileName: og?.originalName,
    ogAssetId: og?.assetId,
    faviconUrl: favicon?.publicUrl ?? '',
    faviconFileName: favicon?.originalName,
    faviconAssetId: favicon?.assetId,
    updatedAt: '',
    version: row.version ?? 0,
  }
}

export function toSiteSettingsUpdateRequest(
  input: SiteInfoSaveInput,
  version: number,
  ogAssetId: number | undefined,
  faviconAssetId: number | undefined,
): SiteSettingsUpdateRequest {
  return {
    siteName: input.siteName.trim(),
    // BE #69: 소개글과 두 이미지 asset ID는 저장 시 필수(기존 조회의 null은 허용).
    seoMetaDescription: input.siteDescription.trimEnd() || undefined,
    ogAssetId,
    faviconAssetId,
    version,
  }
}
