import { PFFormField, PFFormFieldRow, PFFormFieldTable } from '@/shared/ui'
import {
  buildUjatInstitutionGuideRows,
  type UjatInstitutionGuideValues,
} from '../../lib/ujat-institution-guide'
import styles from './ujat-institution-guide-table.module.css'

export type UjatInstitutionGuideTableProps = {
  values: UjatInstitutionGuideValues
}

/** UJAT 기관 안내 표 — 봉사자 상세 안내사항(Figma 14019:99060 표 구조)·기관 교육현황 안내사항 공통 */
export function UjatInstitutionGuideTable({ values }: UjatInstitutionGuideTableProps) {
  return (
    <PFFormFieldTable>
      {buildUjatInstitutionGuideRows(values).map(row => (
        <PFFormFieldRow key={row.key}>
          <PFFormField label={row.label} labelWidth="wider" fullWidth>
            <p className={styles.fieldValue}>{row.value}</p>
          </PFFormField>
        </PFFormFieldRow>
      ))}
    </PFFormFieldTable>
  )
}
