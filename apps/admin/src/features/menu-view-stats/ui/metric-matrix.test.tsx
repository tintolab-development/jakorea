/** @vitest-environment node */
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MenuViewMetricMatrix } from './metric-matrix'

function rowMarkup(html: string): string {
  const start = html.indexOf('detail-info-form__row--double')
  expect(start).toBeGreaterThan(-1)
  const end = html.indexOf('detail-info-form__row', start + 1)
  return end === -1 ? html.slice(start) : html.slice(start, end)
}

describe('MenuViewMetricMatrix entry-posts', () => {
  it('renders 대메뉴 and 게시글 총 조회수 as one double row, including zeros', () => {
    const html = renderToStaticMarkup(
      <MenuViewMetricMatrix metric={{ kind: 'entry-posts', entryViews: 0, postViews: 0 }} />,
    )
    const row = rowMarkup(html)
    expect(row).toContain('대메뉴')
    expect(row).toContain('게시글 총 조회수')
    expect(row.match(/detail-info-form__field-label-text/g)).toHaveLength(2)
    expect(row.match(/detail-info-form__field-content--view/g)).toHaveLength(2)
    expect(html).toContain('>0<')
    expect(html.match(/>0</g)).toHaveLength(2)
  })

  it('renders the mapped counts in label/value/label/value order', () => {
    const html = renderToStaticMarkup(
      <MenuViewMetricMatrix metric={{ kind: 'entry-posts', entryViews: 9, postViews: 15 }} />,
    )
    const row = rowMarkup(html)
    const menu = row.indexOf('대메뉴')
    const menuValue = row.indexOf('>9<')
    const posts = row.indexOf('게시글 총 조회수')
    const postsValue = row.indexOf('>15<')
    expect(menu).toBeGreaterThan(-1)
    expect(menuValue).toBeGreaterThan(menu)
    expect(posts).toBeGreaterThan(menuValue)
    expect(postsValue).toBeGreaterThan(posts)
  })

  it('keeps a simple metric on a single 대메뉴 row', () => {
    const html = renderToStaticMarkup(
      <MenuViewMetricMatrix metric={{ kind: 'simple', entryViews: 7 }} />,
    )
    expect(html).toContain('detail-info-form__row--single')
    expect(html).not.toContain('detail-info-form__row--double')
    expect(html).toContain('대메뉴')
    expect(html).not.toContain('게시글 총 조회수')
    expect(html).toContain('>7<')
  })
})
