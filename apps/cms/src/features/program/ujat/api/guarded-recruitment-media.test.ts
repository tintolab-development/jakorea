import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Program } from '@/types/domain'
import customInstance from '@/shared/api/orval-mutator'
import { toProgramRecruitmentWindows } from '@/features/program/shared/lib/program-edit-window'
import {
  acquireGuardedUjatMediaOperation, fetchGuardedUjatAttachments, fetchGuardedUjatThumbnail,
  guardedUjatMediaKey, isGuardedUjatMediaBusy, patchConfirmedUjatMedia,
  planGuardedUjatAttachmentAppend, planGuardedUjatAttachmentRemoval,
  replaceGuardedUjatAttachments, replaceGuardedUjatThumbnail, resolveGuardedUjatMediaTarget,
  type GuardedUjatMediaTarget,
} from './guarded-recruitment-media'

vi.mock('@/shared/api/orval-mutator', () => ({ default: vi.fn() }))

const window = { firstEducationDate: null, editable: true, mediaPreconditionsSupported: true }
const target: GuardedUjatMediaTarget = { programId: 8001, recruitmentId: 13,
  recruitmentType: 'VOLUNTEER', recruitTerm: 'SECOND_HALF', window }
const ok = (data: unknown) => ({ success: true, data })
const files = [{ fileObjectId: 501, originalFileName: 'same.pdf' },
  { fileObjectId: 502, originalFileName: 'same.pdf' }]
const thumb = { fileObjectId: 700, originalFileName: null, window }
const program = { id: '8001', backendProgramType: 'UJAT', activeRecruitmentId: 13, programRecruitments: [
  { id: 12, recruitmentType: 'VOLUNTEER', recruitTerm: 'FIRST_HALF', thumbnailFileObjectId: 600, contentRevision: 2, ujatRecruitmentInfoWindow: window },
  { id: 13, recruitmentType: 'VOLUNTEER', recruitTerm: 'SECOND_HALF', thumbnailFileObjectId: 700, contentRevision: 3, ujatRecruitmentInfoWindow: window },
] } as Program

