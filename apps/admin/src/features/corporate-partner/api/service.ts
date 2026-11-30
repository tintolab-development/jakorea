import axios from 'axios';
import type { CorporatePartner, CorporatePartnerCreateInput, CorporatePartnerListFilter, CorporatePartnerListResult, CorporatePartnerUpdateInput, } from '@/entities/corporate-partner/model/types';
import { getJAKoreaHomepageAdminAPISponsorshipSubset } from '@/shared/api/generated/sponsorship/sponsorship-api';
import { isOptimisticLockConflictError } from '@/shared/lib/api-error-message';
import { toAdminListPage, type AdminListPage } from '@/shared/lib/admin-infinite-list';
import { LIST_PAGE_SIZE, mapSponsorListItemToDomain, mapSponsorResponseToDomain, toBulkDeleteRequest, toPublishedToggleRequest, toSponsorCreateRequest, toSponsorListParams, toSponsorUpdateRequest, } from './mappers';
import { uploadSponsorLogoAsset } from './upload-logo';
function sponsorshipApi() {
    return getJAKoreaHomepageAdminAPISponsorshipSubset();
}
/** list 응답에 logoAssetId가 없어 reorder/update 시 detail GET을 줄이기 위한 메모리 캐시 */
const logoAssetIdByPartnerId = new Map<string, number>();
function rememberLogoAssetId(partner: Pick<CorporatePartner, 'id' | 'logoAssetId'>) {
    if (partner.logoAssetId != null && partner.id) {
        logoAssetIdByPartnerId.set(partner.id, partner.logoAssetId);
    }
}
function logoAssetIdFromCache(id: string): number | undefined {
    return logoAssetIdByPartnerId.get(id);
}
function sortPartnersByOrder(rows: CorporatePartner[]): CorporatePartner[] {
    return [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
}
function isSponsorLockConflict(error: unknown): boolean {
    if (isOptimisticLockConflictError(error))
        return true;
    return axios.isAxiosError(error) && error.response?.status === 409;
}
async function listRemotePartners(filter?: CorporatePartnerListFilter): Promise<CorporatePartnerListResult> {
    const response = await sponsorshipApi().list2(toSponsorListParams(filter));
    return {
        items: sortPartnersByOrder((response.items ?? []).map(mapSponsorListItemToDomain)),
        totalCount: response.totalCount ?? response.items?.length ?? 0,
    };
}
export async function getCorporatePartnerById(id: string): Promise<CorporatePartner> {
    return getRemotePartner(id);
}
async function getRemotePartner(id: string): Promise<CorporatePartner> {
    const numericId = Number(id);
    if (!Number.isFinite(numericId) || numericId <= 0) {
        throw new Error(`Corporate partner not found: ${id}`);
    }
    const mapped = mapSponsorResponseToDomain(await sponsorshipApi().get(numericId));
    rememberLogoAssetId(mapped);
    return mapped;
}
async function resolveLogoAssetIdForCreate(input: CorporatePartnerCreateInput): Promise<number> {
    if (input.logoFile) {
        return uploadSponsorLogoAsset(input.logoFile);
    }
    if (input.logoAssetId != null) {
        return input.logoAssetId;
    }
    throw new Error('LOGO_REQUIRED');
}
async function resolveLogoAssetIdForUpdate(current: CorporatePartner, patch: CorporatePartnerUpdateInput): Promise<number> {
    if (patch.logoFile) {
        return uploadSponsorLogoAsset(patch.logoFile);
    }
    if (patch.logoAssetId != null) {
        return patch.logoAssetId;
    }
    if (current.logoAssetId != null) {
        return current.logoAssetId;
    }
    const cached = logoAssetIdFromCache(current.id);
    if (cached != null)
        return cached;
    const detail = await getRemotePartner(current.id);
    if (detail.logoAssetId == null) {
        throw new Error('LOGO_REQUIRED');
    }
    return detail.logoAssetId;
}
function resolveCurrentRow(id: string, cachedRows?: CorporatePartner[]): CorporatePartner | undefined {
    return cachedRows?.find(row => row.id === id);
}
export async function listCorporatePartnersPageService(filter: CorporatePartnerListFilter | undefined, page: number): Promise<AdminListPage<CorporatePartner>> {
    const response = await sponsorshipApi().list2(toSponsorListParams({ ...filter, page }));
    const items = sortPartnersByOrder((response.items ?? []).map(mapSponsorListItemToDomain));
    return toAdminListPage(items, page, response);
}
export async function countCorporatePartnersService(): Promise<number> {
    const response = await listRemotePartners();
    return response.totalCount;
}
export async function createCorporatePartnerService(input: CorporatePartnerCreateInput): Promise<CorporatePartner> {
    const name = input.name.trim();
    if (!name)
        throw new Error('NAME_REQUIRED');
    const logoAssetId = await resolveLogoAssetIdForCreate(input);
    const created = await sponsorshipApi().create3(toSponsorCreateRequest(input, logoAssetId));
    const mapped = mapSponsorResponseToDomain(created);
    rememberLogoAssetId(mapped);
    return mapped;
}
async function putSponsorUpdate(id: string, current: CorporatePartner, patch: CorporatePartnerUpdateInput, logoAssetId: number): Promise<CorporatePartner> {
    try {
        const updated = await sponsorshipApi().update(Number(id), toSponsorUpdateRequest(current, patch, logoAssetId));
        const mapped = mapSponsorResponseToDomain(updated);
        rememberLogoAssetId(mapped);
        return mapped;
    }
    catch (error) {
        if (!isSponsorLockConflict(error))
            throw error;
        const fresh = await getRemotePartner(id);
        const nextLogo = await resolveLogoAssetIdForUpdate(fresh, patch);
        const retried = await sponsorshipApi().update(Number(id), toSponsorUpdateRequest(fresh, patch, nextLogo));
        const mapped = mapSponsorResponseToDomain(retried);
        rememberLogoAssetId(mapped);
        return mapped;
    }
}
export async function updateCorporatePartnerService(id: string, patch: CorporatePartnerUpdateInput, cachedRows?: CorporatePartner[]): Promise<CorporatePartner> {
    const current = resolveCurrentRow(id, cachedRows) ?? (await getRemotePartner(id));
    const logoAssetId = await resolveLogoAssetIdForUpdate(current, patch);
    return putSponsorUpdate(id, current, patch, logoAssetId);
}
export async function removeCorporatePartnersService(ids: string[], cachedRows?: CorporatePartner[]): Promise<void> {
    if (ids.length === 0)
        return;
    const idSet = new Set(ids);
    let rows = (cachedRows ?? []).filter(row => idSet.has(row.id));
    if (rows.length === 0) {
        const listed = await listRemotePartners();
        rows = listed.items.filter(row => idSet.has(row.id));
    }
    if (rows.length === 0)
        return;
    await sponsorshipApi().delete1(toBulkDeleteRequest(rows));
    return;
}
/**
 * DnD의 실제 이동 행과 drop 대상 행을 사용한다. 페이지/필터에서 표시되는
 * 인덱스가 아니라 서버의 전역 displayOrder가 목표 순서다.
 * 순서 충돌 시 재시도하지 않고 목록을 새로 조회한다.
 */
export async function reorderCorporatePartnersService(move: { movedId: string; overId: string }): Promise<CorporatePartner> {
    if (move.movedId === move.overId) {
        return getRemotePartner(move.movedId);
    }
    const [moving, target] = await Promise.all([
        getRemotePartner(move.movedId),
        getRemotePartner(move.overId),
    ]);
    if (moving.logoAssetId == null) {
        throw new Error('LOGO_REQUIRED');
    }
    if (!Number.isSafeInteger(target.sortOrder) || target.sortOrder < 1) {
        throw new Error('SPONSORSHIP_ORDER_CONFLICT');
    }
    const updated = await sponsorshipApi().update(
        Number(moving.id),
        toSponsorUpdateRequest(moving, { sortOrder: target.sortOrder }, moving.logoAssetId),
    );
    const mapped = mapSponsorResponseToDomain(updated);
    rememberLogoAssetId(mapped);
    return mapped;
}
export async function setCorporatePartnerPublicService(id: string, isPublic: boolean, cachedRows?: CorporatePartner[]): Promise<CorporatePartner> {
    const current = resolveCurrentRow(id, cachedRows) ?? (await getRemotePartner(id));
    const updated = await sponsorshipApi().toggle(Number(id), toPublishedToggleRequest(current, isPublic));
    const mapped = mapSponsorResponseToDomain(updated);
    rememberLogoAssetId(mapped);
    return mapped;
}
