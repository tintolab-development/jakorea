import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  globalValues: vi.fn(),
  updateGlobalValues: vi.fn(),
}))

vi.mock('@/shared/api/generated/ja-korea/ja-korea-api', () => ({
  getJAKoreaHomepageAdminAPIJAKoreaSubset: () => api,
}))

import { createGlobalValueEditSession } from './global-value-edit-session'
import {
  reorderGlobalValuesService,
  saveGlobalValuesService,
  setGlobalValueActiveService,
} from './service'
import type { GlobalValue } from '@/entities/global-value/model/types'
import { GlobalValueVersionConflictError } from './global-value-version-snapshot'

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

describe('global-value service mutation guard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    api.updateGlobalValues.mockImplementation(async body =>
      body.items.map((item: { id: number; version?: number; mainText?: string; subText?: string; enabled?: boolean; displayOrder?: number }) =>
        apiRow(
          item.id,
          item.version ?? 1,
          item.mainText ?? `M${item.id}`,
          item.subText ?? `S${item.id}`,
        ),
      ),
    )
  })

  it('저장 시 GET version이 스냅샷과 다르면 PUT하지 않는다', async () => {
    api.globalValues.mockResolvedValueOnce(Array.from({ length: 6 }, (_, i) => apiRow(i + 1, 3)))
    const session = createGlobalValueEditSession(
      Array.from({ length: 6 }, (_, i) => domainRow(i + 1, 1)),
    )
    await expect(
      saveGlobalValuesService({
        session,
        draftTexts: { '1': { mainText: 'CHANGED', subText: 'S1' } },
      }),
    ).rejects.toBeInstanceOf(GlobalValueVersionConflictError)
    expect(api.updateGlobalValues).not.toHaveBeenCalled()
  })

  it('변경 없는 저장은 PUT을 호출하지 않는다', async () => {
    const rows = Array.from({ length: 6 }, (_, i) => domainRow(i + 1, 2))
    api.globalValues.mockResolvedValueOnce(Array.from({ length: 6 }, (_, i) => apiRow(i + 1, 2)))
    const session = createGlobalValueEditSession(rows)
  const draftTexts = Object.fromEntries(
      rows.map(row => [row.id, { mainText: row.mainText, subText: row.subText }]),
    )
    await saveGlobalValuesService({ session, draftTexts })
    expect(api.updateGlobalValues).not.toHaveBeenCalled()
  })

  it('스냅샷 일치 시 변경 행만 PUT 본문에 반영한다', async () => {
    api.globalValues.mockResolvedValueOnce(Array.from({ length: 6 }, (_, i) => apiRow(i + 1, 4)))
    const session = createGlobalValueEditSession(
      Array.from({ length: 6 }, (_, i) => domainRow(i + 1, 4)),
    )
    await saveGlobalValuesService({
      session,
      draftTexts: {
        '1': { mainText: 'NEW_MAIN', subText: 'S1' },
        '2': { mainText: 'M2', subText: 'S2' },
        '3': { mainText: 'M3', subText: 'S3' },
        '4': { mainText: 'M4', subText: 'S4' },
        '5': { mainText: 'M5', subText: 'S5' },
        '6': { mainText: 'M6', subText: 'S6' },
      },
    })
    expect(api.updateGlobalValues).toHaveBeenCalledTimes(1)
    const payload = api.updateGlobalValues.mock.calls[0]?.[0]
    expect(payload.items.find((row: { id: number }) => row.id === 1)?.mainText).toBe('NEW_MAIN')
    expect(payload.items.find((row: { id: number }) => row.id === 2)?.mainText).toBe('M2')
    expect(payload.items.find((row: { id: number }) => row.id === 1)?.version).toBe(4)
  })

  it('순서 변경도 스냅샷 불일치 시 PUT하지 않는다', async () => {
    api.globalValues.mockResolvedValueOnce(Array.from({ length: 6 }, (_, i) => apiRow(i + 1, 9)))
    const snapshot = Object.fromEntries(
      Array.from({ length: 6 }, (_, i) => [String(i + 1), 1]),
    )
    await expect(
      reorderGlobalValuesService({
        orderedIds: ['2', '1', '3', '4', '5', '6'],
        versionSnapshot: snapshot,
      }),
    ).rejects.toBeInstanceOf(GlobalValueVersionConflictError)
    expect(api.updateGlobalValues).not.toHaveBeenCalled()
  })

  it('활성화 변경은 스냅샷 일치 시에만 PUT한다', async () => {
    api.globalValues.mockResolvedValueOnce(Array.from({ length: 6 }, (_, i) => apiRow(i + 1, 5)))
    const snapshot = Object.fromEntries(
      Array.from({ length: 6 }, (_, i) => [String(i + 1), 5]),
    )
    await setGlobalValueActiveService({ id: '3', isActive: false, versionSnapshot: snapshot })
    expect(api.updateGlobalValues).toHaveBeenCalledTimes(1)
    const payload = api.updateGlobalValues.mock.calls[0]?.[0]
    expect(payload.items.find((row: { id: number }) => row.id === 3)?.enabled).toBe(false)
    expect(payload.items.find((row: { id: number }) => row.id === 1)?.mainText).toBe('M1')
  })
})