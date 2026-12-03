import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())

vi.mock('@/shared/api/orval-mutator', () => ({
  default: request,
}))

import {
  fetchUjatPhysicalScheduleDatesRemote,
  fetchUjatTypedDetailRemote,
  readUjatTypedSaveFailure,
  saveUjatTypedEducationHalvesRemote,
  patchUjatTypedDetailRemote,
  replaceUjatTypedDetailRemote,
  syncUjatTypedDetailPhysicalSchedulesRemote,
  syncUjatTypedDetailRowSchedulesRemote,
  typedScheduleRequestsForRow,
  updateUjatTypedDetailHalfRemote,
} from './typed-detail-client'

describe('UJAT Typed detail HTTP contract', () => {
  beforeEach(() => {
    request.mockReset()
    request.mockResolvedValue({ schemaVersion: 1, halfPlans: [], common: null })
  })

  it('GET uses the backend typed-detail route and returns the raw DTO', async () => {
    await fetchUjatTypedDetailRemote('186264')

    expect(request).toHaveBeenCalledWith({
      url: '/api/admin/programs/186264/ujat/typed-detail',
      method: 'GET',
    })
  })

  it('PUT sends the complete typed document without a legacy overlay envelope', async () => {
    const detail = { schemaVersion: 1, halfPlans: [], common: null }
    await replaceUjatTypedDetailRemote('186264', detail)

    expect(request).toHaveBeenCalledWith({
      url: '/api/admin/programs/186264/ujat/typed-detail',
      method: 'PUT',
      data: detail,
    })
  })

  it('ISO instant 날짜가 VALIDATION_FAILED면 YYYY-MM-DD로 다시 보낸다', async () => {
    request
      .mockRejectedValueOnce({
        response: { data: { error: { code: 'VALIDATION_FAILED', field: 'startDate' } } },
      })
      .mockResolvedValueOnce({ schemaVersion: 1, halfPlans: [] })

    await replaceUjatTypedDetailRemote('186558', {
      schemaVersion: 1,
      halfPlans: [
        {
          semesterType: 'FIRST_HALF',
          stages: [
            {
              stage: 'MAIN_EDUCATION',
              rows: [
                {
                  startDate: '2027-03-08T15:00:00.000Z',
                  endDate: '2027-03-08T15:00:00.000Z',
                  exclusion: { excludeHoliday: true },
                },
              ],
            },
          ],
        },
      ],
    })

    expect(request).toHaveBeenCalledTimes(2)
    const first = request.mock.calls[0]?.[0] as { data: { halfPlans: Array<{ stages: Array<{ rows: Array<{ startDate: string; exclusion: unknown }> }> }> } }
    const second = request.mock.calls[1]?.[0] as { data: { halfPlans: Array<{ stages: Array<{ rows: Array<{ startDate: string; exclusion: unknown }> }> }> } }
    expect(first.data.halfPlans[0].stages[0].rows[0].startDate).toBe('2027-03-09')
    expect(second.data.halfPlans[0].stages[0].rows[0].startDate).toBe('2027-03-09')
    expect(JSON.stringify(first.data.halfPlans[0].stages[0].rows[0].exclusion)).not.toContain(
      'excludePublicHoliday'
    )
  })

  it('PATCH uses JSON Merge Patch semantics', async () => {
    const patch = { common: { surveySettings: [] } }
    await patchUjatTypedDetailRemote('186264', patch)

    expect(request).toHaveBeenCalledWith({
      url: '/api/admin/programs/186264/ujat/typed-detail',
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      data: patch,
    })
  })

  it('saves both original edited halves even when the first response contains the old second half', async () => {
    const first = { semesterType: 'FIRST_HALF' as const, stages: [{ stage: 'PRE_EDUCATION' as const, rows: [{ rowId: 'a', regionCode: 'SEOUL' }] }] }
    const second = { semesterType: 'SECOND_HALF' as const, stages: [{ stage: 'POST_EDUCATION' as const, rows: [{ rowId: 'b', regionCode: 'INCHEON' }] }] }
    const oldSecond = { ...second, stages: [] }
    const snapshot = { revision: 7, schemaVersion: 1, halfPlans: [first, second] }
    request.mockResolvedValueOnce({ ...snapshot, revision: 8, halfPlans: [first, oldSecond] })
      .mockResolvedValueOnce({ ...snapshot, revision: 9 })
      .mockResolvedValueOnce({ ...snapshot, revision: 10 })
      .mockResolvedValueOnce({ ...snapshot, revision: 11 })
    await saveUjatTypedEducationHalvesRemote('186264', snapshot, ['FIRST_HALF', 'SECOND_HALF'])
    expect(request.mock.calls[1]?.[0]).toMatchObject({
      url: '/api/admin/programs/186264/ujat/typed-detail/halves/SECOND_HALF',
      data: { expectedRevision: 8, halfPlan: second },
    })
  })

  it('does not rewrite unchanged linked physical schedules when another region is added', async () => {
    const existing = {
      rowId: 'seoul', regionCode: 'SEOUL', displayOrder: 1,
      educationName: '발대식', educationMethod: 'online',
      startDate: '2027-03-01', endDate: '2027-03-01', dates: ['2027-03-01'], scheduleIds: [101],
    }
    const newRegion = { ...existing, rowId: 'incheon', regionCode: 'INCHEON', displayOrder: 2, scheduleIds: [] }
    const untouchedMain = {
      rowId: 'main', displayOrder: 1, educationName: '본교육',
      startDate: '2027-04-01', endDate: '2027-04-02', dates: ['2027-04-01'], scheduleIds: [102],
    }
    const baseline = { revision: 7, schemaVersion: 1, halfPlans: [{
      semesterType: 'FIRST_HALF' as const, stages: [
        { stage: 'PRE_EDUCATION' as const, rows: [existing] },
        { stage: 'MAIN_EDUCATION' as const, rows: [untouchedMain] },
      ],
    }] }
    const snapshot = { ...baseline, halfPlans: [{
      ...baseline.halfPlans[0]!, stages: [
        { stage: 'PRE_EDUCATION' as const, rows: [existing, newRegion] },
        { stage: 'MAIN_EDUCATION' as const, rows: [untouchedMain] },
      ],
    }] }
    request.mockResolvedValueOnce({ ...snapshot, revision: 8 })
      .mockResolvedValueOnce({ ...snapshot, revision: 9 })
    await saveUjatTypedEducationHalvesRemote('186264', snapshot, ['FIRST_HALF'], baseline)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[1]?.[0]).toMatchObject({
      url: '/api/admin/programs/186264/ujat/typed-detail/halves/FIRST_HALF/stages/PRE_EDUCATION/rows/incheon/schedules',
      data: { expectedRevision: 8, schedules: [expect.objectContaining({ id: null, scheduleRole: 'PRE_EDUCATION' })] },
    })
  })

  it('recovers an unchanged dated row with no schedule IDs without rewriting linked rows or another half', async () => {
    const pending = {
      rowId: 'pending', regionCode: 'INCHEON', displayOrder: 2,
      educationName: '발대식', startDate: '2027-03-01', endDate: '2027-03-01',
      dates: ['2027-03-01'], scheduleIds: [],
    }
    const linked = { ...pending, rowId: 'linked', regionCode: 'SEOUL', scheduleIds: [101] }
    const empty = { ...pending, rowId: 'empty', startDate: null, endDate: null, dates: [] }
    const otherHalf = { ...pending, rowId: 'other-half', startDate: '2027-09-01',
      endDate: '2027-09-01', dates: ['2027-09-01'] }
    const baseline = { revision: 7, schemaVersion: 1, halfPlans: [
      { semesterType: 'FIRST_HALF' as const, stages: [
        { stage: 'PRE_EDUCATION' as const, rows: [linked, pending, empty] },
      ] },
      { semesterType: 'SECOND_HALF' as const, stages: [
        { stage: 'PRE_EDUCATION' as const, rows: [otherHalf] },
      ] },
    ] }
    const saved = { ...baseline, revision: 8, halfPlans: [
      { ...baseline.halfPlans[0]!, stages: [
        { stage: 'PRE_EDUCATION' as const, rows: [linked, { ...pending, scheduleIds: [102] }, empty] },
      ] },
      baseline.halfPlans[1]!,
    ] }
    request.mockResolvedValueOnce(saved)
    const result = await syncUjatTypedDetailPhysicalSchedulesRemote('186264', baseline, ['FIRST_HALF'], baseline)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0]?.[0]).toMatchObject({
      url: '/api/admin/programs/186264/ujat/typed-detail/halves/FIRST_HALF/stages/PRE_EDUCATION/rows/pending/schedules',
      data: { expectedRevision: 7, schedules: [expect.objectContaining({ id: null, scheduleRole: 'PRE_EDUCATION' })] },
    })
    expect(result).toEqual(saved)
  })

  it('updates one semester with the server revision and typed half plan', async () => {
    const halfPlan = { semesterType: 'FIRST_HALF' as const, stages: [] }
    await updateUjatTypedDetailHalfRemote('186264', 'FIRST_HALF', 7, halfPlan)

    expect(request).toHaveBeenCalledWith({
      url: '/api/admin/programs/186264/ujat/typed-detail/halves/FIRST_HALF',
      method: 'PUT',
      data: { expectedRevision: 7, halfPlan },
    })
  })

  it('replaces physical schedules for a stable typed row without overlay data', async () => {
    const schedules = [
      {
        id: 187001,
        scheduleName: '상반기 본교육',
        startAt: '2027-04-01T00:00:00+09:00',
        endAt: '2027-04-01T23:59:59+09:00',
        allDay: true,
        scheduleRole: 'EDUCATION' as const,
      },
    ]
    await syncUjatTypedDetailRowSchedulesRemote(
      '186264',
      'FIRST_HALF',
      'MAIN_EDUCATION',
      'h1-main-1',
      8,
      schedules
    )

    expect(request).toHaveBeenCalledWith({
      url: '/api/admin/programs/186264/ujat/typed-detail/halves/FIRST_HALF/stages/MAIN_EDUCATION/rows/h1-main-1/schedules',
      method: 'PUT',
      data: { expectedRevision: 8, schedules },
    })
  })

  it('syncs every physical schedule row from the saved half plan with the latest revision', async () => {
    const detail = {
      schemaVersion: 1,
      revision: 9,
      common: null,
      halfPlans: [
        {
          semesterType: 'FIRST_HALF' as const,
          stages: [
            {
              stage: 'MAIN_EDUCATION' as const,
              rows: [
                {
                  rowId: 'h1-main-1',
                  displayOrder: 1,
                  educationName: '상반기 본교육',
                  dates: ['2027-04-01'],
                  scheduleIds: [187001],
                  endDate: '2027-04-01',
                },
              ],
            },
          ],
        },
      ],
    }
    request.mockResolvedValue(detail)

    await syncUjatTypedDetailPhysicalSchedulesRemote('186264', detail, ['FIRST_HALF'])

    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith({
      url: '/api/admin/programs/186264/ujat/typed-detail/halves/FIRST_HALF/stages/MAIN_EDUCATION/rows/h1-main-1/schedules',
      method: 'PUT',
      data: {
        expectedRevision: 9,
        schedules: [
          expect.objectContaining({
            id: 187001,
            scheduleRole: 'EDUCATION',
          }),
        ],
      },
    })
  })

  it('keeps existing physical schedule ids and never invents line ids', () => {
    expect(
      typedScheduleRequestsForRow(
        {
          rowId: 'h1-main-1',
          displayOrder: 1,
          educationName: '상반기 본교육',
          dates: ['2027-04-01'],
          scheduleIds: [187001],
          endDate: '2027-04-01',
        },
        'MAIN_EDUCATION'
      )
    ).toEqual([
      expect.objectContaining({
        id: 187001,
        scheduleRole: 'EDUCATION',
      }),
    ])
    expect(
      typedScheduleRequestsForRow(
        { rowId: 'h1-main-2', educationName: '본교육', dates: ['2027-04-02'] },
        'MAIN_EDUCATION'
      )[0]
    ).not.toHaveProperty('educationSlotKey')
  })

  describe('BE #241 부분 저장·실제 일정 대조', () => {
    const row = (overrides: Record<string, unknown> = {}) => ({
      rowId: 'h2-main-1', displayOrder: 1, educationName: '하반기 본교육',
      dates: ['2027-10-01'], startDate: '2027-10-01', endDate: '2027-10-01', scheduleIds: [301],
      ...overrides,
    })
    const detailWith = (rows: Record<string, unknown>[], revision = 7) => ({
      schemaVersion: 1, revision,
      halfPlans: [{ semesterType: 'SECOND_HALF' as const, stages: [{ stage: 'MAIN_EDUCATION' as const, rows }] }],
    })
    const apiError = (status: number, code: string) => ({
      response: { status, data: { success: false, data: null, error: { code, message: code } } },
    })

    it('Q10: 반기 PUT 성공 뒤 행 PUT이 실패하면 후속 쓰기를 멈추고 실패 지점을 오류에 남긴다', async () => {
      const baseline = detailWith([row(), row({ rowId: 'h2-main-2', scheduleIds: [302] })])
      const snapshot = detailWith([
        row({ dates: ['2027-10-08'], startDate: '2027-10-08', endDate: '2027-10-08' }),
        row({ rowId: 'h2-main-2', scheduleIds: [302], dates: ['2027-10-15'], startDate: '2027-10-15', endDate: '2027-10-15' }),
      ])
      const afterHalf = { ...snapshot, revision: 8 }
      const locked = apiError(409, 'PROGRAM_SCHEDULE_LOCKED')
      request.mockResolvedValueOnce(afterHalf).mockRejectedValueOnce(locked)

      const physical = new Map([[301, '2027-10-01'], [302, '2027-10-01']])
      await expect(
        saveUjatTypedEducationHalvesRemote('186264', snapshot, ['SECOND_HALF'], baseline, {
          physicalDateById: physical,
        })
      ).rejects.toBe(locked)

      expect(request).toHaveBeenCalledTimes(2)
      expect(readUjatTypedSaveFailure(locked)).toEqual({
        completedWrites: 1,
        failedStep: {
          kind: 'row', semesterType: 'SECOND_HALF', stage: 'MAIN_EDUCATION',
          rowId: 'h2-main-1', educationName: '하반기 본교육',
        },
        lastSaved: afterHalf,
        physicalDateById: physical,
      })
    })

    it('첫 반기 PUT이 실패하면 서버에 반영된 쓰기가 없다고 남긴다', async () => {
      const conflict = apiError(409, 'UJAT_TYPED_DETAIL_REVISION_CONFLICT')
      request.mockRejectedValueOnce(conflict)
      await expect(
        saveUjatTypedEducationHalvesRemote('186264', detailWith([row()]), ['SECOND_HALF'])
      ).rejects.toBe(conflict)
      expect(readUjatTypedSaveFailure(conflict)).toMatchObject({
        completedWrites: 0,
        failedStep: { kind: 'half', semesterType: 'SECOND_HALF' },
        lastSaved: null,
      })
    })

    it('화면이 오류를 안내하면 전역 오류 팝업을 끄고 보낸다', async () => {
      request.mockResolvedValueOnce(detailWith([row()], 8))
      await saveUjatTypedEducationHalvesRemote('186264', detailWith([row()]), ['SECOND_HALF'], undefined, {
        skipGlobalErrorAlert: true,
      })
      expect(request.mock.calls[0]?.[1]).toEqual({ skipGlobalErrorAlert: true })
    })

    it('Q12: 계획이 이미 저장된 반기는 다시 PUT하지 않고 실제 날짜가 다른 연결 일정 행만 다시 보낸다', async () => {
      const synced = row({ rowId: 'synced', dates: ['2027-10-08'], startDate: '2027-10-08', endDate: '2027-10-08', scheduleIds: [301] })
      const pending = row({ rowId: 'pending', dates: ['2027-10-15'], startDate: '2027-10-15', endDate: '2027-10-15', scheduleIds: [302] })
      const latest = detailWith([synced, pending], 9)
      request.mockResolvedValueOnce({ ...latest, revision: 10 })

      await saveUjatTypedEducationHalvesRemote('186264', latest, [], latest, {
        syncHalves: ['SECOND_HALF'],
        physicalDateById: new Map([[301, '2027-10-08'], [302, '2027-10-01']]),
      })

      expect(request).toHaveBeenCalledTimes(1)
      expect(request.mock.calls[0]?.[0]).toMatchObject({
        url: '/api/admin/programs/186264/ujat/typed-detail/halves/SECOND_HALF/stages/MAIN_EDUCATION/rows/pending/schedules',
        data: { expectedRevision: 9, schedules: [expect.objectContaining({ id: 302, startAt: '2027-10-15T00:00:00+09:00' })] },
      })
    })

    it('실제 일정 날짜를 모르면 기존처럼 계획이 같은 연결 행은 건너뛴다', async () => {
      const latest = detailWith([row()], 9)
      await saveUjatTypedEducationHalvesRemote('186264', latest, [], latest, { syncHalves: ['SECOND_HALF'] })
      expect(request).not.toHaveBeenCalled()
    })

    it('Q13: 날짜 추가·삭제 시 같은 날짜의 기존 일정 id를 유지하고 남은 id는 바뀐 날짜에 붙인다', () => {
      const physical = new Map([[401, '2027-10-01'], [402, '2027-10-08']])
      const schedules = typedScheduleRequestsForRow(
        row({ dates: ['2027-10-08', '2027-10-22'], scheduleIds: [401, 402] }),
        'MAIN_EDUCATION',
        physical
      )
      expect(schedules.map(item => [item.id, item.startAt?.slice(0, 10)])).toEqual([
        [402, '2027-10-08'],
        [401, '2027-10-22'],
      ])
      const added = typedScheduleRequestsForRow(
        row({ dates: ['2027-10-01', '2027-10-08', '2027-10-15'], scheduleIds: [401, 402] }),
        'MAIN_EDUCATION',
        physical
      )
      expect(added.map(item => item.id)).toEqual([401, 402, null])
    })

    it('Q13: 정렬된 id 순서와 실제 날짜 순서가 달라도 실제 날짜로 대응한다', () => {
      const schedules = typedScheduleRequestsForRow(
        row({ dates: ['2027-10-01', '2027-10-08'], scheduleIds: [501, 502] }),
        'MAIN_EDUCATION',
        new Map([[501, '2027-10-08'], [502, '2027-10-01']])
      )
      expect(schedules.map(item => item.id)).toEqual([502, 501])
    })

    it('실제 일정 날짜는 서울 교육일로 읽는다', async () => {
      request.mockResolvedValueOnce({
        success: true,
        data: {
          schedules: [
            { id: 601, startAt: '2027-04-01T15:30:00Z' },
            { id: 602, startAt: '2027-04-02T09:00:00+09:00' },
            { id: 603, startAt: null },
          ],
        },
      })
      const dates = await fetchUjatPhysicalScheduleDatesRemote('186264')
      expect(request).toHaveBeenCalledWith({ url: '/api/admin/programs/186264', method: 'GET' })
      expect([...dates]).toEqual([[601, '2027-04-02'], [602, '2027-04-02']])
    })
  })
})
