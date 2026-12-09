/**
 * 공개 보고서 다운로드 — 집계 URL 1회·CORS 실패 시 재호출 금지.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  fetchTransparencyReportAttachmentBlob,
  isProxiedAggregationDownloadUrl,
  TransparencyReportDownloadError,
} from './download-report-attachment.ts'
import { formatFinanceTableTotalPercent } from './format.ts'

const here = dirname(fileURLToPath(import.meta.url))

assert.equal(
  isProxiedAggregationDownloadUrl('/api/public/ja-korea/transparency/reports/1/download'),
  true,
)
assert.equal(
  isProxiedAggregationDownloadUrl('https://cdn.example.com/file.pdf?sig=1'),
  false,
)

assert.equal(formatFinanceTableTotalPercent(99.99), '100.0%')
assert.equal(formatFinanceTableTotalPercent(100), '100.0%')
assert.equal(formatFinanceTableTotalPercent(100.99), '100.99%')
assert.equal(formatFinanceTableTotalPercent(113), '113.00%')

const aggregationUrl = '/api/public/ja-korea/transparency/reports/99/download'
let aggregationGets = 0

await assert.rejects(
  () =>
    fetchTransparencyReportAttachmentBlob(aggregationUrl, async url => {
      if (isProxiedAggregationDownloadUrl(url)) aggregationGets += 1
      throw new TypeError('Failed to fetch')
    }),
  (error: unknown) => error instanceof TransparencyReportDownloadError,
)
assert.equal(aggregationGets, 1, 'CORS/네트워크 실패 후 집계 URL 재호출 없음')

const jsonWrapper = new Blob(
  [JSON.stringify({ downloadUrl: 'https://d111.cloudfront.net/signed.pdf?x=1' })],
  { type: 'application/json' },
)
const pdfBytes = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
aggregationGets = 0
let signedGets = 0

const resolved = await fetchTransparencyReportAttachmentBlob(
  aggregationUrl,
  async url => {
    if (isProxiedAggregationDownloadUrl(url)) {
      aggregationGets += 1
      return jsonWrapper
    }
    if (url.includes('cloudfront.net')) {
      signedGets += 1
      return pdfBytes
    }
    throw new Error('unexpected url: ' + url)
  },
)
assert.equal(aggregationGets, 1)
assert.equal(signedGets, 1)
assert.equal(await resolved.text(), '%PDF-1.4')

const source = readFileSync(resolve(here, 'download-report-attachment.ts'), 'utf8')
assert.equal(source.includes('downloadAttachment('), false, '공통 downloadAttachment 위임 금지')
assert.equal(source.includes('triggerBrowserDownload'), false, '앵커 fallback 금지')

console.log('download-report-attachment.selfcheck ok')