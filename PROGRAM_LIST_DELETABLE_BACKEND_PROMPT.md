# [BE] 프로그램 목록 — 삭제 가능 여부(`deletable`) 내려주기

## 배경
CMS 프로그램 목록(일반·1사1교·교육받은 교사·UJAT)은 삭제할 수 없는 행의 체크박스를 비활성화한다.
지금은 목록 응답에 삭제 가능 여부가 없어서, 프론트가 승인 인원 수로 짐작한다.

- 프론트 현재 기준(`apps/cms/src/features/program/shared/lib/program-delete-eligibility.ts`):
  `participantApprovedCount`, `approvedOrganizationApplicationCount`, `participatingSchoolCount`(없으면 `participatingOrganizationCount`), `participatingStudentCount` 중 하나라도 0보다 크면 막는다.
  진행 단계(`lifecycleStatus`, `ujatProgressStatus`)로는 더 이상 막지 않는다.
- 실제 판정(`ProgramBusinessActivityGuard`)과 어긋나는 곳:
  - **대기·검토 중 신청만 있는 프로그램**(`SUBMITTED`, `WAITING_REVIEW`, `TEMP_REJECTED`, `APPROVAL_CANCELLED` 등): 승인 인원이 0이라 체크할 수 있지만, 삭제를 누르면 409.
  - **신청은 없고 활동 이력만 있는 프로그램**(정산, 실적, 수료증, 강의 보고서 등): 마찬가지로 409.
  - 목록 집계가 빠진 응답(`includeListAggregates=false`)에서는 카운트가 `null`이라 프론트가 아무것도 막지 못한다.

목록과 삭제 판정을 같은 규칙으로 맞추기 위해, 목록 항목에 서버 판정 결과를 내려 준다.

- 대상 저장소: `JABACK`
- 대상 API: `GET /api/admin/programs` (`ProgramAdminController.listPrograms`)
- 응답 변경: 필드 **추가만** 한다. 기존 필드와 의미는 바꾸지 않는다.

---

## 1. 응답 필드 추가 (필수)
- 파일: `src/main/java/com/jakorea/cms/program/dto/ProgramListItemResponse.java`
- 추가 필드
  - `Boolean deletable`: 지금 `DELETE /api/admin/programs/{id}`를 호출하면 삭제 가드(`assertDeletable`)를 통과하는지.
  - `List<String> deleteBlockers`: 통과하지 못하는 이유. `ProgramBusinessActivityGuard.blockingReasons`와 같은 코드
    (`VALID_APPLICATION_EXISTS`, `ACTIVITY_ALREADY_STARTED`, `DATA_INTEGRITY_GIVE_UP_WITHOUT_ACTIVITY`). 삭제할 수 있으면 `[]`.
- 판정에 넣지 않는 것: 권한(`PROGRAM_EDIT`, `CRUD_PROGRAM_DELETE`). 권한은 프론트가 삭제 버튼을 누를 때 따로 확인한다.
- 계산하지 못한 경우(조회 실패 등)는 `null`로 내려 준다. 프론트는 `null`이면 지금 기준(승인 인원 수)으로 판단한다.

## 2. 판정 로직은 가드와 같은 SQL을 그대로 쓴다 (필수)
- 파일: `program/service/ProgramBusinessActivityGuard.java`, `program/service/ProgramActivityStartPolicy.java`
- 규칙을 두 곳에 따로 두지 않는다. 지금은 프로그램 1건씩 조회하므로, 여러 건을 한 번에 판정하는 메서드를 추가한다.
  - 예: `Map<Long, List<String>> blockingReasonsByProgramIds(Collection<Long> programIds)`
  - 기존 `blockingReasons(Long)`와 `assertDeletable(Long)`은 새 메서드를 쓰도록 바꾸거나, 같은 SQL 조각을 공유한다.
- 유효 신청 판정은 `ApplicationStatusCanonicalizer.sqlDeleteBlockingApplicationPredicate`를 그대로 쓴다.
- 활동 이력 판정은 `ProgramActivityStartPolicy.hasStartedActivity`의 10개 근거를 그대로 쓴다.
- `program_id = ?` 단건 조건을 `program_id = ANY(?)` 또는 `IN (...)` + `GROUP BY program_id` 형태로 바꿔 **페이지당 쿼리 몇 번으로** 끝낸다. 행마다 쿼리를 날리지 않는다.

