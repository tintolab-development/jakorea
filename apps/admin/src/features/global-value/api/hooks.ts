import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { GlobalValue } from '@/entities/global-value/model/types'
import type { GlobalValueEditSession } from './global-value-edit-session'
import { shouldUseGlobalValueRemoteApi } from './capabilities'
import {
  captureGlobalValueListQueryEpoch,
  invalidateGlobalValueListQueryEpoch,
  resolveGlobalValueListAfterFetch,
} from './global-value-list-query-guard'
import { globalValueQueryKeys } from './query-keys'
import {
  listGlobalValuesService,
  reorderGlobalValuesService,
  saveGlobalValuesService,
  setGlobalValueActiveService,
  type SaveGlobalValuesServiceInput,
} from './service'
import type { GlobalValueVersionSnapshot } from './global-value-version-snapshot'

function source(): 'remote' | 'local' {
  return shouldUseGlobalValueRemoteApi() ? 'remote' : 'local'
}

function listQueryKey() {
  return globalValueQueryKeys.list(source())
}

async function cancelActiveListQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await queryClient.cancelQueries({ queryKey: listQueryKey() })
}

export async function beginGlobalValueListMutation(queryClient: ReturnType<typeof useQueryClient>) {
  invalidateGlobalValueListQueryEpoch()
  await cancelActiveListQueries(queryClient)
}

export function commitGlobalValueListCache(
  queryClient: ReturnType<typeof useQueryClient>,
  rows: GlobalValue[],
) {
  invalidateGlobalValueListQueryEpoch()
  queryClient.setQueryData(listQueryKey(), rows)
}

export function useGlobalValuesList(enabled = true) {
  const queryClient = useQueryClient()
  const dataSource = source()
  return useQuery({
    queryKey: globalValueQueryKeys.list(dataSource),
    queryFn: async () => {
      const epochAtStart = captureGlobalValueListQueryEpoch()
      const rows = await listGlobalValuesService()
      return resolveGlobalValueListAfterFetch(
        epochAtStart,
        rows,
        queryClient.getQueryData<GlobalValue[]>(listQueryKey()),
      )
    },
    enabled,
    staleTime: dataSource === 'remote' ? 30_000 : Number.POSITIVE_INFINITY,
    retry: dataSource === 'remote' ? 1 : false,
  })
}

export function useReorderGlobalValues() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { orderedIds: string[]; versionSnapshot: GlobalValueVersionSnapshot }) =>
      reorderGlobalValuesService(input),
    retry: false,
    onMutate: async () => {
      await beginGlobalValueListMutation(queryClient)
    },
    onSuccess: rows => {
      commitGlobalValueListCache(queryClient, rows)
    },
  })
}

export function useSetGlobalValueActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      id: string
      isActive: boolean
      versionSnapshot: GlobalValueVersionSnapshot
    }) => setGlobalValueActiveService(input),
    retry: false,
    onMutate: async () => {
      await beginGlobalValueListMutation(queryClient)
    },
    onSuccess: rows => {
      commitGlobalValueListCache(queryClient, rows)
    },
  })
}

export function useSaveGlobalValues() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SaveGlobalValuesServiceInput) => saveGlobalValuesService(input),
    retry: false,
    onMutate: async () => {
      await beginGlobalValueListMutation(queryClient)
    },
    onSuccess: rows => {
      commitGlobalValueListCache(queryClient, rows)
    },
  })
}

export type { SaveGlobalValuesServiceInput, GlobalValueEditSession }