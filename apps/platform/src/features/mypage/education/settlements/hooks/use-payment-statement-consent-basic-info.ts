import { useEffect, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { PaymentStatementBasicInfoValues } from '@jakorea/form-schema/consent'
import {
  fetchPortalAdminRegisteredConsentDocument,
  fetchPortalConsentDocument,
  toConsentDocumentDetailFromAdminRegistered,
} from '@/features/mypage/settings/api/consents'
import { useSettingsConsents } from '@/features/mypage/settings/hooks/use-settings-consents'
import type { ConsentDocumentSource } from '@/features/mypage/settings/lib/consent-document-source'
import { pickPaymentStatementConsentSource } from '@/features/mypage/settings/lib/payment-statement-consent-status'
import { readPaymentBasicInfoFromConsentDetail } from '@/features/mypage/settings/lib/parse-consent-document-draft'
import { pickReceiptPreConsentDocumentId } from '../lib/receipt-consent-status'
import type { SettlementDocumentKind } from '../lib/settlement-status-ui'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/query-retry'

const STALE_MS = 30_000
const GC_MS = 10 * 60_000

const NO_SOURCE: ConsentDocumentSource = { kind: 'none' }

/** 영수증 사전 동의서는 관리자 등록 대상이 아니라 서명 문서만 본다 */
function resolveSidecarSource(
  kind: SettlementDocumentKind | null,
  documentItems: Parameters<typeof pickPaymentStatementConsentSource>[0],
): ConsentDocumentSource {
  if (kind == null) return NO_SOURCE
  if (kind === 'receipt') {
    const documentId = pickReceiptPreConsentDocumentId(documentItems)
    return documentId != null ? { kind: 'document', documentId } : NO_SOURCE
  }
  return pickPaymentStatementConsentSource(documentItems)
}

export function useSettlementConsentSidecar(
  kind: SettlementDocumentKind | null,
): {
  isLoading: boolean
  sidecar: Partial<PaymentStatementBasicInfoValues> | undefined
} {
  const enabled = kind != null
  const consents = useSettingsConsents()
  const source = resolveSidecarSource(kind, consents.documentItems)
  const documentId = source.kind === 'document' ? source.documentId : null
  const registeredType = source.kind === 'adminRegistered' ? source.consentType : null
  const query = useQuery({
    queryKey:
      registeredType != null
        ? platformQueryKeys.mypage.adminRegisteredConsentDocument(registeredType)
        : platformQueryKeys.mypage.consentDocument(documentId ?? 0),
    queryFn: async ({ signal }) =>
      registeredType != null
        ? toConsentDocumentDetailFromAdminRegistered(
            await fetchPortalAdminRegisteredConsentDocument(registeredType, signal),
          )
        : fetchPortalConsentDocument(documentId!, signal),
    enabled: enabled && source.kind !== 'none',
    staleTime: STALE_MS,
    gcTime: GC_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
  })

  // 관리자 등록 동의서가 그사이 철회·만료·재서명으로 바뀌면 조회가 거절된다. 동의 현황을 다시 받는다.
  const queryClient = useQueryClient()
  const registeredFailed = registeredType != null && query.isError
  useEffect(() => {
    if (!registeredFailed) return
    void queryClient.invalidateQueries({
      queryKey: platformQueryKeys.mypage.consents(),
      exact: true,
    })
  }, [queryClient, registeredFailed])

  const sidecar = useMemo(
    () => readPaymentBasicInfoFromConsentDetail(query.data),
    [query.data],
  )

  return {
    isLoading: Boolean(
      enabled && (consents.isLoading || (source.kind !== 'none' && query.isPending && !query.data)),
    ),
    sidecar,
  }
}
