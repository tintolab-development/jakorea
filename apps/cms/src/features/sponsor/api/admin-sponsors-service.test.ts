import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'

vi.mock('@/entities/user/api/auth-service', () => ({
  hasRemoteAdminJwt: () => true,
}))

vi.mock('@/shared/config/real-api-modules', () => ({
  isRealApiModuleEnabled: () => true,
}))

vi.mock('@/features/sponsor/api/sponsor-logo-upload', () => ({
  uploadSponsorLogoFile: vi.fn(),
}))

const sponsorsApiMocks = vi.hoisted(() => ({
  createSponsorRemote: vi.fn(),
  fetchSponsorRemote: vi.fn(),
  fetchSponsorContactsRemote: vi.fn(),
  fetchYearlyBusinessesRemote: vi.fn(),
  addYearlyBusinessRemote: vi.fn(),
  bulkDeleteSponsorContactsRemote: vi.fn(),
  bulkDeleteSponsorProgramHistoriesRemote: vi.fn(),
  updateYearlyBusinessRemote: vi.fn(),
  updateSponsorContactRemote: vi.fn(),
  updateSponsorRemote: vi.fn(),
}))

vi.mock('@/features/sponsor/api/sponsors-api-client', () => sponsorsApiMocks)

import { uploadSponsorLogoFile } from '@/features/sponsor/api/sponsor-logo-upload'
import {
  addYearlyBusinessRemote,
  bulkDeleteSponsorContactsRemote,
  bulkDeleteSponsorProgramHistoriesRemote,
  createSponsorRemote,
  fetchSponsorContactsRemote,
  fetchSponsorRemote,
  fetchYearlyBusinessesRemote,
  updateSponsorRemote,
  updateSponsorContactRemote,
  updateYearlyBusinessRemote,
} from '@/features/sponsor/api/sponsors-api-client'
import {
  createSponsor,
  SponsorLogoRegistrationError,
  SponsorCreationUnconfirmedError,
  sponsorCreateAttemptKey,
  deleteSponsorContacts,
  deleteSponsorProgramHistories,
  getSponsorContacts,
  getSponsorDetail,
  getSponsorYearlyBusinesses,
  saveSponsorYearlyBusinesses,
  updateSponsorContact,
} from './admin-sponsors-service'

const fetchSponsorRemoteMock = vi.mocked(fetchSponsorRemote)
const fetchSponsorContactsRemoteMock = vi.mocked(fetchSponsorContactsRemote)
const fetchYearlyBusinessesRemoteMock = vi.mocked(fetchYearlyBusinessesRemote)
const addYearlyBusinessRemoteMock = vi.mocked(addYearlyBusinessRemote)
const bulkDeleteSponsorContactsRemoteMock = vi.mocked(bulkDeleteSponsorContactsRemote)
const bulkDeleteSponsorProgramHistoriesRemoteMock = vi.mocked(
  bulkDeleteSponsorProgramHistoriesRemote
)
const updateYearlyBusinessRemoteMock = vi.mocked(updateYearlyBusinessRemote)
const updateSponsorContactRemoteMock = vi.mocked(updateSponsorContactRemote)
const createSponsorRemoteMock = vi.mocked(createSponsorRemote)
const updateSponsorRemoteMock = vi.mocked(updateSponsorRemote)
const uploadSponsorLogoFileMock = vi.mocked(uploadSponsorLogoFile)

