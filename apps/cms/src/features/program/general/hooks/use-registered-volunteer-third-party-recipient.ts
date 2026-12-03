import { useQuery } from '@tanstack/react-query'
import { useGeneralProgramFormBindings } from '@/features/program/general/hooks/use-general-program-posts-surveys'
import { loadFormTemplateVersionDraftByVersionId } from '@/features/template/api/admin-form-templates-service'
import { formTemplateQueryKeys } from '@/features/template/api/form-template-query-keys'
import {
  readRegisteredThirdPartyRecipient,
  selectVolunteerApplicationBindings,
  type VolunteerApplicationRecruitmentRef,
} from '@/features/program/general/lib/registered-volunteer-third-party-recipient'

/** 버전 draft 조회용 코드 — program-scoped GET은 seed migration을 건너뛰므로 표시값에 영향이 없다. */
const VOLUNTEER_APPLICATION_TEMPLATE_CODE = 'application-volunteer'

/**
 * 프로그램 등록 때 봉사자 신청 양식에 기재한 제3자 「제공받는 곳」.
 * 후보 바인딩을 우선순위대로 읽어 처음 나온 값을 쓴다.
 */
export function useRegisteredVolunteerThirdPartyRecipient(args: {
  programId: string | number | null | undefined
  recruitment?: VolunteerApplicationRecruitmentRef | null
  enabled: boolean
}) {
  const programId = args.programId == null ? undefined : String(args.programId)
  const bindingsQuery = useGeneralProgramFormBindings(args.enabled ? programId : undefined)
  const versionIds = selectVolunteerApplicationBindings(bindingsQuery.bindings, args.recruitment)
    .map(binding => binding.templateVersionId)
    .filter((id): id is number => id != null)

  const recipientQuery = useQuery({
    queryKey: [
      ...formTemplateQueryKeys.all,
      'volunteer-third-party-recipient',
      programId ?? '',
      versionIds,
    ],
    queryFn: async () => {
      for (const versionId of versionIds) {
        const record = await loadFormTemplateVersionDraftByVersionId(
          VOLUNTEER_APPLICATION_TEMPLATE_CODE,
          versionId
        )
        const recipient = readRegisteredThirdPartyRecipient(record?.draft)
        if (recipient != null) return recipient
      }
      return null
    },
    enabled: args.enabled && Boolean(programId) && versionIds.length > 0,
    staleTime: 30_000,
    retry: false,
  })

  const loading = args.enabled && (bindingsQuery.loading || recipientQuery.isFetching)
  return {
    recipient: recipientQuery.data ?? null,
    loading,
    error: bindingsQuery.error ?? recipientQuery.error ?? null,
  }
}
