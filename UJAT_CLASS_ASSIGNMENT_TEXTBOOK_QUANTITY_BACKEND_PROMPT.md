# [BE] UJAT 봉사자 배정 현황(포털) — 교재 준비수량을 배정된 학급 학생 수로 내려주기

## 배경
사용자 포털 > 마이페이지 > 교육현황 > 기관(교사) UJAT 신청 상세 > **봉사자 배정 현황** 표의 「교재 준비수량」이 그 학급의 학생 수와 다르다.

- 기대값(QA): **배정된 학급의 학생 수만큼** 교재 준비수량을 산정한다.
- 현재: 학급 학생 수가 21명·20명인데 교재 준비수량이 `0권`으로 나온다.
- 프론트는 `GET .../class-assignments` 응답의 `textbookQuantityLabel`(없으면 `textbookQuantity`)을 그대로 표시한다. 프론트에서 따로 계산하지 않는다.

## 재현 (로컬 `ja_cms_local`)
- 계정: 장겸임(member `190042`), 기관 신청 `1691554`, 일정 `187580`(2026-11-06)
- `GET /api/portal/me/program-applications/ORGANIZATION/1691554/class-assignments`

  ```json
  {"slotId":183667,"grade":"1","className":"2","studentCount":0,"textbookQuantity":0,"textbookQuantityLabel":"0권"}
  {"slotId":183668,"grade":"2","className":"2","studentCount":0,"textbookQuantity":0,"textbookQuantityLabel":"0권"}
  ```

- 같은 신청의 학급 카탈로그(`ujat_organization_education_class`, `active_yn=true`): 1학년 2반 **21명**, 2학년 2반 **20명**
- 슬롯(`ujat_organization_class_schedule_assignment`) `student_count`: 두 행 모두 **0** (`INSTITUTION_CONFIRMED`)

## 원인
- 파일: `src/main/java/com/jakorea/cms/homepage/application/service/MemberPortalUjatClassAssignmentService.java`
- `toRow()`(220행 부근)가 `textbookQuantity = slot.studentCount()`, 즉 슬롯 스냅샷 `student_count`를 **보정 없이** 그대로 쓴다.
- CMS 임시 배정 UI는 `student_count=0`을 저장할 수 있다(`UjatTemporaryScheduleStudentCountSupport` 클래스 주석 참고).
- 다른 읽기 경로는 이미 보정한다. 포털 봉사자 배정 현황만 빠져 있다.
  - `HomepageProgramApplicationQueryService`(1645행 부근, 임시 일정 슬롯)
  - `UjatOrganizationDetailSupplement.activeSlotClassRows`
  - 두 곳 모두 `UjatTemporaryScheduleStudentCountSupport.resolve(stored, grade, className, lookup)`으로 보정한다.

## 로컬 DB에서 같은 증상이 있는 건 (슬롯 vs 학급 카탈로그)
| 신청 | 학급 | 슬롯 `student_count` | 카탈로그 `student_count` |
|---|---|---|---|
| 1691554 | 1학년 2반 / 2학년 2반 | 0 / 0 | 21 / 20 |
| 1691550 | 3학년 2반 / 4학년 1반 | 0 / 0 | 21 / 26 |
| 1691547 | 5학년 1반 | 0 | 1 |
| 1691549 | 5학년 1반 | 25 | 1 (아래 5번 확인 필요) |

---

## 1. 학생 수 보정 (필수)
- 파일: `MemberPortalUjatClassAssignmentService`
- `load()`에서 신청 1건마다 한 번 `UjatTemporaryScheduleStudentCountSupport.classStudentCounts(jdbcTemplate, applicationId)`를 조회한다. 이 함수는 카탈로그를 먼저 보고, 없으면 최신 신청서 값을 본다.
- `toRow()`에서 아래처럼 학생 수를 정한다. 새 규칙은 만들지 않는다.

  ```java
  int resolved = UjatTemporaryScheduleStudentCountSupport.resolve(
          slot.studentCount(), slot.grade(), slot.className(), lookup);
  Integer quantity = resolved > 0 ? resolved : null;
  ```

