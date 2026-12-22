import { FieldSearchIcon } from '@/shared/ui/icons'
import { useState, type ReactNode } from 'react'
import {
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_GRADE_OPTIONS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OPTIONS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OTHER_VALUE,
} from '@/features/template/model/ujat-program-application-form-volunteer-draft'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { CmsInput } from '@/shared/ui/cms-input'
import { CmsRadio, CmsRadioGroup } from '@/shared/ui/cms-radio'
import { CmsSelect } from '@/shared/ui/cms-select'
import { SCHOOL_SEARCH_HIGHER_ED_LEVELS, SchoolSearch } from '@/shared/ui/school-search'
import { useIsTemplateManagementScreen } from '@/features/template/ui/template-management/detail-view-mode-context'
import type { UjatProgramApplicationVolunteerType } from '@/features/template/ui/form-set/application-form/UJAT-volunteer/paragraph-body'
import {
  UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS,
  useUjatApplicationVolunteerOverlayKv,
} from '@/features/template/ui/form-set/application-form/UJAT-volunteer/ujat-application-volunteer-overlay-sync'

export { useUjatApplicationVolunteerOverlayKv }

const GRADE_OPTIONS = UJAT_PROGRAM_APPLICATION_VOLUNTEER_GRADE_OPTIONS.map(option => ({ ...option }))

const APPLICATION_ROUTE_OTHER_VALUE = UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OTHER_VALUE

const APPLICATION_ROUTE_OPTIONS = UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OPTIONS.map(option => ({
  ...option,
}))

type BasicInfoFieldsProps = {
  applicationType: UjatProgramApplicationVolunteerType
  onApplicationTypeChange: (next: UjatProgramApplicationVolunteerType) => void
  /** 템플릿 편집: 검색 팝업 없이 인풋만. 실제 작성: SchoolSearch(대학교·전문대학) 팝업 */
  isTemplateAuthoringMode?: boolean
}

function UjatProgramApplicationVolunteerBasicInfoFieldRows({
  applicationType,
  onApplicationTypeChange,
  isTemplateAuthoringMode = false,
}: BasicInfoFieldsProps): ReactNode {
  /**
   * 템플릿 관리 시안(12875:515697) — 지원 경로 셀렉트·직접 입력 240, 지원 형태 라디오 미선택(간격 16).
   * 지원 형태 값은 편집기 상태(단락 노출 분기)라 그대로 두고 화면 표시만 처음에 비운다.
   */
  const isTemplateManagementScreen = useIsTemplateManagementScreen()
  const [applicationTypeTouched, setApplicationTypeTouched] = useState(false)
  const [universityName, setUniversityName] = useUjatApplicationVolunteerOverlayKv<string>(
    UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS.universityName,
    ''
  )
  const [grade, setGrade] = useUjatApplicationVolunteerOverlayKv<string | undefined>(
    UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS.grade,
    undefined
  )
  const [major, setMajor] = useUjatApplicationVolunteerOverlayKv<string>(
    UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS.major,
    ''
  )
  const [applicationRoute, setApplicationRoute] = useUjatApplicationVolunteerOverlayKv<
    string | undefined
  >(UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS.applicationRoute, undefined)
  const [applicationRouteOther, setApplicationRouteOther] = useUjatApplicationVolunteerOverlayKv<
    string
  >(UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS.applicationRouteOther, '')
  const isOtherApplicationRoute = applicationRoute === APPLICATION_ROUTE_OTHER_VALUE

  const universityField = isTemplateAuthoringMode ? (
    <CmsInput
      inputSize="small"
      width={240}
      placeholder="학교명을 입력해 주세요"
      icon={<FieldSearchIcon />}
      value={universityName}
      onChange={e => setUniversityName(e.target.value)}
    />
  ) : (
    <SchoolSearch
      inputSize="small"
      width={240}
      placeholder="학교명을 입력해 주세요"
      value={universityName}
      onChange={setUniversityName}
      allowedSchoolLevels={SCHOOL_SEARCH_HIGHER_ED_LEVELS}
    />
  )

  return (
    <>
      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="대학교 및 학년"
          edit={
            <div className="detail-info-form-inputs-wrapper detail-info-form-inputs-wrapper-no-gap">
              {universityField}
              <DetailInfoForm.InputsSeparator />
              <CmsSelect
                inputSize="small"
                width={120}
                withAllOption
                placeholder="학년"
                value={grade}
                onChange={v => setGrade(v == null ? undefined : String(v))}
                options={GRADE_OPTIONS}
              />
            </div>
          }
          view="-"
        />
        <DetailInfoForm.Field
          label="대학 전공"
          edit={
            <CmsInput
              inputSize="small"
              width="100%"
              placeholder="복수전공이나 부전공이 있을 경우, 함께 기재해 주세요"
              value={major}
              onChange={e => setMajor(e.target.value)}
            />
          }
          view="-"
        />
      </DetailInfoForm.Row>

      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="지원 경로"
          edit={
            <div className="detail-info-form-inputs-wrapper detail-info-form-inputs-wrapper-no-gap">
              <CmsSelect
                inputSize="small"
                width={isTemplateManagementScreen ? 240 : 160}
                withAllOption
                placeholder="경로"
                value={applicationRoute}
                onChange={v => setApplicationRoute(v == null ? undefined : String(v))}
                options={APPLICATION_ROUTE_OPTIONS}
              />
              <DetailInfoForm.InputsSeparator />
              <CmsInput
                inputSize="small"
                width={isTemplateManagementScreen ? 240 : '100%'}
                style={
                  isTemplateManagementScreen
                    ? { flex: '0 0 240px' }
                    : { flex: '1 1 0', minWidth: 0 }
                }
                placeholder="직접 입력"
                disabled={!isOtherApplicationRoute}
                value={applicationRouteOther}
                onChange={e => setApplicationRouteOther(e.target.value)}
              />
            </div>
          }
          view="-"
        />
        <DetailInfoForm.Field
          label="지원 형태"
          edit={
            <CmsRadioGroup
              size="medium"
              value={
                isTemplateManagementScreen && !applicationTypeTouched ? undefined : applicationType
              }
              onChange={e => {
                setApplicationTypeTouched(true)
                onApplicationTypeChange(e.target.value as UjatProgramApplicationVolunteerType)
              }}
              style={{ display: 'flex', flexWrap: 'wrap', gap: isTemplateManagementScreen ? 16 : 20 }}
            >
              <CmsRadio size="medium" value="new">신규 봉사자</CmsRadio>
              <CmsRadio size="medium" value="ujat-graduate">UJAT 수료자 봉사자</CmsRadio>
            </CmsRadioGroup>
          }
          view="-"
        />
      </DetailInfoForm.Row>
    </>
  )
}

