# [BE] UJAT 지역별 교육 배정 — 기관·봉사자 신청/승인과 관계없이 프로그램에 등록한 교육일을 모두 열로 내려주기

## 배경
CMS UJAT 프로그램 상세 > 상·하반기 교육 진행 현황 > **지역별 교육 배정** 테이블이 비어 있다.
헤더(총 교육일 / 교육 진행일 / 기관명 및 소재지)만 있고, 날짜 열과 봉사자 행이 하나도 없다.

- 기대값(QA): 기관과 봉사자의 신청·승인 일정 여부와 관계없이, **프로그램을 등록할 때 설정한 교육 일정이 모두 열로 보여야 한다.**
- Figma(CMS 어드민, node `17468:382416`)
  - 1행 교육 진행일: `4월 3일 · 4월 17일 · 4월 24일 · 4월 24일 · 5월 8일 · 5월 22일 · 5월 29일`. 모두 2026년 **금요일**이다.
  - 2행 기관명 및 소재지: 값이 없으면 `-`
  - 같은 날짜에 기관이 둘이면 열이 두 개다(4월 24일).
- 프론트는 `GET allocation-matrix`의 `columns`를 그대로 열로 쓴다. 다른 API로 열을 만들어 채우지 않는다.

## 원인
- 파일: `src/main/java/com/jakorea/cms/ujat/service/UjatAllocationMatrixQueryService.java`
- `loadColumns`(117행 부근)는 `ujat_organization_class_schedule_assignment`에서 아래 조건을 **모두** 만족하는 슬롯만 열로 만든다.
  - `slot.assignment_status = 'INSTITUTION_CONFIRMED'`
  - `application.ujat_institution_confirmation_status IN ('CONFIRMED','INSTITUTION_CONFIRMED')`
  - 기관 신청 상태 `APPROVED / APPROVAL_COMPLETED / FINAL_SELECTED`
- 그래서 기관이 아직 신청·확정·승인되지 않은 프로그램은 `columns=[]`가 된다. 이때 프로그램에 등록한 교육일은 열에 하나도 나오지 않는다.
- 로컬 재현(`ja_cms_local`, 프로그램 `186682`)
  - `GET /api/admin/program-execution/programs/186682/ujat/allocation-matrix?educationRegionCode=SEOUL&semesterType=FIRST_HALF&recruitHalf=FIRST_HALF`
  - 응답: `{"programId":186682,"educationRegionCode":"SEOUL","semesterType":"FIRST_HALF","columns":[],"volunteers":[]}`
  - 프로그램 등록 일정(`ujat_program_detail.config_jsonb` → `ujatTypedDetail.halfPlans`)
    - FIRST_HALF `MAIN_EDUCATION`: `2027-04-02 ~ 2027-06-25`, `regionCode=null`, `excludedDates=[]`, `scheduleIds=[188133]`
    - SECOND_HALF `MAIN_EDUCATION`: `2027-09-10 ~ 2027-11-26`, `regionCode=null`, `scheduleIds=[188136]`
  - 기관 슬롯(`ujat_organization_class_schedule_assignment`): 0건
- 프로그램 `186680`도 슬롯이 `TEMPORARY` 1건뿐이라 같은 이유로 열이 비게 된다(DB 기준, 화면 미확인).

## 교육일 기준 — 이미 있는 로직 재사용
`src/main/java/com/jakorea/cms/form/service/UjatPreferredEducationDateOptions.java`가 기관 신청서의 "희망 교육일" 후보를 아래 기준으로 만든다.
- 범위: typed `halfPlans` `MAIN_EDUCATION` 행의 `startDate`/`endDate`. 없으면 EDUCATION `program_schedule` term 범위, 그다음 legacy overlay 순서
- 범위 안의 **금요일**만 남긴다.
- `excludedDates`와 overlay 불가일을 빼고, 설정에 따라 공휴일도 뺀다.
- 결과: `{ id: "h1:2027-04-02", date: "2027-04-02", label: "27년 4월 2일(금)" }`

Figma 날짜가 모두 금요일이라 이 기준과 맞는다. 지역별 교육 배정의 "등록된 교육일"도 **같은 함수의 결과를 그대로 쓴다.** 새 계산 규칙을 만들지 않는다.
- 단, `loadUjatPreferredEducationDateOptions`가 넘기는 `todaySeoul`(오늘 이후만 남김)은 **쓰지 않는다.** 배정표에는 지난 교육일도 나와야 하므로 `todaySeoul=null`로 호출한다.
- `semesterType`이 있으면 해당 반기(`h1`=FIRST_HALF, `h2`=SECOND_HALF) 후보만 쓴다.
- `MAIN_EDUCATION`에 `regionCode`가 없으므로 지역 탭과 관계없이 같은 교육일을 쓴다.

---

## 1. `columns` 구성 변경 (필수)
- 파일: `UjatAllocationMatrixQueryService.load` / `loadColumns`
- 규칙
  1. 지금처럼 조회한 **확정 기관 열**(scheduleId + organizationApplicationId)은 그대로 둔다. 조건과 필드 모두 바꾸지 않는다.
  2. 위 "등록된 교육일" 중 확정 기관 열이 **하나도 없는 날짜**(Asia/Seoul 달력일 기준)마다 **날짜 열 1개**를 추가한다.
  3. 같은 날짜에 확정 기관 열이 있으면 날짜 열을 추가하지 않는다(기관 열이 그 날짜를 대신한다).
  4. 등록된 교육일 밖의 날짜에 있는 확정 기관 열도 지금처럼 그대로 둔다(빠뜨리지 않는다).
  5. 정렬: `educationStartAt` 오름차순 → 같은 날짜에서는 지금 순서(기관명 → organizationApplicationId)
