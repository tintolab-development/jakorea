# [BE] 포털 봉사자 안내사항 — 배정된 기관의 기관 지정 게시글만 내려주기 (UJAT 배정 기준 포함)

> **정정 (2026-12-03)**: 이전 버전은 배정 기준을 `program_volunteer_assignment` 하나로 적었다. 틀린 내용이다.
> UJAT 봉사자 배정은 `ujat_dgbong_volunteer_schedule_assignment`에 저장되고, `program_volunteer_assignment`에는 행이 없다.
> 이전 버전대로 고치면 **UJAT 봉사자는 자기가 배정된 기관의 글도 볼 수 없다.**
> 이미 작업 중이면 아래 1번 기준으로 바꿔 달라.

## 배경
포털 마이페이지 > 봉사현황 > UJAT 봉사 상세 > **안내사항** 탭에서,
봉사자에게 **자기가 배정되지 않은 기관**에 묶인 안내사항이 보인다.

- 시안(Figma `07-1. 마이페이지 / 일반 회원 / 03-2. UJAT 봉사 상세 / 03. 안내사항_배정된 기관이 없는 경우`)
  - 기관 선택 필드: 비활성, "배정된 기관이 없습니다."
  - 안내사항 영역: 빈 화면 "아직 확인할 안내사항이 없어요"
- 프론트는 `…/ujat/institution-guides`로 배정 기관을 받아 기관 선택 필드를 그릴 예정이다.
  안내사항 목록은 백엔드가 거른 결과를 그대로 보여 준다.

## 원인
- `MemberPortalNoticeService`의 조회 조건은 `program_id` + 공개 범위(`visibilityClause`)뿐이었다.
  `program_post.organization_application_id`(기관 지정 게시글)를 보지 않았다.
  - 목록 `notices(...)`
  - 첨부 목록 `noticeAttachments(...)`
  - 상세·댓글·반응·첨부 다운로드·본문 이미지가 함께 쓰는 `requireVisibleNotice(...)`
- UJAT 봉사자의 기관 배정은 `ujat_dgbong_volunteer_schedule_assignment`에 있다.
  `MemberPortalUjatInstitutionGuideService.loadAssignedOrganizations`와 `…/schedules`가 이 테이블의 `ASSIGNED` 행을 배정으로 본다.
- 로컬 DB(`ja_cms_local`) 재현 데이터 — 프로그램 `186678` (`E2E-UJAT-20261202-QA2`, `program_type=UJAT`)
  - 게시글 `program_post.id = 1693352`: `visibility_type=ALL`, `organization_application_id=1691679`
  - 기관 신청: `1691679`, `1691680`, `1691681`

  | 봉사자 신청 | 회원 | participant | UJAT 배정(`ujat_dgbong…` ASSIGNED) | `program_volunteer_assignment` | 1693352가 보여야 하나 |
  |---|---|---|---|---|---|
  | 1691713 | 190115 | 1695230 | 1691680 (4학년 1반) | 없음 | 아니오 (다른 기관 글) |
  | 1691716 | 190116 | 1695228 | **1691679** (5학년 1반) | 없음 | **예** |
  | 1691715 | 190117 | 1695231 | **1691679** (5학년 1반) | 없음 | **예** |
  | 1691727 | 190064 | 1695232 | 없음 (로컬 테스트용으로 추가한 행) | 없음 | 아니오 |

  - 수정 전 관찰: 1691713에서 `GET …/VOLUNTEER/1691713/notices` → `totalElements=1`, `postId=1693352` (오류)

- 대상 저장소: `JABACK`
- 응답 변경: 반환되는 **행만** 바뀐다. 필드 추가·삭제 없음.

---

## 1. 봉사자 신청의 기관 지정 게시글 필터 (필수)
`applicationType=VOLUNTEER`일 때:

- `pp.organization_application_id IS NULL` (프로그램 전체 게시글)이면 지금처럼 공개 범위만 본다.
- `pp.organization_application_id IS NOT NULL`이면, 이 신청의 참여자(`participant_id`)가 **그 기관에 배정**돼 있어야 한다.
  배정은 아래 **둘 중 하나**면 인정한다.
  ```sql
  EXISTS (  -- 일반 봉사 배정
    SELECT 1 FROM program_volunteer_assignment pva
     WHERE pva.program_id = pp.program_id
       AND pva.organization_application_id = pp.organization_application_id
       AND pva.volunteer_participant_id = :participantId
       AND pva.assignment_status = 'ASSIGNED'
  )
  OR EXISTS (  -- UJAT·대경봉 배정
    SELECT 1 FROM ujat_dgbong_volunteer_schedule_assignment uva
      JOIN program_schedule s ON s.id = uva.program_schedule_id AND s.program_id = uva.program_id
     WHERE uva.program_id = pp.program_id
       AND uva.organization_application_id = pp.organization_application_id
       AND uva.participant_id = :participantId
       AND uva.assignment_status = 'ASSIGNED'
       AND UPPER(COALESCE(s.schedule_status,'ACTIVE')) NOT IN ('CANCELLED','CANCELED','INACTIVE','DELETED','VOID')
  )
  ```
  - UJAT 쪽 조건은 `MemberPortalUjatInstitutionGuideService.loadAssignedOrganizations`와 같게 맞춘다.
    그래야 프론트 기관 선택 필드(`institution-guides`)에 나오는 기관과, 글이 보이는 기관이 일치한다.
    공통 SQL 조각으로 빼도 된다.
