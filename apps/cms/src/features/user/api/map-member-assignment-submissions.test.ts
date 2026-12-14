import { describe, expect, it } from 'vitest'
import { mapMemberAssignmentSubmissionsToDetail } from '@/features/user/api/map-member-assignment-submissions'
import { mapAssignmentSubmissionRowsWithNo } from '@/features/program/general/ui/assignment-submission-history-table'

describe('mapMemberAssignmentSubmissionsToDetail — 교육 진행 일정', () => {
  it('설문 양식 코드는 한글 용어로 바꾸고, 일반 일정 문구는 그대로 둔다', () => {
    const detail = mapMemberAssignmentSubmissionsToDetail(
      [
        { submissionId: 1, educationSessionLabel: 'SATISFACTION' },
        { submissionId: 2, educationSessionLabel: 'survey' },
        { submissionId: 3, educationSessionLabel: '1단원 나를 발견하는 진로 탐색' },
      ],
      '프로그램',
      '홍길동'
    )
    expect(detail.rows.map(row => row.educationDateLabel)).toEqual([
      '만족도조사',
      '설문조사',
      '1단원 나를 발견하는 진로 탐색',
    ])
  })
})

describe('mapMemberAssignmentSubmissionsToDetail — 제출 상태', () => {
  it('승인·수정 요청(피드백) 뒤 상태도 제출로 보여 준다', () => {
    const detail = mapMemberAssignmentSubmissionsToDetail(
      [
        { submissionId: 1, submissionStatus: 'REJECTED' },
        { submissionId: 2, submissionStatus: 'APPROVED' },
        { submissionId: 3, submissionStatus: 'CONFIRMED' },
        { submissionId: 4, submissionStatus: 'NOT_SUBMITTED' },
      ],
      '프로그램',
      '홍길동'
    )
    expect(detail.rows.map(row => row.submissionStatus)).toEqual([
      'submitted',
      'submitted',
      'submitted',
      'not_submitted',
    ])
  })
})

describe('mapAssignmentSubmissionRowsWithNo — 진행 예정 행 정렬', () => {
  it('흐림 처리(진행 예정) 행은 아래로 모으고 나머지 순서는 유지한다', () => {
    const detail = mapMemberAssignmentSubmissionsToDetail(
      [
        { submissionId: 1, lectureProgress: 'SCHEDULED' },
        { submissionId: 2, lectureProgress: 'COMPLETED' },
        { submissionId: 3, lectureProgress: 'COMPLETED' },
      ],
      '프로그램',
      '홍길동'
    )
    expect(mapAssignmentSubmissionRowsWithNo(detail.rows).map(row => row.id)).toEqual(['2', '3', '1'])
  })
})

describe('mapMemberAssignmentSubmissionsToDetail — 제출 파일 칸', () => {
  it('서버 files·links를 파일 이름·링크 목록으로 만들고, http(s)가 아닌 링크는 뺀다', () => {
    const [row] = mapMemberAssignmentSubmissionsToDetail(
      [
        {
          submissionId: 1,
          files: [
            { submissionFileId: 11, fileObjectId: 101, originalFileName: '과제.hwp', downloadable: true },
            { submissionFileId: 12, fileObjectId: 102, originalFileName: '', downloadable: false },
          ],
          links: [
            { url: 'https://example.com/a', displayName: '발표 자료' },
            { url: 'javascript:alert(1)', displayName: '위험' },
          ],
        },
      ],
      '프로그램',
      '홍길동'
    ).rows
    expect(row.submissionItems).toEqual([
      { kind: 'file', fileName: '과제.hwp', fileObjectId: 101, submissionFileId: 11, downloadable: true },
      { kind: 'file', fileName: '제출 파일', fileObjectId: 102, submissionFileId: 12, downloadable: false },
      { kind: 'link', label: '발표 자료', href: 'https://example.com/a' },
    ])
  })

  it('files가 없으면 submissionFileIds로 파일 항목을 만든다', () => {
    const [row] = mapMemberAssignmentSubmissionsToDetail(
      [{ submissionId: 1, submissionFileIds: [21, 22] }],
      '프로그램',
      '홍길동'
    ).rows
    expect(row.submissionItems).toEqual([
      { kind: 'file', fileName: '제출 파일 1', submissionFileId: 21 },
      { kind: 'file', fileName: '제출 파일 2', submissionFileId: 22 },
    ])
  })
})
