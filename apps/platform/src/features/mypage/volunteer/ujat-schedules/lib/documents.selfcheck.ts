import assert from 'node:assert/strict'
import {
  buildUjatEducationDocumentUserInfoValues,
  canEnterUjatEducationDocumentRevise,
  canEnterUjatEducationDocumentWrite,
  canViewUjatEducationDocumentFeedback,
  formatUjatEducationDocumentDeadline,
  isUjatEducationDocumentDeadlinePassed,
  parseUjatEducationDocumentsResponse,
  resolveUjatEducationDocumentGuide,
  ujatEducationDocumentStatusLabel,
  ujatEducationDocumentStatusTone,
} from './documents.ts'

const parsed = parseUjatEducationDocumentsResponse({
  applicationId: 10,
  applicationType: 'VOLUNTEER',
  programId: 20,
  recruitmentId: 30,
  recruitTerm: 'FIRST_HALF',
  planSetup: {
    templateCode: 'issuance-2',
    publishedTemplateVersionId: null,
    programFormBindingId: null,
    unavailableReason: 'FORM_TEMPLATE_VERSION_NOT_PUBLISHED',
  },
  journalSetup: {
    templateCode: 'issuance-ujat-edu-journal',
    unavailableReason: 'FORM_BINDING_NOT_FOUND',
  },
  items: [
    {
      scheduleId: 100,
      educationDate: '2026-04-10',
      plan: {
        documentKind: 'PLAN',
        status: 'NOT_SUBMITTED',
        deadlineAt: '2026-04-02T15:00:00Z',
        deadlineDate: '2026-04-02',
        canSubmit: true,
        canRevise: false,
        hasFeedback: false,
        formResponseId: null,
        programFormBindingId: 8,
        templateVersionId: 9,
        contextType: 'PROGRAM_SCHEDULE',
        contextId: 100,
        answers: { planTitle: '봄 교육' },
        files: [
          {
            formSubmissionFileId: 501,
            questionKey: null,
            fileObjectId: 601,
            originalFileName: '계획서.pdf',
            contentType: 'application/pdf',
            fileSize: 1234,
            downloadable: true,
            retentionExpiresAt: '2027-04-10T00:00:00Z',
          },
        ],
      },
      journal: {
        documentKind: 'JOURNAL',
        status: 'SUBMITTED',
        canSubmit: false,
        canRevise: true,
        hasFeedback: true,
        formResponseId: 77,
        programFormBindingId: 11,
        templateVersionId: 12,
      },
    },
    { scheduleId: null, plan: {}, journal: {} },
  ],
})

assert.equal(parsed.items.length, 1)
assert.equal(parsed.items[0]?.scheduleId, 100)
assert.equal(parsed.planSetup?.unavailableReason, 'FORM_TEMPLATE_VERSION_NOT_PUBLISHED')
assert.equal(parsed.journalSetup?.unavailableReason, 'FORM_BINDING_NOT_FOUND')
assert.equal(parsed.items[0]?.plan.contextId, 100)
assert.deepEqual(parsed.items[0]?.plan.answers, { planTitle: '봄 교육' })
assert.equal(parsed.items[0]?.plan.files[0]?.questionKey, null)
assert.equal(parsed.items[0]?.plan.files[0]?.downloadable, true)
assert.equal(formatUjatEducationDocumentDeadline(parsed.items[0]!.plan), '2026-04-02 24:00')
assert.equal(ujatEducationDocumentStatusLabel('REVISED'), '수정 제출 완료')
assert.equal(ujatEducationDocumentStatusLabel('APPROVED'), '승인 완료')
assert.equal(ujatEducationDocumentStatusLabel('FEEDBACK_REQUESTED'), '제출 완료')
assert.equal(ujatEducationDocumentStatusTone('FEEDBACK_REQUESTED'), 'submitted')
assert.equal(ujatEducationDocumentStatusTone('DEADLINE_MISSED'), 'submitted')
assert.equal(ujatEducationDocumentStatusTone('NOT_SUBMITTED'), 'unsubmitted')

