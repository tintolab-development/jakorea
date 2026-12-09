# [BE] UJAT 임시 배정 기관 확인 — 기관이 아직 확인하지 않았으면 `scheduleConfirmStatus=institution_checking` 내려주기

## 배경
CMS UJAT 프로그램 상세 > 임시 배정 기관 확인 > 신청 상세의 **일정 확인 현황**이
기관이 아직 일정을 확인하지 않은 신청에서 `기관 확인 중`이 아니라 `-`로 보인다.

- 기획(노션 `3-3. 임시 배정 기관 확인 > 신청 상세_기본 정보`)
  - 일정 확인 현황 값: 기관 확인 완료 / 기관 확인 중 / 신청 반려 / 승인 완료
  - **기관 확인 중**: 임시 배정은 됐으나, 기관 측에서 확인 처리 및 안내사항 작성을 끝내지 않은 경우
- 프론트는 응답의 `scheduleConfirmStatus`를 그대로 보여 주고, `null`이면 `-`를 보여 준다.
  OpenAPI 설명("저장값이 없으면 null. institution_checking으로 기본값을 넣지 않음")대로 프론트에서 값을 추정하지 않는다.

## 원인
- `UjatOrganizationScheduleService`의 임시 배정 경로가 두 가지이고, 기관 확인 상태를 다르게 남긴다.
  - 일정 슬롯 저장(`saveTemporary…`, 175행 부근 UPDATE): `ujat_temp_assignment_status='TEMP_ASSIGNED'`, `ujat_institution_confirmation_status='CHECKING'` → `institution_checking` (정상)
  - 상태만 임시 배정(`assignTemporaryOne`, 713행 부근): `ujat_temp_assignment_status='TEMP_ASSIGNED'`만 바꾸고 `ujat_institution_confirmation_status`는 **NULL**로 둔다.
- `UjatScheduleConfirmStatus.wire(applicationStatus, temporaryStatus, confirmationStatus)`는 확인 상태가 `null`이면 임시 배정 여부와 관계없이 `null`을 돌려준다.
- 로컬 DB(`ja_cms_local`) 재현 데이터: `program_organization_application.id = 1691682`
  (`application_status=SUBMITTED`, `ujat_temp_assignment_status=TEMP_ASSIGNED`, `ujat_institution_confirmation_status=NULL`)
- 로컬 CMS 화면 재현 (프로그램 `186680`, 임시 배정 기관 확인 > 신청 상세)

  | 신청 id | 확인 상태(DB) | `GET /api/admin/organization-applications/{id}` | 화면 일정 확인 현황 |
  |---|---|---|---|
  | 1691682 | NULL | `temporaryAssignmentStatus=TEMP_ASSIGNED`, `temporaryScheduleAssigned=false`, `scheduleConfirmStatus=null` | `-` (오류) |
  | 1691684 | CHECKING | `temporaryAssignmentStatus=TEMP_ASSIGNED`, `temporaryScheduleAssigned=true`, `scheduleConfirmStatus=institution_checking` | `기관 확인 중` (정상) |

- 대상 저장소: `JABACK`
- 응답 변경: `scheduleConfirmStatus` **값만** 바뀐다. 필드 추가·삭제 없음.

---

## 1. CMS 응답의 `scheduleConfirmStatus` 계산 변경 (필수)
- 파일: `src/main/java/com/jakorea/cms/ujat/status/UjatScheduleConfirmStatus.java`
- 규칙: 승인·반려 판정(현재 순서 그대로) 다음에,
  확인 상태가 비어 있고(`canonicalConfirmation == null`) 임시 배정 상태가 `TEMP_ASSIGNED`(`canonicalTemporary` 기준)이면 `institution_checking`을 돌려준다.
- 그 외(임시 배정 전, `EVALUATION_PENDING`, 알 수 없는 값)는 지금처럼 `null`.
- 대상 응답
  - `GET` 기관 신청 목록 `OrganizationApplicationListItemResponse.scheduleConfirmStatus` (`OrganizationApplicationQueryService` 399행 부근)
  - `GET` 기관 신청 상세 `OrganizationApplicationDetailResponse.scheduleConfirmStatus` (`OrganizationApplicationQueryService` 602행 부근)
