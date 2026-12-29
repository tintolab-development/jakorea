import assert from 'node:assert/strict'
import {
  ADMIN_DATA_TABLE_CONTENT_WIDTH_MAX,
  applyAdminDataTableContentWidths,
  pinAdminDataTableContentColumns,
  resolveAdminDataTableColumnsSignature,
  resolveAdminDataTableColumnsWidth,
  tagAdminDataTableColumns,
} from '../dist/table/table-min-width.js'

const no = { key: 'no', width: 80 }
const email = { key: 'email', width: 300, ellipsis: true }
const columns = [no, { key: 'name' }, email, { key: 'role' }, { key: 'date' }]
const widths = new Map([['3', 177]])

// 말줄임 열·No. 열은 재지 않고, 기존 onCell 값은 유지한다
const tagged = tagAdminDataTableColumns([no, email, { key: 'a', onCell: () => ({ className: 'x' }) }])
assert.equal(tagged[0].onCell, undefined)
assert.equal(tagged[1].onCell, undefined)
assert.deepEqual(tagged[2].onCell({}, 0), { className: 'x', 'data-admin-table-col': '2' })

// 내용이 넘친 열만 최소 폭이 커지고, 그만큼 표 최소 폭도 커진다
const applied = applyAdminDataTableContentWidths(columns, widths)
assert.equal(applied[3].minWidth, 177)
assert.equal(applied[1], columns[1])
assert.equal(resolveAdminDataTableColumnsWidth(applied, 60), 60 + 80 + 120 + 300 + 177 + 120)

// 고정 폭 열·그룹 헤더 안의 열도 넓히고, 지정 폭보다 짧은 내용은 폭을 줄이지 않는다
const fixed = applyAdminDataTableContentWidths(
  [{ key: 'a', width: 100 }, { title: 'g', children: [{ key: 'b', width: 100 }] }, { key: 'c', width: 200 }],
  new Map([['0', 150], ['1.0', 160], ['2', 90]])
)
assert.equal(fixed[0].width, 150)
assert.equal(fixed[1].children[0].width, 160)
assert.equal(fixed[2].width, 200)

// 상한보다 긴 내용은 말줄임
const capped = applyAdminDataTableContentWidths([{ key: 'a', width: 100 }], new Map([['0', 2000]]))
assert.equal(capped[0].width, ADMIN_DATA_TABLE_CONTENT_WIDTH_MAX)
assert.equal(capped[0].ellipsis, true)

// 넓은 화면: 균등 몫이 모자랄 때만 고정하고, 충분하면 기존 배분을 바꾸지 않는다
const pinned = pinAdminDataTableContentColumns(applied, widths, 900, 60, false)
assert.equal(pinned[3].width, 177)
assert.equal(pinned[1].width, undefined)
assert.equal(pinAdminDataTableContentColumns(applied, widths, 1536, 60, false), null)
assert.equal(pinAdminDataTableContentColumns(columns, new Map(), 900, 60, false), null)

assert.notEqual(
  resolveAdminDataTableColumnsSignature([{ key: 'a' }]),
  resolveAdminDataTableColumnsSignature([{ key: 'b' }])
)

console.log('admin-ui r53-table-content-width.test.mjs ok')
