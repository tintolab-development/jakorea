/** @vitest-environment node */
import axios, { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alignProtectedZipDownloadFileName,
  isZipLocalFileHeader,
  assertProtectedAttachmentBinary,
  classifyProtectedAttachmentBytes,
  validateProtectedOleBlob,
  validateProtectedPdfBlob,
  validateProtectedZipBlob,
  downloadHomepageProtectedAttachment,
  fileNameFromContentDisposition,
  homepageAttachmentDownloadErrorMessage,
  homepageCorporateConsultationAttachmentUrl,
  homepageRecruitAttachmentUrl,
  homepageTalentDonationAttachmentUrl,
  HOMEPAGE_PROTECTED_ATTACHMENT_ACCEPT,
  resolveProtectedDownloadFileName,
} from './protected-attachment-download'

const { request } = vi.hoisted(() => ({
  request: vi.fn(),
}))

function binaryBlob(bytes: Uint8Array, type: string): Blob {
  const sliceBytes = bytes
  return {
    type,
    size: bytes.byteLength,
    async text() {
      return new TextDecoder().decode(sliceBytes)
    },
    async arrayBuffer() {
      const copy = new Uint8Array(sliceBytes.byteLength)
      copy.set(sliceBytes)
      return copy.buffer
    },
    slice(start = 0, end = sliceBytes.length) {
      return binaryBlob(sliceBytes.subarray(start, end), type)
    },
  } as unknown as Blob
}

function textBlob(contents: string, type: string): Blob {
  return binaryBlob(new TextEncoder().encode(contents), type)
}

function writeUint16Le(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
}

function writeUint32Le(target: Uint8Array, offset: number, value: number) {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
  target[offset + 2] = (value >>> 16) & 0xff
  target[offset + 3] = (value >>> 24) & 0xff
}

function syntheticPdfBytes(): Uint8Array {
  const core =
    '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj\ntrailer<<>>\nstartxref\n9\n%%EOF\n'
  const padding = ' '.repeat(200)
  return new TextEncoder().encode(core + padding)
}

function syntheticInvalidPdfHeaderBytes(): Uint8Array {
  const core =
    '%PDFx1.7\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj\ntrailer<<>>\nstartxref\n9\n%%EOF\n'
  return new TextEncoder().encode(core + ' '.repeat(200))
}

/** R3 64B — 헤더·암호화 플래그만 있는 비정상 ZIP (거부 대상) */
function syntheticZipHeaderOnlyBytes(): Uint8Array {
  const buf = new Uint8Array(64)
  buf[0] = 0x50
  buf[1] = 0x4b
  buf[2] = 0x03
  buf[3] = 0x04
  buf[6] = 0x01
  return buf
}

function syntheticValidEncryptedZipBytes(): Uint8Array {
  const fileName = 'payload.dat'
  const fileNameBytes = new TextEncoder().encode(fileName)
  const fileData = new Uint8Array([0x01])
  const compressedSize = fileData.length
  const localHeaderSize = 30 + fileNameBytes.length
  const cdOffset = localHeaderSize + compressedSize
  const cdSize = 46 + fileNameBytes.length
  const total = cdOffset + cdSize + 22
  const buf = new Uint8Array(total)

  buf[0] = 0x50
  buf[1] = 0x4b
  buf[2] = 0x03
  buf[3] = 0x04
  writeUint16Le(buf, 6, 0x0001)
  writeUint32Le(buf, 18, compressedSize)
  writeUint32Le(buf, 22, compressedSize)
  writeUint16Le(buf, 26, fileNameBytes.length)
  buf.set(fileNameBytes, 30)
  buf.set(fileData, localHeaderSize)

  buf[cdOffset] = 0x50
  buf[cdOffset + 1] = 0x4b
  buf[cdOffset + 2] = 0x01
  buf[cdOffset + 3] = 0x02
  writeUint16Le(buf, cdOffset + 6, 0x0001)
  writeUint32Le(buf, cdOffset + 20, compressedSize)
  writeUint32Le(buf, cdOffset + 24, compressedSize)
  writeUint16Le(buf, cdOffset + 28, fileNameBytes.length)
  writeUint32Le(buf, cdOffset + 42, 0)
  buf.set(fileNameBytes, cdOffset + 46)

  const eocd = total - 22
  buf[eocd] = 0x50
  buf[eocd + 1] = 0x4b
  buf[eocd + 2] = 0x05
  buf[eocd + 3] = 0x06
  writeUint16Le(buf, eocd + 8, 1)
  writeUint16Le(buf, eocd + 10, 1)
  writeUint32Le(buf, eocd + 12, cdSize)
  writeUint32Le(buf, eocd + 16, cdOffset)

  return buf
}

