import { beforeEach, describe, expect, it, vi } from 'vitest'
import customInstance from '@/shared/api/orval-mutator'
import {
  fetchUjatInterviewSelectedSlots,
  getUjatInterviewSelectedSlotConflict,
} from './interview-selected-slots'

vi.mock('@/shared/api/orval-mutator', () => ({ default: vi.fn() }))

const slot = { date: '2027-03-05', startTime: '09:00', endTime: '09:30', applicantCount: 2 }
const success = (data: unknown) => ({ success: true, data, error: null })
const conflict = (details: unknown, code = 'UJAT_INTERVIEW_SELECTED_SLOT_REMOVED', status = 409) => ({
  response: { status, data: { success: false, error: { code, details } } },
})

describe('UJAT interview selected slot contract', () => {
  beforeEach(() => { vi.resetAllMocks() })

  it('reads the exact program and recruitment row without a write or fallback', async () => {
    const controller = new AbortController()
    vi.mocked(customInstance).mockResolvedValueOnce(success([slot]))
    expect(await fetchUjatInterviewSelectedSlots(8001, 13, controller.signal)).toEqual([slot])
    expect(customInstance).toHaveBeenCalledTimes(1)
    expect(customInstance).toHaveBeenCalledWith({
      url: '/api/admin/programs/8001/recruitments/13/interview-selected-slots',
      method: 'GET',
      signal: controller.signal,
    }, { skipGlobalErrorAlert: true })
  })

  it('returns only the four aggregate fields and a verified empty result', async () => {
    vi.mocked(customInstance).mockResolvedValueOnce(success([{ ...slot, applicationId: 100, name: 'test' }]))
    expect(await fetchUjatInterviewSelectedSlots(8001, 13)).toEqual([slot])
    vi.mocked(customInstance).mockResolvedValueOnce(success([]))
    expect(await fetchUjatInterviewSelectedSlots(8001, 13)).toEqual([])
  })

  it.each([[0, 13], [8001, 0], [8001, -1], [8001.5, 13], [8001, Number.MAX_SAFE_INTEGER + 1]])(
    'rejects invalid row identity %s/%s before transport', async (programId, recruitmentId) => {
      await expect(fetchUjatInterviewSelectedSlots(programId, recruitmentId)).rejects.toThrow()
      expect(customInstance).not.toHaveBeenCalled()
    }
  )

  it.each([
    null, [], { success: false, data: [] }, success(null), success({}),
    success([null]), success([{ ...slot, date: '2027-02-30' }]),
    success([{ ...slot, startTime: '9:00' }]), success([{ ...slot, endTime: '09:00' }]),
    success([{ ...slot, applicantCount: 0 }]), success([{ ...slot, applicantCount: 1.5 }]),
    success([{ ...slot, applicantCount: '2' }]), success([slot, slot]),
  ].map(payload => ({ payload })))('does not interpret malformed or non-success responses as empty', async ({ payload }) => {
    vi.mocked(customInstance).mockResolvedValueOnce(payload)
    await expect(fetchUjatInterviewSelectedSlots(8001, 13)).rejects.toThrow()
  })

  it('propagates network and permission failures without retrying another row', async () => {
    const error = new Error('403')
    vi.mocked(customInstance).mockRejectedValueOnce(error)
    await expect(fetchUjatInterviewSelectedSlots(8001, 13)).rejects.toBe(error)
    expect(customInstance).toHaveBeenCalledTimes(1)
  })

  it('reads the exact structured semantic 409 response', () => {
    expect(getUjatInterviewSelectedSlotConflict(conflict({ removedSlots: [{ ...slot, memberId: 10 }] })))
      .toEqual({ code: 'UJAT_INTERVIEW_SELECTED_SLOT_REMOVED', removedSlots: [slot] })
  })

  it.each([null, {}, { removedSlots: [] }, { removedSlots: [{ ...slot, applicantCount: 0 }] }].map(details => ({ details })))(
    'keeps a recognized conflict even without valid display details', ({ details }) => {
      expect(getUjatInterviewSelectedSlotConflict(conflict(details)))
        .toEqual({ code: 'UJAT_INTERVIEW_SELECTED_SLOT_REMOVED', removedSlots: null })
    }
  )

  it('leaves unrelated errors on the existing error path', () => {
    expect(getUjatInterviewSelectedSlotConflict(conflict({ removedSlots: [slot] }, 'REVISION_CONFLICT'))).toBeNull()
    expect(getUjatInterviewSelectedSlotConflict(conflict({ removedSlots: [slot] }, undefined, 403))).toBeNull()
    expect(getUjatInterviewSelectedSlotConflict(new Error('offline'))).toBeNull()
  })
})
