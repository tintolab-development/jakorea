import type { ProgramApplicationType } from '../../applications/api/types'
import type { PortalCreateApplicationNoticeRequest } from '../../applications/api/activity-client'

/**
 * Notice organization scope follows the authenticated application route, never
 * the program's recruitment audience. An instructor application ID is not an
 * organization application ID, even when the instructor teaches at a school.
 * The existing server contract allows organizationApplicationId only for ORGANIZATION.
 */
export function buildNoticeCreatePayload(
  applicationType: ProgramApplicationType,
  applicationId: string,
  input: Pick<PortalCreateApplicationNoticeRequest, 'title' | 'content' | 'visibilityType'>
): PortalCreateApplicationNoticeRequest {
  const id = Number(applicationId)
  if (!/^[1-9]\d*$/.test(applicationId) || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error('INVALID_IDENTIFIER')
  }
  return {
    title: input.title?.trim() ?? '',
    content: input.content,
    visibilityType: input.visibilityType,
    ...(applicationType === 'ORGANIZATION' ? { organizationApplicationId: id } : {}),
  }
}
