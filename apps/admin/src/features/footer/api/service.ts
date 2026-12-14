import type {
  FooterAdminDoc,
  FooterOrgInfo,
  FooterOrgInfoSaveInput,
  FooterRelatedLogo,
  FooterRelatedLogoSaveInput,
  FooterTopMenu,
  FooterTopMenuPatch,
} from '@/entities/footer/model/types'
import { getJAKoreaHomepageAdminAPISiteSubset } from '@/shared/api/generated/site/site-api'
import {
  mapFooterAdminResponseToDomain,
  mapFooterMenusToDomain,
  mapFooterOrganizationToDomain,
  mapFooterPartnerToDomain,
  mapFooterPartnersToDomain,
  toFooterMenusUpdateRequest,
  toFooterOrganizationUpdateRequest,
  toFooterPartnerOrderRequest,
  toFooterPartnerUpdateRequest,
  feIdToPartnerId,
} from './mappers'
import { uploadFooterLogoAsset, uploadFooterPartnerLogoAsset } from './upload-footer-assets'

function siteApi() {
  return getJAKoreaHomepageAdminAPISiteSubset()
}

export async function getFooterAdminService(): Promise<FooterAdminDoc> {
  return mapFooterAdminResponseToDomain(await siteApi().get12())
}

async function resolveCurrentMenus(cached?: FooterTopMenu[]): Promise<FooterTopMenu[]> {
  if (cached && cached.length === 7) {
    return [...cached].sort((a, b) => a.sortOrder - b.sortOrder)
  }
  return (await getFooterAdminService()).topMenus
}

async function resolveCurrentPartners(cached?: FooterRelatedLogo[]): Promise<FooterRelatedLogo[]> {
  if (cached && cached.length === 4) {
    return [...cached].sort((a, b) => a.sortOrder - b.sortOrder)
  }
  return (await getFooterAdminService()).relatedLogos
}

function orderMenusByIds(rows: FooterTopMenu[], orderedIds: string[]): FooterTopMenu[] {
  const byId = new Map(rows.map(row => [row.id, row]))
  const ordered: FooterTopMenu[] = []
  for (const id of orderedIds) {
    const row = byId.get(id)
    if (row) {
      ordered.push(row)
      byId.delete(id)
    }
  }
  for (const row of byId.values()) {
    ordered.push(row)
  }
  return ordered.map((row, index) => ({ ...row, sortOrder: index + 1 }))
}

function orderPartnersByIds(rows: FooterRelatedLogo[], orderedIds: string[]): FooterRelatedLogo[] {
  const byId = new Map(rows.map(row => [row.id, row]))
  const ordered: FooterRelatedLogo[] = []
  for (const id of orderedIds) {
    const row = byId.get(id)
    if (row) {
      ordered.push(row)
      byId.delete(id)
    }
  }
  for (const row of byId.values()) {
    ordered.push(row)
  }
  return ordered.map((row, index) => ({ ...row, sortOrder: index + 1 }))
}

export async function listFooterTopMenusService(): Promise<FooterTopMenu[]> {
  return (await getFooterAdminService()).topMenus
}

export async function reorderFooterTopMenusService(
  orderedIds: string[],
  cachedRows?: FooterTopMenu[],
): Promise<FooterTopMenu[]> {
  const current = await resolveCurrentMenus(cachedRows)
  const next = orderMenusByIds(current, orderedIds)
  const updated = await siteApi().updateMenus(toFooterMenusUpdateRequest(next))
  return mapFooterMenusToDomain(updated)
}

export async function setFooterTopMenuActiveService(
  id: string,
  isActive: boolean,
  cachedRows?: FooterTopMenu[],
): Promise<FooterTopMenu[]> {
  const current = await resolveCurrentMenus(cachedRows)
  const index = current.findIndex(row => row.id === id)
  if (index < 0) throw new Error(`Footer top menu not found: ${id}`)
  const next = [...current]
  next[index] = { ...next[index]!, isActive }
  const updated = await siteApi().updateMenus(toFooterMenusUpdateRequest(next))
  return mapFooterMenusToDomain(updated)
}

export type SaveFooterTopMenusOptions = {
  patches: FooterTopMenuPatch[]
  cachedRows?: FooterTopMenu[]
  /** 링크 일괄 저장 시 편집 시작 7행 스냅샷(version·내부 링크 보존) */
  baselineRows?: FooterTopMenu[]
}