describe('UJAT guarded media contract', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('maps the exact capability, never enables an old server or another row', () => {
    expect(toProgramRecruitmentWindows([{ id: 13, ujatRecruitmentInfoWindow: window }])?.[0].ujatRecruitmentInfoWindow).toEqual(window)
    expect(resolveGuardedUjatMediaTarget(program)).toEqual(target)
    expect(resolveGuardedUjatMediaTarget({ ...program, backendProgramType: 'GENERAL' })).toBeNull()
    expect(resolveGuardedUjatMediaTarget({ ...program, activeRecruitmentId: 99 })).toBeNull()
    expect(resolveGuardedUjatMediaTarget({ ...program, programRecruitments: [...program.programRecruitments!, program.programRecruitments![1]] })).toBeNull()
    expect(resolveGuardedUjatMediaTarget({ ...program, programRecruitments: program.programRecruitments?.map(row =>
      ({ ...row, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true } })) })).toBeNull()
  })

  it('reads only the requested row with a verified empty list and cancellation signal', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok([]))
    const signal = new AbortController().signal
    expect(await fetchGuardedUjatAttachments(target, signal)).toEqual([])
    expect(customInstance).toHaveBeenCalledWith({
      url: '/api/admin/programs/8001/recruitments/13/attachments', method: 'GET', signal,
    }, { skipGlobalErrorAlert: true })
  })

  it.each([undefined, null, {}, [], { success: false, data: [] }, ok(null),
    ok([{}]), ok([files[0], files[0]]), ok([{ fileObjectId: 0, originalFileName: 'a' }]),
    ok([{ fileObjectId: 1, originalFileName: '' }])])('rejects malformed attachment GET %# without a write', async response => {
    vi.mocked(customInstance).mockResolvedValueOnce(response)
    await expect(fetchGuardedUjatAttachments(target)).rejects.toThrow()
    expect(customInstance).toHaveBeenCalledTimes(1)
  })

  it('propagates a failed GET, not an empty list', async () => {
    vi.mocked(customInstance).mockRejectedValueOnce(new Error('network'))
    await expect(fetchGuardedUjatAttachments(target)).rejects.toThrow('network')
    expect(customInstance).toHaveBeenCalledTimes(1)
  })

  it('removes exactly the displayed id despite duplicate filenames, with ordered CAS', async () => {
    const desired = planGuardedUjatAttachmentRemoval(files, 1)
    expect(desired).toEqual([501])
    vi.mocked(customInstance).mockResolvedValueOnce(ok([files[0]]))
    expect(await replaceGuardedUjatAttachments(target, files, desired)).toEqual([files[0]])
    expect(customInstance).toHaveBeenCalledWith({
      url: '/api/admin/programs/8001/recruitments/13/attachments', method: 'PUT',
      headers: { 'If-Match': '"ujat-attachments:501,502"' }, data: { fileObjectIds: [501] },
    }, { skipGlobalErrorAlert: true })
    expect(() => planGuardedUjatAttachmentRemoval(files, 2)).toThrow()
  })

  it('preserves previous ids when appending and uses an exact empty token only for verified empty state', async () => {
    expect(planGuardedUjatAttachmentAppend(files, [503])).toEqual([501,502,503])
    expect(() => planGuardedUjatAttachmentAppend(files, [502])).toThrow()
    vi.mocked(customInstance).mockResolvedValueOnce(ok([files[0]]))
    await replaceGuardedUjatAttachments(target, [], [501])
    expect(customInstance).toHaveBeenCalledWith(expect.objectContaining({
      headers: { 'If-Match': '"ujat-attachments:"' },
    }), { skipGlobalErrorAlert: true })
  })

  it('propagates conflict and rejects unconfirmed responses, without retry or fallback', async () => {
    const conflict = { response: { status: 409, data: { success: false, error: { code: 'UJAT_RECRUITMENT_MEDIA_CONFLICT' } } } }
    vi.mocked(customInstance).mockRejectedValueOnce(conflict)
    await expect(replaceGuardedUjatAttachments(target, files, [501])).rejects.toBe(conflict)
    expect(customInstance).toHaveBeenCalledTimes(1)
    vi.mocked(customInstance).mockResolvedValueOnce(ok([]))
    await expect(replaceGuardedUjatAttachments(target, files, [501])).rejects.toThrow()
    expect(customInstance).toHaveBeenCalledTimes(2)
  })

  it('reads thumbnail identity from the exact canonical row, without another-half fallback', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok({ recruitments: program.programRecruitments }))
    expect(await fetchGuardedUjatThumbnail(target)).toEqual(thumb)
    vi.mocked(customInstance).mockResolvedValueOnce(ok({ recruitments: [program.programRecruitments![0]] }))
    await expect(fetchGuardedUjatThumbnail(target)).rejects.toThrow()
    vi.mocked(customInstance).mockResolvedValueOnce(ok({ recruitments: [{ ...program.programRecruitments![1], thumbnailFileObjectId: 0 }] }))
    await expect(fetchGuardedUjatThumbnail(target)).rejects.toThrow()
  })

  it('reads the program detail body without an envelope, and still rejects a failed envelope', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce({ id: '8001', recruitments: program.programRecruitments })
    expect(await fetchGuardedUjatThumbnail(target)).toEqual(thumb)
    vi.mocked(customInstance).mockResolvedValueOnce({ success: false, data: { recruitments: program.programRecruitments } })
    await expect(fetchGuardedUjatThumbnail(target)).rejects.toThrow()
    vi.mocked(customInstance).mockResolvedValueOnce({ id: '8001' })
    await expect(fetchGuardedUjatThumbnail(target)).rejects.toThrow()
  })

  it('treats a missing thumbnail key as no thumbnail', async () => {
    const { thumbnailFileObjectId: _omitted, ...withoutKey } = program.programRecruitments![1]
    vi.mocked(customInstance).mockResolvedValueOnce(ok({ recruitments: [withoutKey] }))
    expect(await fetchGuardedUjatThumbnail(target)).toEqual({ ...thumb, fileObjectId: null })
  })

  it('clears thumbnail only with the expected current identity, and confirms returned null', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(ok({ fileObjectId: null, originalFileName: null }))
    expect(await replaceGuardedUjatThumbnail(target, thumb, null)).toEqual({ ...thumb, fileObjectId: null })
    expect(customInstance).toHaveBeenCalledWith({
      url: '/api/admin/programs/8001/recruitments/13/thumbnail', method: 'PUT',
      headers: { 'If-Match': '"ujat-thumbnail:700"' }, data: { fileObjectId: null },
    }, { skipGlobalErrorAlert: true })
    vi.mocked(customInstance).mockResolvedValueOnce(ok({ fileObjectId: 701, originalFileName: 'new.png' }))
    expect(await replaceGuardedUjatThumbnail(target, { ...thumb, fileObjectId: null }, 701))
      .toEqual({ ...thumb, fileObjectId: 701, originalFileName: 'new.png' })
    expect(customInstance).toHaveBeenLastCalledWith(expect.objectContaining({
      headers: { 'If-Match': '"ujat-thumbnail:0"' },
    }), { skipGlobalErrorAlert: true })
  })

  it('rejects expired windows and unconfirmed thumbnail result', async () => {
    await expect(replaceGuardedUjatThumbnail({ ...target, window: { ...window, editable: false } }, thumb, null)).rejects.toThrow()
    expect(customInstance).not.toHaveBeenCalled()
    vi.mocked(customInstance).mockResolvedValueOnce(ok({}))
    await expect(replaceGuardedUjatThumbnail(target, thumb, null)).rejects.toThrow()
  })

  it('updates only confirmed media of the addressed row; preserves revision and concurrent text', () => {
    const next = patchConfirmedUjatMedia(program, target, { thumbnailFileObjectId: 701, attachments: files })
    expect(next?.programRecruitments?.[0]).toBe(program.programRecruitments?.[0])
    expect(next?.programRecruitments?.[1]).toEqual({ ...program.programRecruitments?.[1], thumbnailFileObjectId: 701, attachments: files })
    expect(patchConfirmedUjatMedia({ ...program, id: '9999' }, target, { thumbnailFileObjectId: 1 })?.programRecruitments).toBe(program.programRecruitments)
    expect(guardedUjatMediaKey(target, 'attachments')).not.toEqual(guardedUjatMediaKey({ ...target, recruitmentId: 12 }, 'attachments'))
  })

  it('serializes client operations on the same row only', () => {
    const release = acquireGuardedUjatMediaOperation(target)
    const other = acquireGuardedUjatMediaOperation({ ...target, recruitmentId: 12 })
    try {
      expect(release).not.toBeNull()
      expect(other).not.toBeNull()
      expect(isGuardedUjatMediaBusy(8001,13)).toBe(true)
      expect(acquireGuardedUjatMediaOperation(target)).toBeNull()
    } finally { release?.(); other?.() }
    expect(isGuardedUjatMediaBusy(8001,13)).toBe(false)
  })
})
