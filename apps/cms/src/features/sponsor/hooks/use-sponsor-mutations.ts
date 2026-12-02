import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  addSponsorContact,
  createSponsor,
  SponsorLogoRegistrationError,
  SponsorCreationUnconfirmedError,
  deleteSponsor,
  deleteSponsorContacts,
  deleteSponsorProgramHistories,
  deleteSponsors,
  endSponsorship,
  updateSponsorBasicInfo,
  updateSponsorContact,
  updateSponsorStatus,
} from '@/features/sponsor/api/admin-sponsors-service'
import { dataManagementQueryKeys } from '@/features/data-management/api/data-management-query-keys'
import { parseSponsorOrganizationKindFilter } from '@/features/sponsor/api/sponsor-filter-params'
import {
  applyDeletedContactsToDetail,
  refetchSponsorContactsAfterSave,
} from '@/features/sponsor/lib/contact-query-cache'
import { applySponsorStatusToCachedLists } from '@/features/sponsor/lib/apply-status-to-list'
import type {
  SponsorManagementDetailView,
  SponsorManagementRow,
} from '@/features/sponsor/model/sponsor-management.types'
import {
  applyCreatedToMatchingArrayLists,
  applyUpdatedToMatchingArrayLists,
  invalidateArrayLists,
} from '@/shared/lib/query-list-cache'
import {
  applyDeletedSponsorsToLists,
  cancelSponsorListQueries,
  discardDeletedSponsorCaches,
  invalidateSponsorListCaches,
} from '@/features/sponsor/lib/query-cache'
import dayjs from 'dayjs'
import { isSponsorSponsorshipStatus } from '@/features/sponsor/model/sponsorship-status'

function rowId(row: SponsorManagementRow): string {
  return String(row.id ?? '')
}

function detailToListRow(detail: SponsorManagementDetailView): SponsorManagementRow {
  return {
    id: detail.id,
    name: detail.name,
    nameEn: detail.nameEn,
    description: detail.description,
    contactInfo: detail.contactInfo,
    managers: detail.managers,
    securityMemo: detail.securityMemo,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
    organizationKind: detail.organizationKind,
    sponsorshipStatus: detail.sponsorshipStatus,
    sponsorshipStartDate: detail.sponsorshipStartDate,
    programCount: detail.programCount,
    totalDonationAmount: detail.totalDonationAmount,
    totalBeneficiaryCount: detail.totalBeneficiaryCount,
  }
}

function sponsorMatchesListFilter(
  queryKey: readonly unknown[],
  row: SponsorManagementRow
): boolean {
  const raw = queryKey[queryKey.length - 1]
  if (typeof raw !== 'string') return true
  const params = new URLSearchParams(raw)
  const kind = parseSponsorOrganizationKindFilter(params.get('sp_kind'))
  if (kind !== 'ALL' && (row.organizationKind ?? 'corporate') !== kind) return false

  const st = params.get('sp_st')
  if (isSponsorSponsorshipStatus(st)) {
    if ((row.sponsorshipStatus ?? 'active') !== st) return false
  }

  const nameQ = (params.get('sp_name') ?? '').trim()
  if (nameQ && !row.name.includes(nameQ)) return false

  const mgrQ = (params.get('sp_mgr') ?? '').trim()
  if (mgrQ) {
    const managers = row.managers ?? []
    if (!managers.some(m => m.name.includes(mgrQ))) return false
  }

  const from = (params.get('sp_from') ?? '').trim()
  const to = (params.get('sp_to') ?? '').trim()
  if (from || to) {
    const rawDate = row.sponsorshipStartDate
    if (rawDate == null || rawDate === '') return false
    const day = dayjs(rawDate).format('YYYY-MM-DD')
    if (from && day < from) return false
    if (to && day > to) return false
  }

  return true
}

function patchSponsorDetailStatus(
  queryClient: QueryClient,
  sponsorId: string,
  sponsorshipStatus: NonNullable<SponsorManagementRow['sponsorshipStatus']>
): void {
  const detailKey = dataManagementQueryKeys.sponsors.detail(sponsorId)
  if (!queryClient.getQueryData(detailKey)) return
  queryClient.setQueryData<SponsorManagementDetailView>(detailKey, old =>
    old ? { ...old, sponsorshipStatus } : old
  )
}

function patchSponsorOptionsList(
  queryClient: QueryClient,
  mutate: (old: SponsorManagementRow[]) => SponsorManagementRow[]
): void {
  const key = dataManagementQueryKeys.sponsors.options()
  const old = queryClient.getQueryData<SponsorManagementRow[]>(key)
  if (!Array.isArray(old)) return
  queryClient.setQueryData(key, mutate(old))
}

