import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  globalValues: vi.fn(),
  updateGlobalValues: vi.fn(),
}))

vi.mock('@/shared/api/generated/ja-korea/ja-korea-api', () => ({
  getJAKoreaHomepageAdminAPIJAKoreaSubset: () => api,
}))

import { createGlobalValueEditSession } from './global-value-edit-session'
import { saveGlobalValuesService } from './service'
import type { GlobalValue } from '@/entities/global-value/model/types'

function apiRow(id: number, version = 1, mainText = `M${id}`, subText = `S${id}`) {
  return {
    id,
    itemCode: `VALUE_${id}`,
    iconCode: `GLOBAL_VALUE_${id}`,
    mainText,
    subText,
    enabled: true,
    displayOrder: id,
    version,
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

function domainRow(id: number, version = 1, mainText = `M${id}`, subText = `S${id}`): GlobalValue {
  const key = `value_${id}` as GlobalValue['key']
  return {
    id: String(id),
    key,
    sortOrder: id,
    isActive: true,
    mainText,
    subText,
    iconKey: key,
    updatedAt: '2026-01-01T00:00:00Z',
    version,
  }
}

function fullDraftTexts(rows: GlobalValue[]) {
  return Object.fromEntries(rows.map(row => [row.id, { mainText: row.mainText, subText: row.subText }]))
}

describe('global-value field-level save merge', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.updateGlobalValues.mockImplementation(async body =>
      body.items.map(
        (item: {
          id: number
          version?: number
          mainText?: string
          subText?: string
          enabled?: boolean
          displayOrder?: number
        }) =>
          apiRow(
            item.id,
            (item.version ?? 0) + 1,
            item.mainText ?? `M${item.id}`,
            item.subText ?? `S${item.id}`,
          ),
      ),
    )
  })

  it('메인만 변경하면 PUT 본문에 최신 서버 서브 문구가 유지된다', async () => {
    const baselineRows = Array.from({ length: 6 }, (_, i) => domainRow(i + 1, 1))
    baselineRows[0] = domainRow(1, 1, 'MAIN-A', 'SUB-A')
    const session = createGlobalValueEditSession(baselineRows)
    const syncedSession = {
      ...session,
      versionsById: { ...session.versionsById, '1': 2 },
    }
    api.globalValues.mockResolvedValueOnce([
      apiRow(1, 2, 'MAIN-A', 'SUB-B'),
      ...Array.from({ length: 5 }, (_, i) => apiRow(i + 2, 1)),
    ])
    const draftTexts = fullDraftTexts(baselineRows)
    draftTexts['1'] = { mainText: 'MAIN-A-EDIT', subText: 'SUB-A' }

    await saveGlobalValuesService({ session: syncedSession, draftTexts })
    expect(api.updateGlobalValues).toHaveBeenCalledTimes(1)
    const payload = api.updateGlobalValues.mock.calls[0]?.[0]
    const row1 = payload.items.find((row: { id: number }) => row.id === 1)
    expect(row1?.mainText).toBe('MAIN-A-EDIT')
    expect(row1?.subText).toBe('SUB-B')
    expect(payload.items.find((row: { id: number }) => row.id === 2)?.mainText).toBe('M2')
  })
})