- 같은 조건을 세 곳에 모두 적용한다: 목록(`notices`), 첨부 목록(`noticeAttachments`), 단건(`requireVisibleNotice`).
  단건에 빠지면 URL의 `postId`로 상세·첨부 다운로드가 계속 열린다. 걸러진 단건은 `NOTICE_NOT_FOUND`.
- 참여자가 없는 신청은 기관 지정 게시글을 볼 수 없다.
- 배정이 `CANCELLED`되면 그 기관의 게시글도 더 이상 보이지 않는다.
- 응답 `summary.unreadNoticeCount`(신청 상세)도 같은 기준으로 센다.
  지금 1691727은 목록이 0건인데 `unreadNoticeCount=1`이다.

## 2. CMS 읽음 대상 계산도 같은 기준으로 (필수)
`ProgramPostReadService.unreadOrganizationTargets`의 봉사자 대상도 `program_volunteer_assignment`만 본다.
그래서 UJAT 기관 지정 글의 미열람 대상에서 배정된 UJAT 봉사자가 빠진다.
1번과 같은 기준(`program_volunteer_assignment` 또는 `ujat_dgbong_volunteer_schedule_assignment`)으로 맞춘다.

## 3. 강사·기관 신청 (확인 후 회신)
`INSTRUCTOR`·`ORGANIZATION` 신청에도 기관 필터를 넣었다면, 기준을 알려 준다.
- 강사: `program_instructor_assignment`
- 기관: `poa.teacher_member_id`

UJAT처럼 별도 배정 테이블을 쓰는 유형이 있는지도 확인해 달라.

## 4. 테스트 (필수)
| 신청 | 게시글 | 배정 상태 | 목록·첨부 | 단건 |
|---|---|---|---|---|
| VOLUNTEER (일반) | 프로그램 전체 (`ALL`) | 배정 없음 | 보임 | 열림 |
| VOLUNTEER (일반) | 기관 A 지정 (`ALL`) | 배정 없음 | 안 보임 | `NOTICE_NOT_FOUND` |
| VOLUNTEER (일반) | 기관 A 지정 (`ALL`) | `pva` 기관 A `ASSIGNED` | 보임 | 열림 |
| VOLUNTEER (UJAT) | 기관 A 지정 (`ALL`) | `ujat_dgbong` 기관 A `ASSIGNED` | **보임** | **열림** |
| VOLUNTEER (UJAT) | 기관 A 지정 (`ALL`) | `ujat_dgbong` 기관 B만 `ASSIGNED` | 안 보임 | `NOTICE_NOT_FOUND` |
| VOLUNTEER (UJAT) | 기관 A 지정 (`ALL`) | `ujat_dgbong` 기관 A `CANCELLED` | 안 보임 | `NOTICE_NOT_FOUND` |
| VOLUNTEER (UJAT) | 기관 A 지정 (`ALL`) | `ujat_dgbong` 기관 A `ASSIGNED`, 일정 `CANCELLED` | 안 보임 | `NOTICE_NOT_FOUND` |
| VOLUNTEER | 기관 A 지정 (`INSTRUCTOR_ONLY`) | 기관 A `ASSIGNED` | 안 보임 (공개 범위 규칙 유지) | `NOTICE_NOT_FOUND` |

- 목록의 `totalElements`·`totalPages`, 신청 상세 `summary.unreadNoticeCount`도 필터 후 개수와 맞는지 확인한다.

## 5. 완료 후 알려 줄 것
- 바꾼 파일
- 3번(강사·기관 신청) 결론
- 로컬 확인 결과 (게시글 1693352 기준)
  - `…/VOLUNTEER/1691716/notices` → 1건 (기관 1691679 배정)
  - `…/VOLUNTEER/1691713/notices` → 0건, `…/notices/1693352` → `NOTICE_NOT_FOUND` (기관 1691680 배정)
  - `…/VOLUNTEER/1691727/notices` → 0건 (배정 없음)
- 실행한 테스트 목록