export function useSponsorMutations() {
  const queryClient = useQueryClient()
  const listsKey = dataManagementQueryKeys.sponsors.listAll()

  const createMutation = useMutation({
    mutationFn: createSponsor,
    retry: false,
    onError: error => {
      if (error instanceof SponsorLogoRegistrationError || error instanceof SponsorCreationUnconfirmedError) {
        // A committed sponsor may already exist even if the response was lost.
        void invalidateSponsorListCaches(queryClient)
      }
    },
    onSuccess: async created => {
      if (!created.id) {
        await invalidateArrayLists(queryClient, listsKey)
        await queryClient.invalidateQueries({
          queryKey: dataManagementQueryKeys.sponsors.options(),
        })
        return
      }
      applyCreatedToMatchingArrayLists(
        queryClient,
        listsKey,
        created,
        rowId,
        sponsorMatchesListFilter
      )
      void queryClient.invalidateQueries({ queryKey: listsKey })
      patchSponsorOptionsList(queryClient, old =>
        old.some(row => row.id === created.id) ? old : [created, ...old]
      )
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteSponsor,
    onSuccess: async (_data, id) => {
      await cancelSponsorListQueries(queryClient)
      discardDeletedSponsorCaches(queryClient, id)
      applyDeletedSponsorsToLists(queryClient, id)
      await invalidateSponsorListCaches(queryClient)
    },
    retry: false,
  })

  const bulkDeleteMutation = useMutation({
    mutationFn: deleteSponsors,
    onSuccess: async (_data, ids) => {
      await cancelSponsorListQueries(queryClient)
      for (const id of ids) {
        discardDeletedSponsorCaches(queryClient, id)
      }
      applyDeletedSponsorsToLists(queryClient, ids)
      await invalidateSponsorListCaches(queryClient)
    },
    retry: false,
  })

  const deleteProgramHistoriesMutation = useMutation({
    mutationFn: ({ sponsorId, ids }: { sponsorId: string; ids: string[] }) =>
      deleteSponsorProgramHistories(sponsorId, ids),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: dataManagementQueryKeys.sponsors.programHistoriesAll(
            variables.sponsorId
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: dataManagementQueryKeys.sponsors.detail(variables.sponsorId),
        }),
        queryClient.invalidateQueries({
          queryKey: dataManagementQueryKeys.sponsors.listAll(),
        }),
      ])
    },
    retry: false,
  })

  const updateStatusMutation = useMutation({
    mutationFn: ({
      sponsorId,
      sponsorshipStatus,
      existing,
    }: {
      sponsorId: string
      sponsorshipStatus: Parameters<typeof updateSponsorStatus>[1]
      existing: SponsorManagementRow
    }) => updateSponsorStatus(sponsorId, sponsorshipStatus, existing),
    onSuccess: (_data, variables) => {
      applySponsorStatusToCachedLists(
        queryClient,
        variables.sponsorId,
        variables.sponsorshipStatus
      )
      patchSponsorDetailStatus(queryClient, variables.sponsorId, variables.sponsorshipStatus)
      patchSponsorOptionsList(queryClient, old =>
        old.map(row =>
          row.id === variables.sponsorId
            ? { ...row, sponsorshipStatus: variables.sponsorshipStatus }
            : row
        )
      )
    },
    retry: false,
  })

  const updateBasicInfoMutation = useMutation({
    mutationFn: ({
      sponsorId,
      basicInfo,
      existing,
    }: {
      sponsorId: string
      basicInfo: Parameters<typeof updateSponsorBasicInfo>[1]
      existing: Parameters<typeof updateSponsorBasicInfo>[2]
    }) => updateSponsorBasicInfo(sponsorId, basicInfo, existing),
    onSuccess: async (updated, variables) => {
      if (!updated?.id) {
        await invalidateArrayLists(queryClient, listsKey)
        await queryClient.invalidateQueries({
          queryKey: dataManagementQueryKeys.sponsors.detail(variables.sponsorId),
        })
        return
      }
      queryClient.setQueryData(dataManagementQueryKeys.sponsors.detail(updated.id), updated)
      const listRow = detailToListRow(updated)
      applyUpdatedToMatchingArrayLists(
        queryClient,
        listsKey,
        listRow,
        rowId,
        sponsorMatchesListFilter
      )
      patchSponsorOptionsList(queryClient, old => {
        const found = old.some(row => row.id === listRow.id)
        return found
          ? old.map(row => (row.id === listRow.id ? { ...row, ...listRow } : row))
          : [listRow, ...old]
      })
    },
  })

  const endSponsorshipMutation = useMutation({
    mutationFn: endSponsorship,
    onSuccess: (_data, sponsorId) => {
      applySponsorStatusToCachedLists(queryClient, sponsorId, 'ended')
      patchSponsorDetailStatus(queryClient, sponsorId, 'ended')
      patchSponsorOptionsList(queryClient, old =>
        old.map(row => (row.id === sponsorId ? { ...row, sponsorshipStatus: 'ended' } : row))
      )
    },
  })

  const addContactMutation = useMutation({
    mutationFn: ({
      sponsorId,
      payload,
      contactType,
    }: {
      sponsorId: string
      payload: Parameters<typeof addSponsorContact>[1]
      contactType: Parameters<typeof addSponsorContact>[2]
    }) => addSponsorContact(sponsorId, payload, contactType),
    onSuccess: async (_created, variables) => {
      await refetchSponsorContactsAfterSave(queryClient, variables.sponsorId)
    },
  })

  const updateContactMutation = useMutation({
    mutationFn: ({ row }: { row: Parameters<typeof updateSponsorContact>[0]; sponsorId: string }) =>
      updateSponsorContact(row),
    onSuccess: async (_updated, variables) => {
      await refetchSponsorContactsAfterSave(queryClient, variables.sponsorId)
    },
  })

  const deleteContactsMutation = useMutation({
    mutationFn: ({ ids }: { ids: Parameters<typeof deleteSponsorContacts>[0]; sponsorId: string }) =>
      deleteSponsorContacts(ids),
    onSuccess: (_data, variables) => {
      applyDeletedContactsToDetail(queryClient, variables.sponsorId, variables.ids)
    },
  })

  return {
    createMutation,
    deleteMutation,
    bulkDeleteMutation,
    deleteProgramHistoriesMutation,
    updateStatusMutation,
    updateBasicInfoMutation,
    endSponsorshipMutation,
    addContactMutation,
    updateContactMutation,
    deleteContactsMutation,
  }
}