/** R3 512B — CFB 헤더만 있는 비정상 OLE (거부 대상) */
function syntheticOleHeaderOnlyBytes(): Uint8Array {
  const buf = new Uint8Array(512)
  const magic = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
  magic.forEach((value, index) => {
    buf[index] = value
  })
  writeUint16Le(buf, 0x1a, 3)
  writeUint16Le(buf, 0x1c, 0xfffe)
  writeUint16Le(buf, 0x1e, 9)
  return buf
}

function syntheticValidOleBytes(): Uint8Array {
  const sectorSize = 512
  const buf = new Uint8Array(512 + sectorSize)
  const magic = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
  magic.forEach((value, index) => {
    buf[index] = value
  })
  writeUint16Le(buf, 0x1a, 3)
  writeUint16Le(buf, 0x1c, 0xfffe)
  writeUint16Le(buf, 0x1e, 9)
  buf[512] = 0xfe
  return buf
}

vi.mock('@/shared/instance/axios-instance', () => ({
  axiosInstance: { request },
}))

describe('homepage protected attachment urls', () => {
  it('uses asset path when assetId is present', () => {
    expect(homepageRecruitAttachmentUrl(12, 88)).toBe(
      '/api/admin/careers/talent-applications/12/attachments/88/download'
    )
    expect(homepageTalentDonationAttachmentUrl(3, 9)).toBe(
      '/api/admin/sponsorship/talent-applications/3/attachments/9/download'
    )
    expect(homepageCorporateConsultationAttachmentUrl(4, 5)).toBe(
      '/api/admin/sponsorship/corporate-consultations/4/attachments/5/download'
    )
  })

  it('falls back to attachment-download when assetId is missing', () => {
    expect(homepageRecruitAttachmentUrl(12)).toBe(
      '/api/admin/careers/talent-applications/12/attachment-download'
    )
    expect(homepageTalentDonationAttachmentUrl(3, null)).toBe(
      '/api/admin/sponsorship/talent-applications/3/attachment-download'
    )
    expect(homepageCorporateConsultationAttachmentUrl(4)).toBe(
      '/api/admin/sponsorship/corporate-consultations/4/attachment-download'
    )
  })
})

describe('fileNameFromContentDisposition', () => {
  it('prefers RFC 5987 filename* UTF-8 over ASCII filename', () => {
    expect(
      fileNameFromContentDisposition(
        'attachment; filename="resume.pdf"; filename*=UTF-8\'\'%ED%95%9C%EA%B8%80.pdf',
        'fallback.pdf'
      )
    ).toBe('한글.pdf')
  })

  it('falls back to plain filename and missing header', () => {
    expect(fileNameFromContentDisposition('attachment; filename=resume.pdf', 'fallback.pdf')).toBe(
      'resume.pdf'
    )
    expect(fileNameFromContentDisposition(undefined, 'fallback.pdf')).toBe('fallback.pdf')
  })
})

