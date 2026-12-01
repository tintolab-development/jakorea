import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/entities/user/api/auth-service', () => ({
  hasRemoteAdminJwt: () => true,
}))
vi.mock('@/shared/config/real-api-modules', () => ({
  isRealApiModuleEnabled: () => true,
}))
vi.mock('@/shared/api/orval-mutator', () => {
  const instance = vi.fn()
  return { default: instance, customInstance: instance }
})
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

import { customInstance } from '@/shared/api/orval-mutator'
import { createSha256 } from '@/shared/lib/admin-file-upload/create-sha256'
import { createSponsor, SponsorLogoRegistrationError } from './admin-sponsors-service'

// Keep the real sponsor-logo adapter and shared upload pipeline. Only the
// transport boundaries are mocked: this does not test real S3, RBAC or scanning.
const sponsor = {
  id: '10',
  name: 'Synthetic sponsor',
  createdAt: '2026-09-17T00:00:00Z',
  updatedAt: '2026-09-17T00:00:00Z',
}
const payload = (logoFiles: File[]) => ({
  nameDisplayKo: 'Synthetic sponsor',
  nameDisplayEn: 'Synthetic sponsor',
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
const logo = (name = 'logo.png', type = 'image/png') =>
  new File(['synthetic logo bytes'], name, { type })

function wrap<T>(data: T) {
  return { success: true, data }
}

function prepared(id: number, mime: string, checksum: string) {
  return wrap({
    fileObjectId: String(id),
    uploadUrl: 'https://storage.example.invalid/upload/' + id,
    method: 'PUT',
    requiredHeaders: {
      'Content-Type': mime,
      'x-amz-meta-checksum-sha256': checksum,
    },
    confirmPath: '/api/admin/files/' + id + '/confirm',
  })
}

function queued(id: number) {
  return wrap({ fileObjectId: id, scanStatus: 'PENDING_SCAN', uploadStatus: 'CONFIRM_REQUESTED' })
}

function available(id: number) {
  return wrap({ fileObjectId: id, scanStatus: 'CLEAN', uploadStatus: 'AVAILABLE' })
}

async function queueSuccessfulFile(id: number, file: File, mime: string) {
  const checksum = await createSha256(file)
  vi.mocked(customInstance)
    .mockResolvedValueOnce(prepared(id, mime, checksum))
    .mockResolvedValueOnce(queued(id))
    .mockResolvedValueOnce(available(id))
  vi.mocked(fetch).mockResolvedValueOnce({ ok: true, status: 200 } as Response)
  return checksum
}

describe('JA54 actual CMS sponsor-logo upload wire contract', () => {
  beforeEach(() => {
    vi.mocked(customInstance).mockReset()
    sponsorsApiMocks.createSponsorRemote.mockReset().mockResolvedValue(sponsor)
    sponsorsApiMocks.updateSponsorRemote.mockReset().mockResolvedValue({
      ...sponsor, logoFileId: '301',
    })
    // Reject any unplanned request instead of making a live network call.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected transport call')))
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.invalid')
    vi.stubEnv('VITE_API_SERVER', 'https://api.example.invalid')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('JA54_WIRE binds all five formats in order only after each file becomes available', async () => {
    const cases = [
      { file: logo('logo.JPG', ''), mime: 'image/jpeg' },
      { file: logo('logo.png'), mime: 'image/png' },
      { file: logo('logo.svg', 'image/svg+xml'), mime: 'image/svg+xml' },
      { file: logo('logo.ai', ''), mime: 'application/vnd.adobe.illustrator' },
      { file: logo('logo.eps', 'application/octet-stream'), mime: 'application/postscript' },
    ]
    const checksums: string[] = []
    for (const [index, item] of cases.entries()) {
      checksums.push(await queueSuccessfulFile(301 + index, item.file, item.mime))
    }

    sponsorsApiMocks.updateSponsorRemote.mockImplementationOnce(async () => {
      expect(customInstance).toHaveBeenCalledTimes(15)
      expect(customInstance).toHaveBeenLastCalledWith(
        expect.objectContaining({ url: '/api/admin/files/305', method: 'GET' })
      )
      return { ...sponsor, logoFileId: '301' }
    })

    const result = await createSponsor(payload(cases.map(item => item.file)))
    expect(result.id).toBe('10')
    expect(result.logoFileId).toBe('301')
    expect(sponsorsApiMocks.createSponsorRemote).toHaveBeenCalledOnce()
    expect(sponsorsApiMocks.updateSponsorRemote).toHaveBeenCalledOnce()
    expect(sponsorsApiMocks.updateSponsorRemote).toHaveBeenCalledWith(
      '10', expect.objectContaining({ logoFileIds: [301, 302, 303, 304, 305] })
    )
    expect(fetch).toHaveBeenCalledTimes(5)

    for (const [index, { file, mime }] of cases.entries()) {
      const id = 301 + index
      const checksum = checksums[index]
      const request = vi.mocked(customInstance).mock.calls[index * 3]?.[0]
      expect(request).toMatchObject({
        url: '/api/admin/files/upload-requests',
        method: 'POST',
        data: {
          ownerDomain: 'SPONSOR',
          ownerType: 'LOGO',
          ownerId: 10,
          filePurpose: 'SPONSOR_LOGO',
          originalFileName: file.name,
          contentType: mime,
          fileSize: file.size,
          checksumSha256: checksum,
        },
        headers: { 'Idempotency-Key': expect.any(String) },
      })
      const [url, init] = vi.mocked(fetch).mock.calls[index] ?? []
      expect(url).toBe('https://storage.example.invalid/upload/' + id)
      expect(init).toMatchObject({
        method: 'PUT',
        credentials: 'omit',
        headers: { 'Content-Type': mime, 'x-amz-meta-checksum-sha256': checksum },
      })
      expect(init?.headers).not.toHaveProperty('Authorization')
      expect((init?.body as Blob).type).toBe(mime)
      expect((init?.body as Blob).size).toBe(file.size)
      expect(vi.mocked(customInstance).mock.calls[index * 3 + 1]?.[0]).toMatchObject({
        url: '/api/admin/files/' + id + '/confirm',
        method: 'POST',
        data: { fileSize: file.size, checksumSha256: checksum, contentType: mime },
      })
      expect(vi.mocked(customInstance).mock.calls[index * 3 + 2]?.[0]).toMatchObject({
        url: '/api/admin/files/' + id, method: 'GET',
      })
    }
  })

  it('JA54_WIRE preserves the created owner when prepare is denied, without PUT or link', async () => {
    vi.mocked(customInstance).mockRejectedValueOnce({
      response: { status: 403 },
    })
    await expect(createSponsor(payload([logo()]))).rejects.toMatchObject({
      name: 'SponsorLogoRegistrationError', sponsorId: '10', stage: 'upload',
    })
    expect(sponsorsApiMocks.createSponsorRemote).toHaveBeenCalledOnce()
    expect(customInstance).toHaveBeenCalledTimes(1)
    expect(fetch).not.toHaveBeenCalled()
    expect(sponsorsApiMocks.updateSponsorRemote).not.toHaveBeenCalled()
  })

  it('JA54_WIRE stops after signed PUT failure without confirm or a second sponsor POST', async () => {
    const file = logo()
    vi.mocked(customInstance).mockResolvedValueOnce(prepared(301, file.type, await createSha256(file)))
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 403 } as Response)
    const result = createSponsor(payload([file]))
    await expect(result).rejects.toBeInstanceOf(SponsorLogoRegistrationError)
    await expect(result).rejects.toMatchObject({ sponsorId: '10', stage: 'upload' })
    expect(sponsorsApiMocks.createSponsorRemote).toHaveBeenCalledOnce()
    expect(customInstance).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledOnce()
    expect(sponsorsApiMocks.updateSponsorRemote).not.toHaveBeenCalled()
  })

  it('JA54_WIRE does not link a partially uploaded set when the second logo is quarantined', async () => {
    const first = logo('first.png')
    const second = logo('second.png')
    await queueSuccessfulFile(301, first, first.type)
    vi.mocked(customInstance)
      .mockResolvedValueOnce(prepared(302, second.type, await createSha256(second)))
      .mockResolvedValueOnce(queued(302))
      .mockResolvedValueOnce(wrap({
        fileObjectId: 302, scanStatus: 'CLEAN', uploadStatus: 'QUARANTINED',
      }))
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, status: 200 } as Response)
    await expect(createSponsor(payload([first, second, logo('third.png')]))).rejects.toMatchObject({
      sponsorId: '10', stage: 'upload',
    })
    expect(sponsorsApiMocks.createSponsorRemote).toHaveBeenCalledOnce()
    expect(customInstance).toHaveBeenCalledTimes(6)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(sponsorsApiMocks.updateSponsorRemote).not.toHaveBeenCalled()
  })

  it('JA54_WIRE reports link uncertainty after available upload without repeating create', async () => {
    const file = logo()
    await queueSuccessfulFile(301, file, file.type)
    const failure = new Error('synthetic link response lost')
    sponsorsApiMocks.updateSponsorRemote.mockRejectedValueOnce(failure)
    await expect(createSponsor(payload([file]))).rejects.toMatchObject({
      sponsorId: '10', stage: 'link', originalError: failure,
    })
    expect(sponsorsApiMocks.createSponsorRemote).toHaveBeenCalledOnce()
    expect(customInstance).toHaveBeenCalledTimes(3)
    expect(fetch).toHaveBeenCalledOnce()
    expect(sponsorsApiMocks.updateSponsorRemote).toHaveBeenCalledOnce()
    expect(sponsorsApiMocks.updateSponsorRemote).toHaveBeenCalledWith(
      '10', expect.objectContaining({ logoFileIds: [301] })
    )
  })
})