export async function saveFooterTopMenusService(
  input: SaveFooterTopMenusOptions | FooterTopMenuPatch[],
  cachedRowsLegacy?: FooterTopMenu[],
): Promise<FooterTopMenu[]> {
  const options: SaveFooterTopMenusOptions = Array.isArray(input)
    ? { patches: input, cachedRows: cachedRowsLegacy }
    : input
  const { patches, cachedRows, baselineRows } = options
  const base =
    baselineRows && baselineRows.length === 7
      ? baselineRows
      : await resolveCurrentMenus(cachedRows)
  const patchMap = new Map(patches.map(p => [p.id, p]))
  const next = base.map(row => {
    const patch = patchMap.get(row.id)
    if (!patch) return row
    return {
      ...row,
      linkUrl: row.isInternal ? row.linkUrl : patch.linkUrl.trim(),
    }
  })
  const updated = await siteApi().updateMenus(toFooterMenusUpdateRequest(next))
  return mapFooterMenusToDomain(updated)
}

export async function getFooterOrgInfoService(): Promise<FooterOrgInfo> {
  return (await getFooterAdminService()).orgInfo
}

async function resolveOrgLogoAssetId(input: FooterOrgInfoSaveInput): Promise<number> {
  if (input.logoFile) {
    return uploadFooterLogoAsset(input.logoFile)
  }
  if (input.logoAssetId != null) {
    return input.logoAssetId
  }
  if (input.logoUrl.trim()) {
    throw new Error('기관 로고는 필수입니다. 이미지를 등록해 주세요.')
  }
  throw new Error('기관 로고는 필수입니다. 이미지를 등록해 주세요.')
}

export async function saveFooterOrgInfoService(input: FooterOrgInfoSaveInput): Promise<FooterOrgInfo> {
  const logoAssetId = await resolveOrgLogoAssetId(input)
  if (logoAssetId == null) {
    throw new Error('LOGO_REQUIRED')
  }
  const updated = await siteApi().updateOrganization(
    toFooterOrganizationUpdateRequest(input, input.version, logoAssetId),
  )
  return mapFooterOrganizationToDomain(updated)
}

export async function listFooterRelatedLogosService(): Promise<FooterRelatedLogo[]> {
  return (await getFooterAdminService()).relatedLogos
}

export async function reorderFooterRelatedLogosService(
  orderedIds: string[],
  cachedRows?: FooterRelatedLogo[],
): Promise<FooterRelatedLogo[]> {
  const current = await resolveCurrentPartners(cachedRows)
  const next = orderPartnersByIds(current, orderedIds)
  const updated = await siteApi().reorderPartners(toFooterPartnerOrderRequest(next))
  return mapFooterPartnersToDomain(updated)
}

export async function setFooterRelatedLogoActiveService(
  id: string,
  isActive: boolean,
  cachedRows?: FooterRelatedLogo[],
): Promise<FooterRelatedLogo> {
  const current = await resolveCurrentPartners(cachedRows)
  const row = current.find(item => item.id === id)
  if (!row) throw new Error(`Footer partner not found: ${id}`)
  if (isActive && (!row.name.trim() || !row.logoAssetId)) {
    throw new Error('사용하려면 기관명과 로고가 필요합니다.')
  }
  const updated = await siteApi().updatePartner(
    row.partnerId,
    toFooterPartnerUpdateRequest({ ...row, isActive }, row.logoAssetId),
  )
  const mapped = mapFooterPartnerToDomain(updated)
  if (!mapped) throw new Error('Footer partner response mapping failed')
  return mapped
}

async function resolvePartnerLogoAssetId(
  input: FooterRelatedLogoSaveInput,
): Promise<number | undefined> {
  if (input.logoFile) {
    return uploadFooterPartnerLogoAsset(input.logoFile)
  }
  if (input.logoAssetId != null) {
    return input.logoAssetId
  }
  if (!input.logoUrl.trim()) {
    return undefined
  }
  throw new Error('유관기관 로고 asset이 없습니다. 이미지를 다시 등록해 주세요.')
}

export async function saveFooterRelatedLogoService(
  input: FooterRelatedLogoSaveInput,
): Promise<FooterRelatedLogo> {
  const partnerId = input.partnerId ?? feIdToPartnerId(input.id)
  const logoAssetId = await resolvePartnerLogoAssetId(input)
  const next: FooterRelatedLogo = {
    id: input.id,
    partnerId,
    sortOrder: 0,
    isActive: input.isActive,
    name: input.name,
    linkUrl: input.linkUrl,
    logoUrl: input.logoUrl,
    logoFileName: input.logoFileName,
    logoAssetId,
    version: input.version,
    hasContent: Boolean(input.name.trim() || input.logoUrl.trim()),
  }
  const updated = await siteApi().updatePartner(
    partnerId,
    toFooterPartnerUpdateRequest(next, logoAssetId),
  )
  const mapped = mapFooterPartnerToDomain(updated)
  if (!mapped) throw new Error('Footer partner response mapping failed')
  return mapped
}
