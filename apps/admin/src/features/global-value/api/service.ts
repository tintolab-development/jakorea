import type { GlobalValue, GlobalValueTextPatch } from '@/entities/global-value/model/types';
import { getJAKoreaHomepageAdminAPIJAKoreaSubset } from '@/shared/api/generated/ja-korea/ja-korea-api';
import type { GlobalValueResponse } from '@/shared/api/generated/ja-korea/schemas/globalValueResponse';
import { assertGlobalValuesBulkContract } from './global-value-bulk-contract';
import { mapValidatedGlobalValueResponses } from './global-value-response-mapper';
import { toGlobalValueBulkRequest } from './mappers';
function jaKoreaApi() {
    return getJAKoreaHomepageAdminAPIJAKoreaSubset();
}
function mapGlobalValueListFromApi(response: GlobalValueResponse[] | undefined) {
    const rows = mapValidatedGlobalValueResponses(response ?? []);
    assertGlobalValuesBulkContract(rows);
    return rows;
}
async function listRemoteGlobalValues(): Promise<GlobalValue[]> {
    const response = await jaKoreaApi().globalValues();
    return mapGlobalValueListFromApi(response);
}
async function putRemoteGlobalValues(rows: GlobalValue[]): Promise<GlobalValue[]> {
    assertGlobalValuesBulkContract(rows);
    const updated = await jaKoreaApi().updateGlobalValues(toGlobalValueBulkRequest(rows));
    return mapGlobalValueListFromApi(updated);
}
async function resolveCurrentRows(cachedRows?: GlobalValue[]): Promise<GlobalValue[]> {
    if (cachedRows && cachedRows.length > 0) {
        const sorted = [...cachedRows].sort((a, b) => a.sortOrder - b.sortOrder);
        assertGlobalValuesBulkContract(sorted);
        return sorted;
    }
    return listRemoteGlobalValues();
}
function orderByIds(rows: GlobalValue[], orderedIds: string[]): GlobalValue[] {
    const byId = new Map(rows.map(row => [row.id, row]));
    const ordered: GlobalValue[] = [];
    for (const id of orderedIds) {
        const row = byId.get(id);
        if (row) {
            ordered.push(row);
            byId.delete(id);
        }
    }
    for (const row of byId.values()) {
        ordered.push(row);
    }
    return ordered.map((row, index) => ({ ...row, sortOrder: index + 1 }));
}
export async function listGlobalValuesService(): Promise<GlobalValue[]> {
    return listRemoteGlobalValues();
}
export async function reorderGlobalValuesService(orderedIds: string[], cachedRows?: GlobalValue[]): Promise<GlobalValue[]> {
    const current = await resolveCurrentRows(cachedRows);
    return putRemoteGlobalValues(orderByIds(current, orderedIds));
}
export async function setGlobalValueActiveService(id: string, isActive: boolean, cachedRows?: GlobalValue[]): Promise<GlobalValue[]> {
    const current = await resolveCurrentRows(cachedRows);
    const index = current.findIndex(row => row.id === id);
    if (index < 0) {
        throw new Error(`Global value not found: ${id}`);
    }
    const next = [...current];
    next[index] = { ...next[index]!, isActive };
    return putRemoteGlobalValues(next);
}
export async function saveGlobalValuesService(patches: GlobalValueTextPatch[], cachedRows?: GlobalValue[]): Promise<GlobalValue[]> {
    const current = await resolveCurrentRows(cachedRows);
    const patchById = new Map(patches.map(p => [p.id, p]));
    const next = current.map(row => {
        const patch = patchById.get(row.id);
        if (!patch)
            return row;
        return {
            ...row,
            mainText: patch.mainText,
            subText: patch.subText,
        };
    });
    return putRemoteGlobalValues(next);
}