const feedbackRequested = parseUjatEducationDocumentsResponse({
  items: [
    {
      scheduleId: 104,
      plan: {
        documentKind: 'PLAN',
        status: 'FEEDBACK_REQUESTED',
        hasFeedback: false,
        formResponseId: 88,
        programFormBindingId: 1,
        templateVersionId: 1,
      },
      journal: { documentKind: 'JOURNAL', status: 'DEADLINE_MISSED', formResponseId: 89 },
    },
  ],
})
assert.equal(feedbackRequested.items[0]?.plan.status, 'FEEDBACK_REQUESTED')
assert.equal(feedbackRequested.items[0]?.journal.status, 'DEADLINE_MISSED')
assert.equal(
  resolveUjatEducationDocumentGuide('PLAN', feedbackRequested.items[0]!.plan, null).message,
  '담당자의 피드백이 있어요',
)
assert.equal(
  resolveUjatEducationDocumentGuide('JOURNAL', feedbackRequested.items[0]!.journal, null)
    .statusLabel,
  '기한 미준수',
)
assert.equal(canEnterUjatEducationDocumentWrite(parsed.items[0]!.plan), true)
assert.equal(canEnterUjatEducationDocumentRevise(parsed.items[0]!.plan), false)
assert.equal(canEnterUjatEducationDocumentRevise(parsed.items[0]!.journal), true)
assert.equal(canViewUjatEducationDocumentFeedback(parsed.items[0]!.journal), true)
assert.equal(
  resolveUjatEducationDocumentGuide('PLAN', { ...parsed.items[0]!.plan, status: 'APPROVED' }, null)
    .statusLabel,
  '교육계획서 승인 완료',
)
// 마감(2026-04-02T15:00Z) 전 미제출
const beforePlanDeadline = Date.parse('2026-04-01T00:00:00Z')
assert.equal(
  resolveUjatEducationDocumentGuide('PLAN', parsed.items[0]!.plan, parsed.planSetup, beforePlanDeadline)
    .message,
  '기한 내에 교육계획서를 제출해 주세요',
)
// 마감 후 미제출: 서버 상태가 미제출이어도 「마감」 안내(늦게 제출 가능 여부는 canSubmit이 정한다)
const afterPlanDeadline = resolveUjatEducationDocumentGuide(
  'PLAN',
  parsed.items[0]!.plan,
  parsed.planSetup,
  Date.parse('2026-04-02T15:00:00Z'),
)
assert.equal(afterPlanDeadline.message, '교육계획서 제출 기한이 마감되었어요')
assert.equal(afterPlanDeadline.statusLabel, '미제출')
assert.equal(
  isUjatEducationDocumentDeadlinePassed({ deadlineAt: null, deadlineDate: '2026-04-02' }, Date.parse('2026-04-02T14:59:59Z')),
  false,
)
assert.equal(
  isUjatEducationDocumentDeadlinePassed({ deadlineAt: null, deadlineDate: '2026-04-02' }, Date.parse('2026-04-02T15:00:00Z')),
  true,
)

// 「봉사자 정보」 칸 값 — CMS 미리보기와 같은 키
const userInfo = buildUjatEducationDocumentUserInfoValues({
  volunteerName: '김효연',
  regionLabel: '서울',
  institutionName: '계남중학교',
  classLabel: '5학년 1반',
})
assert.equal(userInfo.name, '김효연')
assert.equal(userInfo.addressRegion, '서울')
assert.equal(userInfo.institutionRegion, '서울')
assert.equal(userInfo.institutionName, '계남중학교')
assert.equal(userInfo.educationGrade, '5학년 1반')
assert.equal(buildUjatEducationDocumentUserInfoValues({}).name, '-')
assert.equal(
  resolveUjatEducationDocumentGuide('JOURNAL', parsed.items[0]!.journal, parsed.journalSetup).message,
  '담당자의 피드백이 있어요',
)

const unpublished = parseUjatEducationDocumentsResponse({
  items: [
    {
      scheduleId: 101,
      plan: {
        documentKind: 'PLAN',
        canSubmit: true,
        programFormBindingId: null,
        templateVersionId: null,
      },
      journal: { documentKind: 'JOURNAL' },
    },
  ],
})
assert.equal(canEnterUjatEducationDocumentWrite(unpublished.items[0]!.plan), false)

// `publishedTemplateVersionId`라는 필드명과 무관하게 슬롯의 활성 binding 식별자가 작성 SSOT다.
// 이 ID가 이후 ARCHIVED 상태가 되어도 FE는 최신 버전으로 치환하거나 차단하지 않는다.
const pinnedArchivedVersion = parseUjatEducationDocumentsResponse({
  planSetup: {
    templateCode: 'issuance-2',
    publishedTemplateVersionId: 70,
    programFormBindingId: 189289,
  },
  items: [
    {
      scheduleId: 103,
      plan: {
        documentKind: 'PLAN',
        canSubmit: true,
        programFormBindingId: 189289,
        templateVersionId: 70,
      },
      journal: { documentKind: 'JOURNAL' },
    },
  ],
})
assert.equal(canEnterUjatEducationDocumentWrite(pinnedArchivedVersion.items[0]!.plan), true)
assert.equal(pinnedArchivedVersion.items[0]!.plan.templateVersionId, 70)
assert.equal(pinnedArchivedVersion.items[0]!.plan.programFormBindingId, 189289)

const empty = parseUjatEducationDocumentsResponse({ items: [] })
assert.deepEqual(empty.items, [])

const missingItems = parseUjatEducationDocumentsResponse({})
assert.deepEqual(missingItems.items, [])

const missingSubmissionDetails = parseUjatEducationDocumentsResponse({
  items: [
    {
      scheduleId: 102,
      plan: { documentKind: 'PLAN', answers: null, files: null },
      journal: { documentKind: 'JOURNAL', answers: [], files: {} },
    },
  ],
})
assert.deepEqual(missingSubmissionDetails.items[0]?.plan.answers, {})
assert.deepEqual(missingSubmissionDetails.items[0]?.plan.files, [])
assert.deepEqual(missingSubmissionDetails.items[0]?.journal.answers, {})
assert.deepEqual(missingSubmissionDetails.items[0]?.journal.files, [])

console.log('ujat education documents mapper selfcheck ok')