- 날짜 열(기관 없음) 필드

  | 필드 | 값 |
  |---|---|
  | `columnKey` | 기관 열 키(`{scheduleId}:{organizationApplicationId}`)와 겹치지 않는 고정 키. 예: `date:2027-04-02` |
  | `scheduleId` | `null` (일정 행이 없다. 지어내지 않는다) |
  | `organizationApplicationId` | `null` |
  | `educationStartAt` | 그 날짜 00:00 Asia/Seoul offset date-time (예: `2027-04-02T00:00:00+09:00`) |
  | `organizationName` / `organizationRegion` | `null` |
  | `educationRegionCode` | 요청한 `educationRegionCode` (없으면 `null`) |
  | `classCount` | `0` |
  | `educationSlots` | `[]` |

- `scheduleIds` 파라미터(다운로드 팝업에서 열 선택)가 있을 때는 지금처럼 선택한 확정 기관 열만 돌려주고 날짜 열은 넣지 않는다.

## 2. `volunteers[].cells` (필수)
- 날짜 열에도 봉사자마다 셀을 1개씩 넣어 `cells` 길이를 `columns` 길이와 맞춘다.
- 날짜 열 셀: `columnKey`=날짜 열 키, `scheduleId`/`organizationApplicationId`/`educationSlotId`/`assignmentGroupId`/`classLabel`=`null`, `attendanceManager`/`singleAssignment`/`unavailable`/`needsReassignment`=`false`, `assignmentStatus`=`UNASSIGNED`, 대체 봉사자 필드=`null`
- `totalAssignedDays` 계산은 바뀌지 않아야 한다(날짜 열 셀은 배정이 아니다).
- 봉사자 행 조회(`loadVolunteers`) 조건은 이번 작업에서 바꾸지 않는다.

## 3. 바꾸지 않는 것
- 확정 기관 열의 조회 조건과 값, 셀 계산, 출결 담당/불가일/재배정 로직
- 자동 배정·직접 배정·불가일·출결 담당 API. 날짜 열에는 슬롯이 없으므로 배정 대상이 아니다.
- `UjatPreferredEducationDateOptions`의 기존 동작(기관 신청서 후보, `todaySeoul` 필터)

## 4. 문서·테스트 (필수)
- OpenAPI `AllocationColumn` 설명 추가
  - "확정 기관 열 + 확정 기관이 없는 등록 교육일의 날짜 열. 날짜 열은 `scheduleId`·`organizationApplicationId`·`organizationName`·`organizationRegion`=null, `educationSlots`=[]"
  - `scheduleId`, `organizationApplicationId`를 `nullable: true`로
- 테스트 (`UjatAllocationMatrixQueryService` 계열)

  | 케이스 | 기대 columns |
  |---|---|
  | 기관 슬롯 0건, 상반기 본교육 `2027-04-02 ~ 2027-04-23` | 날짜 열 4개(4/2, 4/9, 4/16, 4/23), 모두 기관 필드 null |
  | 위 + `excludedDates=["2027-04-09"]` | 날짜 열 3개 |
  | 4/16에 확정 기관 열 2개 | 4/2·4/9·4/23 날짜 열 + 4/16 기관 열 2개, 날짜순 |
  | 기관 슬롯이 `TEMPORARY`만 | 날짜 열만(기관 열 없음) |
  | 지난 교육일(오늘 이전) | 날짜 열로 포함 |
  | `semesterType=SECOND_HALF` | 하반기 교육일만 |
  | `scheduleIds` 지정 | 지금과 같음(날짜 열 없음) |
  | 봉사자 1명 + 날짜 열 | `cells` 길이 = `columns` 길이, 날짜 열 셀 `UNASSIGNED`, `totalAssignedDays` 변화 없음 |

## 5. 확인 필요 (기획 판단 — 결정되면 알려 줄 것)
- **승인 전 기관(임시 배정·기관 확인 중)을 기관 열로 보여 줄지**: 이 지시서는 지금 기준(확정+승인된 기관만 기관 열)을 유지하고, 나머지 날짜는 기관 없는 날짜 열로 보여 준다. QA 문구 "신청·승인 일정 여부와 상관없이"가 미승인 기관명까지 보여 달라는 뜻이면 1번 규칙이 달라진다.
- **봉사자가 0명일 때의 행**: Figma에는 `-`로 채운 행이 그려져 있지만 예시 데이터일 수 있다. 백엔드는 빈 행을 만들지 않는다(`volunteers`는 실제 봉사자만).

## 6. 완료 후 알려 줄 것
- 바꾼 파일
- 로컬 `186682` 서울·상반기 응답의 `columns` 개수와 첫·마지막 날짜
- 실행한 테스트 목록
- OpenAPI가 바뀌면 프론트에서 Orval 코드를 다시 생성한다.

## 참고 — 프론트 쪽 영향 (프론트에서 확인 예정)
- `allocation-matrix-adapters.ts`는 `scheduleId`·`organizationApplicationId`가 null이어도 열을 만들고, 기관명·소재지는 `-`로 보여 준다.
- 참여 불가일(`selectRegionUnavailabilityScheduleIds`)과 출결 담당자(`attendance-manager.ts`)는 `scheduleId`가 없는 열을 이미 건너뛴다.
- 배정표 다운로드·직접 배정 학급 목록에서 날짜 열이 어떻게 보이는지는 응답이 바뀐 뒤 프론트에서 확인한다.
