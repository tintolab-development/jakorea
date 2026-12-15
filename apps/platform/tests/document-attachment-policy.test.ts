/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import {
  DOCUMENT_ATTACHMENT_FORMATS_LABEL,
  resolveDocumentAttachmentContentType,
  validateDocumentAttachmentType,
} from '../src/shared/lib/document-attachment-policy'

function file(name: string, type: string) {
  return new File([new Uint8Array([1])], name, { type })
}

describe('validateDocumentAttachmentType', () => {
  it('accepts matching allowed documents used by talent donation and corporate inquiry', () => {
    expect(validateDocumentAttachmentType(file('a.jpg', 'image/jpeg'))).toBeNull()
    expect(validateDocumentAttachmentType(file('a.JPEG', 'image/jpeg'))).toBeNull()
    expect(validateDocumentAttachmentType(file('a.png', 'image/png'))).toBeNull()
    expect(validateDocumentAttachmentType(file('a.pdf', 'application/pdf'))).toBeNull()
    expect(validateDocumentAttachmentType(file('a.doc', 'application/msword'))).toBeNull()
    expect(
      validateDocumentAttachmentType(
        file('a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
      ),
    ).toBeNull()
    expect(validateDocumentAttachmentType(file('a.xls', 'application/vnd.ms-excel'))).toBeNull()
    expect(
      validateDocumentAttachmentType(
        file('a.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
      ),
    ).toBeNull()
  })

  it('accepts empty MIME, octet-stream, and HWP/HWPX aliases', () => {
    expect(validateDocumentAttachmentType(file('note.hwp', ''))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwp', 'application/octet-stream'))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwp', 'application/x-hwp'))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwp', 'application/haansofthwp'))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwp', 'application/vnd.hancom.hwp'))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwpx', 'application/x-hwpx'))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwpx', 'application/vnd.hancom.hwpx'))).toBeNull()
    expect(validateDocumentAttachmentType(file('note.hwpx', 'application/hwp+zip'))).toBeNull()
  })

  it('rejects MIME/extension mismatches that the backend also blocks', () => {
    const exeAsPdf = validateDocumentAttachmentType(file('file.exe', 'application/pdf'))
    expect(exeAsPdf?.title).toBeTruthy()
    expect(exeAsPdf?.description).toContain(DOCUMENT_ATTACHMENT_FORMATS_LABEL)

    expect(validateDocumentAttachmentType(file('file.pdf', 'application/x-hwp'))).not.toBeNull()
    expect(validateDocumentAttachmentType(file('file.hwp', 'application/zip'))).not.toBeNull()
    expect(validateDocumentAttachmentType(file('file.docx', 'application/msword'))).not.toBeNull()
  })
})

describe('resolveDocumentAttachmentContentType', () => {
  it('fills HWP/PDF from the extension when the browser MIME is blank or octet-stream', () => {
    expect(resolveDocumentAttachmentContentType(file('note.hwp', ''))).toBe('application/x-hwp')
    expect(resolveDocumentAttachmentContentType(file('note.pdf', 'application/octet-stream'))).toBe(
      'application/pdf',
    )
  })

  it('keeps a matching browser MIME', () => {
    expect(resolveDocumentAttachmentContentType(file('a.jpg', 'image/jpeg'))).toBe('image/jpeg')
    expect(resolveDocumentAttachmentContentType(file('note.hwp', 'application/vnd.hancom.hwp'))).toBe(
      'application/vnd.hancom.hwp',
    )
  })
})
