/** @vitest-environment node */
import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalValue } from '@/entities/global-value/model/types'
import {
  captureGlobalValueListQueryEpoch,
  invalidateGlobalValueListQueryEpoch,
  resolveGlobalValueListAfterFetch,
} from './global-value-list-query-guard'
import { globalValueQueryKeys } from './query-keys'
import { commitGlobalValueListCache } from './hooks'

const service = vi.hoisted(() => ({
  listDeferred: null as {
    promise: Promise<GlobalValue[]>
    resolve: (rows: GlobalValue[]) => void
  } | null,
}))

vi.mock('./capabilities', () => ({ shouldUseGlobalValueRemoteApi: () => true }))
vi.mock('./service', () => ({
  listGlobalValuesService: () => service.listDeferred!.promise,
  saveGlobalValuesService: vi.fn(),
  reorderGlobalValuesService: vi.fn(),
  setGlobalValueActiveService: vi.fn(),
}))

function makeRows(version: number, mainPrefix = 'MAIN'): GlobalValue[] {
  return Array.from({ length: 6 }, (_, index) => {
    const id = index + 1
    const key = `value_${id}` as GlobalValue['key']
    return {
      id: String(id),
      key,
      sortOrder: id,
      isActive: true,
      mainText: `${mainPrefix}-${id}`,
      subText: `SUB-${id}`,
      iconKey: key,
      updatedAt: '',
      version,
    }
  })
}

describe('global-value hooks cache race', () => {
  beforeEach(() => {
    let resolve!: (rows: GlobalValue[]) => void
    service.listDeferred = {
      promise: new Promise<GlobalValue[]>(res => {
        resolve = res
      }),
      resolve,
    }
  })

  it('resolveGlobalValueListAfterFetch는 stale GET을 기존 캐시로 대체한다', () => {
    const saved = makeRows(9, 'SAVED')
    const stale = makeRows(2, 'STALE')
    const epochAtStart = captureGlobalValueListQueryEpoch()
    invalidateGlobalValueListQueryEpoch()
    expect(resolveGlobalValueListAfterFetch(epochAtStart, stale, saved)).toEqual(saved)
  })

  it('mutation 성공 후 도착한 list 응답이 PUT 캐시를 덮어쓰지 않는다', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    const key = globalValueQueryKeys.list('remote')
    const queryFn = async () => {
      const epochAtStart = captureGlobalValueListQueryEpoch()
      const fetched = await service.listDeferred!.promise
      return resolveGlobalValueListAfterFetch(
        epochAtStart,
        fetched,
        queryClient.getQueryData<GlobalValue[]>(key),
      )
    }

    const inFlightList = queryClient.fetchQuery({ queryKey: key, queryFn })
    invalidateGlobalValueListQueryEpoch()
    commitGlobalValueListCache(queryClient, makeRows(9, 'SAVED'))

    service.listDeferred!.resolve(makeRows(2, 'LATE'))
    const resolved = await inFlightList
    expect(resolved[0]?.version).toBe(9)
    expect(resolved[0]?.mainText).toBe('SAVED-1')
    expect(queryClient.getQueryData<GlobalValue[]>(key)?.[0]?.version).toBe(9)
  })
})