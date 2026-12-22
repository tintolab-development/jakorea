import { waitForServerSourceSession } from '@/features/analytics'
import {
  downloadTransparencyReportAttachment,
  isTransparencyReportAggregationDownloadUrl,
  type TransparencyReportDownloadDeps,
} from './download-report-attachment'

/**
 * Preserve the native single GET + redirect download. Only the counted report
 * endpoint needs a bounded cookie confirmation; no client metric or replay.
 * Non-report and empty attachments keep their synchronous trigger.
 */
export async function downloadTransparencyReportWithSession(
  fileName: string,
  downloadUrl?: string,
  deps?: TransparencyReportDownloadDeps,
): Promise<void> {
  if (isTransparencyReportAggregationDownloadUrl(downloadUrl)) {
    await waitForServerSourceSession()
  }
  downloadTransparencyReportAttachment(fileName, downloadUrl, deps)
}
