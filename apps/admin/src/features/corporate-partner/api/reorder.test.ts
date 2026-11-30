import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }))
vi.mock('@/shared/api/generated/sponsorship/sponsorship-api', () => ({
  getJAKoreaHomepageAdminAPISponsorshipSubset: () => api,
}))
vi.mock('./mappers', () => ({
  LIST_PAGE_SIZE: 50,
  mapSponsorResponseToDomain: (row: unknown) => row,
  mapSponsorListItemToDomain: (row: unknown) => row,
  toSponsorUpdateRequest: (current: { id: string }, patch: { sortOrder: number }, logoAssetId: number) =>
    ({ id: current.id, displayOrder: patch.sortOrder, logoAssetId }),
  toBulkDeleteRequest: vi.fn(),
  toPublishedToggleRequest: vi.fn(),
  toSponsorCreateRequest: vi.fn(),
  toSponsorListParams: vi.fn(),
}))
vi.mock('./upload-logo', () => ({ uploadSponsorLogoAsset: vi.fn() }))
vi.mock('@/shared/lib/admin-infinite-list', () => ({ toAdminListPage: vi.fn() }))
vi.mock('@/shared/lib/api-error-message', () => ({ isOptimisticLockConflictError: vi.fn() }))
import { reorderCorporatePartnersService } from './service'

describe('corporate partner reorder', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.get.mockImplementation(async (id: number) => ({
      id: String(id), sortOrder: id, logoAssetId: 100 + id,
    }))
    api.update.mockImplementation(async (id: number, body: { displayOrder: number; logoAssetId: number }) => ({
      id: String(id), sortOrder: body.displayOrder, logoAssetId: body.logoAssetId,
    }))
  })
  it.each([[1, 4], [4, 1], [2, 52]])('moves %i directly to global order %i', async (from, to) => {
    await reorderCorporatePartnersService({ movedId: String(from), overId: String(to) })
    expect(api.update).toHaveBeenCalledTimes(1)
    expect(api.update).toHaveBeenCalledWith(from, { id: String(from), displayOrder: to, logoAssetId: 100 + from })
  })
  it('does not replay a failed move', async () => {
    api.update.mockRejectedValueOnce(new Error('conflict'))
    await expect(reorderCorporatePartnersService({ movedId: '1', overId: '4' })).rejects.toThrow('conflict')
    expect(api.update).toHaveBeenCalledTimes(1)
  })
})
