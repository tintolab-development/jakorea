/**
 * 공개 투명경영 원칙 — displayOrder 순 노출, 아이콘은 id/iconCode 고정.
 * 수익·지출 차트/표 데이터 원천 분리 및 총계 회귀.
 */
import assert from 'node:assert/strict'
import { formatFinanceTableTotalPercent } from '../lib/format.ts'
import { mapPublicTransparency } from './mappers.ts'

const mapped = mapPublicTransparency({
  introSubText: '투명한 운영으로 신뢰를 이어갑니다.',
  introMainText: 'JA Korea는 NGO로서 신뢰를 바탕으로 운영합니다.',
  principles: [
    {
      id: 5,
      itemCode: 'PRINCIPLE_5',
      iconCode: 'TRANSPARENCY_PRINCIPLE_5',
      title: '파트너십',
      subText: '다섯 번째',
      displayOrder: 1,
    },
    {
      id: 1,
      itemCode: 'PRINCIPLE_1',
      iconCode: 'TRANSPARENCY_PRINCIPLE_1',
      title: '회계 투명성',
      subText: '첫 번째',
      displayOrder: 5,
    },
    {
      id: 3,
      itemCode: 'PRINCIPLE_3',
      iconCode: 'TRANSPARENCY_PRINCIPLE_3',
      title: '개인정보 보호',
      subText: '세 번째',
      displayOrder: 2,
    },
  ],
})

assert.deepEqual(
  mapped.principles.map(row => ({ id: row.id, icon: row.icon, title: row.title })),
  [
    { id: '5', icon: 'partnership', title: '파트너십' },
    { id: '3', icon: 'privacy', title: '개인정보 보호' },
    { id: '1', icon: 'audit', title: '회계 투명성' },
  ],
)

assert.equal(mapped.heroLabel, '투명한 운영으로 신뢰를 이어갑니다.')
assert.equal(mapped.heroTitle, 'JA Korea는 NGO로서 신뢰를 바탕으로 운영합니다.')

const missingOrder = mapPublicTransparency({
  principles: [
    { id: 2, iconCode: 'TRANSPARENCY_PRINCIPLE_2', title: '거버넌스', subText: 'A' },
    { id: 4, iconCode: 'TRANSPARENCY_PRINCIPLE_4', title: '자산', subText: 'B' },
  ],
})
assert.deepEqual(
  missingOrder.principles.map(row => row.icon),
  ['governance', 'asset'],
)

const emptyCopy = mapPublicTransparency({
  principles: [
    {
      id: 4,
      itemCode: 'PRINCIPLE_4',
      iconCode: 'TRANSPARENCY_PRINCIPLE_4',
      title: '',
      subText: '',
      displayOrder: 1,
    },
    {
      id: 2,
      itemCode: 'PRINCIPLE_2',
      iconCode: 'TRANSPARENCY_PRINCIPLE_2',
      title: '거버넌스',
      subText: 'A',
      displayOrder: 2,
    },
  ],
})
assert.equal(emptyCopy.principles.length, 2)
assert.deepEqual(emptyCopy.principles[0], {
  id: '4',
  icon: 'asset',
  title: '',
  description: [],
})

const chartSlice = {
  id: 1,
  itemName: '그래프 전용',
  ratio: 100,
  amount: 6_685_750_266,
  displayOrder: 1,
  colorHex: '#01a1af',
}

const tableSliceA = {
  id: 2,
  itemName: '표 항목 A',
  ratio: 60.5,
  amount: 4_044_879_911,
  displayOrder: 1,
  colorHex: '#285f74',
}

const tableSliceB = {
  id: 3,
  itemName: '표 항목 B',
  ratio: 40.49,
  amount: 2_640_870_356,
  displayOrder: 2,
  colorHex: '#01a1af',
}

const expenseChartSlice = {
  id: 10,
  itemName: '지출 그래프',
  ratio: 100,
  amount: 6_012_724_646,
  displayOrder: 1,
  colorHex: '#01a1af',
  expenseCategory: 'DIRECT_PROGRAM' as const,
}

const QA_EXPENSE_DIRECT_AMOUNT = 5_708_447_787
const QA_EXPENSE_OTHER_AMOUNT = 304_276_872
const QA_EXPENSE_TOTAL_AMOUNT = 6_012_724_659

const expenseTableDirect = {
  id: 11,
  itemName: '직접사업비',
  ratio: 95.94,
  amount: QA_EXPENSE_DIRECT_AMOUNT,
  displayOrder: 1,
  colorHex: '#285f74',
  expenseCategory: 'DIRECT_PROGRAM' as const,
}

