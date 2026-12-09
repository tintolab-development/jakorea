import assert from 'node:assert/strict'
import {
  findHistoryPeriodId,
  historyPeriodsForView,
  nowHistoryPeriodYears,
  resolveHistorySelection,
  resolveHistoryYearInPeriod,
  resolveYearForPeriod,
  syncHistorySelectionOnDataChange,
  type HistoryYearData,
} from './achievement-data.ts'

const empty: Record<number, HistoryYearData> = {}
assert.deepEqual(nowHistoryPeriodYears(empty), [2026])

const y2027: Record<number, HistoryYearData> = {
  2027: { year: 2027, months: [{ month: '03', items: ['미래'] }] },
  2028: { year: 2028, months: [{ month: '01', items: ['더 미래'] }] },
}
assert.deepEqual(nowHistoryPeriodYears(y2027), [2028, 2027])
assert.equal(findHistoryPeriodId(2027), '2026-now')
assert.equal(findHistoryPeriodId(2020), '2016-2020')
assert.equal(findHistoryPeriodId(2004), '2002-2010')

const periods = historyPeriodsForView(y2027)
assert.equal(periods[0]?.id, '2026-now')
assert.deepEqual(periods[0]?.years, [2028, 2027])
assert.equal(resolveYearForPeriod('2026-now', y2027), 2028)

const afterDelete2028: Record<number, HistoryYearData> = { 2027: y2027[2027]! }
assert.deepEqual(nowHistoryPeriodYears(afterDelete2028), [2027])
assert.equal(resolveYearForPeriod('2026-now', afterDelete2028), 2027)

const mixed = {
  2024: { year: 2024, months: [{ month: '12', items: ['최근'] }] },
  2020: { year: 2020, months: [{ month: '01', items: ['과거'] }] },
}
assert.deepEqual(resolveHistorySelection(mixed), { periodId: '2021-2025', year: 2024 })

assert.equal(resolveHistoryYearInPeriod('2026-now', 2028, y2027), 2028)
assert.equal(resolveHistoryYearInPeriod('2026-now', 2028, afterDelete2028), 2027)

const on2027 = { periodId: '2026-now', year: 2027 }
assert.deepEqual(syncHistorySelectionOnDataChange(y2027, on2027), on2027)
assert.deepEqual(syncHistorySelectionOnDataChange(afterDelete2028, { periodId: '2026-now', year: 2028 }), {
  periodId: '2026-now',
  year: 2027,
})
assert.equal(resolveHistoryYearInPeriod('2021-2025', 2020, mixed), 2024)

const historyInvariant = syncHistorySelectionOnDataChange(mixed, {
  periodId: '2021-2025',
  year: 2020,
})
assert.deepEqual(historyInvariant, {
  periodId: '2021-2025',
  year: 2024,
})
const historyInvariantPass =
  historyInvariant.periodId === '2021-2025' && historyInvariant.year === 2024
console.log(
  `H02_HISTORY_PERIOD_INVARIANT=${historyInvariantPass ? 'PASS' : 'FAIL'}`,
  JSON.stringify(historyInvariant),
)
if (!historyInvariantPass) {
  process.exit(1)
}

console.log('achievement-data selfcheck: ok')