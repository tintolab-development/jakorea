import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type { Program } from '@/types/domain'
import type { UjatInterviewSelectedSlot } from '@/features/program/ujat/api/interview-selected-slots'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import type { HorizontalTableParagraph } from '@/features/template/model/writing-form-draft.schema'
import { UJAT_RECRUIT_FORM_VOLUNTEER_IDS } from '@/features/template/model/ujat-recruit-form-volunteer-draft'
import { renderUjatRecruitFormInstitutionParagraphBody } from '@/features/template/ui/form-set/recruit-form/UJAT-institution/paragraph-body'
import { renderUjatRecruitFormVolunteerParagraphBody } from '@/features/template/ui/form-set/recruit-form/UJAT-volunteer/paragraph-body'
import {
  getUjatRecruitInstitutionDraft,
  getUjatRecruitVolunteerDraft,
  UJAT_RECRUIT_TEMPLATE_CHANGED_EVENT,
} from './ujat-recruit-template-draft'
import type { UjatRecruitParagraphProps } from './ujat-recruit-paragraph-props'
import { resolveUjatRecruitParagraphMode } from './ujat-recruit-paragraph-props'
import { volunteerHalfFromRecruitTab, volunteerRecruitInfoSectionTitle, type UjatRecruitTabKey } from './ujat-program-detail-recruitment-tabs'
import {
  resolveUjatRecruitCanonicalDisplayProgram,
  ujatRecruitDisplayKindFromVolunteerHalf,
} from '@/features/program/ujat/lib/ujat-recruit-display-program'
import '@/features/program/shared/ui/program-detail/project-info/project-info-form-shared.css'
import './ujat-program-recruitment.css'

function institutionParagraphRenderOptions(
  base: Omit<UjatRecruitParagraphProps, 'sectionTitle'>,
  paragraph: HorizontalTableParagraph
): UjatRecruitParagraphProps {
  return {
    ...base,
    sectionTitle: paragraph.paragraphTitle,
    highlightParagraphId: paragraph.id,
  }
}

function volunteerParagraphRenderOptions(
  base: Omit<UjatRecruitParagraphProps, 'sectionTitle'>,
  paragraph: HorizontalTableParagraph,
  activeRecruitTab: UjatRecruitTabKey
): UjatRecruitParagraphProps {
  const recruitInfoTitle = volunteerRecruitInfoSectionTitle(activeRecruitTab)
  return {
    ...base,
    sectionTitle:
      paragraph.id === UJAT_RECRUIT_FORM_VOLUNTEER_IDS.recruitInfo && recruitInfoTitle
        ? recruitInfoTitle
        : paragraph.paragraphTitle,
    highlightParagraphId: paragraph.id,
  }
}

function renderInstitutionParagraph(
  paragraph: HorizontalTableParagraph,
  options: UjatRecruitParagraphProps
): ReactNode {
  return renderUjatRecruitFormInstitutionParagraphBody(paragraph, true, options)
}

function renderVolunteerParagraph(
  paragraph: HorizontalTableParagraph,
  options: UjatRecruitParagraphProps
): ReactNode {
  return renderUjatRecruitFormVolunteerParagraphBody(paragraph, true, options)
}

