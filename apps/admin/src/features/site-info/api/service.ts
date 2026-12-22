import type { SiteInfo, SiteInfoSaveInput } from '@/entities/site-info/model/types'
import { getJAKoreaHomepageAdminAPISiteSubset } from '@/shared/api/generated/site/site-api'
import { mapSiteSettingsResponseToDomain, toSiteSettingsUpdateRequest } from './mappers'
import { uploadSiteFaviconAsset, uploadSiteOgImageAsset } from './upload-site-assets'

function siteApi() {
  return getJAKoreaHomepageAdminAPISiteSubset()
}

/** BE: 저장 요청의 ogAssetId·faviconAssetId는 필수 — 이미지가 없으면 요청 전에 막는다. */
async function resolveOgAssetId(input: SiteInfoSaveInput): Promise<number> {
  if (input.ogImageFile) {
    return uploadSiteOgImageAsset(input.ogImageFile)
  }
  if (input.ogAssetId != null) {
    return input.ogAssetId
  }
  if (!input.ogImageUrl.trim()) {
    throw new Error('링크 공유용 이미지를 등록해 주세요.')
  }
  throw new Error('링크 공유용 이미지 asset이 없습니다. 이미지를 다시 등록해 주세요.')
}

async function resolveFaviconAssetId(input: SiteInfoSaveInput): Promise<number> {
  if (input.faviconFile) {
    return uploadSiteFaviconAsset(input.faviconFile)
  }
  if (input.faviconAssetId != null) {
    return input.faviconAssetId
  }
  if (!input.faviconUrl.trim()) {
    throw new Error('파비콘을 등록해 주세요.')
  }
  throw new Error('파비콘 asset이 없습니다. 이미지를 다시 등록해 주세요.')
}

export async function getSiteInfoService(): Promise<SiteInfo> {
  return mapSiteSettingsResponseToDomain(await siteApi().get1())
}

export async function saveSiteInfoService(input: SiteInfoSaveInput): Promise<SiteInfo> {
  const ogAssetId = await resolveOgAssetId(input)
  const faviconAssetId = await resolveFaviconAssetId(input)
  const updated = await siteApi().update1(
    toSiteSettingsUpdateRequest(input, input.version, ogAssetId, faviconAssetId),
  )
  return mapSiteSettingsResponseToDomain(updated)
}