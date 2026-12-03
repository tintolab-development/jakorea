import { describe, expect, it } from 'vitest'
import type { UjatTypedScheduleRow } from '@/features/program/ujat/api/typed-detail-client'
import { groupUjatRegionDateRows, replaceUjatRegionGroupRegions, resolveUjatRegionSelectChange, ujatRegionSelectValue, UJAT_SELECT_ALL_REGIONS, withUjatStageFields } from './ujat-region-date-rows'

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

describe('JA-35 region selection', () => {
  const active = ['SEOUL', 'INCHEON', 'DAEGU']
  const all = UJAT_SELECT_ALL_REGIONS
  it('expands all to real codes and preserves offline on each row', () => {
    const selected = resolveUjatRegionSelectChange([], [all], [...active, '', 'ALL', 'SEOUL'])
    expect(selected).toEqual(active)
    const draft = { ...row('draft', null, 1), educationMethod: 'offline' }
    const result = replaceUjatRegionGroupRegions([draft], ['draft'], selected, makeId)
    if (!result.ok) throw new Error('unexpected rejection')
    expect(result.rows.map(r => r.regionCode)).toEqual(active)
    expect(result.rows.every(r => r.educationMethod === 'offline')).toBe(true)
    expect(ujatRegionSelectValue(selected, active)).toEqual([all, ...active])
  })
  it('shows selected regions in region-management order, not selection order', () => {
    expect(ujatRegionSelectValue(['DAEGU', 'SEOUL'], active)).toEqual(['SEOUL', 'DAEGU'])
    expect(ujatRegionSelectValue(['DAEGU', 'INCHEON', 'SEOUL'], active)).toEqual([all, ...active])
    expect(ujatRegionSelectValue(['OLD', 'INCHEON', 'seoul'], active)).toEqual(['seoul', 'INCHEON', 'OLD'])
  })
  it('allows individual deselection and clears active regions only on all deselection', () => {
    expect(resolveUjatRegionSelectChange(active, [all, 'SEOUL', 'DAEGU'], active)).toEqual(['SEOUL', 'DAEGU'])
    expect(resolveUjatRegionSelectChange([...active, 'OLD'], [...active, 'OLD'], active)).toEqual(['OLD'])
    expect(resolveUjatRegionSelectChange(active, [], active)).toEqual([])
  })
  it('keeps linked rows protected when all is deselected', () => {
    const rows = active.map((code, i) => row(code, code, i + 1, i === 0 ? [101] : []))
    expect(replaceUjatRegionGroupRegions(rows, active, resolveUjatRegionSelectChange(active, active, active), makeId))
      .toEqual({ ok: false, reason: 'LINKED_SCHEDULE' })
  })
  it('does not persist a sentinel or guess regions from an empty master list', () => {
    expect(resolveUjatRegionSelectChange([], [all, 'ALL', 'unknown'], [])).toEqual([])
    const draft = row('draft', null, 1)
    expect(replaceUjatRegionGroupRegions([draft], ['draft'], [all, 'ALL', ''], makeId)).toEqual({ ok: true, rows: [draft] })
  })
  it('inherits offline and textbook without copying dates or links', () => {
    const source = { ...row('seoul', 'SEOUL', 1, [101]), educationMethod: 'offline', textbook: { provisionMethod: 'ja' } }
    const draft = { rowId: 'new-2', displayOrder: 2, regionCode: null, startDate: null, endDate: null, dates: [], scheduleIds: [] }
    const result = withUjatStageFields(draft, source)
    expect(result).toEqual({ ...draft, educationName: source.educationName, educationMethod: 'offline', textbook: { provisionMethod: 'ja' } })
    expect(result.textbook).not.toBe(source.textbook)
  })
})