export function UjatProgramRecruitmentPanels({
  program,
  sponsorName,
  activeRecruitTab,
  isEditMode,
  startedInfoOnly = false,
  selectedInterviewSlots = null,
  interviewSlotsLoading = false,
  institutionsForm,
  volunteersForm,
  registerInstitutionsAdditionalHtml,
  registerVolunteersAdditionalHtml,
}: {
  program: Program
  sponsorName?: string
  activeRecruitTab: UjatRecruitTabKey
  isEditMode: boolean
  startedInfoOnly?: boolean
  selectedInterviewSlots?: UjatInterviewSelectedSlot[] | null
  interviewSlotsLoading?: boolean
  institutionsForm?: UseFormReturn<ProgramDetailEditFormValues>
  volunteersForm?: UseFormReturn<ProgramDetailEditFormValues>
  registerInstitutionsAdditionalHtml?: (getter: () => string) => void
  registerVolunteersAdditionalHtml?: (getter: () => string) => void
}) {
  const volunteerHalf = volunteerHalfFromRecruitTab(activeRecruitTab)
  const recruitDisplayProgram = resolveUjatRecruitCanonicalDisplayProgram(
    program,
    activeRecruitTab === 'recruit_participant'
      ? 'institution'
      : ujatRecruitDisplayKindFromVolunteerHalf(volunteerHalf ?? 'h1')
  )
  const [draftRevision, setDraftRevision] = useState(0)

  useEffect(() => {
    const onChanged = () => setDraftRevision(v => v + 1)
    window.addEventListener(UJAT_RECRUIT_TEMPLATE_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(UJAT_RECRUIT_TEMPLATE_CHANGED_EVENT, onChanged)
  }, [program.id])

  void draftRevision

  if (activeRecruitTab === 'recruit_participant') {
    const draft = getUjatRecruitInstitutionDraft()
    const baseOptions = {
      mode: resolveUjatRecruitParagraphMode({
        mode: isEditMode ? 'edit' : 'view',
        program: recruitDisplayProgram,
        form: institutionsForm,
      }),
      program: recruitDisplayProgram,
      sponsorName,
      startedInfoOnly,
      form: institutionsForm,
      onRegisterGetAdditionalContentHtml: registerInstitutionsAdditionalHtml,
    }
    return (
      <div className="ujat-program-recruitment-panels">
        {draft.paragraphs.map(p => {
          if (p.kind !== 'single_item' || p.variant !== 'horizontal_table') return null
          const body = renderInstitutionParagraph(p, institutionParagraphRenderOptions(baseOptions, p))
          if (!body) return null
          return (
            <section key={p.id} className="ujat-program-recruitment-panels__paragraph">
              {body}
            </section>
          )
        })}
      </div>
    )
  }

  const draft = getUjatRecruitVolunteerDraft()
  const baseOptions = {
    mode: resolveUjatRecruitParagraphMode({
      mode: isEditMode ? 'edit' : 'view',
      program: recruitDisplayProgram,
      form: volunteersForm,
    }),
    program: recruitDisplayProgram,
    sponsorName,
    startedInfoOnly,
    form: volunteersForm,
    volunteerHalf: volunteerHalf ?? 'h1',
    onRegisterGetAdditionalContentHtml: registerVolunteersAdditionalHtml,
  }

  return (
    <div className="ujat-program-recruitment-panels" key={activeRecruitTab}>
      {draft.paragraphs.map(p => {
        if (p.kind !== 'single_item' || p.variant !== 'horizontal_table') return null
        const protectedInterview = startedInfoOnly && p.id === UJAT_RECRUIT_FORM_VOLUNTEER_IDS.interviewSchedule
        const body = renderVolunteerParagraph(
          p,
          volunteerParagraphRenderOptions(
            protectedInterview && selectedInterviewSlots === null
              ? { ...baseOptions, mode: 'view', form: undefined }
              : protectedInterview
                ? { ...baseOptions, protectedInterviewSlots: selectedInterviewSlots ?? undefined }
                : baseOptions,
            p,
            activeRecruitTab
          )
        )
        if (!body) return null
        return (
          <section key={p.id} className="ujat-program-recruitment-panels__paragraph">
            {protectedInterview && (
              <div role="status">
                {selectedInterviewSlots === null ? (
                  <p>{interviewSlotsLoading
                    ? '신청자가 선택한 면접 일정을 확인 중입니다.'
                    : '면접 선택 일정을 확인할 수 없어 일정은 조회만 가능합니다. 다른 모집 정보는 수정할 수 있습니다.'}</p>
                ) : (
                  <>
                    <p>이미 신청자가 선택한 면접 일정은 수정하거나 삭제할 수 없습니다. 저장 시 서버에서 검증합니다.</p>
                    {selectedInterviewSlots.length === 0 ? (
                      <p>현재 신청자가 선택한 면접 일정이 없습니다.</p>
                    ) : (
                      <ul aria-label="신청자가 선택한 면접 일정">
                        {selectedInterviewSlots.map(slot => (
                          <li key={`${slot.date}:${slot.startTime}:${slot.endTime}`}>
                            {slot.date} {slot.startTime}~{slot.endTime} ({slot.applicantCount}명)
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            )}
            {body}
          </section>
        )
      })}
    </div>
  )
}