describe('binary classification', () => {
  it('detects pdf, zip, ole, and json text', () => {
    expect(classifyProtectedAttachmentBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe('pdf')
    expect(classifyProtectedAttachmentBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe('zip')
    expect(
      classifyProtectedAttachmentBytes(
        new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
      )
    ).toBe('ole')
    expect(classifyProtectedAttachmentBytes(new Uint8Array([0x7b]))).toBe('text')
  })

  it('requires full ZIP local header, not bare PK', () => {
    expect(isZipLocalFileHeader(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true)
    expect(isZipLocalFileHeader(new Uint8Array([0x50, 0x4b, 0x00, 0x00]))).toBe(false)
    expect(classifyProtectedAttachmentBytes(new Uint8Array([0x50, 0x4b, 0x99, 0x99]))).toBe('unknown')
  })

  it('aligns zip fallback file names after rule prefix', () => {
    expect(alignProtectedZipDownloadFileName('resume.pdf')).toBe('resume.pdf.zip')
    expect(alignProtectedZipDownloadFileName('[JA Korea] 증빙자료_261210.pdf')).toBe(
      '[JA Korea] 증빙자료_261210.pdf.zip'
    )
    expect(alignProtectedZipDownloadFileName('[JA Korea] a_261210.pdf.zip')).toBe(
      '[JA Korea] a_261210.pdf.zip'
    )
    expect(
      resolveProtectedDownloadFileName(
        undefined,
        '증빙자료.pdf',
        'zip',
      ),
    ).toMatch(/^\[JA Korea\] 증빙자료_\d{6}\.pdf\.zip$/)
    expect(
      resolveProtectedDownloadFileName(
        'attachment; filename="[JA Korea] 증빙자료_261210.pdf.zip"',
        'fallback.pdf',
        'zip',
      ),
    ).toBe('[JA Korea] 증빙자료_261210.pdf.zip')
  })
})

describe('structure validation', () => {
  it('rejects truncated pdf, zip, and ole', async () => {
    await expect(
      validateProtectedPdfBlob(binaryBlob(new Uint8Array([0x25, 0x50, 0x44, 0x46]), 'application/pdf')),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedPdfBlob(binaryBlob(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), 'application/pdf')),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedZipBlob(binaryBlob(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'application/zip')),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedZipBlob(binaryBlob(new Uint8Array(0), 'application/zip')),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedZipBlob(
        binaryBlob(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]), 'application/zip'),
      ),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedOleBlob(
        binaryBlob(
          new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00]),
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ),
      ),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
  })

  it('rejects invalid pdf header delimiter and header-only fixtures', async () => {
    await expect(
      validateProtectedPdfBlob(binaryBlob(syntheticInvalidPdfHeaderBytes(), 'application/pdf')),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedZipBlob(binaryBlob(syntheticZipHeaderOnlyBytes(), 'application/zip')),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
    await expect(
      validateProtectedOleBlob(
        binaryBlob(
          syntheticOleHeaderOnlyBytes(),
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ),
      ),
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
  })

  it('rejects unencrypted zip local header', async () => {
    const buf = syntheticValidEncryptedZipBytes()
    buf[6] = 0
    await expect(validateProtectedZipBlob(binaryBlob(buf, 'application/zip'))).rejects.toThrow(
      '암호화된 파일을 받지 못했습니다.',
    )
  })

  it('accepts structurally valid synthetic pdf, encrypted zip, and ole', async () => {
    await expect(
      validateProtectedPdfBlob(binaryBlob(syntheticPdfBytes(), 'application/pdf')),
    ).resolves.toBeUndefined()
    await expect(
      validateProtectedZipBlob(binaryBlob(syntheticValidEncryptedZipBytes(), 'application/zip')),
    ).resolves.toBeUndefined()
    await expect(
      validateProtectedOleBlob(
        binaryBlob(
          syntheticValidOleBytes(),
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ),
      ),
    ).resolves.toBeUndefined()
  })
})

describe('assertProtectedAttachmentBinary', () => {
  it('rejects empty, json, and html payloads', async () => {
    await expect(assertProtectedAttachmentBinary(textBlob('', 'application/pdf'), 200)).rejects.toThrow(
      '암호화된 파일을 받지 못했습니다.'
    )
    await expect(
      assertProtectedAttachmentBinary(
        textBlob('{"code":"SERVICE_UNAVAILABLE"}', 'application/pdf'),
        503
      )
    ).rejects.toMatchObject({ response: { status: 503 } })
    await expect(
      assertProtectedAttachmentBinary(textBlob('<html>error</html>', 'application/pdf'), 500)
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
  })

  it('accepts pdf/zip/ole even when mime is octet-stream', async () => {
    const pdf = binaryBlob(syntheticPdfBytes(), 'application/octet-stream')
    await expect(assertProtectedAttachmentBinary(pdf, 200)).resolves.toBe('pdf')
    const zip = binaryBlob(syntheticValidEncryptedZipBytes(), 'application/octet-stream')
    await expect(assertProtectedAttachmentBinary(zip, 200)).resolves.toBe('zip')
    const ole = binaryBlob(syntheticValidOleBytes(), 'application/octet-stream')
    await expect(assertProtectedAttachmentBinary(ole, 200)).resolves.toBe('ole')
  })

  it('rejects truncated signatures at assert layer', async () => {
    const shortPdf = binaryBlob(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), 'application/pdf')
    await expect(assertProtectedAttachmentBinary(shortPdf, 200)).rejects.toThrow(
      '암호화된 파일을 받지 못했습니다.',
    )
  })

  it('rejects pdf mime when body is zip', async () => {
    const zip = binaryBlob(
      new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
      'application/pdf',
    )
    await expect(assertProtectedAttachmentBinary(zip, 200)).rejects.toThrow(
      '암호화된 파일을 받지 못했습니다.',
    )
  })

  it('does not treat plain pk xlsx as ole', () => {
    expect(classifyProtectedAttachmentBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe('zip')
  })
})

describe('downloadHomepageProtectedAttachment', () => {
  beforeEach(() => {
    request.mockReset()
    vi.stubGlobal('document', {
      body: { appendChild: vi.fn((node: unknown) => node) },
      createElement: vi.fn(),
    })
    vi.stubGlobal('window', { setTimeout: (fn: () => void) => fn() })
    vi.stubGlobal(
      'URL',
      class {
        static createObjectURL = vi.fn(() => 'blob:protected-attachment')
        static revokeObjectURL = vi.fn()
      }
    )
  })

  it('POSTs JSON password and saves the encrypted blob with Content-Disposition name', async () => {
    const blob = binaryBlob(syntheticPdfBytes(), 'application/pdf')
    const click = vi.fn()
    const anchor = {
      href: '',
      download: '',
      rel: '',
      click,
      remove: vi.fn(),
    } as unknown as HTMLAnchorElement
    vi.spyOn(document, 'createElement').mockReturnValue(anchor)
    vi.spyOn(document.body, 'appendChild').mockImplementation(node => node)

    request.mockResolvedValue({
      data: blob,
      status: 200,
      headers: {
        'content-disposition':
          'attachment; filename="resume.pdf"; filename*=UTF-8\'\'%EC%9E%90%EA%B8%B0%EC%86%8C%EA%B0%9C.pdf',
      },
    })

    await downloadHomepageProtectedAttachment({
      url: '/api/admin/sponsorship/talent-applications/3/attachments/9/download',
      password: 'Jafile1!',
      fallbackFileName: 'fallback.pdf',
    })

    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        responseType: 'blob',
        headers: expect.objectContaining({
          Accept: HOMEPAGE_PROTECTED_ATTACHMENT_ACCEPT,
          'Content-Type': 'application/json',
        }),
        data: { password: 'Jafile1!' },
      })
    )
    expect(request.mock.calls[0]?.[0]?.method).not.toBe('GET')
    expect(anchor.download).toMatch(/^\[JA Korea\] 자기소개_\d{6}\.pdf$/)
    expect(click).toHaveBeenCalled()
    expect(URL.revokeObjectURL).toHaveBeenCalled()
  })

  it('rejects 200 JSON downloadUrl instead of following it', async () => {
    request.mockResolvedValue({
      data: textBlob(
        JSON.stringify({ downloadUrl: 'https://example.test/file.pdf' }),
        'application/json'
      ),
      status: 200,
      headers: {},
    })

    await expect(
      downloadHomepageProtectedAttachment({
        url: '/api/admin/sponsorship/corporate-consultations/4/attachments/5/download',
        password: 'Jafile1!',
        fallbackFileName: 'file.pdf',
      })
    ).rejects.toThrow('암호화된 파일을 받지 못했습니다.')
  })

  it('rejects pdf mime with json body', async () => {
    request.mockResolvedValue({
      data: textBlob('{"message":"fail"}', 'application/pdf'),
      status: 200,
      headers: {},
    })

    await expect(
      downloadHomepageProtectedAttachment({
        url: '/api/admin/careers/talent-applications/12/attachments/88/download',
        password: 'Jafile1!',
        fallbackFileName: 'resume.pdf',
      })
    ).rejects.toMatchObject({ response: { status: 200 } })
  })

  it('parses 400 blob JSON and keeps the server message', async () => {
    const error = new AxiosError('Bad Request')
    error.config = { headers: {}, data: { password: 'Jafile1!' } } as AxiosError['config']
    error.response = {
      data: textBlob(
        JSON.stringify({
          code: 'VALIDATION_ERROR',
          message: '파일 암호는 8자 이상이며 영문, 숫자, 특수문자를 포함하고 공백이 없어야 합니다.',
        }),
        'application/json'
      ),
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: error.config!,
    }
    request.mockRejectedValue(error)

    try {
      await downloadHomepageProtectedAttachment({
        url: '/api/admin/careers/talent-applications/12/attachments/88/download',
        password: 'Jafile1!',
        fallbackFileName: 'resume.pdf',
      })
      throw new Error('expected download to fail')
    } catch (rejected) {
      expect(homepageAttachmentDownloadErrorMessage(rejected, 'fallback')).toBe(
        '파일 암호는 8자 이상이며 영문, 숫자, 특수문자를 포함하고 공백이 없어야 합니다.'
      )
      expect(axios.isAxiosError(rejected)).toBe(true)
      if (axios.isAxiosError(rejected)) {
        expect((rejected.config?.data as { password?: string } | undefined)?.password).toBe(
          '[REDACTED]'
        )
      }
    }
  })
})