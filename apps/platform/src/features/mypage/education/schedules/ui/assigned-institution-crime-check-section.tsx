import { useCallback, useEffect, useRef, useState } from 'react'
import { PFButton, PFText } from '@/shared/ui'
import { getAccessToken, getAuthGeneration } from '@/shared/lib/auth-token'
import { DEV_AUTH_CHANGE_EVENT } from '@/shared/lib/auth-session-event'
import type { InstructorAssignmentItem } from '../api/instructor-assignment-client'
import { fetchAssignedInstitutionCrimeCheck } from '../api/assigned-institution-crime-check-client'
import { assignedInstitutionCrimeCheckTargetKey, getAssignedInstitutionCrimeCheckTargets, type InstitutionCrimeCheck } from '../lib/assigned-institution-crime-check'
import { formatInstructorEducationScheduleLine } from '../lib/instructor-education-schedule-display'
import styles from './instructor-assignment-panel.module.css'

type State = 'idle' | 'loading' | 'error' | InstitutionCrimeCheck

function CrimeCheckRow({ applicationId, item }: { applicationId: string; item: InstructorAssignmentItem }) {
  const [state, setState] = useState<State>('idle')
  const pending = useRef<AbortController | null>(null)

  const clear = useCallback(() => {
    pending.current?.abort()
    pending.current = null
    setState('idle')
  }, [])

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) clear() }
    window.addEventListener(DEV_AUTH_CHANGE_EVENT, clear)
    window.addEventListener('pagehide', clear)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      pending.current?.abort()
      pending.current = null
      window.removeEventListener(DEV_AUTH_CHANGE_EVENT, clear)
      window.removeEventListener('pagehide', clear)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [clear])

  async function reveal() {
    if (!getAccessToken()) return
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    const generation = getAuthGeneration()
    setState('loading')
    try {
      const result = await fetchAssignedInstitutionCrimeCheck(applicationId, item.assignmentId, controller.signal)
      if (!controller.signal.aborted && pending.current === controller) {
        setState(generation === getAuthGeneration() && getAccessToken() ? result : 'idle')
      }
    } catch {
      if (!controller.signal.aborted && pending.current === controller) {
        setState(generation === getAuthGeneration() ? 'error' : 'idle')
      }
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }

  const revealed = typeof state === 'object' && state.available
  return (
    <div className={styles.crimeCheckRow}>
      <PFText as="p" typo="bd-md-rg" color="black">{item.institutionName} · {formatInstructorEducationScheduleLine(item, false)}</PFText>
      {revealed ? (
        <>
          <dl className={styles.crimeCheckDetails}>
            <div><dt>시설검증 ID</dt><dd>{state.institutionId}</dd></div>
            <div><dt>검증번호</dt><dd>{state.verificationNumber}</dd></div>
          </dl>
          <PFButton type="button" variant="tertiary" size="large" onClick={clear}>조회 정보 숨기기</PFButton>
        </>
      ) : (
        <>
          <PFButton type="button" variant="tertiary" size="large" disabled={state === 'loading'} onClick={() => void reveal()}>
            {state === 'loading' ? '조회 중' : '온라인 성범죄 경력 조회 정보 확인'}
          </PFButton>
          {state === 'error' || typeof state === 'object' ? (
            <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" role="status">
              {state === 'error' ? '조회할 수 없습니다. 배정 상태를 확인해 주세요.' : '기관에서 등록한 온라인 제출 정보가 없습니다.'}
            </PFText>
          ) : null}
        </>
      )}
    </div>
  )
}

export function AssignedInstitutionCrimeCheckSection({ applicationId, assignedItems }: { applicationId: string; assignedItems: readonly InstructorAssignmentItem[] }) {
  const targets = getAssignedInstitutionCrimeCheckTargets(assignedItems, applicationId)
  if (targets.length === 0) return null
  return (
    <div className={styles.section}>
      <h2 className={styles.sectionTitle}>기관 온라인 성범죄 경력 조회</h2>
      {targets.map(item => <CrimeCheckRow key={assignedInstitutionCrimeCheckTargetKey(applicationId, item)} applicationId={applicationId} item={item} />)}
    </div>
  )
}