- 바꾸지 않는 것
  - DB 저장값. 상태만 임시 배정할 때 `ujat_institution_confirmation_status`를 `CHECKING`으로 저장하지 않는다.
    (`assignTemporaryOne`·`cancelTemporaryAssignmentOne`의 가드가 확인 상태 `NULL`을 전제로 한다.)
  - 상세 응답의 `institutionConfirmationStatus`. 지금처럼 미설정이면 키를 생략한다.

## 2. 포털·기관 확인 흐름에 영향 주지 않기 (필수)
`wire()`는 CMS 응답 외에도 쓰인다. 아래 동작은 **바뀌면 안 된다.**
일정이 없는 상태만 임시 배정에서 기관에게 "확인 필요" 배너가 뜨면, 기관은 확인할 일정이 없고
`canInstitutionConfirm`(확인 상태 `CHECKING`·`REVISION_REQUESTED`만 허용)에서도 막힌다.

- `HomepageProgramApplicationCommandService` 862행 부근: `portalBannerStateFromScheduleConfirmStatus(…, wire(…))` → 포털 배너
- `HomepageProgramApplicationQueryService` 1639행 부근: 포털 `UjatApplicationSupplement.scheduleConfirmStatus`
- `UjatOrganizationWorkflowStatus.portalBannerState`, `awaitingInstitutionConfirmation`, `canInstitutionConfirm`

방법은 맡긴다. 예:
- CMS용 메서드를 따로 둔다(예: `UjatScheduleConfirmStatus.adminWire(...)`)고 `OrganizationApplicationQueryService` 두 곳만 바꾼다. 포털 호출부는 기존 `wire()`를 유지한다.
- 또는 `wire()`를 바꾸고 포털 호출부에서 상태만 임시 배정인 경우를 따로 `NONE`으로 막는다.

어느 쪽이든, 상태만 임시 배정(확인 상태 NULL)일 때 포털 배너는 지금처럼 `NONE`이어야 한다.

## 3. 문서·테스트 (필수)
- OpenAPI: `OrganizationApplicationListItemResponse`·`OrganizationApplicationDetailResponse`의 `scheduleConfirmStatus` 설명을 고친다.
  - 지금: "저장값이 없으면 null. institution_checking으로 기본값을 넣지 않음"
  - 변경: 임시 배정(`TEMP_ASSIGNED`) 후 기관 확인 상태가 없으면 `institution_checking`, 임시 배정 전이면 `null`
- 테스트(`UjatOrganizationWorkflowStatusTest` 또는 새 테스트)

  | applicationStatus | temporaryStatus | confirmationStatus | CMS `scheduleConfirmStatus` | 포털 배너 |
  |---|---|---|---|---|
  | SUBMITTED | TEMP_ASSIGNED | null | `institution_checking` | `NONE` (변경 없음) |
  | SUBMITTED | TEMP_ASSIGNED | CHECKING | `institution_checking` | `ACTION_REQUIRED` |
  | SUBMITTED | TEMP_ASSIGNED | CONFIRMED | `institution_confirmed` | `ADMIN_REVIEW` |
  | SUBMITTED | EVALUATION_PENDING | null | `null` | `NONE` |
  | SUBMITTED | null | null | `null` | `NONE` |
  | APPROVED | TEMP_ASSIGNED | null | `approval_completed` | `FINAL_APPROVED` |
  | SUBMITTED | TEMP_REJECTED | null | `application_rejected` | `REJECTED` |

- 기존 테스트 `UjatProgramRemoteOnlyGapsContractTest`, `OrganizationApplicationDetailInstitutionConfirmationJsonTest`가 "null 기본값 금지"를 고정하고 있으면 새 규칙에 맞게 고치고, 무엇을 바꿨는지 알려 준다.

## 4. 완료 후 알려 줄 것
- 바꾼 파일과 선택한 방법(1·2번)
- 로컬 id `1691682` 상세 응답의 `scheduleConfirmStatus` 값
- 실행한 테스트 목록
- OpenAPI가 바뀌면 프론트에서 Orval 코드를 다시 생성한다.

## 참고 — 프론트 쪽 영향 (프론트에서 확인 예정)
- 프론트 `lib/ujat-institution-approval-workflow.ts`의 `readInstitutionConfirmationStatus`는
  `institutionConfirmationStatus`가 없으면 `scheduleConfirmStatus`를 `CHECKING`으로 바꿔 쓴다.
  이 변경 뒤에는 상태만 임시 배정인 신청도 프론트 버튼 판단에서 `CHECKING`으로 보일 수 있어, 프론트에서 따로 확인한다.
