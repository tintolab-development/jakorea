import { afterEach, describe, expect, it } from 'vitest'
import {
  getRecruitTypedInterviewRecord,
  getRecruitTypedInterviewRecordForScope,
  patchRecruitTypedInterviewBridgeRecord,
  releaseRecruitTypedInterviewRecordBridge,
  setRecruitTypedInterviewRecordBridge,
} from './recruit-typed-interview-record-bridge'

describe('JA60 active interview editor ownership', () => {
  const formControl = {}
  const scope = { programId: '101', namespace: 'recruit.volunteer.h1.interview', formControl }
  const otherScope = { ...scope, programId: '202' }
  afterEach(() => { setRecruitTypedInterviewRecordBridge(null) })

  it('rejects the same half from a different program or form instance', () => {
    const record = { 'recruit.volunteer.h1.interview.selectedSlotKeys': ['111-222'] }
    setRecruitTypedInterviewRecordBridge(record, null, scope)
    expect(getRecruitTypedInterviewRecordForScope(scope)).toBe(record)
    expect(getRecruitTypedInterviewRecordForScope(otherScope)).toBeNull()
    expect(getRecruitTypedInterviewRecordForScope({ ...scope, formControl: {} })).toBeNull()
    expect(getRecruitTypedInterviewRecordForScope({ ...scope, namespace: 'recruit.volunteer.h2.interview' })).toBeNull()
  })

  it('does not mistake an owned explicitly empty record for an absent bridge', () => {
    const record = {}
    const lease = setRecruitTypedInterviewRecordBridge(record, null, scope)
    expect(getRecruitTypedInterviewRecordForScope(scope)).toBe(record)
    expect(releaseRecruitTypedInterviewRecordBridge(lease)).toBe(record)
    expect(getRecruitTypedInterviewRecordForScope(scope)).toBeNull()
  })

  it('old editor cleanup cannot read or clear a new editor even with the same scope', () => {
    const first = setRecruitTypedInterviewRecordBridge({ old: true }, null, scope)
    const next = { edited: true }
    const second = setRecruitTypedInterviewRecordBridge(next, null, scope)
    expect(releaseRecruitTypedInterviewRecordBridge(first)).toBeNull()
    expect(getRecruitTypedInterviewRecordForScope(scope)).toBe(next)
    expect(releaseRecruitTypedInterviewRecordBridge(second)).toBe(next)
  })

  it('legacy template bridge cleanup cannot clear the active scoped editor', () => {
    const template = setRecruitTypedInterviewRecordBridge({ template: true })
    const record = { current: true }
    setRecruitTypedInterviewRecordBridge(record, null, scope)
    expect(releaseRecruitTypedInterviewRecordBridge(template)).toBeNull()
    expect(getRecruitTypedInterviewRecord()).toBe(record)
  })

  it('retains live changes for the current owner until the exact lease is released', () => {
    const record = { selectedSlotKeys: ['111-222'] }
    const lease = setRecruitTypedInterviewRecordBridge(record, null, scope)
    expect(patchRecruitTypedInterviewBridgeRecord({ selectedSlotKeys: [] }, Object.is)).toBe(true)
    expect(getRecruitTypedInterviewRecordForScope(scope)).toEqual({ selectedSlotKeys: [] })
    expect(releaseRecruitTypedInterviewRecordBridge(lease)).toEqual({ selectedSlotKeys: [] })
    expect(getRecruitTypedInterviewRecord()).toBeNull()
  })
})