## 3. 목록 조립에 연결 (필수)
- 파일: `program/service/ProgramQueryService.java` (`listPrograms`, 480행 부근 overlay 체인), `program/service/ProgramAdminListItemAssembler.java`
- 페이지 항목을 만든 뒤, 기존 overlay(`overlayRepresentativeMainTitles`, `overlayTargetLevels`, `overlayTrainedTeacherListFields`)처럼 한 번에 채운다.
- `includeListAggregates`가 `false`인 경로에서도 `deletable`은 채운다. 비용 때문에 빼야 한다면 그 경로를 알려 준다.

## 4. 성능 확인 (필수)
- 목록 기본 `size=20`, 최대 100건 기준으로 판정 쿼리 실행 시간을 측정해 알려 준다.
- 필요한 인덱스가 없는 테이블이 있으면 알려 준다. 판정에 쓰는 테이블은 모두 `program_id`로 조회한다
  (`program_*_application` 4개, `program_attendance`, `program_participant`, `program_lecture_report`, `trained_teacher_education_journal`,
  `gemini_training_report`, `program_progress_completion`, `performance_record`, `certificate_issue`, `settlement`, `settlement_application`).
- 인덱스 추가(Flyway)는 측정 결과를 공유한 뒤에 진행한다.

## 5. 문서·테스트 (필수)
- OpenAPI: `listPrograms` 설명과 예시에 `deletable`, `deleteBlockers`를 추가한다.
- 테스트: 아래 경우 목록의 `deletable`이 실제 `DELETE` 결과와 같은지 확인한다.
  1. 신청·활동 모두 없음, `periodStatus=IN_PROGRESS` → `deletable=true`, 실제 삭제 성공
  2. `SUBMITTED` 신청만 있음 → `false`, `VALID_APPLICATION_EXISTS`
  3. `APPROVAL_CANCELLED` 신청만 있음 → `false`, `VALID_APPLICATION_EXISTS`
  4. `CANCELLED`·`REJECTED` 신청만 있음 → `true`
  5. 신청 없이 `settlement` 1건 → `false`, `ACTIVITY_ALREADY_STARTED`
  6. `GIVE_UP` 신청만 있고 활동 없음 → `false`, `DATA_INTEGRITY_GIVE_UP_WITHOUT_ACTIVITY`
  7. `VOIDED` Gemini 보고서만 있음 → `true`
- 관련 테스트만 실행한다. 전체 테스트는 실행하지 않는다.

## 6. 선택: Gemini 모집 공고 목록 (권장)
- 대상: `GET /api/admin/gemini/trainings/recruitments` (`GeminiTrainingAdminQueryService`)
- 지금 `organizationApplicationCount`는 상태와 관계없이 센 `count(poa.id)`라서, 프론트가 취소·반려 신청만 있는 공고도 막고 있다.
- 같은 방식으로 `deletable`, `deleteBlockers`를 추가해 준다. 기존 `organizationApplicationCount`의 의미는 바꾸지 않는다.

---

## 함께 확인할 점 (수정하지 말고 결과만 알려 주기)
- Gemini 승인 연수 삭제(`GeminiApprovedTrainingCommandService.removeApprovedTraining`)는 신청을 `APPROVAL_CANCELLED`로 바꾼다.
  `APPROVAL_CANCELLED`는 삭제를 막는 상태라서, 승인 연수를 한 번이라도 삭제한 공고는 프로그램 삭제가 계속 막힌다.
  API 설명에는 "CANCELLED로 전환"이라고 되어 있다. 의도한 정책인지 확인해서 알려 준다.

## 완료 보고에 포함할 것
1. 바꾼 파일과 추가한 필드
2. 판정 쿼리 실행 시간(20건 / 100건)
3. 실행한 테스트 목록과 결과, "전체 테스트 미실행"
4. 위 "함께 확인할 점"에 대한 답

## 프론트 후속 작업 (참고, 이 작업 범위 아님)
- `ProgramListItemResponse` 타입을 다시 생성한다.
- `resolveProgramListDeleteBlocked`에서 `deletable`이 `boolean`이면 그 값을 쓰고, `null`이면 지금 기준을 쓴다.