/** 1365 ID — 단독 DetailInfoForm 격자 */
export function UjatProgramApplicationVolunteer1365IdForm({ className }: { className?: string }) {
  const [id1365, setId1365] = useUjatApplicationVolunteerOverlayKv<string>(
    UJAT_APPLICATION_VOLUNTEER_OVERLAY_KEYS.id1365,
    ''
  )

  return (
    <DetailInfoForm title="1365 ID" hideHeader mode="edit" className={className}>
      <DetailInfoForm.Row type="single">
        <DetailInfoForm.Field
          label="1365 ID"
          edit={
            <CmsInput
              inputSize="small"
              width="100%"
              placeholder="1365 ID"
              value={id1365}
              onChange={e => setId1365(e.target.value)}
            />
          }
          view="-"
        />
      </DetailInfoForm.Row>
    </DetailInfoForm>
  )
}

/** 대학·지원 경로 등 — DetailInfoForm 격자(1365 ID 제외) */
export function UjatProgramApplicationVolunteerBasicInfoDetailForm({
  applicationType,
  onApplicationTypeChange,
  isTemplateAuthoringMode,
  className,
}: BasicInfoFieldsProps & { className?: string }) {
  return (
    <DetailInfoForm title="기본 정보" hideHeader mode="edit" className={className}>
      <UjatProgramApplicationVolunteerBasicInfoFieldRows
        applicationType={applicationType}
        onApplicationTypeChange={onApplicationTypeChange}
        isTemplateAuthoringMode={isTemplateAuthoringMode}
      />
    </DetailInfoForm>
  )
}

/** UJAT 프로그램 봉사자 신청 폼 — 기본 정보(템플릿 편집: 2×2 격자, 1365 ID 없음) */
export function UjatProgramApplicationVolunteerBasicInfoParagraph({
  applicationType,
  onApplicationTypeChange,
  isTemplateAuthoringMode,
}: BasicInfoFieldsProps) {
  return (
    <UjatProgramApplicationVolunteerBasicInfoDetailForm
      applicationType={applicationType}
      onApplicationTypeChange={onApplicationTypeChange}
      isTemplateAuthoringMode={isTemplateAuthoringMode}
    />
  )
}
