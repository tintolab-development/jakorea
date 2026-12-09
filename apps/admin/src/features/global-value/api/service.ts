import type { GlobalValue } from '@/entities/global-value/model/types'
import { getJAKoreaHomepageAdminAPIJAKoreaSubset } from '@/shared/api/generated/ja-korea/ja-korea-api'
import type { GlobalValueResponse } from '@/shared/api/generated/ja-korea/schemas/globalValueResponse'
import { assertGlobalValuesBulkContract } from './global-value-bulk-contract'
import {
  buildChangedGlobalValueTextPatches,
  type GlobalValueEditSession,
} from './global-value-edit-session'
import { mapValidatedGlobalValueResponses } from './global-value-response-mapper'
import { toGlobalValueBulkRequest } from './mappers'
import {
  assertGlobalValueVersionSnapshot,
  type GlobalValueVersionSnapshot,
} from './global-value-version-snapshot'

function jaKoreaApi() {
  return getJAKoreaHomepageAdminAPIJAKoreaSubset()
}

function mapGlobalValueListFromApi(response: GlobalValueResponse[] | undefined) {
  const rows = mapValidatedGlobalValueResponses(response ?? [])
  assertGlobalValuesBulkContract(rows)
  return rows
}

async function listRemoteGlobalValues(): Promise<GlobalValue[]> {
  const response = await jaKoreaApi().globalValues()
  return mapGlobalValueListFromApi(response)
}

async function putRemoteGlobalValues(rows: GlobalValue[]): Promise<GlobalValue[]> {
  assertGlobalValuesBulkContract(rows)
  const updated = await jaKoreaApi().updateGlobalValues(toGlobalValueBulkRequest(rows))
  return mapGlobalValueListFromApi(updated)
}

function orderByIds(rows: GlobalValue[], orderedIds: string[]): GlobalValue[] {
  const byId = new Map(rows.map(row => [row.id, row]))
  const ordered: GlobalValue[] = []
  for (const id of orderedIds) {
    const row = byId.get(id)
    if (row) {
      ordered.push(row)
      byId.delete(id)
    }
  }
  for (const row of byId.values()) {
    ordered.push(row)
  }
  return ordered.map((row, index) => ({ ...row, sortOrder: index + 1 }))
}

export async function listGlobalValuesService(): Promise<GlobalValue[]> {
  return listRemoteGlobalValues()
}

export async function reorderGlobalValuesService(input: {
  orderedIds: string[]
  versionSnapshot: GlobalValueVersionSnapshot
}): Promise<GlobalValue[]> {
  const current = await listRemoteGlobalValues()
  assertGlobalValueVersionSnapshot(input.versionSnapshot, current)
  return putRemoteGlobalValues(orderByIds(current, input.orderedIds))
}

export async function setGlobalValueActiveService(input: {
  id: string
  isActive: boolean
  versionSnapshot: GlobalValueVersionSnapshot
}): Promise<GlobalValue[]> {
  const current = await listRemoteGlobalValues()
  assertGlobalValueVersionSnapshot(input.versionSnapshot, current)
  const index = current.findIndex(row => row.id === input.id)
  if (index < 0) {
    throw new Error(`Global value not found: ${input.id}`)
  }
  const next = [...current]
  next[index] = { ...next[index]!, isActive: input.isActive }
  return putRemoteGlobalValues(next)
}

export type SaveGlobalValuesServiceInput = {
  session: GlobalValueEditSession
  draftTexts: Record<string, { mainText: string; subText: string }>
}

export async function saveGlobalValuesService(
  input: SaveGlobalValuesServiceInput,
): Promise<GlobalValue[]> {
  const current = await listRemoteGlobalValues()
  assertGlobalValueVersionSnapshot(input.session.versionsById, current)
  const patches = buildChangedGlobalValueTextPatches(input.session, input.draftTexts, current)
  if (patches.length === 0) {
    return current
  }
  const patchById = new Map(patches.map(patch => [patch.id, patch]))
  const next = current.map(row => {
    const patch = patchById.get(row.id)
    if (!patch) return row
    return {
      ...row,
      mainText: patch.mainText,
      subText: patch.subText,
    }
  })
  return putRemoteGlobalValues(next)
}