describe('createSponsor', () => {
  const createPayload = (logoFiles: File[]) => ({
    nameDisplayKo: '후원사',
    nameDisplayEn: 'Sponsor',
    organizationKind: 'corporate' as const,
    businessNumber: '',
    sponsorshipStartDate: '2026-09-17T00:00:00.000Z',
    sponsorshipStatus: 'active' as const,
    executives: '',
    district: '',
    detailAddress: '',
    homepageUrl: '',
    securityMemo: '',
    logoFiles,
  })
  const existingSponsor = {
    id: '10',
    name: '후원사',
    createdAt: '2026-09-17T00:00:00Z',
    updatedAt: '2026-09-17T00:00:00Z',
  }
  const validLogo = () => new File(['logo'], 'sponsor.png', { type: 'image/png' })

  beforeEach(() => {
    createSponsorRemoteMock.mockReset()
    updateSponsorRemoteMock.mockReset()
    uploadSponsorLogoFileMock.mockReset()
  })

  it('생성된 후원사 id로 로고를 업로드하고 logoFileIds를 PATCH한다', async () => {
    const logoA = new File(['logo'], 'sponsor-a.png', { type: 'image/png' })
    const logoB = new File(['logo'], 'sponsor-b.png', { type: 'image/png' })
    createSponsorRemoteMock.mockResolvedValue({
      id: '10',
      name: '후원사',
      createdAt: '2026-09-17T00:00:00Z',
      updatedAt: '2026-09-17T00:00:00Z',
    })
    uploadSponsorLogoFileMock.mockResolvedValueOnce(301).mockResolvedValueOnce(302)
    updateSponsorRemoteMock.mockResolvedValue({
      id: '10',
      name: '후원사',
      logoFileId: '301',
      createdAt: '2026-09-17T00:00:00Z',
      updatedAt: '2026-09-17T00:00:00Z',
    })

    const created = await createSponsor({
      nameDisplayKo: '후원사',
      nameDisplayEn: 'Sponsor',
      organizationKind: 'corporate',
      businessNumber: '',
      sponsorshipStartDate: '2026-09-17T00:00:00.000Z',
      sponsorshipStatus: 'active',
      executives: '',
      district: '',
      detailAddress: '',
      homepageUrl: '',
      securityMemo: '',
      logoFiles: [logoA, logoB],
    })

    expect(uploadSponsorLogoFileMock).toHaveBeenNthCalledWith(1, 10, logoA)
    expect(uploadSponsorLogoFileMock).toHaveBeenNthCalledWith(2, 10, logoB)
    expect(updateSponsorRemoteMock).toHaveBeenCalledWith(
      '10',
      expect.objectContaining({ logoFileIds: [301, 302] })
    )
    expect(created.logoFileId).toBe('301')
  })

  it('JA54 validates invalid logo before any sponsor POST', async () => {
    await expect(createSponsor(createPayload([new File([], 'empty.png', { type: 'image/png' })])))
      .rejects.toThrow('업로드할 파일이 비어 있습니다.')
    expect(createSponsorRemoteMock).not.toHaveBeenCalled()
    expect(uploadSponsorLogoFileMock).not.toHaveBeenCalled()
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })

  it('JA54 preserves an explicit validation rejection without starting logo work', async () => {
    const failure = new AxiosError('create rejected')
    failure.response = { status: 400 } as NonNullable<AxiosError['response']>
    createSponsorRemoteMock.mockRejectedValueOnce(failure)
    await expect(createSponsor(createPayload([validLogo()]))).rejects.toBe(failure)
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(uploadSponsorLogoFileMock).not.toHaveBeenCalled()
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })

  it.each([undefined, 408, 409, 429, 500, 502, 503, 504])(
    'JA54 treats transport or HTTP %s as an unconfirmed create, never retrying POST',
    async status => {
      const failure = new AxiosError('uncertain registration')
      if (status !== undefined) {
        failure.response = { status } as NonNullable<AxiosError['response']>
      }
      createSponsorRemoteMock.mockRejectedValueOnce(failure)
      const result = createSponsor(createPayload([validLogo()]))
      await expect(result).rejects.toBeInstanceOf(SponsorCreationUnconfirmedError)
      await expect(result).rejects.toMatchObject({ originalError: failure })
      expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
      expect(uploadSponsorLogoFileMock).not.toHaveBeenCalled()
      expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
    }
  )

  it('JA54 rejects an unconfirmed no-logo response rather than reporting full success', async () => {
    createSponsorRemoteMock.mockResolvedValueOnce({ ...existingSponsor, id: '' })
    await expect(createSponsor(createPayload([]))).rejects.toBeInstanceOf(SponsorCreationUnconfirmedError)
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })

  it('JA54 treats a malformed response body as an unconfirmed create', async () => {
    createSponsorRemoteMock.mockResolvedValueOnce(undefined as never)
    await expect(createSponsor(createPayload([validLogo()]))).rejects.toBeInstanceOf(SponsorCreationUnconfirmedError)
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(uploadSponsorLogoFileMock).not.toHaveBeenCalled()
  })

  it('JA54 keeps the normalized POST attempt identity even when logos or outer spaces change', () => {
    const original = createPayload([])
    expect(sponsorCreateAttemptKey(original)).toBe(sponsorCreateAttemptKey({
      ...original, nameDisplayKo: '  ' + original.nameDisplayKo + '  ', logoFiles: [validLogo()],
    }))
    expect(sponsorCreateAttemptKey(original)).not.toBe(sponsorCreateAttemptKey({
      ...original, nameDisplayKo: '별도 후원사',
    }))
  })

  it('JA54 returns the created sponsor ID on logo upload failure without another POST', async () => {
    const failure = new Error('upload rejected')
    createSponsorRemoteMock.mockResolvedValueOnce(existingSponsor)
    uploadSponsorLogoFileMock.mockRejectedValueOnce(failure)
    const result = createSponsor(createPayload([validLogo()]))
    await expect(result).rejects.toBeInstanceOf(SponsorLogoRegistrationError)
    await expect(result).rejects.toMatchObject({
      sponsorId: '10', stage: 'upload', originalError: failure,
    })
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })

  it('JA54 does not link an incomplete multi-logo upload', async () => {
    createSponsorRemoteMock.mockResolvedValueOnce(existingSponsor)
    uploadSponsorLogoFileMock.mockResolvedValueOnce(301).mockRejectedValueOnce(new Error('second upload rejected'))
    await expect(createSponsor(createPayload([validLogo(), new File(['other'], 'other.png', { type: 'image/png' })])))
      .rejects.toMatchObject({ sponsorId: '10', stage: 'upload' })
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(uploadSponsorLogoFileMock).toHaveBeenCalledTimes(2)
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })

  it('JA54 reports an unconfirmed logo link on the existing sponsor instead of repeating create', async () => {
    const failure = new Error('link response lost')
    createSponsorRemoteMock.mockResolvedValueOnce(existingSponsor)
    uploadSponsorLogoFileMock.mockResolvedValueOnce(301)
    updateSponsorRemoteMock.mockRejectedValueOnce(failure)
    await expect(createSponsor(createPayload([validLogo()])))
      .rejects.toMatchObject({ sponsorId: '10', stage: 'link', originalError: failure })
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(updateSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(updateSponsorRemoteMock).toHaveBeenCalledWith('10', expect.objectContaining({ logoFileIds: [301] }))
  })

  it('JA54 reports successful create with an unusable owner ID as partial rather than full success', async () => {
    createSponsorRemoteMock.mockResolvedValueOnce({ ...existingSponsor, id: 'invalid' })
    await expect(createSponsor(createPayload([validLogo()])))
      .rejects.toMatchObject({ stage: 'owner', sponsorId: undefined })
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(uploadSponsorLogoFileMock).not.toHaveBeenCalled()
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })

  it('JA54 preserves the normal no-logo create path', async () => {
    createSponsorRemoteMock.mockResolvedValueOnce(existingSponsor)
    const created = await createSponsor(createPayload([]))
    expect(created.id).toBe('10')
    expect(createSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(uploadSponsorLogoFileMock).not.toHaveBeenCalled()
    expect(updateSponsorRemoteMock).not.toHaveBeenCalled()
  })
})

describe('deleteSponsorContacts', () => {
  it('선택한 담당자 id를 일괄 삭제 API에 전달한다', async () => {
    bulkDeleteSponsorContactsRemoteMock.mockResolvedValue()

    await deleteSponsorContacts(['201', '202'])

    expect(bulkDeleteSponsorContactsRemoteMock).toHaveBeenCalledWith(['201', '202'])
  })
})

describe('deleteSponsorProgramHistories', () => {
  it('후원사 id와 선택 이력의 programId를 일괄 삭제 API에 전달한다', async () => {
    bulkDeleteSponsorProgramHistoriesRemoteMock.mockResolvedValue()

    await deleteSponsorProgramHistories('10', ['101', '102'])

    expect(bulkDeleteSponsorProgramHistoriesRemoteMock).toHaveBeenCalledWith('10', [
      '101',
      '102',
    ])
  })
})

describe('getSponsorDetail', () => {
  beforeEach(() => {
    fetchSponsorRemoteMock.mockReset()
    fetchYearlyBusinessesRemoteMock.mockReset()
  })

  it('fetches sponsor only — does not call yearly-businesses', async () => {
    fetchSponsorRemoteMock.mockResolvedValue({
      id: 'sp-1',
      name: '후원사',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    })

    const detail = await getSponsorDetail('sp-1')

    expect(fetchSponsorRemoteMock).toHaveBeenCalledOnce()
    expect(fetchSponsorRemoteMock).toHaveBeenCalledWith('sp-1', undefined)
    expect(fetchYearlyBusinessesRemoteMock).not.toHaveBeenCalled()
    expect(detail.id).toBe('sp-1')
    expect(detail.yearlyBusinesses.every(row => row.id === '')).toBe(true)
  })

  it('maps embed yearlyBusinesses when the detail payload includes them', async () => {
    fetchSponsorRemoteMock.mockResolvedValue({
      id: 'sp-1',
      name: '후원사',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      yearlyBusinesses: [
        {
          id: 'yb-1',
          businessYear: 2024,
          donationAmount: 1000,
          beneficiaryCount: 2,
          memo: '',
        },
      ],
    })

    const detail = await getSponsorDetail('sp-1')

    expect(fetchYearlyBusinessesRemoteMock).not.toHaveBeenCalled()
    expect(detail.yearlyBusinesses.some(row => row.id === 'yb-1')).toBe(true)
  })
})

describe('getSponsorYearlyBusinesses', () => {
  beforeEach(() => {
    fetchYearlyBusinessesRemoteMock.mockReset()
  })

  it('maps yearly GET rows without merging placeholder years', async () => {
    fetchYearlyBusinessesRemoteMock.mockResolvedValue([
      {
        id: 'yb-1',
        businessYear: 2024,
        donationAmount: 5000,
        beneficiaryCount: 10,
        memo: '메모',
      },
    ])

    await expect(getSponsorYearlyBusinesses('sp-1')).resolves.toEqual([
      {
        id: 'yb-1',
        year: 2024,
        donationAmount: 5000,
        beneficiaryCount: 10,
        memo: '메모',
        businessName: '',
        managerNameSnapshot: '',
      },
    ])
    expect(fetchYearlyBusinessesRemoteMock).toHaveBeenCalledWith('sp-1')
  })
})

describe('saveSponsorYearlyBusinesses', () => {
  beforeEach(() => {
    addYearlyBusinessRemoteMock.mockReset()
    updateYearlyBusinessRemoteMock.mockReset()
    addYearlyBusinessRemoteMock.mockResolvedValue({ id: 'yb-new' })
    updateYearlyBusinessRemoteMock.mockResolvedValue({ id: 'yb-1' })
  })

  it('patches existing rows and posts filled years with required businessName', async () => {
    await saveSponsorYearlyBusinesses('sp-1', [
      {
        id: 'yb-1',
        year: 2025,
        donationAmount: 0,
        beneficiaryCount: 0,
        memo: '',
        businessName: 'JA 후원',
        managerNameSnapshot: '',
      },
      {
        id: '',
        year: 2026,
        donationAmount: 3000,
        beneficiaryCount: 2,
        memo: '',
        businessName: '',
        managerNameSnapshot: '',
      },
      {
        id: '',
        year: 2024,
        donationAmount: 0,
        beneficiaryCount: 0,
        memo: '',
        businessName: '',
        managerNameSnapshot: '',
      },
    ])

    expect(updateYearlyBusinessRemoteMock).toHaveBeenCalledWith('yb-1', {
      businessYear: 2025,
      businessName: 'JA 후원',
      donationAmount: 0,
      beneficiaryCount: 0,
      memo: '',
    })
    expect(addYearlyBusinessRemoteMock).toHaveBeenCalledOnce()
    expect(addYearlyBusinessRemoteMock).toHaveBeenCalledWith('sp-1', {
      businessYear: 2026,
      businessName: '2026년',
      donationAmount: 3000,
      beneficiaryCount: 2,
      memo: '',
    })
  })
})

describe('getSponsorContacts', () => {
  beforeEach(() => {
    fetchSponsorContactsRemoteMock.mockReset()
  })

  it('maps list responses and forwards filter params', async () => {
    fetchSponsorContactsRemoteMock.mockResolvedValue([
      {
        id: 'c-1',
        name: '김후원',
        contactType: 'LEAD',
        department: '기획',
      },
    ])

    const rows = await getSponsorContacts('sp-1', { department: '기획' })

    expect(fetchSponsorContactsRemoteMock).toHaveBeenCalledWith('sp-1', { department: '기획' }, undefined)
    expect(rows).toEqual([
      expect.objectContaining({
        id: 'c-1',
        name: '김후원',
        contactType: 'lead',
        department: '기획',
      }),
    ])
  })
})

describe('updateSponsorContact', () => {
  beforeEach(() => {
    updateSponsorContactRemoteMock.mockReset()
  })

  it('keeps the requested type when the patch response omits type fields', async () => {
    updateSponsorContactRemoteMock.mockResolvedValue({
      id: 'c-1',
      name: '김후원',
    })

    const updated = await updateSponsorContact({
      id: 'c-1',
      name: '김후원',
      department: '기획',
      position: '매니저',
      officePhone: '',
      phone: '010',
      email: '',
      companyAddress: '',
      memo: '',
      registeredAt: '',
      contactType: 'lead',
    })

    expect(updated.contactType).toBe('lead')
    expect(updated.id).toBe('c-1')
  })
})