const expenseTableOther = {
  id: 13,
  itemName: '직접사업비 이외 비용',
  ratio: 17.06,
  amount: QA_EXPENSE_OTHER_AMOUNT,
  displayOrder: 2,
  colorHex: '#9ca3af',
  expenseCategory: 'OTHER' as const,
}

const splitFinance = mapPublicTransparency({
  incomeChart: {
    view: 'CHART',
    totalAmount: 6_685_750_266,
    totalRatio: 100,
    items: [chartSlice],
  },
  incomeTable: {
    view: 'TABLE',
    totalAmount: 6_685_750_267,
    totalRatio: 100.99,
    items: [tableSliceA, tableSliceB],
  },
  expenseChart: {
    view: 'CHART',
    totalAmount: 6_012_724_646,
    totalRatio: 100,
    items: [expenseChartSlice],
  },
  expenseTable: {
    view: 'TABLE',
    totalAmount: QA_EXPENSE_TOTAL_AMOUNT,
    totalRatio: 113,
    directProgramRatio: 95.94,
    directProgramAmount: QA_EXPENSE_DIRECT_AMOUNT,
    otherRatio: 17.06,
    otherAmount: QA_EXPENSE_OTHER_AMOUNT,
    items: [expenseTableDirect, expenseTableOther],
  },
})

assert.equal(splitFinance.revenueChartSummary.totalAmount, 6_685_750_266)
assert.equal(splitFinance.revenueTableSummary.totalAmount, 6_685_750_267)
assert.equal(splitFinance.revenueChartSummary.slices[0]?.label, '그래프 전용')
assert.equal(splitFinance.revenueTableSummary.slices[0]?.label, '표 항목 A')
assert.equal(splitFinance.revenueTableSummary.slices[1]?.label, '표 항목 B')
assert.equal(splitFinance.expenseChartSummary.totalAmount, 6_012_724_646)
assert.equal(splitFinance.expenseTableSummary.totalAmount, 6_012_724_659)
assert.equal(splitFinance.expenseChartSummary.slices[0]?.amount, 6_012_724_646)
assert.equal(splitFinance.expenseTableSummary.totalRatio, 113)
assert.deepEqual(splitFinance.revenueOrder, [String(tableSliceA.id), String(tableSliceB.id)])

const expenseGroups = splitFinance.expenseGroups
assert.equal(expenseGroups.length, 2)
const directGroup = expenseGroups.find(group => group.id === 'direct')
const indirectGroup = expenseGroups.find(group => group.id === 'indirect')
assert.equal(directGroup?.subtotal.amount, QA_EXPENSE_DIRECT_AMOUNT)
assert.equal(directGroup?.subtotal.percent, '95.94')
assert.equal(indirectGroup?.subtotal.amount, QA_EXPENSE_OTHER_AMOUNT)
assert.equal(indirectGroup?.subtotal.percent, '17.06')
const directRowsSum =
  directGroup?.rows.reduce((sum, row) => sum + row.amount, 0) ?? 0
const otherRowsSum =
  indirectGroup?.rows.reduce((sum, row) => sum + row.amount, 0) ?? 0
assert.equal(directRowsSum, QA_EXPENSE_DIRECT_AMOUNT)
assert.equal(otherRowsSum, QA_EXPENSE_OTHER_AMOUNT)
assert.equal(QA_EXPENSE_DIRECT_AMOUNT + QA_EXPENSE_OTHER_AMOUNT, QA_EXPENSE_TOTAL_AMOUNT)
assert.equal(formatFinanceTableTotalPercent(splitFinance.expenseTableSummary.totalRatio), '113.00%')

const emptyChart = mapPublicTransparency({
  incomeTable: { totalAmount: 100, items: [{ id: 1, itemName: 'A', ratio: 100, amount: 100 }] },
})
assert.equal(emptyChart.revenueChartSummary.slices.length, 0)
assert.equal(emptyChart.revenueTableSummary.slices.length, 1)

const nearHundred = mapPublicTransparency({
  incomeTable: {
    totalAmount: 1,
    totalRatio: 99.99,
    items: [{ id: 1, itemName: 'A', ratio: 99.99, amount: 1 }],
  },
})
assert.equal(formatFinanceTableTotalPercent(nearHundred.revenueTableSummary.totalRatio), '100.0%')

const exactHundred = mapPublicTransparency({
  incomeTable: {
    totalAmount: 100,
    totalRatio: 100,
    items: [{ id: 1, itemName: 'A', ratio: 100, amount: 100 }],
  },
})
assert.equal(formatFinanceTableTotalPercent(exactHundred.revenueTableSummary.totalRatio), '100.0%')
assert.equal(formatFinanceTableTotalPercent(100.99), '100.99%')
assert.equal(formatFinanceTableTotalPercent(113), '113.00%')

console.log('transparency mappers.selfcheck ok')