- 규칙(`resolve` 기존 동작 그대로)
  - 슬롯 값이 1 이상이면 슬롯 값을 쓴다.
  - 슬롯 값이 0 또는 null이면 같은 학년·반 카탈로그(또는 신청서) 값을 쓴다.
  - 매칭되는 값이 없으면 `0`을 돌려준다. 이때 응답은 `null`로 내려 프론트가 `-`를 보여주게 한다. `0권`으로 내리지 않는다.
- `studentCount`, `textbookQuantity`, `textbookQuantityLabel` 세 필드에 모두 보정한 값을 넣는다. 지금처럼 세 값은 같아야 한다.

## 2. 바꾸지 않는 것
- 슬롯 조회 조건(`active_yn`, 취소 제외, 일정 취소 제외), 정렬, 봉사자 A/B, 출결 담당자, 동의서 다운로드 경로
- 슬롯 테이블에 저장된 값. 이번 작업은 **읽기 보정만** 한다. DB 백필이 필요하면 따로 제안한다.
- `UjatTemporaryScheduleStudentCountSupport`의 기존 동작

## 3. 테스트 (필수)
- `MemberPortalUjatClassAssignmentServiceTest` / `MemberPortalUjatClassAssignmentPostgresTest`

  | 케이스 | 기대 |
  |---|---|
  | 슬롯 `student_count=0`, 카탈로그 같은 학년·반 21 | `studentCount`=`textbookQuantity`=21, `textbookQuantityLabel`=`21권` |
  | 슬롯 0, 카탈로그 없음, 신청서 `classes[].studentCount=20` | 20 / `20권` |
  | 슬롯 0, 매칭 값 없음 | 세 필드 모두 `null` (`0권` 아님) |
  | 슬롯 25, 카탈로그 25 | 25 / `25권` (변화 없음) |
  | 반 표기가 다름(슬롯 `2`, 카탈로그 `2반`) | `UjatGradeClassToken.sameClass`로 매칭되어 카탈로그 값 사용 |

## 4. OpenAPI
- `MemberPortalUjatClassAssignmentRow.textbookQuantity` 설명에 추가: "슬롯 학생 수 스냅샷이 0이면 같은 학년·반의 학급 카탈로그(없으면 신청서) 학생 수로 채운다. 매칭이 없으면 null."
- 필드 구조는 바뀌지 않으므로 프론트 Orval 재생성은 필요 없다.

## 5. 확인 필요 (기획 판단 — 결정되면 알려 줄 것)
- **슬롯 값(0 아님)과 현재 학급 학생 수가 다를 때 어느 값을 쓸지** (예: 1691549 슬롯 25 vs 카탈로그 1)
  - 지금 `resolve`는 기관 확정 시점 스냅샷(슬롯)을 우선한다.
  - QA 문구 "배정된 학급 학생 수만큼"이 **현재 학급 학생 수**를 뜻하면 우선순위를 바꿔야 한다. 이 지시서는 기존 규칙(스냅샷 우선, 0일 때만 보정)을 따른다.
- `classStudentCounts`가 학년 단위 `textbook_kits` 등 키트 수량과 연동돼야 하는지(지금은 권 수만 산정)

## 6. 완료 후 알려 줄 것
- 바꾼 파일
- 로컬 `1691554`, `1691550` 응답의 `textbookQuantityLabel` 값
- 실행한 테스트 목록

## 참고 — 프론트 쪽
- `apps/platform/src/features/mypage/education/ujat-assignments/api/mappers.ts`의 `pickTextbookQuantity`는 `textbookQuantityLabel` → `textbookQuantity` 순서로 쓰고, 둘 다 없으면 `-`를 보여준다. 응답이 바뀌면 프론트 수정 없이 반영된다.
