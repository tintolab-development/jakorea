import { describe, expect, it } from 'vitest'
import type { UjatTypedScheduleRow } from '@/features/program/ujat/api/typed-detail-client'
import { groupUjatRegionDateRows, replaceUjatRegionGroupRegions } from './ujat-region-date-rows'

const makeId = (order: number) => `new-${order}`
function row(id: string, region: string | null, order: number, scheduleIds: number[] = [], date = '2027-03-01'): UjatTypedScheduleRow {
  return { rowId: id, displayOrder: order, regionCode: region, startDate: date,
    endDate: date, dates: [date], scheduleIds, educationName: '발대식', educationMethod: 'online' }
}
describe('UJAT region/date group editor', () => {
  it('expands a multi-select into distinct rows with stable IDs and no cloned physical schedules', () => {
    const rows = [row('seoul', 'SEOUL', 1, [101]), row('other', 'DAEGU', 2, [202], '2027-03-02')]
    const result = replaceUjatRegionGroupRegions(rows, ['seoul'], ['SEOUL', 'INCHEON', 'GYEONGGI'], makeId)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.rows.slice(0, 2)).toEqual(rows)
    expect(result.rows.slice(2).map(r => [r.rowId, r.regionCode, r.scheduleIds, r.displayOrder])).toEqual([
      ['new-3', 'INCHEON', [], 3], ['new-4', 'GYEONGGI', [], 4],
    ])
    expect(groupUjatRegionDateRows(result.rows).map(g => g.regionCodes)).toEqual([
      ['SEOUL', 'INCHEON', 'GYEONGGI'], ['DAEGU'],
    ])
  })
  it('rejects dropping a linked row without mutating any plan', () => {
    const rows = [row('seoul', 'SEOUL', 1, [101]), row('incheon', 'INCHEON', 2)]
    expect(replaceUjatRegionGroupRegions(rows, ['seoul', 'incheon'], ['INCHEON'], makeId))
      .toEqual({ ok: false, reason: 'LINKED_SCHEDULE' })
    expect(rows[0]?.scheduleIds).toEqual([101])
  })
  it('allows editing unsaved regions and clearing a draft without changing other rows', () => {
    const rows = [row('draft', null, 1), row('other', 'DAEGU', 2, [202], '2027-03-02')]
    const result = replaceUjatRegionGroupRegions(rows, ['draft'], ['SEOUL', 'INCHEON'], makeId)
    if (!result.ok) throw new Error('unexpected rejection')
    expect(result.rows[0]).toMatchObject({ rowId: 'draft', regionCode: 'SEOUL' })
    expect(result.rows[1]).toEqual(rows[1])
    const cleared = replaceUjatRegionGroupRegions(result.rows, ['draft', 'new-3'], [], makeId)
    expect(cleared).toEqual({ ok: true, rows })
  })
  it('does not collapse duplicate regions or different dates/methods', () => {
    const groups = groupUjatRegionDateRows([
      row('a', 'SEOUL', 1), row('b', 'SEOUL', 2),
      { ...row('c', 'INCHEON', 3), educationMethod: 'offline' },
      row('d', 'DAEGU', 4, [], '2027-03-02'),
    ])
    expect(groups).toHaveLength(4)
  })
})
