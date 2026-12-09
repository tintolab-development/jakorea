import assert from 'node:assert/strict'
import type { GlobalValueResponse } from '@/shared/api/generated/ja-korea/schemas/globalValueResponse'
import { assertGlobalValueApiResponses } from './global-value-api-contract.ts'
import { mapValidatedGlobalValueResponses } from './global-value-response-mapper.ts'

function validRow(
  id: number,
  displayOrder: number,
  overrides: Partial<GlobalValueResponse> = {},
): GlobalValueResponse {
  return {
    id,
    itemCode: `VALUE_${id}`,
    iconCode: `GLOBAL_VALUE_${id}`,
    mainText: `MAIN_${id}`,
    subText: `SUB_${id}`,
    enabled: true,
    displayOrder,
    version: 1,
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function validSix(version = 1): GlobalValueResponse[] {
  return Array.from({ length: 6 }, (_, i) => validRow(i + 1, i + 1, { version }))
}

const six = validSix()
assert.doesNotThrow(() => assertGlobalValueApiResponses(six))
assert.doesNotThrow(() => assertGlobalValueApiResponses(validSix(0)))

const mapped = mapValidatedGlobalValueResponses(six)
assert.equal(mapped.length, 6)
assert.equal(mapped[0]?.version, 1)

const cases: { label: string; rows: GlobalValueResponse[]; pattern: RegExp }[] = [
  {
    label: 'duplicate id',
    rows: [validRow(1, 1), validRow(1, 2), ...validSix().slice(2)],
    pattern: /id가 중복/,
  },
  {
    label: 'id out of range',
    rows: [...validSix().slice(0, 5), validRow(7, 6)],
    pattern: /id가 올바르지 않습니다/,
  },
  {
    label: 'fractional id',
    rows: [{ ...validRow(1, 1), id: 1.5 as unknown as number }, ...validSix().slice(1)],
    pattern: /id가 올바르지 않습니다/,
  },
  {
    label: 'negative version',
    rows: validSix().map((row, i) => (i === 0 ? { ...row, version: -1 } : row)),
    pattern: /version이 올바르지 않습니다/,
  },
  {
    label: 'fractional version',
    rows: validSix().map((row, i) => (i === 0 ? { ...row, version: 1.2 } : row)),
    pattern: /version이 올바르지 않습니다/,
  },
  {
    label: 'missing version',
    rows: validSix().map((row, i) =>
      i === 0 ? { ...row, version: undefined as unknown as number } : row,
    ),
    pattern: /version이 누락/,
  },
  {
    label: 'fractional displayOrder',
    rows: validSix().map((row, i) =>
      i === 0 ? { ...row, displayOrder: 1.5 } : row,
    ),
    pattern: /displayOrder가 올바르지 않습니다/,
  },
  {
    label: 'duplicate itemCode',
    rows: [
      validRow(1, 1, { itemCode: 'VALUE_2', iconCode: 'GLOBAL_VALUE_2' }),
      validRow(2, 2, { itemCode: 'VALUE_1', iconCode: 'GLOBAL_VALUE_1' }),
      ...validSix().slice(2),
    ],
    pattern: /itemCode가 id=1와 일치하지 않습니다/,
  },
  {
    label: 'unknown itemCode',
    rows: validSix().map((row, i) => (i === 0 ? { ...row, itemCode: 'VALUE_7' } : row)),
    pattern: /itemCode가 id=1와 일치하지 않습니다/,
  },
  {
    label: 'missing enabled',
    rows: validSix().map((row, i) =>
      i === 0 ? { ...row, enabled: undefined as unknown as boolean } : row,
    ),
    pattern: /enabled는 boolean/,
  },
]

for (const { rows, pattern } of cases) {
  assert.throws(() => assertGlobalValueApiResponses(rows), pattern)
  assert.throws(() => mapValidatedGlobalValueResponses(rows), pattern)
}

console.log('global-value-api-contract selfcheck: ok')